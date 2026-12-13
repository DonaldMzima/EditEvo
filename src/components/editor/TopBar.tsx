import Link from 'next/link'
import { observer } from 'mobx-react'
import { MdRedo, MdUndo, MdFileDownload } from 'react-icons/md'
import { UserButton } from '@clerk/nextjs'
import { useStore } from '@/editor/store'
import { Logo } from '../Logo'
import { authEnabled } from '@/lib/auth'


export const TopBar = observer(function TopBar({ onExport }: { onExport: () => void }) {
  const store = useStore()
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-ink-600/70 bg-ink-900 px-3">
      <Link href="/" aria-label="EditEvo home" className="mr-1 rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tally/70">
        <Logo />
      </Link>
      <input
        aria-label="Project name" maxLength={80}
        className="h-9 w-32 min-w-0 truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-medium text-fg outline-none hover:border-ink-600 focus:border-tally/70 sm:w-56"
        value={store.project.name}
        onFocus={() => store.checkpoint()}
        onChange={(e) => store.setProject({ name: e.target.value }, false)}
      />
      <div className="ml-auto flex items-center gap-1 sm:ml-4">
        <button className="icon-btn" onClick={store.undo} disabled={!store.past.length} aria-label="Undo" title="Undo (Ctrl+Z)"><MdUndo size={18} /></button>
        <button className="icon-btn" onClick={store.redo} disabled={!store.future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><MdRedo size={18} /></button>
      </div>
      <div className="flex items-center gap-3 sm:ml-auto">
        <button className="btn-primary" onClick={onExport} disabled={!store.clips.length}>
          <MdFileDownload size={18} /> <span className="hidden sm:inline">Export</span>
        </button>
        {authEnabled && <UserButton />}
      </div>
    </header>
  )
})
