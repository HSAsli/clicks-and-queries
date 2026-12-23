import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import React from 'react'

import { ArchiveArticle } from '@/components/articles/ArchiveArticle'
import { DraftBanner, MeasurementArticle } from '@/components/articles/MeasurementArticle'
import { SiteMasthead } from '@/components/site/SiteChrome'
import { getPostBySlug, getSiteSettings } from '@/lib/data'

export const dynamic = 'force-dynamic'

type Args = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const draft = await draftMode()
  const post = await getPostBySlug(slug, draft.isEnabled)

  if (!post) {
    return {
      title: 'Page not found · Clicks & Queries',
    }
  }

  return {
    title: post.seo?.title || post.title,
    description: post.seo?.description || post.excerpt || undefined,
  }
}

export default async function PostPage({ params }: Args) {
  const { slug } = await params
  const draft = await draftMode()
  const [post, settings] = await Promise.all([
    getPostBySlug(slug, draft.isEnabled),
    getSiteSettings(),
  ])

  if (!post) {
    notFound()
  }

  const masthead = (
    <div className="oi-home">
      <SiteMasthead settings={settings} />
    </div>
  )

  if (post.styleVariant === 'measurement') {
    return (
      <>
        {masthead}
        <MeasurementArticle post={post} isPreview={draft.isEnabled} />
      </>
    )
  }

  if (post.styleVariant === 'archive') {
    return (
      <>
        {masthead}
        <ArchiveArticle post={post} isPreview={draft.isEnabled} />
      </>
    )
  }

  // The content-decay variant is added in the next migration stage.
  return (
    <>
      {masthead}
      {draft.isEnabled ? <DraftBanner /> : null}
      <div className="oi-variant-measurement">
        <main className="page">
          <header>
            {post.eyebrow ? <p className="eyebrow">{post.eyebrow}</p> : null}
            <h1>{post.title}</h1>
            {post.excerpt ? <p className="dek">{post.excerpt}</p> : null}
          </header>
          <p className="callout callout-warn" role="note">
            This article uses the “{post.styleVariant}” layout, which has not been migrated yet.
          </p>
        </main>
      </div>
    </>
  )
}
