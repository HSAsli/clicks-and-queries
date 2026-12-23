'use client'

import React, { useId, useState } from 'react'

import { CopyButton } from './CopyButton'

export function PromptCard({
  title,
  badge = 'Prompt',
  text,
  collapsible = true,
}: {
  title: string
  badge?: string | null
  text: string
  collapsible?: boolean | null
}) {
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  const lineCount = text.trim().split(/\r?\n/).length

  return (
    <div className={open ? 'prompt-card is-open' : 'prompt-card'}>
      <div className="prompt-head">
        <div className="prompt-meta">
          <span className="prompt-badge">{badge || 'Prompt'}</span>
          <span className="prompt-title">{title}</span>
        </div>
        <CopyButton text={text} label="Copy prompt" className="copy-btn" />
      </div>
      <div className="prompt-body" id={bodyId}>
        <pre>
          <code>{text}</code>
        </pre>
      </div>
      {collapsible ? (
        <button
          type="button"
          className="prompt-toggle"
          aria-controls={bodyId}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Show less ↑' : `Show full prompt (${lineCount} lines) ↓`}
        </button>
      ) : null}
    </div>
  )
}
