import { memo, useEffect, useRef, useState } from 'react'
import { observer } from 'mobx-react'
import {
  MdPlayArrow, MdPause, MdSkipPrevious, MdSkipNext, MdContentCut, MdZoomIn, MdZoomOut, MdFitScreen,
  MdMovie, MdImage, MdTitle, MdAudiotrack,
} from 'react-icons/md'
import { useStore, type Store } from '@/editor/store'
import { formatTime, hasSource, MIN_CLIP_MS, type Clip } from '@/editor/types'
import { Waveform } from './Waveform'

const ROW = 46
const RULER = 28
const PAD = 16 // left padding so clips at 0s aren't glued to the edge
const COLORS = { video: 'bg-slate-600', image: 'bg-slate-600', text: 'bg-slate-600', audio: 'bg-slate-600' }
const ICONS = { video: MdMovie, image: MdImage, text: MdTitle, audio: MdAudiotrack }

export const Timeline = observer(function Timeline() {
  const store = useStore()
  const scroller = useRef<HTMLDivElement>(null)
  const [viewW, setViewW] = useState(0)
  const pps = store.pxPerSec
  // the track area always spans the full panel, and grows past it when the edit is long
  const width = Math.max(viewW, PAD * 2 + (store.duration / 1000) * pps + 240)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setViewW(e.contentRect.width))
    ro.observe(scroller.current!)
    return () => ro.disconnect()
  }, [])
  const rows = [...store.clips].reverse()

  const timeAt = (clientX: number) => {
    const el = scroller.current!
    return ((clientX - el.getBoundingClientRect().left + el.scrollLeft - PAD) / pps) * 1000
  }

  // ctrl/cmd + wheel zooms around the pointer
  useEffect(() => {
    const el = scroller.current!
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const t = timeAt(e.clientX)
      store.setZoom(store.pxPerSec * (e.deltaY < 0 ? 1.15 : 1 / 1.15))
      el.scrollLeft = PAD + (t / 1000) * store.pxPerSec - (e.clientX - el.getBoundingClientRect().left)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  const scrub = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    store.engine?.pause()
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    store.setTime(timeAt(e.clientX))
    const move = (ev: PointerEvent) => store.setTime(timeAt(ev.clientX))
    const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up) }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
  }

  const fit = () => {
    const w = scroller.current?.clientWidth ?? 800
    store.setZoom((w - PAD * 2 - 40) / (store.duration / 1000))
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-ink-900">
      <Transport onFit={fit} />
      <div
        ref={scroller}
        className="relative min-h-0 flex-1 select-none overflow-auto"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const t = Math.max(0, timeAt(e.clientX))
          const a = store.asset(e.dataTransfer.getData('application/x-editevo-asset'))
          if (a) store.addAsset(a, t)
          else if (e.dataTransfer.files.length) store.importFiles([...e.dataTransfer.files], true)
        }}
      >
        <div className="relative" style={{ width, minHeight: '100%' }}>
          <Ruler pps={pps} width={width} onPointerDown={scrub} />
          <div className="relative pb-6" onPointerDown={(e) => { if (e.target === e.currentTarget) { store.select(null); scrub(e) } }}>
            {rows.map((c) => <ClipRow key={c.id} clip={c} store={store} />)}
            {rows.length === 0 && (
              <p className="sticky left-0 max-w-[min(100vw,520px)] px-4 py-6 text-sm text-fg-faint">Your clips will line up here, top layer first.</p>
            )}
          </div>
          <Playhead scroller={scroller} />
        </div>
      </div>
    </div>
  )
})

const Transport = observer(function Transport({ onFit }: { onFit: () => void }) {
  const store = useStore()
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 border-b border-ink-600/70 px-2">
      <button className="icon-btn" onClick={() => { store.engine?.pause(); store.setTime(0) }} aria-label="Jump to start" title="Jump to start (Home)"><MdSkipPrevious size={20} /></button>
      <button onClick={store.togglePlay} aria-label={store.playing ? 'Pause' : 'Play'} title="Play or pause (Space)"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-tally text-white shadow-[0_4px_9px_-4px_rgba(76,98,225,.8)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70">
        {store.playing ? <MdPause size={22} /> : <MdPlayArrow size={22} />}
      </button>
      <button className="icon-btn" onClick={() => { store.engine?.pause(); store.setTime(store.duration) }} aria-label="Jump to end" title="Jump to end (End)"><MdSkipNext size={20} /></button>
      <div className="tnum ml-2 whitespace-nowrap text-sm">
        <span className="text-fg">{formatTime(store.time)}</span>
        <span className="text-fg-faint"> / {formatTime(store.duration)}</span>
      </div>
      <button className="btn-ghost ml-3 h-8 px-2 text-xs" onClick={() => store.split()} disabled={!store.selected} title="Split selected clip at playhead (S)">
        <MdContentCut size={15} /> <span className="hidden sm:inline">Split</span>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <button className="icon-btn" onClick={() => store.setZoom(store.pxPerSec / 1.4)} aria-label="Zoom out"><MdZoomOut size={18} /></button>
        <input type="range" aria-label="Timeline zoom" className="hidden w-24 sm:block" min={Math.log(8)} max={Math.log(400)} step={0.01}
          value={Math.log(store.pxPerSec)} onChange={(e) => store.setZoom(Math.exp(Number(e.target.value)))}
          style={{ ['--p' as string]: `${((Math.log(store.pxPerSec) - Math.log(8)) / (Math.log(400) - Math.log(8))) * 100}%` }} />
        <button className="icon-btn" onClick={() => store.setZoom(store.pxPerSec * 1.4)} aria-label="Zoom in"><MdZoomIn size={18} /></button>
        <button className="icon-btn" onClick={onFit} aria-label="Fit timeline" title="Fit timeline to view"><MdFitScreen size={18} /></button>
      </div>
    </div>
  )
})

const Ruler = memo(function Ruler({ pps, width, onPointerDown }: { pps: number; width: number; onPointerDown: (e: React.PointerEvent) => void }) {
  // pick a label step that keeps labels ~80px apart
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]
  const step = steps.find((s) => s * pps >= 80) ?? 600
  const minor = step / 5
  const count = Math.ceil((width - PAD) / (minor * pps))
  return (
    <div className="sticky top-0 z-20 cursor-text border-b border-ink-600/70 bg-white/95 backdrop-blur" style={{ height: RULER }} onPointerDown={onPointerDown}>
      <svg width={width} height={RULER} className="block" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => {
          const x = PAD + i * minor * pps
          const major = i % 5 === 0
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={major ? 14 : 21} y2={RULER} stroke={major ? '#94A3B8' : '#CBD5E1'} />
              {major && <text x={x + 4} y={12} fontSize={10} fill="#64748B" className="tnum">{formatTime(i * minor * 1000, step < 1)}</text>}
            </g>
          )
        })}
      </svg>
    </div>
  )
})

const Playhead = observer(function Playhead({ scroller }: { scroller: React.RefObject<HTMLDivElement | null> }) {
  const store = useStore()
  const x = PAD + (store.time / 1000) * store.pxPerSec
  // keep the playhead in view while playing
  useEffect(() => {
    const el = scroller.current
    if (!el || !store.playing) return
    if (x > el.scrollLeft + el.clientWidth - 40) el.scrollLeft = x - 80
    else if (x < el.scrollLeft) el.scrollLeft = Math.max(0, x - 80)
  }, [x, store.playing, scroller])
  return (
    <div className="pointer-events-none absolute bottom-0 top-0 z-30" style={{ transform: `translateX(${x}px)` }}>
      <div className="absolute -left-[6px] top-[14px] h-3 w-3 rotate-45 rounded-sm bg-playhead" />
      <div className="absolute -left-px top-[18px] bottom-0 w-[2px] bg-playhead" />
    </div>
  )
})

type Mode = 'move' | 'trim-l' | 'trim-r'

const ClipRow = observer(function ClipRow({ clip: c, store }: { clip: Clip; store: Store }) {
  const pps = store.pxPerSec
  const left = PAD + (c.start / 1000) * pps
  const w = Math.max(6, ((c.end - c.start) / 1000) * pps)
  const selected = store.selectedId === c.id
  const asset = store.asset(c.assetId)
  const Icon = ICONS[c.type]

  const begin = (mode: Mode) => (e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    store.engine?.pause()
    store.select(c.id)
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const x0 = e.clientX
    const { start: s0, end: e0, offset: o0 } = c
    const len = e0 - s0
    const snapMs = (8 / pps) * 1000
    const edges = [0, store.time, ...store.clips.filter((o) => o.id !== c.id).flatMap((o) => [o.start, o.end])]
    const snap = (t: number) => edges.reduce((best, x) => (Math.abs(x - t) < Math.abs(best - t) && Math.abs(x - t) < snapMs ? x : best), t)
    let started = false

    const move = (ev: PointerEvent) => {
      const dt = ((ev.clientX - x0) / pps) * 1000
      if (!started) {
        if (Math.abs(ev.clientX - x0) < 3) return
        store.checkpoint()
        started = true
      }
      if (mode === 'move') {
        let s = Math.max(0, s0 + dt)
        const ss = snap(s), se = snap(s + len)
        if (ss !== s) s = ss
        else if (se !== s + len) s = se - len
        store.update(c.id, { start: Math.max(0, s), end: Math.max(0, s) + len }, false)
      } else if (mode === 'trim-l') {
        const minDelta = hasSource(c) ? -o0 : -s0
        const delta = Math.min(Math.max(snap(s0 + dt) - s0, minDelta, -s0), len - MIN_CLIP_MS)
        store.update(c.id, { start: s0 + delta, offset: hasSource(c) ? o0 + delta : 0 }, false)
      } else {
        store.update(c.id, { end: Math.max(s0 + MIN_CLIP_MS, snap(e0 + dt)) }, false)
      }
    }
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up) }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }

  const src = asset?.duration || 0
  const bg = c.type === 'video' && asset?.thumb
    ? { backgroundImage: `url(${asset.thumb})`, backgroundSize: `auto 100%`, backgroundRepeat: 'repeat-x' }
    : undefined

  return (
    <div className="relative border-b border-ink-700" style={{ height: ROW }}>
      <div
        role="button" tabIndex={0} aria-pressed={selected}
        aria-label={`${c.name}, ${formatTime(c.start)} to ${formatTime(c.end)}`}
        onKeyDown={(e) => { if (e.key === 'Enter') store.select(c.id) }}
        onPointerDown={begin('move')}
        className={`group absolute top-1.5 flex cursor-grab items-center overflow-hidden rounded-md text-xs font-medium text-white active:cursor-grabbing focus-visible:outline-none ${COLORS[c.type]} ${
          selected ? '!bg-slate-800 ring-2 ring-tally ring-offset-1 ring-offset-white' : 'hover:bg-slate-700'}`}
        style={{ left, width: w, height: ROW - 12 }}
      >
        {bg && <div className="absolute inset-0 opacity-35 mix-blend-luminosity" style={bg} />}
        {c.type === 'audio' && asset?.peaks && src > 0 && (
          <Waveform peaks={asset.peaks} from={c.offset / src} to={(c.offset + c.end - c.start) / src} className="absolute inset-x-0 inset-y-1 h-[calc(100%-8px)] w-full text-white/35" />
        )}
        <span className="relative flex min-w-0 items-center gap-1.5 px-3">
          <Icon size={14} className="shrink-0" />
          <span className="truncate">{c.type === 'text' ? c.text || c.name : c.name}</span>
        </span>
        <span onPointerDown={begin('trim-l')} aria-hidden="true"
          className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize bg-black/0 transition-colors hover:bg-black/25 group-aria-pressed:bg-black/20">
          <span className="absolute inset-y-2 left-1 w-0.5 rounded bg-white/70" />
        </span>
        <span onPointerDown={begin('trim-r')} aria-hidden="true"
          className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize bg-black/0 transition-colors hover:bg-black/25 group-aria-pressed:bg-black/20">
          <span className="absolute inset-y-2 right-1 w-0.5 rounded bg-white/70" />
        </span>
      </div>
    </div>
  )
})
