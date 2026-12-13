import type { Config } from 'tailwindcss'

// EditEvo's original palette: white + slate surfaces, brand indigo hsla(231,71%,59%),
// #00a0f5 selection blue, slate-600 timeline bars and a red-400 playhead.
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#0F172A', 900: '#FFFFFF', 800: '#FFFFFF', 700: '#F1F5F9', 600: '#E2E8F0', 500: '#CBD5E1', 400: '#94A3B8' },
        fg: { DEFAULT: '#0F172A', muted: '#475569', faint: '#64748B' },
        tally: { DEFAULT: 'hsl(231 71% 59%)', deep: 'hsl(231 60% 50%)' },
        brand: { blue: '#00A0F5', deep: '#0063D8' },
        track: { video: '#475569', image: '#475569', text: '#475569', audio: '#475569' },
        playhead: '#F87171',
        danger: '#EF4444',
      },
      fontFamily: { geist: ['var(--font-geist-sans)', 'system-ui', 'sans-serif'] },
      fontSize: { '2xs': ['0.6875rem', '1rem'] },
      boxShadow: { pop: '0 2px 15px -3px rgba(15,23,42,.08), 0 10px 30px -4px rgba(15,23,42,.12)' },
    },
  },
  plugins: [],
}
export default config
