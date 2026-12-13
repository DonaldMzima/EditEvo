import { makeAutoObservable } from 'mobx'
import { createContext, useContext } from 'react'
import { persist } from './persist'
import type { Engine } from './engine'
import { mediaTypeOf, MAX_FILE_BYTES, probe } from './media'
import {
  baseClip, hasSource, MIN_CLIP_MS, uid,
  type Asset, type Clip, type Project,
} from './types'

export type Panel = 'media' | 'text' | 'canvas'
export interface Toast { id: string; text: string; tone: 'info' | 'error' }


const HISTORY_LIMIT = 100

export class Store {
  project: Project = { name: 'Untitled project', width: 1920, height: 1080, background: '#000000' }
  assets: Asset[] = []
  clips: Clip[] = [] // index 0 is the bottom layer
  selectedId: string | null = null
  time = 0
  playing = false
  pxPerSec = 80
  panel: Panel = 'media'
  importing = 0
  loaded = false
  toasts: Toast[] = []
  past: string[] = []
  future: string[] = []
  engine: Engine | null = null

  constructor() {
    makeAutoObservable(this, { engine: false }, { autoBind: true })
  }

  // ---------- derived ----------
  get duration() {
    return Math.max(3000, ...this.clips.map((c) => c.end))
  }
  get selected() {
    return this.clips.find((c) => c.id === this.selectedId) ?? null
  }
  asset(id?: string) {
    return this.assets.find((a) => a.id === id)
  }
  get snapshot() {
    return JSON.stringify({ project: this.project, clips: this.clips })
  }

  // ---------- history ----------
  checkpoint() {
    this.past.push(this.snapshot)
    if (this.past.length > HISTORY_LIMIT) this.past.shift()
    this.future = []
  }
  private restore(json: string) {
    const { project, clips } = JSON.parse(json) as { project: Project; clips: Clip[] }
    this.project = project
    this.clips = clips.filter((c) => !c.assetId || this.asset(c.assetId))
    if (!this.selected) this.selectedId = null
  }
  undo() {
    const prev = this.past.pop()
    if (!prev) return
    this.future.push(this.snapshot)
    this.restore(prev)
  }
  redo() {
    const next = this.future.pop()
    if (!next) return
    this.past.push(this.snapshot)
    this.restore(next)
  }

  // ---------- ui ----------
  setPanel(p: Panel) { this.panel = p }
  select(id: string | null) { this.selectedId = id }
  setZoom(pxPerSec: number) { this.pxPerSec = Math.min(400, Math.max(8, pxPerSec)) }
  setTime(t: number) { this.time = Math.min(this.duration, Math.max(0, t)) }
  togglePlay() {
    if (this.playing) this.engine?.pause()
    else this.engine?.play()
  }
  setPlaying(v: boolean) { this.playing = v }
  toast(text: string, tone: Toast['tone'] = 'info') {
    const id = uid()
    this.toasts.push({ id, text, tone })
    setTimeout(() => this.dismiss(id), 4500)
  }
  dismiss(id: string) { this.toasts = this.toasts.filter((t) => t.id !== id) }

  // ---------- project ----------
  setProject(patch: Partial<Project>, record = true) {
    if (record) this.checkpoint()
    if (patch.width && patch.height && (patch.width !== this.project.width || patch.height !== this.project.height)) {
      const sx = patch.width / this.project.width
      const sy = patch.height / this.project.height
      this.clips.forEach((c) => { c.x *= sx; c.y *= sy })
    }
    Object.assign(this.project, patch)
  }

  // ---------- clips ----------
  /** Keeps timing inside the source media and the clip at least MIN_CLIP_MS long. */
  private normalize(c: Clip) {
    const src = hasSource(c) ? this.asset(c.assetId)?.duration ?? Infinity : Infinity
    c.offset = Math.max(0, Math.min(c.offset, src - MIN_CLIP_MS))
    c.start = Math.max(0, c.start)
    c.end = Math.max(c.start + MIN_CLIP_MS, Math.min(c.end, c.start + src - c.offset))
    c.opacity = Math.min(1, Math.max(0, c.opacity))
    c.volume = Math.min(2, Math.max(0, c.volume))
    c.fontSize = Math.min(800, Math.max(6, c.fontSize))
    c.w = Math.max(10, c.w)
    c.h = Math.max(10, c.h)
  }

  update(id: string, patch: Partial<Clip>, record = true) {
    const c = this.clips.find((x) => x.id === id)
    if (!c) return
    const changed = (Object.keys(patch) as (keyof Clip)[]).some((k) =>
      typeof patch[k] === 'number' ? Math.abs((patch[k] as number) - (c[k] as number)) > 1e-6 : patch[k] !== c[k])
    if (!changed) return
    if (record) this.checkpoint()
    Object.assign(c, patch)
    this.normalize(c)
  }

  private insert(c: Clip) {
    this.checkpoint()
    this.normalize(c)
    this.clips.push(c)
    this.selectedId = c.id
  }

  addAsset(a: Asset, at = this.time) {
    const { width: W, height: H } = this.project
    const fit = a.type === 'audio' ? 1 : Math.min(W / a.width, H / a.height)
    this.insert(baseClip({
      type: a.type, name: a.name, assetId: a.id,
      start: at, end: at + (a.duration || 5000),
      x: W / 2, y: H / 2, w: a.width * fit || 100, h: a.height * fit || 100,
    }))
  }

  addText(preset: Partial<Clip> & { name: string }) {
    const { width: W, height: H } = this.project
    this.insert(baseClip({
      type: 'text', text: preset.name, start: this.time, end: this.time + 4000,
      x: W / 2, y: H / 2, w: W * 0.8, h: 120, ...preset,
    }))
  }

  remove(id = this.selectedId) {
    if (!id) return
    this.checkpoint()
    this.clips = this.clips.filter((c) => c.id !== id)
    if (this.selectedId === id) this.selectedId = null
  }

  duplicate(id = this.selectedId) {
    const c = this.clips.find((x) => x.id === id)
    if (!c) return
    const len = c.end - c.start
    this.insert({ ...c, id: uid(), start: c.end, end: c.end + len })
  }

  /** Cuts a clip in two at time `at`. */
  split(id = this.selectedId, at = this.time) {
    const c = this.clips.find((x) => x.id === id)
    if (!c || at <= c.start + MIN_CLIP_MS || at >= c.end - MIN_CLIP_MS) {
      this.toast('Move the playhead over the selected clip to split it.')
      return
    }
    this.checkpoint()
    const right: Clip = { ...c, id: uid(), start: at, offset: c.offset + (at - c.start), animIn: 'none' }
    c.end = at
    c.animOut = 'none'
    this.clips.splice(this.clips.indexOf(c) + 1, 0, right)
    this.selectedId = right.id
  }

  reorder(id: string, to: 'up' | 'down' | 'top' | 'bottom') {
    const i = this.clips.findIndex((c) => c.id === id)
    if (i < 0) return
    const j = { up: i + 1, down: i - 1, top: this.clips.length - 1, bottom: 0 }[to]
    if (j < 0 || j >= this.clips.length || j === i) return
    this.checkpoint()
    const [c] = this.clips.splice(i, 1)
    this.clips.splice(j, 0, c)
  }

  // ---------- media library ----------
  async importFiles(files: File[], addToTimeline = false) {
    for (const file of files) {
      const type = mediaTypeOf(file)
      if (!type) { this.toast(`${file.name} isn't a supported video, image or audio file.`, 'error'); continue }
      if (file.size > MAX_FILE_BYTES) { this.toast(`${file.name} is over 1 GB. Use a smaller file.`, 'error'); continue }
      this.importing++
      try {
        const asset = await probe(file, type, file.name.slice(0, 120))
        this.pushAsset(asset)
        if (addToTimeline) this.addAsset(asset)
        persist.saveAsset(asset, file).catch(() =>
          this.toast(`${file.name} will work now but won't be kept after you close the tab: browser storage is full.`, 'error'))
      } catch (e) {
        this.toast((e as Error).message, 'error')
      } finally {
        this.doneImporting()
      }
    }
  }
  private pushAsset(a: Asset) { this.assets.push(a) }
  private doneImporting() { this.importing-- }

  removeAsset(id: string) {
    const a = this.asset(id)
    if (!a) return
    this.checkpoint()
    this.clips = this.clips.filter((c) => c.assetId !== id)
    this.assets = this.assets.filter((x) => x.id !== id)
    if (!this.selected) this.selectedId = null
    this.past = [] // history may reference the removed media
    this.future = []
    URL.revokeObjectURL(a.url)
    persist.deleteAsset(id).catch(() => {})
  }

  // ---------- persistence ----------
  async load() {
    try {
      const [stored, json] = await Promise.all([persist.loadAssets(), persist.loadProject()])
      this.hydrate(stored.map(({ blob, ...meta }) => ({ ...meta, url: URL.createObjectURL(blob) })), json)
    } catch {
      this.hydrate([], undefined)
    }
  }
  private hydrate(assets: Asset[], json?: string) {
    this.assets = assets
    if (json) {
      try { this.restore(json) } catch { /* corrupted save: start fresh */ }
    }
    this.loaded = true
  }

  async reset() {
    this.assets.forEach((a) => URL.revokeObjectURL(a.url))
    Object.assign(this, { assets: [], clips: [], selectedId: null, time: 0, past: [], future: [] })
    this.project = { name: 'Untitled project', width: 1920, height: 1080, background: '#000000' }
    await persist.clear().catch(() => {})
  }
}

export const StoreContext = createContext<Store | null>(null)
export function useStore() {
  const s = useContext(StoreContext)
  if (!s) throw new Error('useStore outside StoreContext')
  return s
}
