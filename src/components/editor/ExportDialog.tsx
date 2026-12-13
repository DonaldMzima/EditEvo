import { useEffect, useMemo, useRef, useState } from 'react'
import { observer } from 'mobx-react'
import { MdClose, MdFileDownload } from 'react-icons/md'
import { useStore } from '@/editor/store'
import { supportedFormats } from '@/editor/engine'
import { formatTime } from '@/editor/types'
import { Segmented } from './ui'

type Phase = { kind: 'setup' } | { kind: 'rendering'; progress: number } | { kind: 'done'; url: string; ext: string; size: number } | { kind: 'error'; message: string }

export const ExportDialog = observer(function ExportDialog({ onClose }: { onClose: () => void }) {
  const store = useStore()
  const formats = useMemo(supportedFormats, [])
  const [fmt, setFmt] = useState<'mp4' | 'webm'>(formats.mp4 ? 'mp4' : 'webm')
  const [scale, setScale] = useState<1 | 0.667>(1)
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' })
  const abort = useRef<AbortController | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current?.showModal()
    return () => abort.current?.abort()
  }, [])
  useEffect(() => () => { if (phase.kind === 'done') URL.revokeObjectURL(phase.url) }, [phase])

  const start = async () => {
    const mime = formats[fmt]
    if (!store.engine || !mime) return
    abort.current = new AbortController()
    setPhase({ kind: 'rendering', progress: 0 })
    try {
      const blob = await store.engine.export(mime, scale, (p) => setPhase({ kind: 'rendering', progress: p }), abort.current.signal)
      setPhase({ kind: 'done', url: URL.createObjectURL(blob), ext: fmt, size: blob.size })
    } catch (e) {
      if ((e as Error).name === 'AbortError') setPhase({ kind: 'setup' })
      else setPhase({ kind: 'error', message: 'The recording stopped unexpectedly. Keep this tab visible and try again.' })
    }
  }
  const close = () => { abort.current?.abort(); onClose() }
  const filename = (store.project.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'editevo-video').slice(0, 60)
  const noRecorder = !formats.mp4 && !formats.webm

  return (
    <dialog ref={dialog} onCancel={(e) => { e.preventDefault(); close() }} aria-labelledby="export-title"
      className="w-[min(480px,calc(100vw-32px))] rounded-2xl bg-white p-0 text-fg shadow-pop backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-ink-600/70 px-5 py-4">
        <h2 id="export-title" className="font-semibold">Export video</h2>
        <button className="icon-btn" onClick={close} aria-label="Close"><MdClose size={18} /></button>
      </div>
      <div className="space-y-4 p-5">
        {phase.kind === 'setup' && (noRecorder ? (
          <p className="text-sm text-fg-muted">This browser can&apos;t record video. Open EditEvo in a recent version of Chrome, Edge, Firefox or Safari to export.</p>
        ) : (<>
          <dl className="grid grid-cols-3 gap-3 rounded-xl bg-ink-700 p-4 text-sm">
            <div><dt className="label">Resolution</dt><dd className="tnum mt-0.5">{Math.round(store.project.width * scale / 2) * 2}×{Math.round(store.project.height * scale / 2) * 2}</dd></div>
            <div><dt className="label">Length</dt><dd className="tnum mt-0.5">{formatTime(store.duration, false)}</dd></div>
            <div><dt className="label">Frame rate</dt><dd className="tnum mt-0.5">30 fps</dd></div>
          </dl>
          <div>
            <p className="label mb-1.5">File type</p>
            <Segmented label="File type" value={fmt} onChange={setFmt} options={[
              ...(formats.mp4 ? [{ value: 'mp4' as const, label: 'MP4 (recommended)' }] : []),
              ...(formats.webm ? [{ value: 'webm' as const, label: 'WebM' }] : []),
            ]} />
          </div>
          <div>
            <p className="label mb-1.5">Quality</p>
            <Segmented label="Quality" value={scale} onChange={setScale} options={[
              { value: 1, label: 'Full resolution' }, { value: 0.667, label: 'Smaller file, faster' }]} />
          </div>
          <p className="text-xs text-fg-muted">Export plays your timeline once in real time while it records. Keep this tab open and visible until it finishes.</p>
          <button className="btn-primary w-full" onClick={start}>Export {fmt === "mp4" ? "MP4" : "WebM"}</button>
        </>))}

        {phase.kind === 'rendering' && (
          <div role="status" aria-live="polite">
            <div className="mb-2 flex justify-between text-sm">
              <span>Recording…</span>
              <span className="tnum text-fg-muted">{Math.round(phase.progress * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-600">
              <div className="h-full rounded-full bg-tally transition-[width] duration-200" style={{ width: `${phase.progress * 100}%` }} />
            </div>
            <button className="btn-soft mt-4 w-full" onClick={() => abort.current?.abort()}>Cancel export</button>
          </div>
        )}

        {phase.kind === 'done' && (<>
          <video src={phase.url} controls className="aspect-video w-full rounded-lg bg-black" />
          <p className="text-xs text-fg-muted">{filename}.{phase.ext} · {(phase.size / 1024 / 1024).toFixed(1)} MB</p>
          <div className="flex gap-2">
            <button className="btn-soft flex-1" onClick={() => setPhase({ kind: 'setup' })}>Export again</button>
            <a className="btn-primary flex-1" href={phase.url} download={`${filename}.${phase.ext}`}><MdFileDownload size={18} /> Download</a>
          </div>
        </>)}

        {phase.kind === 'error' && (<>
          <p className="text-sm text-danger">{phase.message}</p>
          <button className="btn-primary w-full" onClick={() => setPhase({ kind: 'setup' })}>Try again</button>
        </>)}
      </div>
    </dialog>
  )
})
