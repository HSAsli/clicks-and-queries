import React from 'react'

export default function NotFound() {
  return (
    <main className="oi-not-found">
      <div className="oi-not-found-frame">
        <p className="eyebrow">404 · Page not found</p>
        <h1>That page could not be found</h1>
        <p>The address may be wrong, or the article may not be published yet.</p>
        <a className="btn" href="/">
          Back to Clicks &amp; Queries
        </a>
      </div>
    </main>
  )
}
