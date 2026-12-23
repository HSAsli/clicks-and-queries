import config from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { sanitizeLegacyHtml } from '@/lib/sanitize'

import { BasicRichText } from '../rich-text/BasicRichText'

/* ------------------------------------------------------------------ */
/* Media resolution                                                     */
/* ------------------------------------------------------------------ */

/**
 * Payload builds upload URLs using the request origin and adds a trailing
 * slash when Next.js trailingSlash is enabled. Media file routes are served
 * without that slash (the server would otherwise issue a 308), so normalise
 * to a same-origin path without the trailing slash.
 */
function withCleanMediaUrl(media: any) {
  if (!media) return null
  if (!media.url) return media
  const raw = String(media.url)
  try {
    const parsed = new URL(raw, 'http://localhost')
    const pathname = parsed.pathname.replace(/\/+$/, '')
    return { ...media, url: `${pathname}${parsed.search}` }
  } catch {
    return { ...media, url: raw.replace(/\/+$/, '') }
  }
}

async function resolveMedia(value: any) {
  if (!value) return null
  if (typeof value === 'object' && value.url) return withCleanMediaUrl(value)

  const id =
    typeof value === 'number'
      ? value
      : typeof value === 'object' && typeof value.id === 'number'
        ? value.id
        : typeof value === 'object' && value.value
          ? typeof value.value === 'object'
            ? value.value.id
            : value.value
          : null

  if (!id) return null

  try {
    const payload = await getPayload({ config })
    const media = await payload.findByID({
      collection: 'media',
      id,
      depth: 0,
      overrideAccess: false,
    })
    return withCleanMediaUrl(media)
  } catch {
    return null
  }
}

/* ------------------------------------------------------------------ */
/* Anchors and lead paragraphs                                          */
/* ------------------------------------------------------------------ */

export function AnchorView({
  anchor,
  sectionStart = false,
}: {
  anchor: string
  sectionStart?: boolean | null
}) {
  return (
    <span
      id={anchor}
      className={sectionStart ? 'oi-anchor oi-anchor-section' : 'oi-anchor'}
      aria-hidden="true"
    />
  )
}

export function EyebrowView({ text }: { text: string }) {
  return <p className="eyebrow">{text}</p>
}

export function LeadView({ text }: { text: any }) {
  return (
    <div className="lede">
      <BasicRichText data={text} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Callouts                                                            */
/* ------------------------------------------------------------------ */

const CALLOUT_DEFAULTS: Record<string, string> = {
  tip: 'Tip',
  warning: 'Warning',
  note: 'Note',
  important: 'Important',
  example: 'Example',
  method: 'Data and method',
}

export function CalloutView({
  variant = 'note',
  label,
  body,
}: {
  variant?: string
  label?: string | null
  body: any
}) {
  const text = label?.trim() || CALLOUT_DEFAULTS[variant] || 'Note'

  if (variant === 'method') {
    return (
      <aside className="methods" aria-label={text}>
        <h2>{text}</h2>
        <BasicRichText data={body} />
      </aside>
    )
  }

  if (variant === 'example') {
    return (
      <div className="example">
        <span className="example-label">{text}</span>
        <BasicRichText data={body} />
      </div>
    )
  }

  const classSuffix =
    variant === 'tip' ? 'tip' : variant === 'note' ? 'note' : 'warn'

  return (
    <aside className={`callout callout-${classSuffix}`} role="note">
      <span className="callout-label">{text}</span>
      <BasicRichText data={body} />
    </aside>
  )
}

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

function parseInlineCell(text: string, keyPrefix: string): React.ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[\[[A-Za-z0-9]+\]\])/g
  const nodes: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  let index = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }

    const token = match[0]
    const key = `${keyPrefix}-${index}`
    index += 1

    if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="code">
          {token.slice(1, -1)}
        </code>,
      )
    } else {
      const value = token.slice(2, -2)
      const upper = value.toUpperCase()
      if (upper === 'KPI') {
        nodes.push(
          <span key={key} className="pill pill-kpi">
            KPI
          </span>,
        )
      } else if (upper === 'JOIN') {
        nodes.push(
          <span key={key} className="pill pill-join">
            Join
          </span>,
        )
      } else if (/^[A-Z]$/.test(value)) {
        nodes.push(
          <span key={key} className="col-letter">
            {value}
          </span>,
        )
      } else {
        nodes.push(token)
      }
    }

    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return nodes
}

function renderCell(text: string, keyPrefix: string): React.ReactNode {
  const lines = text.replace(/\r\n/g, '\n').split('\n')

  if (lines.length > 1 && /^\*\*[^*]+\*\*$/.test(lines[0].trim())) {
    const first = lines[0].trim().slice(2, -2)
    const rest = lines.slice(1).join('\n')
    return (
      <>
        <strong>{parseInlineCell(first, `${keyPrefix}-t`)}</strong>
        <span className="cell-note">{parseInlineCell(rest, `${keyPrefix}-n`)}</span>
      </>
    )
  }

  return lines.map((line, index) => (
    <React.Fragment key={`${keyPrefix}-${index}`}>
      {index > 0 ? <br /> : null}
      {parseInlineCell(line, `${keyPrefix}-${index}`)}
    </React.Fragment>
  ))
}

export function TableView({
  columns = [],
  rows = [],
  caption,
  ariaLabel,
  variant = 'standard',
  wrap = false,
}: {
  columns?: any[]
  rows?: any[]
  caption?: string | null
  ariaLabel?: string | null
  variant?: string | null
  wrap?: boolean | null
}) {
  const table = (
    <table
      className={variant === 'plain' ? undefined : 'tbl'}
      aria-label={ariaLabel || undefined}
    >
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th
              key={column.id ?? index}
              scope="col"
              className={column.align === 'right' ? 'num' : undefined}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={row.id ?? rowIndex}>
            {columns.map((column, colIndex) => {
              const cell = row.cells?.[colIndex]
              const classes = [
                column.align === 'right' ? 'num' : '',
                column.mono ? 'mono' : '',
                column.muted ? 'muted' : '',
              ]
                .filter(Boolean)
                .join(' ')
              const mobileLabel = column.mobileLabel || column.label

              return (
                <td
                  key={column.id ?? colIndex}
                  data-label={mobileLabel}
                  className={classes || undefined}
                >
                  {renderCell(cell?.text ?? '', `r${rowIndex}c${colIndex}`)}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )

  const wrapped = wrap ? (
    <div
      className="table-wrap"
      role={ariaLabel ? 'region' : undefined}
      aria-label={ariaLabel || undefined}
      tabIndex={ariaLabel ? 0 : undefined}
    >
      {table}
    </div>
  ) : (
    table
  )

  return (
    <>
      {wrapped}
      {caption ? <p className="caption">{caption}</p> : null}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Button link and download                                            */
/* ------------------------------------------------------------------ */

export function ButtonLinkView({
  label,
  href,
  note,
  newTab,
}: {
  label: string
  href: string
  note?: string | null
  newTab?: boolean | null
}) {
  return (
    <p className="cta-line">
      <a
        className="btn"
        href={href}
        {...(newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
      >
        {label}
      </a>
      {note ? <span className="caption">{note}</span> : null}
    </p>
  )
}

export async function DownloadView({
  file,
  label,
  note,
}: {
  file: any
  label: string
  note?: string | null
}) {
  const media = await resolveMedia(file)
  if (!media?.url) return null

  return (
    <div className="oi-download">
      <p className="cta-line">
        <a className="btn" href={media.url} download={media.filename || undefined}>
          {label}
        </a>
      </p>
      {note ? <p className="caption template-note">{note}</p> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Image figure                                                        */
/* ------------------------------------------------------------------ */

export async function FigureView({
  image,
  caption,
  width = 'normal',
}: {
  image: any
  caption?: string | null
  width?: string | null
}) {
  const media = await resolveMedia(image)
  if (!media?.url) return null

  return (
    <figure className={width === 'wide' ? 'figure oi-wide' : 'figure'}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={media.url}
        alt={media.alt || ''}
        width={media.width || undefined}
        height={media.height || undefined}
        loading="lazy"
      />
      {caption ? <figcaption className="caption">{caption}</figcaption> : null}
    </figure>
  )
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

export function FaqView({ items = [] }: { items?: any[] }) {
  return (
    <div className="faq-list">
      {items.map((item, index) => (
        <div className="faq-item" key={item.id ?? index}>
          <span className="faq-num" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div>
            <h3 className="faq-q">{item.question}</h3>
            <div className="faq-a">
              <BasicRichText data={item.answer} />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Legacy visual (sanitised HTML)                                      */
/* ------------------------------------------------------------------ */

export function LegacyVisualView({ label, html }: { label?: string | null; html: string }) {
  const safeHtml = sanitizeLegacyHtml(html)
  return (
    <div
      className="oi-legacy"
      data-legacy-label={label || undefined}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  )
}
