# EditEvo

A video editor that runs entirely in the browser. Footage never leaves the device: you trim, layer text and motion, grade, mix audio and export, all client-side.

## What it does

- **Timeline**: move, trim (both edges) and split clips; snapping to the playhead and clip edges; zoom with the slider or Ctrl/⌘ + scroll; video filmstrips and audio waveforms.
- **Canvas**: drag, scale and rotate on the canvas; double-click text to type. Landscape 16:9, Story 9:16, Square 1:1 and Portrait 4:5 formats.
- **Text**: eight styles (headline, caption, lower third and more) with font, weight, colour, alignment, background box and shadow.
- **Look**: eight filter presets plus brightness, contrast, saturation and blur.
- **Motion**: fade, zoom, pop and four slide directions, for entrance and exit, scrub-accurate.
- **Sound**: per-clip volume up to 200%, for video and audio clips.
- **Undo/redo**, duplicate, layer order, keyboard shortcuts (see the inspector when nothing is selected).
- **Autosave**: the project and its media are kept in the browser (IndexedDB) and restored on reload.
- **Export**: MP4 (H.264/AAC where the browser supports it) or WebM, full or reduced resolution, with correct duration metadata.

## Stack

Next.js 16 (pages router), React 19, fabric.js 7, MobX, Tailwind CSS, Clerk (optional), TypeScript.

```
src/editor/        state and rendering, no React
  store.ts         MobX store: clips, history, import, persistence
  engine.ts        fabric canvas sync, media playback, audio graph, export
  anim.ts          pure animation and filter maths
  media.ts         file validation, metadata, thumbnails, waveforms
  persist.ts       IndexedDB
src/components/editor/   UI (top bar, panels, stage, inspector, timeline, export)
src/proxy.ts       Clerk route protection for /editor
```

The canvas always renders at the project's full resolution and is scaled with CSS for display, so the preview and the export are the same pixels.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run lint && npm run typecheck
```

### Accounts (optional)

Set these to require sign-in for `/editor`:

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
```

Without them the editor is open and the sign-in pages say accounts aren't set up. The editor has no server-side data either way.

## Security notes

- `npm audit --omit=dev` reports 0 vulnerabilities (Next 16, Clerk 7 and fabric 7 replace versions with known advisories, including the Next.js middleware auth bypass).
- Uploads are allowed by MIME type only (video, image and audio) and capped at 1 GB; nothing is uploaded to a server.
- No third-party runtime scripts: the old ffmpeg.wasm load from unpkg and remote background images are gone.
- Response headers deny framing and sniffing, set HSTS, a strict referrer policy and a permissions policy.

## Known limits

- Export records the timeline in real time, so it takes as long as the video and the tab must stay visible. On slow machines use **Smaller file, faster**.
- Firefox records WebM only. Canvas filters (`ctx.filter`) aren't supported in Safari, so filter looks don't show there.
- Media saved for the next visit is limited by the browser's storage quota.
