import { useEffect, useRef, useState } from 'react'
import { observer } from 'mobx-react'
import { GeistSans } from 'geist/font/sans'
import { Engine } from '@/editor/engine'
import { useStore } from '@/editor/store'

const fontFamily = (f: string) => (f === 'Geist' ? GeistSans.style.fontFamily : `"${f}", sans-serif`)

export const Stage = observer(function Stage() {
  const store = useStore()
  const box = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(false)

  useEffect(() => {
    const engine = new Engine(host.current!, store, fontFamily)
    const ro = new ResizeObserver(([e]) => engine.fit(e.contentRect.width, e.contentRect.height))
    ro.observe(box.current!)
    return () => { ro.disconnect(); engine.destroy() }
  }, [store])

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDrag(false)
    const assetId = e.dataTransfer.getData('application/x-editevo-asset')
    const asset = store.asset(assetId)
    if (asset) store.addAsset(asset)
    else if (e.dataTransfer.files.length) store.importFiles([...e.dataTransfer.files], true)
  }

  return (
    <div
      className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center p-4 sm:p-8"
      onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false) }}
      onDrop={onDrop}
    >
      <div ref={box} className="absolute inset-4 flex items-center justify-center sm:inset-8">
        <div ref={host} aria-label="Video canvas" role="img" />
      </div>
      {store.loaded && store.clips.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center">
          <div>
            <p className="text-lg font-medium text-fg">Add a video, image or song to start</p>
            <p className="mt-1 text-sm text-fg-muted">Drop files here, or open Media to upload.</p>
          </div>
        </div>
      )}
      {drag && <div className="pointer-events-none absolute inset-3 rounded-xl border-2 border-dashed border-tally/80 bg-tally/5" />}
    </div>
  )
})
