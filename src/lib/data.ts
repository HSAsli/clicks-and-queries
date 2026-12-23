import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { Post } from '@/payload-types'

import { siteDefaults, type SiteSettingsView } from './site-defaults'

async function payloadClient() {
  return getPayload({ config })
}

function definedOnly<T extends Record<string, any> | null | undefined>(value: T): Partial<NonNullable<T>> {
  if (!value) return {}
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== null && entry !== undefined),
  ) as Partial<NonNullable<T>>
}

/** Published posts for the homepage, in the editor-controlled homepage order. */
export const getPublishedPosts = cache(async (): Promise<Post[]> => {
  const payload = await payloadClient()

  const result = await payload.find({
    collection: 'posts',
    where: {
      _status: {
        equals: 'published',
      },
    },
    sort: ['order', 'createdAt'],
    depth: 2,
    limit: 100,
    pagination: false,
    overrideAccess: false,
  })

  return result.docs as Post[]
})

/**
 * Public requests use overrideAccess: false and therefore only ever receive
 * published documents. Draft preview is only possible when the encrypted
 * Next.js draft-mode cookie is active (set by /next/preview/ after checking
 * PREVIEW_SECRET).
 */
export const getPostBySlug = cache(
  async (slug: string, draft = false): Promise<Post | null> => {
    const payload = await payloadClient()

    const result = await payload.find({
      collection: 'posts',
      where: draft
        ? { slug: { equals: slug } }
        : {
            and: [
              { slug: { equals: slug } },
              { _status: { equals: 'published' } },
            ],
          },
      draft,
      overrideAccess: draft,
      depth: 2,
      limit: 1,
      pagination: false,
    })

    return (result.docs[0] as Post | undefined) ?? null
  },
)

/** Public site copy with source defaults for any field not yet saved in Payload. */
export const getSiteSettings = cache(async (): Promise<SiteSettingsView> => {
  const payload = await payloadClient()

  let raw: any = null
  try {
    raw = await payload.findGlobal({
      slug: 'site-settings',
      depth: 0,
      overrideAccess: false,
    })
  } catch {
    raw = null
  }

  return {
    brand: {
      ...siteDefaults.brand,
      ...definedOnly(raw?.brand),
    },
    about: {
      ...siteDefaults.about,
      ...definedOnly(raw?.about),
    },
    subscribe: {
      ...siteDefaults.subscribe,
      ...definedOnly(raw?.subscribe),
      form: {
        ...siteDefaults.subscribe.form,
        ...definedOnly(raw?.subscribe?.form),
      },
    },
  }
})
