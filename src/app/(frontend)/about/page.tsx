import type { Metadata } from 'next'
import React from 'react'

import { BasicRichText } from '@/components/rich-text/BasicRichText'
import { SiteChrome } from '@/components/site/SiteChrome'
import { getSiteSettings } from '@/lib/data'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings()

  return {
    title: `About · ${settings.brand.brandName}`,
    description: settings.brand.description,
    robots: { index: true, follow: true },
  }
}

export default async function AboutPage() {
  const settings = await getSiteSettings()

  return (
    <SiteChrome settings={settings} current="about">
      <section id="about" aria-labelledby="about-heading">
        <h1 id="about-heading">{settings.about.heading}</h1>
        <div className="article-card">
          <p className="article-topic">{settings.about.eyebrow}</p>
          <div className="article-body page-copy">
            <BasicRichText data={settings.about.content} />
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
