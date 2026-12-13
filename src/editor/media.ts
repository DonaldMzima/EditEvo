import { uid, type Asset, type MediaType } from './types'

export const MAX_FILE_BYTES = 1024 * 1024 * 1024 // 1 GB
export const ACCEPT = 'video/mp4,video/webm,video/quicktime,image/png,image/jpeg,image/webp,image/gif,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/webm'
const ALLOWED = new Set(ACCEPT.split(','))

export function mediaTypeOf(file: File): MediaType | null {
  if (!ALLOWED.has(file.type)) return null
  return file.type.split('/')[0] as MediaType
}

const once = <T extends Event>(el: EventTarget, ok: string, ms = 15000) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timed out')), ms)
    el.addEventListener(ok, (e) => { clearTimeout(t); resolve(e as T) }, { once: true })
    el.addEventListener('error', () => { clearTimeout(t); reject(new Error('unreadable')) }, { once: true })
  })

function snapshot(src: CanvasImageSource, w: number, h: number) {
  const c = document.createElement('canvas')
  const scale = 160 / Math.max(w, h)
  c.width = Math.max(1, Math.round(w * scale))
  c.height = Math.max(1, Math.round(h * scale))
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.7)
}

async function waveform(blob: Blob, buckets = 200): Promise<number[] | undefined> {
  try {
    const ctx = new OfflineAudioContext(1, 1, 44100)
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
    const data = buf.getChannelData(0)
    const step = Math.max(1, Math.floor(data.length / buckets))
    const peaks: number[] = []
    for (let i = 0; i < buckets; i++) {
      let max = 0
      for (let j = i * step; j < (i + 1) * step && j < data.length; j += 16) max = Math.max(max, Math.abs(data[j]))
      peaks.push(max)
    }
    const top = Math.max(...peaks, 0.01)
    return peaks.map((p) => +(p / top).toFixed(3))
  } catch {
    return undefined
  }
}

/** Reads a file's metadata. Throws with a user-facing message if it can't be used. */
export async function probe(blob: Blob, type: MediaType, name: string, id = uid()): Promise<Asset> {
  const url = URL.createObjectURL(blob)
  const asset: Asset = { id, type, name, url, duration: 0, width: 0, height: 0 }
  try {
    if (type === 'image') {
      const img = new Image()
      img.src = url
      await once(img, 'load')
      Object.assign(asset, { width: img.naturalWidth, height: img.naturalHeight, thumb: snapshot(img, img.naturalWidth, img.naturalHeight) })
    } else {
      const el = document.createElement(type)
      el.preload = 'auto'
      el.muted = true
      el.src = url
      await once(el, 'loadedmetadata')
      asset.duration = Math.round(el.duration * 1000)
      if (!isFinite(asset.duration) || asset.duration <= 0) throw new Error('no duration')
      if (el instanceof HTMLVideoElement) {
        asset.width = el.videoWidth
        asset.height = el.videoHeight
        el.currentTime = Math.min(1, el.duration / 3)
        await once(el, 'seeked')
        asset.thumb = snapshot(el, el.videoWidth, el.videoHeight)
      } else {
        asset.peaks = await waveform(blob)
      }
      el.removeAttribute('src')
      el.load()
    }
    return asset
  } catch {
    URL.revokeObjectURL(url)
    throw new Error(`${name} couldn't be read. Try an MP4, WebM, PNG, JPG, MP3 or WAV file.`)
  }
}
