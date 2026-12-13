import { useEffect } from 'react'
import type { Store } from '@/editor/store'

const FRAME = 1000 / 30

export function useShortcuts(store: Store) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable="true"], dialog')) return
      const mod = e.metaKey || e.ctrlKey
      const k = e.key.toLowerCase()
      const sel = store.selected
      const handled = (() => {
        if (mod && k === 'z') return e.shiftKey ? store.redo() : store.undo(), true
        if (mod && k === 'y') return store.redo(), true
        if (mod && k === 'd') return store.duplicate(), true
        if (mod) return false
        switch (e.key) {
          case ' ': store.togglePlay(); return true
          case 'Delete': case 'Backspace': store.remove(); return true
          case 'Escape': store.select(null); return true
          case 'Home': store.engine?.pause(); store.setTime(0); return true
          case 'End': store.engine?.pause(); store.setTime(store.duration); return true
          case ',': store.engine?.pause(); store.setTime(store.time - FRAME); return true
          case '.': store.engine?.pause(); store.setTime(store.time + FRAME); return true
          case '=': case '+': store.setZoom(store.pxPerSec * 1.25); return true
          case '-': store.setZoom(store.pxPerSec / 1.25); return true
        }
        if (k === 's' && sel) return store.split(), true
        if (sel && sel.type !== 'audio' && e.key.startsWith('Arrow')) {
          const d = e.shiftKey ? 10 : 1
          const dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0
          const dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0
          store.update(sel.id, { x: sel.x + dx, y: sel.y + dy }, !e.repeat)
          return true
        }
        return false
      })()
      if (handled) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [store])
}
