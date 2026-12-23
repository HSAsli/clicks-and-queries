import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { ArchiveArticle } from '@/components/articles/ArchiveArticle'
import { MeasurementArticle } from '@/components/articles/MeasurementArticle'
import { SiteMasthead } from '@/components/site/SiteChrome'
import { getPostBySlug, getPublishedPosts, getSiteSettings } from '@/lib/data'

type Args = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const posts = await getPublishedPosts()
  return posts.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const post = await getPostBySlug((await params).slug)
  return post ? { title: post.seo?.title || post.title, description: post.seo?.description || post.excerpt || undefined } : { title: 'Page not found' }
}

export default async function PostPage({ params }: Args) {
  const [post, settings] = await Promise.all([getPostBySlug((await params).slug), getSiteSettings()])
  if (!post) notFound()
  return <>
    <div className="oi-home"><SiteMasthead settings={settings} /></div>
    {post.styleVariant === 'measurement' ? <MeasurementArticle post={post} /> : post.styleVariant === 'archive' ? <ArchiveArticle post={post} /> :
      <div className="oi-variant-measurement"><main className="page"><header>
        {post.eyebrow ? <p className="eyebrow">{post.eyebrow}</p> : null}<h1>{post.title}</h1>{post.excerpt ? <p className="dek">{post.excerpt}</p> : null}
      </header><p className="callout callout-warn" role="note">This article uses the &quot;{post.styleVariant}&quot; layout, which has not been migrated yet.</p></main></div>}
  </>
}
