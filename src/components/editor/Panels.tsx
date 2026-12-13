import { useRef } from 'react'
import { observer } from 'mobx-react'
import { MdAdd, MdAudiotrack, MdDeleteOutline, MdCloudUpload } from 'react-icons/md'
import { useStore } from '@/editor/store'
import { ACCEPT } from '@/editor/media'
import { FORMATS, formatTime, type Asset, type Clip } from '@/editor/types'
import { Section, ColorField } from './ui'
import { Waveform } from './Waveform'

export const MediaPanel = observer(function MediaPanel() {
  const store = useStore()
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="p-4">
      <input ref={input} type="file" accept={ACCEPT} multiple hidden
        onChange={(e) => { store.importFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
      <button
        onClick={() => input.current?.click()}
        className="flex w-full flex-col items-center gap-1 rounded-xl border border-dashed border-ink-500 px-4 py-6 text-center transition-colors hover:border-tally/70 hover:bg-ink-700/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70"
      >
        <MdCloudUpload size={24} className="text-tally" />
        <span className="text-sm font-medium text-fg">Upload media</span>
        <span className="text-xs text-fg-muted">Video, image or audio, up to 1 GB. Files stay on this device.</span>
      </button>
      {store.importing > 0 && <p className="mt-3 animate-pulse text-xs text-fg-muted" role="status">Reading {store.importing} file{store.importing > 1 ? 's' : ''}…</p>}
      {store.assets.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {store.assets.map((a) => <AssetCard key={a.id} asset={a} />)}
        </ul>
      )}
    </div>
  )
})

const AssetCard = observer(function AssetCard({ asset }: { asset: Asset }) {
  const store = useStore()
  const remove = () => {
    const used = store.clips.some((c) => c.assetId === asset.id)
    if (!used || window.confirm(`Remove ${asset.name}? Clips that use it will be removed from the timeline too.`)) store.removeAsset(asset.id)
  }
  return (
    <li
      draggable
      onDragStart={(e) => { e.dataTransfer.setData('application/x-editevo-asset', asset.id); e.dataTransfer.effectAllowed = 'copy' }}
      className="group relative overflow-hidden rounded-lg bg-ink-700"
    >
      <button onClick={() => store.addAsset(asset)} title={`Add ${asset.name} at the playhead`}
        className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-tally/70">
        <div className="relative aspect-video bg-ink-600">
          {asset.thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={asset.thumb} alt="" className="h-full w-full object-cover" draggable={false} />
          ) : (
            <div className="flex h-full items-center px-2 text-slate-600">
              {asset.peaks ? <Waveform peaks={asset.peaks} className="h-10 w-full" /> : <MdAudiotrack size={28} className="mx-auto" />}
            </div>
          )}
          {asset.duration > 0 && <span className="tnum absolute bottom-1 right-1 rounded bg-black/60 px-1 text-2xs text-white">{formatTime(asset.duration, false)}</span>}
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
            <MdAdd size={26} className="text-white" />
          </span>
        </div>
        <div className="truncate px-2 py-1.5 text-xs text-fg-muted">{asset.name}</div>
      </button>
      <button onClick={remove} aria-label={`Remove ${asset.name}`}
        className="absolute right-1 top-1 rounded-md bg-black/60 p-1 text-white opacity-0 transition-opacity hover:bg-danger focus:opacity-100 group-hover:opacity-100">
        <MdDeleteOutline size={16} />
      </button>
    </li>
  )
})

const TEXT_PRESETS: (Partial<Clip> & { name: string; preview: string })[] = [
  { name: 'Headline', preview: 'text-2xl font-extrabold', fontSize: 150, fontWeight: 800, shadow: true },
  { name: 'Title', preview: 'text-xl font-bold', fontSize: 100, fontWeight: 700, animIn: 'fade', animOut: 'fade' },
  { name: 'Subtitle', preview: 'text-base font-medium', fontSize: 64, fontWeight: 500 },
  { name: 'Body text', preview: 'text-sm', fontSize: 44, fontWeight: 400 },
  { name: 'Caption', preview: 'text-sm font-semibold text-white bg-black/70 px-1.5 rounded', fontSize: 52, fontWeight: 600, bg: '#000000b3', animIn: 'slide-up', animOut: 'fade' },
  { name: 'Pop title', preview: 'text-xl font-black text-brand-blue', fontSize: 130, fontWeight: 900, color: '#00A0F5', animIn: 'pop', animOut: 'zoom', shadow: true },
  { name: 'Lower third', preview: 'text-sm font-bold bg-white text-fg px-1.5 rounded ring-1 ring-ink-500', fontSize: 56, fontWeight: 700, bg: '#ffffff', color: '#0F1522', align: 'left', animIn: 'slide-left', animOut: 'slide-left' },
  { name: 'Quote', preview: 'text-base italic font-serif', font: 'Georgia', fontSize: 72, fontWeight: 400, italic: true, animIn: 'fade', animOut: 'fade' },
]

export const TextPanel = observer(function TextPanel() {
  const store = useStore()
  return (
    <div className="p-4">
      <p className="mb-3 text-xs text-fg-muted">Click a style to add it at the playhead. Double-click text on the canvas to type.</p>
      <ul className="space-y-2">
        {TEXT_PRESETS.map(({ preview, ...p }) => (
          <li key={p.name}>
            <button onClick={() => {
              const lower = p.name === 'Lower third'
              store.addText({ ...p, ...(lower && { w: store.project.width * 0.45, x: store.project.width * 0.3, y: store.project.height * 0.82 }) })
            }}
              className="flex h-14 w-full items-center rounded-lg bg-ink-700 px-4 text-left text-fg transition-colors hover:bg-ink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70">
              <span className={preview}>{p.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
})

const SWATCHES = ['#000000', '#ffffff', '#111111', '#ededed', '#1E293B', '#4C62E1', '#00A0F5', '#0063D8']

export const CanvasPanel = observer(function CanvasPanel() {
  const store = useStore()
  const { project } = store
  return (
    <div>
      <Section title="Format">
        <div className="grid grid-cols-2 gap-2">
          {FORMATS.map((f) => {
            const on = f.width === project.width && f.height === project.height
            const k = 34 / Math.max(f.width, f.height)
            return (
              <button key={f.id} aria-pressed={on}
                onClick={() => !on && store.setProject({ width: f.width, height: f.height })}
                className={`flex flex-col items-center gap-2 rounded-lg border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70 ${on ? 'border-tally bg-tally/10' : 'border-ink-600 hover:border-ink-400'}`}>
                <span className="flex h-9 items-center"><span className={`block rounded-sm border-2 ${on ? 'border-tally' : 'border-fg-muted'}`} style={{ width: f.width * k, height: f.height * k }} /></span>
                <span className="text-xs text-fg">{f.label} <span className="text-fg-faint">{f.id}</span></span>
              </button>
            )
          })}
        </div>
        <p className="tnum text-xs text-fg-faint">{project.width} × {project.height} px</p>
      </Section>
      <Section title="Background">
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((c) => (
            <button key={c} aria-label={`Background ${c}`} onClick={() => store.setProject({ background: c })}
              className={`h-8 w-8 rounded-md border ${project.background === c ? 'ring-2 ring-tally ring-offset-2 ring-offset-white' : 'border-ink-500'}`} style={{ background: c }} />
          ))}
        </div>
        <ColorField label="Custom colour" value={project.background} onStart={() => store.checkpoint()} onChange={(v) => store.setProject({ background: v }, false)} />
      </Section>
      <Section title="Project">
        <p className="text-xs text-fg-muted">Your project saves automatically in this browser.</p>
        <button className="btn-soft w-full" onClick={() => {
          if (window.confirm('Start a new project? This clears the timeline and media library in this browser.')) store.reset()
        }}>Start a new project</button>
      </Section>
    </div>
  )
})
