import Link from 'next/link'
import Head from 'next/head'
import { authEnabled } from '@/lib/auth'
import { Logo } from '@/components/Logo'


/** Scenes in the hero monitor; each lights up while the playhead crosses its clip. */
const SCENES = [
  { from: 0, to: 34, title: 'Golden hour', sub: 'Cape Point · day one', tone: 'from-[#3B2A4F] via-[#B8684A] to-[#F2B36B]' },
  { from: 34, to: 67, title: 'Into the swell', sub: 'Muizenberg', tone: 'from-[#0E3A52] via-[#1F7A8C] to-[#9ED8DB]' },
  { from: 67, to: 100, title: 'See you soon', sub: 'Made with EditEvo', tone: 'from-[#141A2E] via-[#2C3E64] to-[#5B8DEF]' },
]
const TRACKS = [
  { color: 'bg-slate-800', clips: [[4, 30], [38, 62], [71, 96]] },
  { color: 'bg-slate-600', clips: [[0, 34], [67, 100]] },
  { color: 'bg-slate-600', clips: [[34, 67]] },
  { color: 'bg-slate-500', clips: [[0, 100]], wave: true },
]
const FEATURES = [
  { color: 'bg-tally', name: 'Video', text: 'Trim, split and layer clips on a timeline that snaps to the playhead and to other clips.' },
  { color: 'bg-brand-blue', name: 'Text', text: 'Titles, captions and lower thirds with entrance and exit motion you can scrub frame by frame.' },
  { color: 'bg-brand-deep', name: 'Images', text: 'Eight looks plus brightness, contrast, saturation and blur, previewed live on the canvas.' },
  { color: 'bg-slate-600', name: 'Audio', text: 'Music and voiceover with waveforms on the timeline and volume up to 200% per clip.' },
]

export default function Home() {
  return (
    <div className="min-h-[100dvh] bg-white text-fg">
      <Head><title>EditEvo — edit video in your browser</title></Head>
      <style>{`
        @keyframes sweep { from { left: 0% } to { left: 100% } }
        ${SCENES.map((s, i) => `@keyframes scene${i} { 0%, ${s.from}% { opacity: ${i === 0 ? 1 : 0} } ${s.from + 0.01}%, ${s.to}% { opacity: 1 } ${s.to + 0.01}%, 100% { opacity: 0 } }`).join('\n')}
        .sweep { animation: sweep 9s linear infinite }
        ${SCENES.map((_, i) => `.scene${i} { animation: scene${i} 9s linear infinite }`).join('\n')}
        @media (prefers-reduced-motion: reduce) { .sweep { animation: none; left: 18% } .scene1, .scene2 { animation: none; opacity: 0 } .scene0 { animation: none; opacity: 1 } }
      `}</style>

      <header className="flex w-full items-center justify-between bg-black px-6 py-3 lg:px-12">
        <Logo className="text-white" />
        <nav className="flex items-center gap-1">
          <a className="btn text-white/75 hover:bg-white/10 hover:text-white" href="https://github.com/DonaldMzima/EditEvo" target="_blank" rel="noopener noreferrer">GitHub</a>
          {authEnabled && <Link className="btn text-white/75 hover:bg-white/10 hover:text-white" href="/sign-in">Sign in</Link>}
          <Link className="btn-primary" href="/editor">Open editor</Link>
        </nav>
      </header>

      <main>
        <section className="grid w-full items-center gap-12 bg-gradient-to-b from-ink-700 to-white px-6 pb-20 pt-12 lg:grid-cols-[1fr_1.15fr] lg:px-12 lg:pt-20 xl:gap-20">
          <div>
            <h1 className="text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
              Cut, caption and export video without leaving the tab.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-fg-muted">
              EditEvo is a video editor that runs in your browser. Your footage never uploads: it stays on your device while you trim, add titles and motion, and export an MP4.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/editor" className="btn-primary h-11 px-5 text-[15px]">Open the editor</Link>
              {authEnabled && <Link href="/sign-up" className="btn-soft h-11 px-5 text-[15px]">Create a free account</Link>}
            </div>
          </div>

          {/* live miniature of the editor */}
          <div aria-hidden="true" className="rounded-2xl border border-ink-600 bg-white p-3 shadow-pop">
            <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
              {SCENES.map((s, i) => (
                <div key={s.title} className={`scene${i} absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br ${s.tone}`}>
                  <p className="text-[clamp(1.5rem,4vw,2.6rem)] font-bold tracking-tight text-white drop-shadow-lg">{s.title}</p>
                  <p className="mt-1 rounded bg-black/45 px-2 py-0.5 text-sm text-white/90">{s.sub}</p>
                </div>
              ))}
            </div>
            <div className="relative mt-3 space-y-1.5 rounded-lg bg-ink-700 px-2 py-3">
              {TRACKS.map((t, i) => (
                <div key={i} className="relative h-5">
                  {t.clips.map(([a, b]) => (
                    <div key={a} className={`absolute inset-y-0 overflow-hidden rounded ${t.color} opacity-90`} style={{ left: `${a}%`, width: `calc(${b - a}% - 3px)` }}>
                      {t.wave && <div className="h-full w-full opacity-40" style={{ background: 'repeating-linear-gradient(90deg, #fff 0 1px, transparent 1px 4px)', maskImage: 'linear-gradient(transparent 20%, #000 20% 80%, transparent 80%)' }} />}
                    </div>
                  ))}
                </div>
              ))}
              <div className="pointer-events-none absolute inset-y-1 left-2 right-2">
                <div className="sweep absolute inset-y-0 w-[2px] -translate-x-1/2 bg-playhead">
                  <div className="absolute -left-[4px] -top-1 h-2.5 w-2.5 rotate-45 rounded-sm bg-playhead" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-ink-600 bg-ink-700">
          <div className="grid w-full gap-x-12 gap-y-10 px-6 py-16 md:grid-cols-2 lg:px-12 xl:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.name} className="flex gap-4">
                <span className={`mt-1.5 h-3 w-8 shrink-0 rounded-sm ${f.color}`} />
                <div>
                  <h2 className="text-lg font-semibold">{f.name}</h2>
                  <p className="mt-1 max-w-[30rem] leading-relaxed text-fg-muted">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="grid w-full gap-12 px-6 py-20 md:grid-cols-2 lg:px-12">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Private by default</h2>
            <p className="mt-3 max-w-[32rem] leading-relaxed text-fg-muted">
              Everything happens on your machine. Media you add is kept in this browser&apos;s storage so your project is still there tomorrow, and nothing is sent to a server.
            </p>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">One project, every screen</h2>
            <p className="mt-3 max-w-[32rem] leading-relaxed text-fg-muted">Switch between landscape, story, square and portrait at any time. Your layout scales with it.</p>
            <div className="mt-6 flex items-end gap-5">
              {[[16, 9, '16:9'], [9, 16, '9:16'], [1, 1, '1:1'], [4, 5, '4:5']].map(([w, h, l]) => (
                <div key={l} className="flex flex-col items-center gap-2">
                  <div className="rounded border-2 border-tally bg-tally/10" style={{ width: (Number(w) / Math.max(Number(w), Number(h))) * 56, height: (Number(h) / Math.max(Number(w), Number(h))) * 56 }} />
                  <span className="tnum text-xs text-fg-muted">{l}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-black">
        <div className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-white/60 lg:px-12">
          <Logo className="text-white" />
          <p>© {new Date().getFullYear()} EditEvo. Built by Donald Mzima.</p>
        </div>
      </footer>
    </div>
  )
}
