import type { Metadata } from 'next'
import {
  Bricolage_Grotesque,
  IBM_Plex_Mono,
  Instrument_Sans,
} from 'next/font/google'
import React from 'react'

import '@/styles/archive.css'
import '@/styles/blocks.css'
import '@/styles/home.css'
import '@/styles/measurement.css'
import { siteDefaults } from '@/lib/site-defaults'

import './globals.css'

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-instrument-sans',
  display: 'swap',
})

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
})

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-bricolage-grotesque',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Clicks & Queries',
  description: siteDefaults.brand.description,
}

export default function FrontendLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-GB"
      className={`${instrumentSans.variable} ${ibmPlexMono.variable} ${bricolageGrotesque.variable}`}
    >
      <body>{children}</body>
    </html>
  )
}
