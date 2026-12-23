import React from 'react'

import type { Post } from '@/payload-types'

import { ArticleRichText } from '../rich-text/ArticleRichText'
import { DraftBanner } from './MeasurementArticle'

/**
 * Preserves the supplied Article 2 chrome: no masthead, no byline,
 * 640px column, italic dek and the Orange Ink v2 component styles.
 */
export function ArchiveArticle({
  post,
  isPreview = false,
}: {
  post: Post
  isPreview?: boolean
}) {
  const author = post.author && typeof post.author === 'object' ? post.author : null

  return (
    <>
      {isPreview ? <DraftBanner /> : null}
      <div className="oi-variant-archive">
        <main className="page">
          <header>
            {post.eyebrow ? <p className="eyebrow">{post.eyebrow}</p> : null}
            <h1>{post.title}</h1>
            {post.excerpt ? (
              <p className="dek">
                <em>{post.excerpt}</em>
              </p>
            ) : null}
            {author ? (
              <p className="byline">
                By <a href={author.url || '/about/'}>{author.name}</a>
              </p>
            ) : null}
          </header>

          <ArticleRichText data={post.content} className="oi-archive-content" />
        </main>
      </div>
    </>
  )
}
