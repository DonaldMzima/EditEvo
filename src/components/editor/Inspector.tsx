import { observer } from 'mobx-react'
import {
  MdContentCopy, MdDeleteOutline, MdFlipToFront, MdFlipToBack, MdFormatAlignCenter, MdFormatAlignLeft,
  MdFormatAlignRight, MdContentCut,
} from 'react-icons/md'
import { useStore } from '@/editor/store'
import { FILTER_LIST, cssFilter } from '@/editor/anim'
import { FONTS, type AnimKind, type Clip } from '@/editor/types'
import { Section, Slider, NumField, Segmented, Toggle, ColorField, Select, Kbd } from './ui'

const ANIMS: { value: AnimKind; label: string }[] = [
  { value: 'none', label: 'None' }, { value: 'fade', label: 'Fade' }, { value: 'zoom', label: 'Zoom' }, { value: 'pop', label: 'Pop' },
  { value: 'slide-left', label: 'Slide from left' }, { value: 'slide-right', label: 'Slide from right' },
  { value: 'slide-up', label: 'Slide from bottom' }, { value: 'slide-down', label: 'Slide from top' },
]
const FILTER_NAMES: Record<string, string> = { none: 'Original', mono: 'Mono', sepia: 'Sepia', vivid: 'Vivid', warm: 'Warm', cool: 'Cool', faded: 'Faded', invert: 'Invert' }
const TYPE_LABEL = { video: 'Video', image: 'Image', audio: 'Audio', text: 'Text' }
const TYPE_DOT = { video: 'bg-brand-blue', image: 'bg-brand-blue', audio: 'bg-brand-blue', text: 'bg-brand-blue' }

export const Inspector = observer(function Inspector() {
  const store = useStore()
  const c = store.selected
  if (!c) return <EmptyInspector />
  const set = (patch: Partial<Clip>, record = true) => store.update(c.id, patch, record)
  const live = (patch: Partial<Clip>) => set(patch, false)
  const begin = () => store.checkpoint()
  const sec = (ms: number) => +(ms / 1000).toFixed(2)
  const { width: W, height: H } = store.project
  const asset = store.asset(c.assetId)

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-ink-600/70 px-4 py-3">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${TYPE_DOT[c.type]}`} />
        <input aria-label="Clip name" maxLength={80} value={c.name} onFocus={begin} onChange={(e) => live({ name: e.target.value })}
          className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 text-sm font-medium text-fg outline-none hover:border-ink-600 focus:border-tally/70" />
        <span className="text-xs text-fg-faint">{TYPE_LABEL[c.type]}</span>
      </div>
      <div className="flex gap-1 border-b border-ink-600/70 px-3 py-2">
        <button className="icon-btn" onClick={() => store.split()} aria-label="Split at playhead" title="Split at playhead (S)"><MdContentCut size={17} /></button>
        <button className="icon-btn" onClick={() => store.duplicate()} aria-label="Duplicate" title="Duplicate (Ctrl+D)"><MdContentCopy size={16} /></button>
        <button className="icon-btn" onClick={() => store.reorder(c.id, 'up')} aria-label="Bring forward" title="Bring forward"><MdFlipToFront size={17} /></button>
        <button className="icon-btn" onClick={() => store.reorder(c.id, 'down')} aria-label="Send backward" title="Send backward"><MdFlipToBack size={17} /></button>
        <button className="icon-btn ml-auto hover:!text-danger" onClick={() => store.remove()} aria-label="Delete clip" title="Delete (Del)"><MdDeleteOutline size={18} /></button>
      </div>

      <Section title="Timing">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Starts at" suffix="s" value={sec(c.start)} onCommit={(v) => set({ start: v * 1000, end: v * 1000 + c.end - c.start })} />
          <NumField label="Duration" suffix="s" value={sec(c.end - c.start)} onCommit={(v) => set({ end: c.start + v * 1000 })} />
        </div>
      </Section>

      {c.type === 'text' && (
        <Section title="Text">
          <textarea aria-label="Text content" rows={3} value={c.text} onFocus={begin} onChange={(e) => live({ text: e.target.value })}
            className="field h-auto resize-y py-1.5" />
          <div className="flex gap-2">
            <Select label="Font" value={c.font} options={FONTS.map((f) => ({ value: f, label: f }))} onChange={(v) => set({ font: v })} />
            <div className="w-20"><NumField label="Size" value={c.fontSize} onCommit={(v) => set({ fontSize: v })} /></div>
          </div>
          <Segmented label="Weight" value={c.fontWeight} onChange={(v) => set({ fontWeight: v })}
            options={[{ value: 400, label: 'Regular' }, { value: 500, label: 'Medium' }, { value: 700, label: 'Bold' }, { value: 900, label: 'Black' }]} />
          <div className="flex gap-2">
            <div className="flex-1">
              <Segmented label="Alignment" value={c.align} onChange={(v) => set({ align: v })} options={[
                { value: 'left', label: <MdFormatAlignLeft size={16} />, title: 'Align left' },
                { value: 'center', label: <MdFormatAlignCenter size={16} />, title: 'Align centre' },
                { value: 'right', label: <MdFormatAlignRight size={16} />, title: 'Align right' }]} />
            </div>
            <button aria-pressed={c.italic} onClick={() => set({ italic: !c.italic })}
              className={`h-8 w-10 rounded-lg font-serif italic ${c.italic ? 'bg-white text-fg shadow-sm ring-1 ring-ink-500' : 'bg-ink-700 text-fg-muted'}`} title="Italic">I</button>
          </div>
          <ColorField label="Colour" value={c.color.slice(0, 7)} onStart={begin} onChange={(v) => live({ color: v })} />
          <Toggle label="Background box" checked={!!c.bg} onChange={(on) => set({ bg: on ? '#000000b3' : '' })} />
          {c.bg && <ColorField label="Box colour" value={c.bg.slice(0, 7)} onStart={begin} onChange={(v) => live({ bg: v + (c.bg.slice(7) || '') })} />}
          <Toggle label="Drop shadow" checked={c.shadow} onChange={(v) => set({ shadow: v })} />
        </Section>
      )}

      {c.type !== 'audio' && (
        <Section title="Position" aside={
          <div className="flex gap-1">
            <button className="btn-ghost h-7 px-2 text-xs" onClick={() => set({ x: W / 2, y: H / 2 })}>Centre</button>
            {asset && c.type !== 'text' && <>
              <button className="btn-ghost h-7 px-2 text-xs" onClick={() => { const k = Math.min(W / asset.width, H / asset.height); set({ x: W / 2, y: H / 2, w: asset.width * k, h: asset.height * k, rotation: 0 }) }}>Fit</button>
              <button className="btn-ghost h-7 px-2 text-xs" onClick={() => { const k = Math.max(W / asset.width, H / asset.height); set({ x: W / 2, y: H / 2, w: asset.width * k, h: asset.height * k, rotation: 0 }) }}>Fill</button>
            </>}
          </div>
        }>
          <div className="grid grid-cols-2 gap-2">
            <NumField label="X" value={Math.round(c.x)} onCommit={(v) => set({ x: v })} />
            <NumField label="Y" value={Math.round(c.y)} onCommit={(v) => set({ y: v })} />
            <NumField label="Width" value={Math.round(c.w)} onCommit={(v) => set(c.type === 'text' ? { w: v } : { w: v, h: v * (c.h / c.w) })} />
            <NumField label="Height" value={Math.round(c.h)} disabled={c.type === 'text'} onCommit={(v) => set({ h: v, w: v * (c.w / c.h) })} />
          </div>
          <Slider label="Rotation" min={-180} max={180} step={1} value={c.rotation} format={(v) => `${Math.round(v)}°`} onStart={begin} onChange={(v) => live({ rotation: v })} />
          <Slider label="Opacity" min={0} max={1} value={c.opacity} format={(v) => `${Math.round(v * 100)}%`} onStart={begin} onChange={(v) => live({ opacity: v })} />
        </Section>
      )}

      {(c.type === 'video' || c.type === 'image') && (
        <Section title="Look" aside={(c.brightness !== 1 || c.contrast !== 1 || c.saturation !== 1 || c.blur || c.filter !== 'none') ?
          <button className="btn-ghost h-7 px-2 text-xs" onClick={() => set({ filter: 'none', brightness: 1, contrast: 1, saturation: 1, blur: 0 })}>Reset</button> : null}>
          <div className="grid grid-cols-4 gap-2">
            {FILTER_LIST.map((f) => (
              <button key={f} aria-pressed={c.filter === f} onClick={() => set({ filter: f })} className="group text-center focus-visible:outline-none">
                <span className={`block aspect-square overflow-hidden rounded-md border-2 transition-colors group-focus-visible:border-tally/70 ${c.filter === f ? 'border-tally' : 'border-transparent'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {asset?.thumb && <img src={asset.thumb} alt="" className="h-full w-full object-cover" style={{ filter: cssFilter({ ...c, filter: f, brightness: 1, contrast: 1, saturation: 1, blur: 0 }) }} />}
                </span>
                <span className="mt-1 block text-2xs text-fg-muted">{FILTER_NAMES[f]}</span>
              </button>
            ))}
          </div>
          <Slider label="Brightness" min={0.2} max={2} value={c.brightness} format={(v) => `${Math.round(v * 100)}%`} onStart={begin} onChange={(v) => live({ brightness: v })} />
          <Slider label="Contrast" min={0.2} max={2} value={c.contrast} format={(v) => `${Math.round(v * 100)}%`} onStart={begin} onChange={(v) => live({ contrast: v })} />
          <Slider label="Saturation" min={0} max={2.5} value={c.saturation} format={(v) => `${Math.round(v * 100)}%`} onStart={begin} onChange={(v) => live({ saturation: v })} />
          <Slider label="Blur" min={0} max={30} step={0.5} value={c.blur} format={(v) => `${v}px`} onStart={begin} onChange={(v) => live({ blur: v })} />
        </Section>
      )}

      {(c.type === 'video' || c.type === 'audio') && (
        <Section title="Sound">
          <Slider label="Volume" min={0} max={2} value={c.volume} format={(v) => (v === 0 ? 'Muted' : `${Math.round(v * 100)}%`)} onStart={begin} onChange={(v) => live({ volume: v })} />
        </Section>
      )}

      {c.type !== 'audio' && (
        <Section title="Motion" aside={<span className="text-2xs text-fg-faint">Press play to preview</span>}>
          {(['In', 'Out'] as const).map((k) => {
            const kind = c[`anim${k}`]
            const ms = c[`anim${k}Ms`]
            return (
              <div key={k} className="flex items-end gap-2">
                <Select label={k === 'In' ? 'Entrance' : 'Exit'} value={kind} options={ANIMS} onChange={(v) => set({ [`anim${k}`]: v })} />
                <div className="w-20"><NumField label="Length" suffix="s" value={sec(ms)} disabled={kind === 'none'} onCommit={(v) => set({ [`anim${k}Ms`]: Math.max(0, Math.min(v * 1000, c.end - c.start)) })} /></div>
              </div>
            )
          })}
        </Section>
      )}
    </div>
  )
})

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play or pause'], ['S', 'Split at playhead'], ['Ctrl D', 'Duplicate'], ['Del', 'Delete clip'],
  ['Ctrl Z', 'Undo'], ['Ctrl ⇧ Z', 'Redo'], [', .', 'Step one frame'], ['Arrows', 'Nudge (⇧ for 10px)'], ['Home End', 'Jump to start or end'],
]

function EmptyInspector() {
  return (
    <div className="p-4">
      <p className="text-sm text-fg">Nothing selected</p>
      <p className="mt-1 text-sm text-fg-muted">Click a clip on the canvas or timeline to edit its text, position, look, sound and motion.</p>
      <h3 className="mb-2 mt-6 text-[13px] font-semibold text-fg">Keyboard shortcuts</h3>
      <dl className="space-y-1.5">
        {SHORTCUTS.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 text-xs">
            <dt className="text-fg-muted">{v}</dt>
            <dd className="flex gap-1">{k.split(' ').map((p) => <Kbd key={p}>{p}</Kbd>)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
