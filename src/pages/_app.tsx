import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import Head from 'next/head'
import { authEnabled } from '@/lib/auth'
import { ClerkProvider } from '@clerk/nextjs'
import { GeistSans } from 'geist/font/sans'


// The original landing and about pages render exactly as they were designed, without the editor's font.
const ORIGINAL_PAGES = ['/', '/about']

export default function App({ Component, pageProps, router }: AppProps) {
  const page = ORIGINAL_PAGES.includes(router.pathname) ? <Component {...pageProps} /> : (
    <div className={`${GeistSans.variable} font-geist text-fg`}>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>EditEvo — edit video in your browser</title>
      </Head>
      <Component {...pageProps} />
    </div>
  )
  return authEnabled ? (
    <ClerkProvider {...pageProps} appearance={{ variables: { colorPrimary: 'hsl(231 71% 59%)' } }}>
      {page}
    </ClerkProvider>
  ) : page
}
