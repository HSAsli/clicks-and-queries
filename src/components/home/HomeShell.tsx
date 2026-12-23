'use client'

import React, { useEffect, useState } from 'react'

import type { SiteSettingsView } from '@/lib/site-defaults'

export type HomePost = {
  id: number
  slug: string
  topic: string
  cardTitle: string
  cardDescription: string
  cardAriaLabel?: string
}

type PageKey = 'home' | 'about' | 'subscribe'

const PAGE_KEYS: PageKey[] = ['home', 'about', 'subscribe']

type Props = {
  settings: SiteSettingsView
  posts: HomePost[]
  aboutContent: React.ReactNode
  subscribeContent: React.ReactNode
}

/**
 * Reproduces the supplied single-page hash navigation (#home, #about,
 * #subscribe) without turning the panels into separate routes yet.
 */
export function HomeShell({ settings, posts, aboutContent, subscribeContent }: Props) {
  const [page, setPage] = useState<PageKey>('home')

  useEffect(() => {
    const applyHash = () => {
      const requested = window.location.hash.slice(1)
      const next = (PAGE_KEYS as string[]).includes(requested)
        ? (requested as PageKey)
        : 'home'

      setPage(next)
      document.title =
        next === 'home'
          ? settings.brand.brandName
          : `${next.charAt(0).toUpperCase() + next.slice(1)} · ${settings.brand.brandName}`
    }

    applyHash()
    window.addEventListener('hashchange', applyHash)
    return () => window.removeEventListener('hashchange', applyHash)
  }, [settings.brand.brandName])

  const navLink = (key: PageKey, label: string) => (
    <a
      href={`#${key}`}
      data-page-link={key}
      aria-current={page === key ? 'page' : undefined}
    >
      {label}
    </a>
  )

  return (
    <div className="oi-home">
      <header className="masthead frame">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/clicks-and-queries-mark.svg"
            width={44}
            height={44}
            alt=""
          />
          <div>
            <p className="brand-name">{settings.brand.brandName}</p>
            <p className="tagline">{settings.brand.tagline}</p>
          </div>
        </div>
        <nav className="navigation" aria-label="Main navigation">
          {navLink('home', 'Home')}
          {navLink('about', 'About')}
          {navLink('subscribe', 'Subscribe')}
        </nav>
      </header>

      <main className="frame">
        <section id="home" data-page aria-labelledby="home-heading" hidden={page !== 'home'}>
          <h1 id="home-heading">{settings.brand.homeHeading}</h1>
          <div className="article-list">
            {posts.length === 0 ? (
              <p className="empty-note">No articles have been published yet.</p>
            ) : (
              posts.map((post) => {
                const titleId = `${post.slug}-title`
                return (
                  <article className="article-card" aria-labelledby={titleId} key={post.id}>
                    <p className="article-topic">{post.topic}</p>
                    <div className="article-body">
                      <h2 id={titleId}>{post.cardTitle}</h2>
                      <p className="article-description">{post.cardDescription}</p>
                      <a
                        className="read-more"
                        href={`/${post.slug}/`}
                        aria-label={post.cardAriaLabel || undefined}
                      >
                        Read more
                      </a>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </section>

        <section id="about" data-page aria-labelledby="about-heading" hidden={page !== 'about'}>
          <h1 id="about-heading">{settings.about.heading}</h1>
          <div className="article-card">
            <p className="article-topic">{settings.about.eyebrow}</p>
            <div className="article-body page-copy">{aboutContent}</div>
          </div>
        </section>

        <section
          id="subscribe"
          data-page
          aria-labelledby="subscribe-heading"
          hidden={page !== 'subscribe'}
        >
          <h1 id="subscribe-heading">{settings.subscribe.heading}</h1>
          <div className="article-card">
            <p className="article-topic">{settings.subscribe.eyebrow}</p>
            <div className="article-body page-copy">
              {subscribeContent}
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
      </main>
    </div>
  )
}
