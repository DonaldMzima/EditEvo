import Link from 'next/link'
import type { ReactNode } from 'react'
import { authEnabled } from '@/lib/auth'
import { Logo } from './Logo'

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-8 bg-ink-700 px-4 py-10">
      <Link href="/" aria-label="EditEvo home"><Logo /></Link>
      {authEnabled ? children : (
        <div className="max-w-sm text-center">
          <p className="text-fg">Accounts aren&apos;t set up on this copy of EditEvo.</p>
          <p className="mt-1 text-sm text-fg-muted">You can still use the editor. Your work is saved in this browser.</p>
          <Link href="/editor" className="btn-primary mt-6">Open the editor</Link>
        </div>
      )}
    </main>
  )
}
