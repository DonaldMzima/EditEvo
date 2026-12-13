export type MediaType = 'video' | 'image' | 'audio'
export type ClipType = MediaType | 'text'

export type AnimKind = 'none' | 'fade' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down' | 'zoom' | 'pop'
export type FilterKind = 'none' | 'mono' | 'sepia' | 'vivid' | 'warm' | 'cool' | 'faded' | 'invert'
export type Align = 'left' | 'center' | 'right'

export interface Asset {
  id: string
  type: MediaType
  name: string
  url: string // object URL, never persisted
  duration: number // ms (0 for images)
  width: number
  height: number
  thumb?: string // small data URL
  peaks?: number[] // audio waveform, 0..1
}

export interface Clip {
  id: string
  type: ClipType
  name: string
  assetId?: string
  /** timeline position (ms) */
  start: number
  end: number
  /** media in-point (ms into the source) */
  offset: number
  /** centre position and size in project pixels */
  x: number
  y: number
  w: number
  h: number
  rotation: number
  opacity: number
  volume: number
  filter: FilterKind
  brightness: number
  contrast: number
  saturation: number
  blur: number
  text: string
  font: string
  fontSize: number
  fontWeight: number
  italic: boolean
  color: string
  bg: string
  shadow: boolean
  align: Align
  animIn: AnimKind
  animOut: AnimKind
  animInMs: number
  animOutMs: number
}

export interface Project {
  name: string
  width: number
  height: number
  background: string
}

export const FORMATS = [
  { id: '16:9', label: 'Landscape', width: 1920, height: 1080 },
  { id: '9:16', label: 'Story', width: 1080, height: 1920 },
  { id: '1:1', label: 'Square', width: 1080, height: 1080 },
  { id: '4:5', label: 'Portrait', width: 1080, height: 1350 },
] as const

export const FONTS = ['Geist', 'Georgia', 'Impact', 'Arial Black', 'Trebuchet MS', 'Courier New', 'Times New Roman', 'Verdana']

export const MIN_CLIP_MS = 100

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 14)

export function baseClip(p: Partial<Clip> & Pick<Clip, 'type' | 'name'>): Clip {
  return {
    id: uid(), start: 0, end: 5000, offset: 0,
    x: 0, y: 0, w: 100, h: 100, rotation: 0, opacity: 1, volume: 1,
    filter: 'none', brightness: 1, contrast: 1, saturation: 1, blur: 0,
    text: '', font: 'Geist', fontSize: 96, fontWeight: 700, italic: false,
    color: '#ffffff', bg: '', shadow: false, align: 'center',
    animIn: 'none', animOut: 'none', animInMs: 600, animOutMs: 600,
    ...p,
  }
}

export const isVisual = (c: Clip) => c.type !== 'audio'
export const hasSound = (c: Clip) => c.type === 'audio' || c.type === 'video'
export const hasSource = (c: Clip) => c.type === 'audio' || c.type === 'video'

export function formatTime(ms: number, frames = true) {
  const t = Math.max(0, ms) / 1000
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  const base = `${m}:${String(s).padStart(2, '0')}`
  return frames ? `${base}.${String(Math.floor((t % 1) * 100)).padStart(2, '0')}` : base
}
