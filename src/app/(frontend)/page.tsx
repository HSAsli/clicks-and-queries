import React from 'react'

import { SiteChrome } from '@/components/site/SiteChrome'
import { getPublishedPosts, getSiteSettings } from '@/lib/data'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [posts, settings] = await Promise.all([getPublishedPosts(), getSiteSettings()])

  return (
    <SiteChrome settings={settings} current="home">
      <section id="home" aria-labelledby="home-heading">
        <h1 id="home-heading">{settings.brand.homeHeading}</h1>
        <div className="article-list">
          {posts.length === 0 ? (
            <p className="empty-note">No articles have been published yet.</p>
          ) : (
            posts.map((post) => {
              const topic =
                post.category && typeof post.category === 'object' ? post.category.name : ''
              const titleId = `${post.slug}-title`

              return (
                <article className="article-card" aria-labelledby={titleId} key={post.id}>
                  <p className="article-topic">{topic}</p>
                  <div className="article-body">
                    <h2 id={titleId}>{post.card?.title || post.title}</h2>
                    <p className="article-description">
                      {post.card?.description || post.excerpt || ''}
                    </p>
                    <a
                      className="read-more"
                      href={`/${post.slug}/`}
                      aria-label={post.card?.ariaLabel || undefined}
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
    </SiteChrome>
  )
}
