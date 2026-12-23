import type { SiteSettingsView } from '../../lib/site-defaults'

import { elementChildren, lexicalDocFromParagraphs, normalizeSpace, parseDoc, tagOf, type HTMLElement } from './shared'

export type HomeCard = {
  path: string
  topic: string
  title: string
  description: string
  href: string
  ariaLabel: string
}

export type ParsedHomepage = {
  settings: SiteSettingsView
  cards: Record<string, HomeCard>
}

function textOf(root: HTMLElement, selector: string): string {
  return normalizeSpace(root.querySelector(selector)?.textContent || '')
}

function directParagraphs(container: HTMLElement): HTMLElement[] {
  return elementChildren(container).filter((child) => tagOf(child) === 'p')
}

export function parseHomepage(html: string): ParsedHomepage {
  const root = parseDoc(html)

  const brandName = textOf(root, '.brand-name')
  const tagline = textOf(root, '.tagline')
  const homeHeading = normalizeSpace(root.querySelector('#home-heading')?.textContent || '')
  const description = root.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || ''

  const aboutPanel = root.querySelector('#about')
  const subscribePanel = root.querySelector('#subscribe')
  if (!aboutPanel || !subscribePanel) throw new Error('Homepage About or Subscribe panel not found')

  const aboutHeading = normalizeSpace(aboutPanel.querySelector('h1')?.textContent || '')
  const aboutEyebrow = normalizeSpace(aboutPanel.querySelector('.article-topic')?.textContent || '')
  const aboutCopy = aboutPanel.querySelector('.page-copy')
  if (!aboutCopy) throw new Error('About copy not found')

  const subscribeHeading = normalizeSpace(subscribePanel.querySelector('h1')?.textContent || '')
  const subscribeEyebrow = normalizeSpace(subscribePanel.querySelector('.article-topic')?.textContent || '')
  const subscribeCopy = subscribePanel.querySelector('.page-copy')
  const form = subscribePanel.querySelector('form.subscribe-form')
  if (!subscribeCopy || !form) throw new Error('Subscribe copy or form not found')

  const formLabel = normalizeSpace(form.querySelector('label')?.textContent || '')
  const formPlaceholder = form.querySelector('input')?.getAttribute('placeholder') || ''
  const formButton = normalizeSpace(form.querySelector('button')?.textContent || '')
  const formNote = normalizeSpace(form.querySelector('.form-note')?.textContent || '')

  const cards: Record<string, HomeCard> = {}
  for (const card of root.querySelectorAll('.article-card')) {
    const link = card.querySelector('a.read-more')
    if (!link) continue
    const href = link.getAttribute('href') || ''
    let path = ''
    try {
      path = new URL(href).pathname
    } catch {
      path = href
    }
    cards[path] = {
      path,
      topic: normalizeSpace(card.querySelector('.article-topic')?.textContent || ''),
      title: normalizeSpace(card.querySelector('h2')?.textContent || ''),
      description: normalizeSpace(card.querySelector('.article-description')?.textContent || ''),
      href,
      ariaLabel: link.getAttribute('aria-label') || '',
    }
  }

  const settings: SiteSettingsView = {
    brand: { brandName, tagline, homeHeading, description },
    about: {
      heading: aboutHeading,
      eyebrow: aboutEyebrow,
      content: lexicalDocFromParagraphs(directParagraphs(aboutCopy)),
    },
    subscribe: {
      heading: subscribeHeading,
      eyebrow: subscribeEyebrow,
      content: lexicalDocFromParagraphs(directParagraphs(subscribeCopy)),
      form: {
        label: formLabel,
        inputPlaceholder: formPlaceholder,
        buttonLabel: formButton,
        note: formNote,
      },
    },
  }

  return { settings, cards }
}
