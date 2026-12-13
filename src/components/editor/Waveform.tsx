import { memo } from 'react'

/** Mirrored waveform drawn as one SVG path; `from`/`to` (0..1) crop to a slice of the source. */
export const Waveform = memo(function Waveform({ peaks, from = 0, to = 1, className }: { peaks: number[]; from?: number; to?: number; className?: string }) {
  const a = Math.floor(from * peaks.length)
  const slice = peaks.slice(a, Math.max(a + 1, Math.ceil(to * peaks.length)))
  const n = slice.length
  const d = slice.map((p, i) => `M${i + 0.5} ${50 - Math.max(2, p * 46)}V${50 + Math.max(2, p * 46)}`).join('')
  return (
    <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth={0.6} vectorEffect="non-scaling-stroke" fill="none" />
    </svg>
  )
})
