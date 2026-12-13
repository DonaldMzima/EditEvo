import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#0B101A', 900: '#0F1522', 800: '#161E2E', 700: '#1C263A', 600: '#243049', 500: '#33405E', 400: '#4A587A' },
        fg: { DEFAULT: '#E7EAF2', muted: '#97A1B8', faint: '#65708A' },
        tally: { DEFAULT: '#FFB547', deep: '#E8961C' },
        track: { video: '#5B8DEF', image: '#34C3A6', text: '#FFB547', audio: '#A07CF0' },
        danger: '#FF6B6B',
      },
      fontFamily: { sans: ['var(--font-geist-sans)', 'system-ui', 'sans-serif'] },
      fontSize: { '2xs': ['0.6875rem', '1rem'] },
      boxShadow: { pop: '0 12px 40px -8px rgba(3,6,14,.7), 0 0 0 1px rgba(255,255,255,.06)' },
    },
  },
  plugins: [],
}
export default config
