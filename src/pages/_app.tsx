import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import Head from 'next/head'
import { authEnabled } from '@/lib/auth'
import { ClerkProvider } from '@clerk/nextjs'
import { GeistSans } from 'geist/font/sans'


export default function App({ Component, pageProps }: AppProps) {
  const page = (
    <div className={`${GeistSans.variable} font-sans`}>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>EditEvo — edit video in your browser</title>
      </Head>
      <Component {...pageProps} />
    </div>
  )
  return authEnabled ? (
    <ClerkProvider {...pageProps} appearance={{ variables: { colorPrimary: '#FFB547', colorBackground: '#161E2E', colorForeground: '#E7EAF2', colorInput: '#0F1522', colorInputForeground: '#E7EAF2', colorPrimaryForeground: '#0B101A' } }}>
      {page}
    </ClerkProvider>
  ) : page
}
