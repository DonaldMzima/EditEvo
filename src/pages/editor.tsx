import dynamic from 'next/dynamic'
import Head from 'next/head'

// The editor uses canvas, media and IndexedDB APIs, so it only renders in the browser.
const Editor = dynamic(() => import('@/components/editor/Editor'), {
  ssr: false,
  loading: () => <div className="flex h-[100dvh] items-center justify-center bg-ink-800 text-sm text-fg-muted">Opening the editor…</div>,
})

export default function EditorPage() {
  return (
    <>
      <Head><title>Editor · EditEvo</title></Head>
      <Editor />
    </>
  )
}
