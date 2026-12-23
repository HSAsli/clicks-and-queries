import { plainParagraphs, type LexicalState } from './lexical'

export type SiteSettingsView = {
  brand: {
    brandName: string
    tagline: string
    homeHeading: string
    description: string
  }
  about: {
    heading: string
    eyebrow: string
    content: LexicalState
  }
  subscribe: {
    heading: string
    eyebrow: string
    content: LexicalState
    form: {
      label: string
      inputPlaceholder: string
      buttonLabel: string
      note: string
    }
  }
}

/**
 * Copy extracted from Desktop/analytics/clicks-and-queries-updated.html.
 * Used as the fallback until Site Settings are edited in Payload.
 */
export const siteDefaults: SiteSettingsView = {
  brand: {
    brandName: 'Clicks & Queries',
    tagline: 'Web analytics, SEO, and marketing data engineering',
    homeHeading: 'Articles',
    description: 'Practical articles on web analytics, SEO, and marketing data engineering.',
  },
  about: {
    heading: 'About',
    eyebrow: 'Clicks & Queries',
    content: plainParagraphs([
      'Clicks & Queries is an independent publication about web analytics, SEO, and marketing data engineering.',
      'The guides help you move from a business question to data you can use. You’ll find practical explanations, worked examples, SQL queries, and templates covering measurement plans, search data, and analytics pipelines.',
      'Some examples use sample data. When they do, the guides make that clear so you can understand the method and adapt it to your own work.',
      'Whether you work in marketing, analytics, or data engineering, the goal is to help you ask better questions and make more reliable decisions.',
    ]),
  },
  subscribe: {
    heading: 'Subscribe',
    eyebrow: 'Stay in the loop',
    content: plainParagraphs([
      'Get updates about new guides on web analytics, SEO, and marketing data engineering.',
    ]),
    form: {
      label: 'Email address',
      inputPlaceholder: 'you@example.com',
      buttonLabel: 'Subscribe',
      note: 'Email subscriptions are coming soon.',
    },
  },
}
