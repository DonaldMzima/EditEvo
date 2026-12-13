import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'

const config = [...next, ...ts, {
    // original landing pages are kept exactly as designed
    ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'src/pages/index.tsx', 'src/pages/about.tsx', 'src/components/Home.tsx'],
  }]
export default config
