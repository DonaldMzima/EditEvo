import { useEffect, useState } from 'react'
import { observer } from 'mobx-react'
import { reaction } from 'mobx'
import { MdPermMedia, MdTitle, MdAspectRatio, MdTune, MdClose } from 'react-icons/md'
import { Store, StoreContext, useStore, type Panel } from '@/editor/store'
import { persist } from '@/editor/persist'
import { TopBar } from './TopBar'
import { Stage } from './Stage'
import { Timeline } from './Timeline'
import { Inspector } from './Inspector'
import { MediaPanel, TextPanel, CanvasPanel } from './Panels'
import { ExportDialog } from './ExportDialog'
import { useShortcuts } from './useShortcuts'

const TABS: { id: Panel; label: string; icon: typeof MdTitle }[] = [
  { id: 'media', label: 'Media', icon: MdPermMedia },
  { id: 'text', label: 'Text', icon: MdTitle },
  { id: 'canvas', label: 'Canvas', icon: MdAspectRatio },
]
const PANELS = { media: MediaPanel, text: TextPanel, canvas: CanvasPanel }

export default function EditorRoot() {
  const [store] = useState(() => new Store())
  useEffect(() => {
    store.load()
    let timer: ReturnType<typeof setTimeout>
    const save = () => persist.saveProject(store.snapshot).catch(() => {})
    const stop = reaction(() => store.loaded && store.snapshot, () => { clearTimeout(timer); timer = setTimeout(save, 500) })
    window.addEventListener('pagehide', save)
    return () => { stop(); clearTimeout(timer); window.removeEventListener('pagehide', save) }
  }, [store])
  return (
    <StoreContext.Provider value={store}>
      <Editor />
    </StoreContext.Provider>
  )
}

const Editor = observer(function Editor() {
  const store = useStore()
  const [exporting, setExporting] = useState(false)
  const [sheet, setSheet] = useState<Panel | 'edit' | null>(null)
  useShortcuts(store)
  const Current = PANELS[store.panel]

  // on small screens, opening the edit sheet follows the selection
  useEffect(() => { if (!store.selectedId && sheet === 'edit') setSheet(null) }, [store.selectedId, sheet])

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-white">
      <TopBar onExport={() => setExporting(true)} />
      <div className="flex min-h-0 flex-1">
        {/* desktop: rail + panel */}
        <nav aria-label="Tools" className="hidden w-[68px] shrink-0 flex-col items-center gap-1 border-r border-ink-600/70 bg-ink-900 py-3 lg:flex">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => store.setPanel(t.id)} aria-pressed={store.panel === t.id}
              className={`flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-xl text-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70 ${
                store.panel === t.id ? 'bg-ink-600 text-fg' : 'text-fg-muted hover:bg-ink-700 hover:text-fg'}`}>
              <t.icon size={20} className={store.panel === t.id ? 'text-tally' : ''} />{t.label}
            </button>
          ))}
        </nav>
        <aside aria-label={`${store.panel} panel`} className="hidden w-[288px] shrink-0 overflow-y-auto border-r border-ink-600/70 bg-white lg:block">
          <Current />
        </aside>
        <main className="flex min-w-0 flex-1 flex-col bg-ink-700">
          <div className="flex min-h-0 flex-1"><Stage /></div>
        </main>
        <aside aria-label="Inspector" className="hidden w-[300px] shrink-0 overflow-y-auto border-l border-ink-600/70 bg-white xl:block">
          <Inspector />
        </aside>
      </div>
      <div className="h-[clamp(180px,32vh,340px)] shrink-0 border-t border-ink-600/70">
        <Timeline />
      </div>

      {/* compact screens: bottom bar + sheet */}
      <nav aria-label="Tools" className="flex shrink-0 border-t border-ink-600/70 bg-ink-900 xl:hidden">
        {[...TABS.map((t) => ({ ...t, hide: 'lg:hidden' })), { id: 'edit' as const, label: 'Edit', icon: MdTune, hide: '' }].map((t) => (
          <button key={t.id} disabled={t.id === 'edit' && !store.selected}
            onClick={() => setSheet(sheet === t.id ? null : t.id)} aria-pressed={sheet === t.id}
            className={`${t.hide} flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-2xs disabled:opacity-30 ${sheet === t.id ? 'text-tally' : 'text-fg-muted'}`}>
            <t.icon size={20} />{t.label}
          </button>
        ))}
      </nav>
      {sheet && (
        <div role="dialog" aria-label={sheet === 'edit' ? 'Edit clip' : `${sheet} panel`}
          className="fixed inset-x-0 bottom-14 z-40 max-h-[58dvh] overflow-y-auto rounded-t-2xl border-t border-ink-500 bg-white shadow-pop xl:hidden">
          <div className="sticky top-0 z-10 flex justify-end bg-white/95 p-1 backdrop-blur">
            <button className="icon-btn" onClick={() => setSheet(null)} aria-label="Close panel"><MdClose size={18} /></button>
          </div>
          {sheet === 'edit' ? <Inspector /> : (() => { const P = PANELS[sheet]; return <P /> })()}
        </div>
      )}

      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
      <Toasts />
    </div>
  )
})

const Toasts = observer(function Toasts() {
  const store = useStore()
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-20 left-1/2 z-50 flex w-[min(440px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-2">
      {store.toasts.map((t) => (
        <div key={t.id} className={`pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-pop ${t.tone === 'error' ? 'border border-red-200 bg-red-50 text-red-800' : 'border border-ink-600 bg-white text-fg'}`}>
          <span className="flex-1">{t.text}</span>
          <button onClick={() => store.dismiss(t.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100"><MdClose size={16} /></button>
        </div>
      ))}
    </div>
  )
})
