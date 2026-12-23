import React from 'react'

import type { Author, Post } from '@/payload-types'
import { formatLongDate } from '@/lib/format'

import { ArticleRichText } from '../rich-text/ArticleRichText'

export function DraftBanner() {
  return (
    <div className="oi-draft-banner" role="status">
      <span>Draft preview — this post is not public.</span>
      <a href="/next/exit-preview/">Exit preview</a>
    </div>
  )
}

/**
 * Preserves the supplied article 1 header and page structure:
 * no site masthead, 640px column, optional byline with updated date.
 */
export function MeasurementArticle({
  post,
  isPreview = false,
}: {
  post: Post
  isPreview?: boolean
}) {
  const author =
    post.author && typeof post.author === 'object' ? (post.author as Author) : null
  const updatedLabel = formatLongDate(post.contentUpdatedAt)
  const updatedDateTime = post.contentUpdatedAt
    ? post.contentUpdatedAt.slice(0, 10)
    : undefined
  const showByline = Boolean(author || updatedLabel)

  return (
    <>
      {isPreview ? <DraftBanner /> : null}
      <div className="oi-variant-measurement">
        <main className="page">
          <header>
            {post.eyebrow ? <p className="eyebrow">{post.eyebrow}</p> : null}
            <h1>{post.title}</h1>
            {post.excerpt ? <p className="dek">{post.excerpt}</p> : null}
            {showByline ? (
              <p className="byline">
                {author ? (
                  <>
                    By <a href={author.url || '/about/'}>{author.name}</a>
                    {author.role ? `, ${author.role}` : ''}
                  </>
                ) : null}
                {author && updatedLabel ? ' · ' : null}
                {updatedLabel ? (
                  <>
                    Updated <time dateTime={updatedDateTime}>{updatedLabel}</time>
                  </>
                ) : null}
              </p>
            ) : null}
          </header>

          <ArticleRichText data={post.content} className="oi-measurement-content" />
        </main>
      </div>
    </>
  )
}
