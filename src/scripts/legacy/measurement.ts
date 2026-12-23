import { blockNode, doc, paragraph, type LexicalNode, type LexicalState } from '../../lib/lexical'
import {
  anchorNode,
  auditLegacyFragment,
  contentPlainText,
  countBlocks,
  elementChildren,
  hasClass,
  heading,
  inlineFromNodes,
  inlineOfElement,
  lexicalDocFromContent,
  lexicalDocFromParagraphs,
  normalizeSpace,
  paragraphFromElement,
  parseDoc,
  parseLegacyTable,
  tagOf,
  trimInline,
  type HTMLElement,
  type SanitizeAudit,
} from './shared'
import type { HomeCard } from './site'

export type LegacyFragmentReport = {
  label: string
  section: string
  stats: SanitizeAudit['stats']
  issues: string[]
}

export type ParsedMeasurement = {
  meta: {
    h1: string
    eyebrow: string
    excerpt: string
    seoTitle: string
    seoDescription: string
    authorName: string
    authorRole: string
    updatedDate: string
    updatedLabel: string
  }
  card: HomeCard
  content: LexicalState
  report: {
    blockCounts: Record<string, number>
    legacyFragments: LegacyFragmentReport[]
    sanitizerOk: boolean
    sanitizerIssues: string[]
    sourceTextLength: number
    importedTextLength: number
    textParityOk: boolean
    reviewFlags: string[]
  }
}

const CARD_PATH = '/analytics-measurement-plan/'

function assertInlineOnly(el: HTMLElement, context: string) {
  const allowed = new Set([
    'a',
    'b',
    'br',
    'code',
    'em',
    'i',
    'mark',
    'span',
    'strong',
    'sub',
    'sup',
    'time',
  ])
  for (const child of elementChildren(el)) {
    const tag = tagOf(child)
    if (!allowed.has(tag)) {
      throw new Error(`Unsupported <${tag}> inside <${tagOf(el)}> (${context})`)
    }
  }
}

export function parseMeasurementArticle({
  html,
  cards,
}: {
  html: string
  cards: Record<string, HomeCard>
}): ParsedMeasurement {
  const root = parseDoc(html)
  const main = root.querySelector('main.page')
  if (!main) throw new Error('Could not find <main class="page"> in article 1.html')

  const headTitle = root.querySelector('head title')
  const metaDescription = root.querySelector('meta[name="description"]')
  const header = elementChildren(main).find((el) => tagOf(el) === 'header')
  if (!header) throw new Error('Could not find article header')

  const h1 = normalizeSpace(header.querySelector('h1')?.textContent || '')
  const eyebrow = normalizeSpace(header.querySelector('.eyebrow')?.textContent || '')
  const excerpt = normalizeSpace(header.querySelector('.dek')?.textContent || '')
  const byline = header.querySelector('.byline')
  if (!byline) throw new Error('Could not find article byline')

  const authorLink = byline.querySelector('a')
  const authorName = normalizeSpace(authorLink?.textContent || '')
  const time = byline.querySelector('time')
  const updatedDate = time?.getAttribute('datetime') || ''
  const updatedLabel = normalizeSpace(time?.textContent || '')
  const bylineText = normalizeSpace(byline.textContent)
  const bylineMatch = bylineText.match(/^By\s+(.+?),\s*(.*?)\s*·\s*Updated\s+(.+)$/)
  if (!bylineMatch) throw new Error(`Unexpected byline format: "${bylineText}"`)
  const authorRole = bylineMatch[2].trim()

  const seoTitle = normalizeSpace(headTitle?.textContent || '')
  const seoDescription = normalizeSpace(metaDescription?.getAttribute('content') || '')
  const card = cards[CARD_PATH]

  if (!seoTitle || !seoDescription) throw new Error('Missing SEO title or description in article 1.html')
  if (!card) throw new Error(`Missing homepage card for ${CARD_PATH}`)
  if (!authorName || !authorRole || !updatedDate || !updatedLabel) {
    throw new Error('Could not parse placeholder author, role or updated date from byline')
  }

  const contentNodes: LexicalNode[] = []
  const legacyFragments: LegacyFragmentReport[] = []
  const sanitizerIssues: string[] = []
  let currentSection = 'header'

  const legacy = (label: string, rawHtml: string) => {
    const { sanitizedHtml, audit } = auditLegacyFragment(rawHtml)
    legacyFragments.push({
      label,
      section: currentSection,
      stats: audit.stats,
      issues: audit.issues,
    })
    if (!audit.ok) {
      sanitizerIssues.push(`${currentSection} / ${label}: ${audit.issues.join('; ')}`)
    }
    return blockNode('legacyVisual', { label, html: sanitizedHtml })
  }

  const sectionLoop = (section: HTMLElement): LexicalNode[] => {
    const out: LexicalNode[] = []
    const children = elementChildren(section)

    if (section.id) out.push(anchorNode(section.id))

    let i = 0
    while (i < children.length) {
      const el = children[i]
      const tag = tagOf(el)
      const next = children[i + 1]
      const nextIsCaption =
        next && tagOf(next) === 'p' && hasClass(next, 'caption') && !hasClass(next, 'template-note')
      let consumed = 1

      if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
        if (el.id) out.push(anchorNode(el.id))
        out.push(heading(tag, inlineOfElement(el)))
      } else if (tag === 'p') {
        if (hasClass(el, 'lede')) {
          out.push(
            blockNode('lead', {
              text: doc([paragraph(inlineOfElement(el))]),
            }),
          )
        } else if (hasClass(el, 'cta-line')) {
          const anchor = el.querySelector('a.btn')
          if (!anchor) throw new Error(`CTA line without a.btn in section "${currentSection}"`)
          const label = normalizeSpace(anchor.textContent)
          const inlineNote = normalizeSpace(el.querySelector('.caption')?.textContent || '')
          let note = inlineNote
          if (next && tagOf(next) === 'p' && hasClass(next, 'caption')) {
            note = normalizeSpace(next.textContent)
            consumed = 2
          }
          if (anchor.getAttribute('download')) {
            out.push(blockNode('download', { file: 0, label, note }))
          } else {
            out.push(
              blockNode('buttonLink', {
                label,
                href: anchor.getAttribute('href') || '#',
                note,
                newTab: anchor.getAttribute('target') === '_blank',
              }),
            )
          }
        } else if (hasClass(el, 'caption')) {
          // Any caption not consumed by a structured table/code/CTA is preserved as-is.
          out.push(legacy(`Caption: ${normalizeSpace(el.textContent).slice(0, 48)}`, el.outerHTML))
        } else {
          assertInlineOnly(el, `section "${currentSection}"`)
          out.push(paragraphFromElement(el))
        }
      } else if (tag === 'table') {
        const fields = parseLegacyTable(el, { file: 'article 1.html', section: currentSection })
        const caption = nextIsCaption ? normalizeSpace(next.textContent) : ''
        if (nextIsCaption) consumed = 2
        const ariaLabel = el.getAttribute('aria-label') || ''
        out.push(
          blockNode('table', {
            ...fields,
            ...(caption ? { caption } : {}),
            ...(ariaLabel ? { ariaLabel } : {}),
            variant: 'standard',
          }),
        )
      } else if (tag === 'figure') {
        const label =
          el.querySelector('figcaption')?.textContent?.trim().slice(0, 60) ||
          el.getAttribute('aria-label') ||
          'Figure'
        out.push(legacy(`Figure: ${label}`, el.outerHTML))
      } else if (tag === 'ol' || tag === 'ul') {
        if (hasClass(el, 'ladder')) {
          out.push(legacy('Six-layer measurement-plan ladder', el.outerHTML))
        } else if (hasClass(el, 'checklist')) {
          out.push(legacy('Measurement-plan checklist', el.outerHTML))
        } else {
          throw new Error(`Unsupported <${tag}> in section "${currentSection}"`)
        }
      } else if (tag === 'aside') {
        if (hasClass(el, 'callout')) {
          // Article 1 uses <div> for callouts; retained for robustness.
          out.push(...calloutBlocks(el, currentSection, legacy))
        } else {
          throw new Error(`Unsupported <aside> in section "${currentSection}"`)
        }
      } else if (tag === 'div') {
        if (hasClass(el, 'failure')) {
          const num = normalizeSpace(el.querySelector('h3 .num')?.textContent || '')
          out.push(legacy(`Failure ${num || '?'} card`, el.outerHTML))
        } else if (hasClass(el, 'journey')) {
          out.push(legacy('Reader journey strip', el.outerHTML))
        } else if (hasClass(el, 'example')) {
          const label = normalizeSpace(el.querySelector('.example-label')?.textContent || 'Example')
          const children = trimInline(
            inlineFromNodes(el.childNodes, {}, { skipClass: 'example-label' }),
          )
          out.push(
            blockNode('callout', {
              variant: 'example',
              label,
              body: doc([paragraph(children)]),
            }),
          )
        } else if (hasClass(el, 'callout')) {
          out.push(...calloutBlocks(el, currentSection, legacy))
        } else if (hasClass(el, 'spec')) {
          out.push(legacy('Event spec card', el.outerHTML))
        } else if (hasClass(el, 'qa')) {
          out.push(legacy('Test-the-plan questions', el.outerHTML))
        } else if (hasClass(el, 'pipe')) {
          let raw = el.outerHTML
          if (next && tagOf(next) === 'p' && hasClass(next, 'caption')) {
            raw += `\n${next.outerHTML}`
            consumed = 2
          }
          out.push(legacy('Warehouse join pipeline diagram', raw))
        } else if (hasClass(el, 'codeblock')) {
          const lang = normalizeSpace(el.querySelector('.lang')?.textContent || 'TEXT')
          const fileEl = el.querySelector('.file')
          const filename = fileEl ? normalizeSpace(fileEl.textContent) : ''
          const lineEls = el.querySelectorAll('.line')
          if (!lineEls.length) throw new Error('Code block without .line elements')
          const code = lineEls.map((line) => line.textContent.replace(/\r/g, '')).join('\n')
          const caption = nextIsCaption ? normalizeSpace(next.textContent) : ''
          if (nextIsCaption) consumed = 2
          out.push(
            blockNode('code', {
              language: lang,
              filename,
              code,
              lineNumbers: true,
              copy: false,
              wrap: false,
              ...(caption ? { caption } : {}),
            }),
          )
        } else if (hasClass(el, 'mistake')) {
          const group: string[] = []
          let j = i
          while (j < children.length && tagOf(children[j]) === 'div' && hasClass(children[j], 'mistake')) {
            group.push(children[j].outerHTML)
            j += 1
          }
          consumed = j - i
          out.push(legacy('Common mistakes list', group.join('\n')))
        } else if (hasClass(el, 'file')) {
          if (next && tagOf(next) === 'div' && hasClass(next, 'sheet')) {
            out.push(
              legacy('Template file card and spreadsheet preview', `${el.outerHTML}\n${next.outerHTML}`),
            )
            consumed = 2
          } else {
            out.push(legacy('File card', el.outerHTML))
          }
        } else if (hasClass(el, 'sheet')) {
          out.push(legacy('Spreadsheet preview', el.outerHTML))
        } else if (hasClass(el, 'faq-list')) {
          out.push(faqBlock(el))
        } else {
          throw new Error(
            `Unsupported <div class="${el.getAttribute('class') || ''}"> in section "${currentSection}"`,
          )
        }
      } else {
        throw new Error(`Unsupported <${tag}> in section "${currentSection}"`)
      }

      i += consumed
    }

    return out
  }

  for (const top of elementChildren(main)) {
    const tag = tagOf(top)
    if (tag === 'header') continue
    if (tag === 'section') {
      currentSection =
        top.getAttribute('aria-labelledby') || top.id || `section-${contentNodes.length}`
      contentNodes.push(...sectionLoop(top))
    } else if (tag === 'aside' && hasClass(top, 'methods')) {
      currentSection = 'data-and-method'
      const h2 = top.querySelector('h2')
      if (!h2) throw new Error('Methods box without a heading')
      if (h2.id) contentNodes.push(anchorNode(h2.id))
      const label = normalizeSpace(h2.textContent)
      const paragraphs = elementChildren(top).filter((child) => tagOf(child) === 'p')
      const others = elementChildren(top).filter((child) => tagOf(child) !== 'p' && tagOf(child) !== 'h2')
      if (others.length) throw new Error('Unsupported element inside the methods box')
      contentNodes.push(
        blockNode('callout', {
          variant: 'method',
          label,
          body: lexicalDocFromParagraphs(paragraphs),
        }),
      )
    } else {
      throw new Error(`Unsupported top-level element <${tag}> in <main>`)
    }
  }

  const content = doc(contentNodes)

  const headerText = [eyebrow, h1, excerpt, 'By', authorName, `, ${authorRole} · Updated ${updatedLabel}`].join(' ')
  const sourceText = normalizeSpace(main.textContent)
  const importedText = normalizeSpace(`${headerText} ${contentPlainText(content)}`)
  const compact = (value: string) => value.replace(/\s+/g, '')
  const textParityOk = compact(sourceText) === compact(importedText)

  if (!textParityOk) {
    const a = compact(sourceText)
    const b = compact(importedText)
    let index = 0
    while (index < a.length && index < b.length && a[index] === b[index]) index += 1
    throw new Error(
      `Text parity check failed at compact index ${index}. Source: "${a.slice(Math.max(0, index - 60), index + 100)}" | Imported: "${b.slice(Math.max(0, index - 60), index + 100)}"`,
    )
  }

  if (sanitizerIssues.length) {
    throw new Error(`Legacy HTML sanitisation changed source fragments:\n${sanitizerIssues.join('\n')}`)
  }

  const contentBlockCount = contentNodes.filter((node) => node.type === 'block').length

  return {
    meta: {
      h1,
      eyebrow,
      excerpt,
      seoTitle,
      seoDescription,
      authorName,
      authorRole,
      updatedDate,
      updatedLabel,
    },
    card,
    content,
    report: {
      blockCounts: countBlocks(content),
      legacyFragments,
      sanitizerOk: sanitizerIssues.length === 0,
      sanitizerIssues,
      sourceTextLength: compact(sourceText).length,
      importedTextLength: compact(importedText).length,
      textParityOk,
      reviewFlags: [
        `Byline uses the source placeholders "${authorName}", "${authorRole}" and href="#". No real author details were invented; edit the Authors record and add a URL when known.`,
        `No publication date exists in the source. Only "Updated ${updatedLabel}" (${updatedDate}) is stored, so the article has no publishedAt value.`,
        `Stored as a draft. It is not on the homepage and its public route returns 404 until published; use the admin Preview button to view it.`,
        `Structured content has ${contentBlockCount} blocks; ${legacyFragments.length} bespoke fragments remain HTML-editable inside Legacy visual blocks.`,
      ],
    },
  }
}

function calloutBlocks(
  el: HTMLElement,
  section: string,
  legacy: (label: string, rawHtml: string) => LexicalNode,
): LexicalNode[] {
  const variantClass = ['tip', 'warn', 'note'].find((name) => el.classList.contains(name) || el.classList.contains(`callout-${name}`))
  const variant =
    variantClass === 'warn' ? 'warning' : variantClass === 'tip' ? 'tip' : 'note'
  const label = normalizeSpace(el.querySelector('.callout-label')?.textContent || '')
  const paragraphs: HTMLElement[] = []

  for (const child of elementChildren(el)) {
    const tag = tagOf(child)
    if (hasClass(child, 'callout-label')) continue
    if (tag === 'p') {
      paragraphs.push(child)
    } else {
      throw new Error(`Unsupported <${tag}> inside callout in section "${section}"`)
    }
  }

  if (!paragraphs.length) {
    // Never drop a callout: fall back to a legacy visual if its shape is unexpected.
    return [legacy(`Callout: ${label || 'note'}`, el.outerHTML)]
  }

  return [
    blockNode('callout', {
      variant,
      label,
      body: lexicalDocFromParagraphs(paragraphs),
    }),
  ]
}

function faqBlock(el: HTMLElement): LexicalNode {
  const items = el.querySelectorAll('.faq-item').map((item) => {
    const question = normalizeSpace(item.querySelector('.faq-q')?.textContent || '')
    const answerEl = item.querySelector('.faq-a')
    if (!question || !answerEl) throw new Error('FAQ item without question or answer')
    return {
      question,
      answer: lexicalDocFromContent(answerEl),
    }
  })

  if (!items.length) throw new Error('FAQ list without items')
  return blockNode('faq', { items })
}
