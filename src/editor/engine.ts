import { Canvas, FabricImage, FabricObject, Shadow, Textbox } from 'fabric'
import { reaction } from 'mobx'
import fixWebmDuration from 'fix-webm-duration'
import { animAt, cssFilter, type AnimState } from './anim'
import type { Store } from './store'
import { isVisual, type Asset, type Clip } from './types'

/** fabric image that applies a CSS filter string while drawing. Stills are filtered once and cached. */
class FilteredImage extends FabricImage {
  declare cssFilter: string
  private cache?: { key: string; canvas: HTMLCanvasElement }
  _renderFill(ctx: CanvasRenderingContext2D) {
    const el = this._element
    const filtered = this.cssFilter && this.cssFilter !== 'none'
    if (filtered && el instanceof HTMLImageElement && el.complete && el.naturalWidth) {
      if (this.cache?.key !== this.cssFilter) {
        const c = this.cache?.canvas ?? document.createElement('canvas')
        c.width = el.naturalWidth
        c.height = el.naturalHeight
        const x = c.getContext('2d')!
        x.filter = this.cssFilter
        x.drawImage(el, 0, 0)
        this.cache = { key: this.cssFilter, canvas: c }
      }
      this._element = this.cache.canvas
      super._renderFill(ctx)
      this._element = el
      return
    }
    if (filtered) ctx.filter = this.cssFilter
    super._renderFill(ctx)
    ctx.filter = 'none'
  }
}

interface Node {
  clip: Clip
  obj?: FabricObject
  media?: HTMLVideoElement | HTMLAudioElement
  gain?: GainNode
  src?: string
  natW: number
  natH: number
  anim: AnimState
}

const ACCENT = '#00A0F5' // the project's original selection blue
// MP4 is only offered when the browser writes H.264, so the file really plays everywhere.
const MIMES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
]
export function supportedFormats() {
  if (typeof MediaRecorder === 'undefined') return { mp4: null, webm: null }
  const ok = MIMES.filter((m) => MediaRecorder.isTypeSupported(m))
  return { mp4: ok.find((m) => m.startsWith('video/mp4')) ?? null, webm: ok.find((m) => m.startsWith('video/webm')) ?? null }
}

export class Engine {
  canvas: Canvas
  private nodes = new Map<string, Node>()
  private ids = new WeakMap<FabricObject, string>()
  private host: HTMLDivElement
  private mediaHost: HTMLDivElement
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private raf = 0
  private t0 = 0
  private from = 0
  private silent = false
  private scale = 1
  private size = { w: 0, h: 0 }
  private onEnd: (() => void) | null = null
  private onTick: ((t: number) => void) | null = null
  private frameGap = 0 // ms between rendered frames; 0 = every display frame
  private lastFrame = 0
  private disposers: (() => void)[] = []

  constructor(host: HTMLDivElement, private store: Store, private fontFamily: (f: string) => string) {
    this.host = host
    const el = document.createElement('canvas')
    host.appendChild(el)
    const { width, height, background } = store.project
    this.size = { w: width, h: height }
    this.canvas = new Canvas(el, {
      width, height, backgroundColor: background,
      enableRetinaScaling: false, preserveObjectStacking: true, selection: false, uniformScaling: true,
    })
    this.mediaHost = document.createElement('div')
    this.mediaHost.style.cssText = 'position:fixed;left:-10px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    document.body.appendChild(this.mediaHost)
    this.bindCanvas()
    this.disposers.push(
      reaction(() => [store.snapshot, store.assets.length], () => this.sync(), { fireImmediately: true }),
      reaction(() => store.time, (t) => { if (!store.playing) this.renderFrame(t) }),
      reaction(() => store.selectedId, () => this.renderFrame(store.time)),
    )
    document.fonts?.ready.then(() => this.sync())
    store.engine = this
  }

  destroy() {
    this.pause()
    this.disposers.forEach((d) => d())
    this.nodes.forEach((n) => this.destroyNode(n))
    this.nodes.clear()
    this.canvas.dispose()
    this.host.replaceChildren()
    this.mediaHost.remove()
    this.ctx?.close()
    if (this.store.engine === this) this.store.engine = null
  }

  // ---------- layout ----------
  fit(boxW: number, boxH: number) {
    const { w, h } = this.size
    this.scale = Math.max(0.05, Math.min(boxW / w, boxH / h))
    this.canvas.setDimensions({ width: `${Math.floor(w * this.scale)}px`, height: `${Math.floor(h * this.scale)}px` }, { cssOnly: true })
    this.canvas.calcOffset()
    this.nodes.forEach((n) => n.obj && this.styleControls(n.obj, n.clip))
    this.canvas.requestRenderAll()
  }

  private styleControls(o: FabricObject, c: Clip) {
    const k = 1 / this.scale
    o.set({
      cornerSize: 11 * k, touchCornerSize: 30 * k, borderScaleFactor: 1.5 * k, padding: 0,
      cornerStyle: 'circle', transparentCorners: false, cornerColor: '#fff', cornerStrokeColor: '#0063D8',
      borderColor: ACCENT, lockScalingFlip: true,
    })
    o.setControlsVisibility(c.type === 'text' ? { mt: false, mb: false } : { mt: false, mb: false, ml: false, mr: false })
  }

  // ---------- canvas events ----------
  private bindCanvas() {
    const c = this.canvas
    const pick = (o?: FabricObject) => (o ? this.ids.get(o) ?? null : null)
    c.on('selection:created', (e) => { if (!this.silent) this.store.select(pick(e.selected?.[0])) })
    c.on('selection:updated', (e) => { if (!this.silent) this.store.select(pick(e.selected?.[0])) })
    c.on('selection:cleared', () => { if (!this.silent) this.store.select(null) })
    c.on('object:modified', (e) => {
      const id = pick(e.target)
      const n = id && this.nodes.get(id)
      if (!n || !e.target) return
      const o = e.target
      const a = n.anim
      const patch: Partial<Clip> = { x: (o.left ?? 0) - a.dx, y: (o.top ?? 0) - a.dy, rotation: o.angle ?? 0 }
      if (n.clip.type === 'text') {
        patch.w = (o.width ?? 0) * ((o.scaleX ?? 1) / a.scale)
        patch.fontSize = Math.round(n.clip.fontSize * ((o.scaleY ?? 1) / a.scale))
      } else {
        patch.w = (o.width ?? 0) * (o.scaleX ?? 1) / a.scale
        patch.h = (o.height ?? 0) * (o.scaleY ?? 1) / a.scale
      }
      this.store.update(id, patch)
    })
    c.on('text:editing:entered', () => this.store.checkpoint())
    c.on('text:changed', (e) => {
      const id = pick(e.target)
      if (id) this.store.update(id, { text: (e.target as Textbox).text ?? '' }, false)
    })
  }

  // ---------- scene sync ----------
  private sync() {
    const { clips, project } = this.store
    const seen = new Set<string>()
    for (const clip of clips) {
      seen.add(clip.id)
      const asset = this.store.asset(clip.assetId)
      let n = this.nodes.get(clip.id)
      if (n && asset && n.src !== asset.url) { this.destroyNode(n); n = undefined }
      if (!n) {
        n = this.createNode(clip, asset)
        this.nodes.set(clip.id, n)
      }
      n.clip = { ...clip }
      this.applyNode(n)
    }
    for (const [id, n] of this.nodes) if (!seen.has(id)) { this.destroyNode(n); this.nodes.delete(id) }
    let z = 0
    for (const clip of clips) {
      const o = this.nodes.get(clip.id)?.obj
      if (o) this.canvas.moveObjectTo(o, z++)
    }
    this.canvas.backgroundColor = project.background
    if (project.width !== this.size.w || project.height !== this.size.h) {
      this.size = { w: project.width, h: project.height }
      this.canvas.setDimensions({ width: project.width, height: project.height }, { backstoreOnly: true })
      const box = this.host.parentElement
      if (box) this.fit(box.clientWidth, box.clientHeight)
    }
    this.renderFrame(this.store.time)
  }

  private createNode(clip: Clip, asset?: Asset): Node {
    const n: Node = { clip, natW: asset?.width || 1, natH: asset?.height || 1, anim: { dx: 0, dy: 0, scale: 1, alpha: 1 }, src: asset?.url }
    const redraw = () => this.canvas.requestRenderAll()
    if (clip.type === 'text') {
      n.obj = new Textbox(clip.text, { editable: true, splitByGrapheme: false, objectCaching: false })
    } else if (clip.type === 'image' && asset) {
      const img = new Image()
      img.onload = redraw
      img.src = asset.url
      n.obj = new FilteredImage(img, { width: asset.width, height: asset.height, objectCaching: false })
    } else if (asset) {
      const el = document.createElement(clip.type === 'video' ? 'video' : 'audio')
      el.preload = 'auto'
      el.src = asset.url
      if (el instanceof HTMLVideoElement) {
        el.playsInline = true
        el.width = asset.width
        el.height = asset.height
        el.addEventListener('seeked', redraw)
        el.addEventListener('loadeddata', redraw)
        n.obj = new FilteredImage(el as unknown as HTMLImageElement, { width: asset.width, height: asset.height, objectCaching: false })
      }
      this.mediaHost.appendChild(el)
      n.media = el
      this.route(n)
    }
    if (n.obj) {
      this.ids.set(n.obj, clip.id)
      this.styleControls(n.obj, clip)
      this.canvas.add(n.obj)
    }
    return n
  }

  private applyNode(n: Node) {
    const { clip: c, obj: o } = n
    if (o instanceof Textbox) {
      if (!o.isEditing && o.text !== c.text) o.set('text', c.text)
      o.set({
        fontFamily: this.fontFamily(c.font), fontSize: c.fontSize, fontWeight: c.fontWeight,
        fontStyle: c.italic ? 'italic' : 'normal', fill: c.color, textAlign: c.align,
        backgroundColor: c.bg, width: c.w, angle: c.rotation,
        shadow: c.shadow ? new Shadow({ color: 'rgba(0,0,0,0.55)', blur: c.fontSize * 0.25, offsetY: c.fontSize * 0.06 }) : null,
      })
      o.initDimensions()
    } else if (o instanceof FilteredImage) {
      o.cssFilter = cssFilter(c)
      o.set({ angle: c.rotation })
    }
    if (n.media) {
      if (n.gain) n.gain.gain.value = c.volume
      else n.media.volume = Math.min(1, c.volume)
    }
  }

  private destroyNode(n: Node) {
    if (n.obj) this.canvas.remove(n.obj)
    if (n.media) {
      n.media.pause()
      n.media.removeAttribute('src')
      n.media.load()
      n.media.remove()
    }
    n.gain?.disconnect()
  }

  // ---------- frame rendering ----------
  renderFrame(t: number) {
    const { width: W, height: H } = this.store.project
    const playing = this.store.playing
    const dragging = this.canvas._currentTransform?.target
    let active: FabricObject | undefined
    for (const n of this.nodes.values()) {
      const c = n.clip
      const inside = t >= c.start && t < c.end
      if (n.media) this.syncMedia(n, t, inside, playing)
      const o = n.obj
      if (!o || !isVisual(c)) continue
      o.visible = inside
      if (!inside) continue
      if (c.id === this.store.selectedId && !playing) active = o
      if (o === dragging) continue
      const boxH = o instanceof Textbox ? o.height ?? c.h : c.h
      // while paused, the selected clip sits at rest so it can be edited; motion shows on play
      const rest = !playing && c.id === this.store.selectedId
      const a = (n.anim = rest ? { dx: 0, dy: 0, scale: 1, alpha: 1 } : animAt(c, t, W, H, c.w, boxH))
      const sx = o instanceof Textbox ? 1 : c.w / n.natW
      const sy = o instanceof Textbox ? 1 : c.h / n.natH
      o.set({ left: c.x + a.dx, top: c.y + a.dy, opacity: c.opacity * a.alpha, scaleX: sx * a.scale, scaleY: sy * a.scale })
      o.setCoords()
    }
    if (this.canvas.getActiveObject() !== active) {
      this.silent = true
      if (active) this.canvas.setActiveObject(active)
      else this.canvas.discardActiveObject()
      this.silent = false
    }
    this.canvas.requestRenderAll()
  }

  private syncMedia(n: Node, t: number, inside: boolean, playing: boolean) {
    const el = n.media!
    if (!inside) { if (!el.paused) el.pause(); return }
    const want = (t - n.clip.start + n.clip.offset) / 1000
    if (playing) {
      if (el.paused) { el.currentTime = want; el.play().catch(() => {}) }
      else if (Math.abs(el.currentTime - want) > 0.25) el.currentTime = want
    } else {
      if (!el.paused) el.pause()
      if (Math.abs(el.currentTime - want) > 0.015) el.currentTime = want
    }
  }

  // ---------- audio ----------
  private ensureAudio() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.connect(this.ctx.destination)
      this.nodes.forEach((n) => this.route(n))
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  private route(n: Node) {
    if (!this.ctx || !this.master || !n.media || n.gain) return
    const src = this.ctx.createMediaElementSource(n.media)
    n.gain = this.ctx.createGain()
    n.gain.gain.value = n.clip.volume
    n.media.volume = 1
    src.connect(n.gain).connect(this.master)
  }

  // ---------- transport ----------
  play() {
    const s = this.store
    if (s.time >= s.duration - 20) s.setTime(0)
    this.ensureAudio()
    this.from = s.time
    this.t0 = performance.now()
    s.setPlaying(true)
    this.canvas.discardActiveObject()
    cancelAnimationFrame(this.raf)
    this.raf = requestAnimationFrame(this.loop)
  }

  pause() {
    cancelAnimationFrame(this.raf)
    if (this.store.playing) this.store.setPlaying(false)
    this.renderFrame(this.store.time)
  }

  private loop = () => {
    const s = this.store
    if (!s.playing) return
    const t = this.from + performance.now() - this.t0
    if (t >= s.duration) {
      s.setTime(s.duration)
      this.pause()
      this.onEnd?.()
      return
    }
    s.setTime(t)
    const now = performance.now()
    if (now - this.lastFrame >= this.frameGap - 2) {
      this.lastFrame = now
      this.renderFrame(t)
    }
    this.onTick?.(t)
    this.raf = requestAnimationFrame(this.loop)
  }

  // ---------- export ----------
  private settle() {
    const waits = [...this.nodes.values()].filter((n) => n.media instanceof HTMLVideoElement && n.media.seeking)
      .map((n) => new Promise((r) => { n.media!.addEventListener('seeked', r, { once: true }); setTimeout(r, 3000) }))
    return Promise.all(waits)
  }

  /** Records the timeline in real time. Rendering happens at full project resolution. */
  async export(mime: string, scale: number, onProgress: (p: number) => void, signal: AbortSignal): Promise<Blob> {
    const s = this.store
    this.pause()
    s.select(null)
    const outW = Math.round((s.project.width * scale) / 2) * 2
    const outH = Math.round((s.project.height * scale) / 2) * 2
    if (scale !== 1) {
      this.canvas.setDimensions({ width: outW, height: outH }, { backstoreOnly: true })
      this.canvas.setZoom(outW / s.project.width)
    }
    this.frameGap = 1000 / 30
    s.setTime(0)
    this.renderFrame(0)
    await this.settle()
    this.ensureAudio()
    const dest = this.ctx!.createMediaStreamDestination()
    this.master!.connect(dest)
    const video = this.canvas.lowerCanvasEl.captureStream(30)
    const stream = new MediaStream([...video.getVideoTracks(), ...dest.stream.getAudioTracks()])
    const rec = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: Math.round(outW * outH * 30 * 0.14),
      audioBitsPerSecond: 192_000,
    })
    const chunks: Blob[] = []
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    const stopped = new Promise((r) => (rec.onstop = r))
    const duration = s.duration
    try {
      rec.start(500)
      await new Promise<void>((resolve, reject) => {
        if (signal.aborted) return reject(new DOMException('Export cancelled', 'AbortError'))
        signal.addEventListener('abort', () => { this.pause(); reject(new DOMException('Export cancelled', 'AbortError')) }, { once: true })
        this.onEnd = resolve
        this.onTick = (t) => onProgress(t / duration)
        this.play()
      })
    } finally {
      this.onEnd = this.onTick = null
      this.frameGap = 0
      if (scale !== 1) {
        this.canvas.setZoom(1)
        this.canvas.setDimensions({ width: s.project.width, height: s.project.height }, { backstoreOnly: true })
        this.canvas.requestRenderAll()
      }
      if (rec.state !== 'inactive') rec.stop()
      await stopped
      this.master?.disconnect(dest)
      video.getTracks().forEach((tr) => tr.stop())
    }
    const blob = new Blob(chunks, { type: mime.split(';')[0] })
    return mime.startsWith('video/webm') ? fixWebmDuration(blob, duration, { logger: false }) : blob
  }
}
