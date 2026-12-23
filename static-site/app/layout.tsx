import type { Metadata } from 'next'
import localFont from 'next/font/local'
import React from 'react'

import '@/styles/archive.css'
import '@/styles/blocks.css'
import '@/styles/home.css'
import '@/styles/measurement.css'
import { siteDefaults } from '@/lib/site-defaults'
import '../../src/app/(frontend)/globals.css'

const instrumentSans = localFont({
  src: [
    { path: '../fonts/InstrumentSans-Regular.ttf', weight: '400', style: 'normal' },
    { path: '../fonts/InstrumentSans-Bold.ttf', weight: '700', style: 'normal' },
    { path: '../fonts/InstrumentSans-Italic.ttf', weight: '400', style: 'italic' },
    { path: '../fonts/InstrumentSans-BoldItalic.ttf', weight: '700', style: 'italic' },
  ],
  variable: '--font-instrument-sans', display: 'swap',
})
const ibmPlexMono = localFont({
  src: [
    { path: '../fonts/IBMPlexMono-Regular.ttf', weight: '400' },
    { path: '../fonts/IBMPlexMono-Bold.ttf', weight: '700' },
  ],
  variable: '--font-ibm-plex-mono', display: 'swap',
})
const bricolageGrotesque = localFont({
  src: '../fonts/BricolageGrotesque-Bold.ttf', weight: '700',
  variable: '--font-bricolage-grotesque', display: 'swap',
})

export const metadata: Metadata = { title: 'Clicks & Queries', description: siteDefaults.brand.description }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en-GB" className={`${instrumentSans.variable} ${ibmPlexMono.variable} ${bricolageGrotesque.variable}`}><body>{children}</body></html>
}
