import type { Metadata } from 'next'
import React from 'react'

import { BasicRichText } from '@/components/rich-text/BasicRichText'
import { SiteChrome } from '@/components/site/SiteChrome'
import { getSiteSettings } from '@/lib/data'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings()

  return {
    title: `Subscribe · ${settings.brand.brandName}`,
    description: settings.brand.description,
    robots: { index: true, follow: true },
  }
}

export default async function SubscribePage() {
  const settings = await getSiteSettings()

  return (
    <SiteChrome settings={settings} current="subscribe">
      <section id="subscribe" aria-labelledby="subscribe-heading">
        <h1 id="subscribe-heading">{settings.subscribe.heading}</h1>
        <div className="article-card">
          <p className="article-topic">{settings.subscribe.eyebrow}</p>
          <div className="article-body page-copy">
            <BasicRichText data={settings.subscribe.content} />
            <form className="subscribe-form">
              <label htmlFor="subscriber-email">{settings.subscribe.form.label}</label>
              <input
                id="subscriber-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder={settings.subscribe.form.inputPlaceholder}
                disabled
                aria-describedby="subscribe-note"
              />
              <button type="submit" className="read-more" disabled>
                {settings.subscribe.form.buttonLabel}
              </button>
              <p className="form-note" id="subscribe-note">
                {settings.subscribe.form.note}
              </p>
            </form>
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}
