import React from 'react'

import type { SiteSettingsView } from '@/lib/site-defaults'

type CurrentPage = 'home' | 'about' | 'subscribe'

/**
 * Shared Orange Ink masthead and navigation. Used by the homepage, About,
 * Subscribe and post pages.
 */
export function SiteMasthead({
  settings,
  current = null,
}: {
  settings: SiteSettingsView
  current?: CurrentPage | null
}) {
  const link = (key: CurrentPage, label: string, href: string) => (
    <a href={href} aria-current={current === key ? 'page' : undefined}>
      {label}
    </a>
  )

  return (
    <header className="masthead frame">
      <div className="brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/clicks-and-queries-mark.svg" width={44} height={44} alt="" />
        <div>
          <p className="brand-name">{settings.brand.brandName}</p>
          <p className="tagline">{settings.brand.tagline}</p>
        </div>
      </div>
      <nav className="navigation" aria-label="Main navigation">
        {link('home', 'Home', '/')}
        {link('about', 'About', '/about/')}
        {link('subscribe', 'Subscribe', '/subscribe/')}
      </nav>
    </header>
  )
}

export function SiteChrome({
  settings,
  current,
  children,
}: {
  settings: SiteSettingsView
  current: CurrentPage
  children: React.ReactNode
}) {
  return (
    <div className="oi-home">
      <SiteMasthead settings={settings} current={current} />
      <main className="frame">{children}</main>
    </div>
  )
}
