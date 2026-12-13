import type { AnimKind, Clip, FilterKind } from './types'

export interface AnimState { dx: number; dy: number; scale: number; alpha: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3)
const backOut = (p: number) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2)

/** Pure function: where a clip sits at time t. p=0 is fully hidden, p=1 fully shown. */
export function animAt(c: Clip, t: number, W: number, H: number, w: number, h: number): AnimState {
  const s: AnimState = { dx: 0, dy: 0, scale: 1, alpha: 1 }
  const apply = (kind: AnimKind, p: number) => {
    const e = easeOut(p)
    switch (kind) {
      case 'fade': s.alpha *= e; break
      case 'slide-left': s.dx -= (1 - e) * (c.x + w / 2); break
      case 'slide-right': s.dx += (1 - e) * (W - c.x + w / 2); break
      case 'slide-up': s.dy += (1 - e) * (H - c.y + h / 2); break
      case 'slide-down': s.dy -= (1 - e) * (c.y + h / 2); break
      case 'zoom': s.scale *= 0.6 + 0.4 * e; s.alpha *= e; break
      case 'pop': s.scale *= Math.max(0.01, backOut(p)); s.alpha *= clamp01(p * 3); break
    }
  }
  if (c.animIn !== 'none' && c.animInMs > 0) {
    const p = (t - c.start) / c.animInMs
    if (p < 1) apply(c.animIn, clamp01(p))
  }
  if (c.animOut !== 'none' && c.animOutMs > 0) {
    const p = (c.end - t) / c.animOutMs
    if (p < 1) apply(c.animOut, clamp01(p))
  }
  return s
}

const PRESETS: Record<FilterKind, string> = {
  none: '',
  mono: 'grayscale(1)',
  sepia: 'sepia(0.85)',
  vivid: 'saturate(1.6) contrast(1.08)',
  warm: 'sepia(0.25) saturate(1.3) hue-rotate(-8deg)',
  cool: 'saturate(1.1) hue-rotate(14deg) brightness(1.04)',
  faded: 'contrast(0.85) brightness(1.1) saturate(0.7)',
  invert: 'invert(1)',
}

export function cssFilter(c: Clip) {
  const parts = [PRESETS[c.filter]]
  if (c.brightness !== 1) parts.push(`brightness(${c.brightness})`)
  if (c.contrast !== 1) parts.push(`contrast(${c.contrast})`)
  if (c.saturation !== 1) parts.push(`saturate(${c.saturation})`)
  if (c.blur > 0) parts.push(`blur(${c.blur}px)`)
  return parts.filter(Boolean).join(' ') || 'none'
}

export const FILTER_LIST = Object.keys(PRESETS) as FilterKind[]
