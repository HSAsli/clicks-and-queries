import { blockNode, doc, type LexicalNode, type LexicalState, listNode, paragraph } from '../../lib/lexical'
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

export type ArchiveLegacyReport = {
  label: string
  section: string
  stats: SanitizeAudit['stats']
  issues: string[]
}

export type ParsedArchive = {
  meta: {
    h1: string
    eyebrow: string
    excerpt: string
    seoTitle: string
    seoDescription: string
  }
  card: HomeCard
  content: LexicalState
  report: {
    blockCounts: Record<string, number>
    legacyFragments: ArchiveLegacyReport[]
    sanitizerOk: boolean
    sanitizerIssues: string[]
    sourceTextLength: number
    importedTextLength: number
    textParityOk: boolean
    reviewFlags: string[]
  }
}

const CARD_PATH = '/archive-google-search-console-data/'

const INLINE_TAGS = new Set([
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
])

function assertInlineOnly(el: HTMLElement, context: string) {
  for (const child of elementChildren(el)) {
    if (!INLINE_TAGS.has(tagOf(child))) {
      throw new Error(`Unsupported <${tagOf(child)}> inside <${tagOf(el)}> (${context})`)
    }
  }
}

export function parseArchiveArticle({
  html,
  cards,
}: {
  html: string
  cards: Record<string, HomeCard>
}): ParsedArchive {
  const root = parseDoc(html)
  const main = root.querySelector('main.page')
  if (!main) throw new Error('Could not find <main class="page"> in Article 2.html')

  const headTitle = root.querySelector('head title')
  const metaDescription = root.querySelector('meta[name="description"]')
  const header = elementChildren(main).find((el) => tagOf(el) === 'header')
  if (!header) throw new Error('Could not find archive article header')

  const h1 = normalizeSpace(header.querySelector('h1')?.textContent || '')
  const eyebrow = normalizeSpace(header.querySelector('.eyebrow')?.textContent || '')
  const excerpt = normalizeSpace(header.querySelector('.dek')?.textContent || '')
  const seoTitle = normalizeSpace(headTitle?.textContent || '')
  const seoDescription = normalizeSpace(metaDescription?.getAttribute('content') || '')
  const card = cards[CARD_PATH]

  if (!h1 || !eyebrow || !excerpt || !seoTitle || !seoDescription) {
    throw new Error('Missing header or SEO text in Article 2.html')
  }
  if (!card) throw new Error(`Missing homepage card for ${CARD_PATH}`)

  const contentNodes: LexicalNode[] = []
  const legacyFragments: ArchiveLegacyReport[] = []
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

  const anchor = (id: string, sectionStart: boolean) =>
    blockNode('anchor', { anchor: id, sectionStart })

  const calloutBlock = (el: HTMLElement): LexicalNode => {
    const variantClass = ['tip', 'warn', 'note'].find(
      (name) => el.classList.contains(name) || el.classList.contains(`callout-${name}`),
    )
    const variant = variantClass === 'warn' ? 'warning' : variantClass === 'tip' ? 'tip' : 'note'
    const label = normalizeSpace(el.querySelector('.callout-label')?.textContent || '')
    const paragraphs: HTMLElement[] = []
    for (const child of elementChildren(el)) {
      if (hasClass(child, 'callout-label')) continue
      if (tagOf(child) === 'p') paragraphs.push(child)
      else throw new Error(`Unsupported <${tagOf(child)}> inside callout (${currentSection})`)
    }
    return blockNode('callout', {
      variant,
      label,
      body: lexicalDocFromParagraphs(paragraphs),
    })
  }

  const promptBlock = (el: HTMLElement): LexicalNode => {
    const title = normalizeSpace(el.querySelector('.prompt-title')?.textContent || '')
    const badge = normalizeSpace(el.querySelector('.prompt-badge')?.textContent || 'Prompt')
    const text = (el.querySelector('.prompt-body code')?.textContent || '')
      .replace(/\r\n/g, '\n')
      .trim()
    const collapsible = Boolean(el.querySelector('.prompt-toggle'))
    if (!title || !text) throw new Error(`Incomplete prompt card in ${currentSection}`)
    return blockNode('prompt', { title, badge, text, collapsible })
  }

  const codeBlock = (el: HTMLElement): LexicalNode => {
    const language = normalizeSpace(el.querySelector('.lang')?.textContent || 'TEXT')
    const filename = normalizeSpace(el.querySelector('.file')?.textContent || '')
    const code = (el.querySelector('pre code')?.textContent || '')
      .replace(/\r\n/g, '\n')
      .trim()
    if (!code) throw new Error(`Empty code block in ${currentSection}`)
    return blockNode('code', {
      language,
      filename,
      code,
      lineNumbers: false,
      copy: false,
      wrap: false,
    })
  }

  const listBlock = (el: HTMLElement): LexicalNode => {
    const items = elementChildren(el)
      .filter((child) => tagOf(child) === 'li')
      .map((item) => inlineOfElement(item))
    return listNode(tagOf(el) === 'ol' ? 'number' : 'bullet', items)
  }

  const tableFromWrap = (wrapper: HTMLElement): LexicalNode => {
    const table =
      tagOf(wrapper) === 'table' ? wrapper : wrapper.querySelector('table')
    if (!table) throw new Error(`Table wrapper without a table in ${currentSection}`)
    const fields = parseLegacyTable(table, {
      file: 'Article 2.html',
      section: currentSection,
    })
    const variant = table.classList.contains('tbl') ? 'standard' : 'plain'
    const ariaLabel =
      wrapper.getAttribute('aria-label') || table.getAttribute('aria-label') || ''
    return blockNode('table', {
      ...fields,
      variant,
      wrap: true,
      ...(ariaLabel ? { ariaLabel } : {}),
    })
  }

  const disclosureBlock = (el: HTMLElement): LexicalNode => {
    const summaryTitle = normalizeSpace(
      el.querySelector('.setup-summary-title')?.textContent || '',
    )
    const summarySubtitle = normalizeSpace(
      el.querySelector('.setup-summary-sub')?.textContent || '',
    )
    const setupBody = el.querySelector('.setup-body')
    if (!summaryTitle || !setupBody) throw new Error('Incomplete setup disclosure in Article 2.html')

    const sections = elementChildren(setupBody)
      .filter((child) => tagOf(child) === 'section')
      .map((section) => {
        const children = elementChildren(section)
        const h2Index = children.findIndex((child) => tagOf(child) === 'h2')
        if (h2Index < 0) throw new Error('Setup section without an H2 in Article 2.html')
        const h2 = children[h2Index]
        const kickerEl = children.find((child) => hasClass(child, 'step-kicker'))
        const headingText = normalizeSpace(h2.textContent)
        const anchorId = h2.id || undefined
        const bodyNodes: LexicalNode[] = []

        for (let i = h2Index + 1; i < children.length; i += 1) {
          const child = children[i]
          const tag = tagOf(child)
          if (tag === 'p') {
            if (hasClass(child, 'resource-link')) {
              bodyNodes.push(legacy(`Resource link: ${normalizeSpace(child.textContent)}`, child.outerHTML))
            } else if (!normalizeSpace(child.textContent)) {
              // skip empty browser-recovered paragraph
            } else {
              assertInlineOnly(child, `setup section "${headingText}"`)
              bodyNodes.push(paragraphFromElement(child))
            }
          } else if (tag === 'h3' || tag === 'h4') {
            bodyNodes.push(heading(tag, inlineOfElement(child)))
          } else if (tag === 'ul' || tag === 'ol') {
            bodyNodes.push(listBlock(child))
          } else if (tag === 'div' && hasClass(child, 'table-wrap')) {
            bodyNodes.push(tableFromWrap(child))
          } else if (tag === 'div' && hasClass(child, 'codeblock')) {
            bodyNodes.push(codeBlock(child))
          } else if (tag === 'div' && hasClass(child, 'prompt-card')) {
            bodyNodes.push(promptBlock(child))
          } else if (tag === 'aside' && hasClass(child, 'callout')) {
            bodyNodes.push(calloutBlock(child))
          } else {
            throw new Error(
              `Unsupported <${tag} class="${child.getAttribute('class') || ''}"> inside setup section "${headingText}"`,
            )
          }
        }

        return {
          kicker: normalizeSpace(kickerEl?.textContent || ''),
          heading: headingText,
          ...(anchorId ? { anchor: anchorId } : {}),
          body: doc(bodyNodes),
        }
      })

    if (!sections.length) throw new Error('Setup disclosure with no sections')
    return blockNode('disclosure', {
      summaryTitle,
      summarySubtitle,
      sections,
    })
  }

  const convertFlow = (
    section: HTMLElement,
    { topLevel }: { topLevel: boolean },
  ): LexicalNode[] => {
    const out: LexicalNode[] = []
    const children = elementChildren(section)
    const pendingSectionAnchor = topLevel && section.id ? section.id : null
    let sectionAnchorPlaced = false

    const ensureSectionAnchor = () => {
      if (pendingSectionAnchor && !sectionAnchorPlaced) {
        out.push(anchor(pendingSectionAnchor, true))
        sectionAnchorPlaced = true
      }
    }

    for (let i = 0; i < children.length; i += 1) {
      const el = children[i]
      const tag = tagOf(el)

      if (tag === 'p') {
        if (hasClass(el, 'eyebrow')) {
          out.push(blockNode('eyebrow', { text: normalizeSpace(el.textContent) }))
        } else if (hasClass(el, 'setup-disclosure-note')) {
          ensureSectionAnchor()
          out.push(legacy('Setup disclosure note', el.outerHTML))
        } else if (hasClass(el, 'resource-link')) {
          ensureSectionAnchor()
          out.push(legacy(`Resource link: ${normalizeSpace(el.textContent)}`, el.outerHTML))
        } else if (!normalizeSpace(el.textContent)) {
          // Source has one empty paragraph from invalid nested <p> markup; skip it.
        } else {
          ensureSectionAnchor()
          assertInlineOnly(el, `section "${currentSection}"`)
          out.push(paragraphFromElement(el))
        }
      } else if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
        ensureSectionAnchor()
        if (el.id) {
          const isTopSectionHeading = topLevel && tag === 'h2' && !sectionAnchorPlaced
          out.push(anchor(el.id, isTopSectionHeading))
          sectionAnchorPlaced = true
        }
        out.push(heading(tag, inlineOfElement(el)))
      } else if (tag === 'details' && hasClass(el, 'setup-details')) {
        ensureSectionAnchor()
        out.push(disclosureBlock(el))
      } else if (tag === 'ul' || tag === 'ol') {
        ensureSectionAnchor()
        out.push(listBlock(el))
      } else if (tag === 'div') {
        ensureSectionAnchor()
        if (hasClass(el, 'table-wrap')) {
          out.push(tableFromWrap(el))
        } else if (hasClass(el, 'prompt-card')) {
          out.push(promptBlock(el))
        } else if (hasClass(el, 'codeblock')) {
          out.push(codeBlock(el))
        } else {
          throw new Error(
            `Unsupported <div class="${el.getAttribute('class') || ''}"> in section "${currentSection}"`,
          )
        }
      } else if (tag === 'figure') {
        ensureSectionAnchor()
        const label =
          hasClass(el, 'pipeline-figure')
            ? 'Pipeline diagram figure'
            : hasClass(el, 'archive-figure')
              ? 'Archive files diagram'
              : hasClass(el, 'screen-figure')
                ? 'Search Console delay schematic'
                : hasClass(el, 'compare-figure')
                  ? 'Property totals comparison diagram'
                  : 'Figure'
        out.push(legacy(label, el.outerHTML))
      } else if (tag === 'aside' && hasClass(el, 'callout')) {
        ensureSectionAnchor()
        out.push(calloutBlock(el))
      } else if (tag === 'pre') {
        ensureSectionAnchor()
        out.push(legacy('Folder structure output', el.outerHTML))
      } else {
        throw new Error(`Unsupported <${tag}> in section "${currentSection}"`)
      }
    }

    return out
  }

  for (const top of elementChildren(main)) {
    const tag = tagOf(top)
    if (tag === 'header') continue
    if (tag === 'section') {
      currentSection =
        top.getAttribute('aria-labelledby') ||
        top.getAttribute('aria-label') ||
        top.id ||
        `section-${contentNodes.length}`
      contentNodes.push(...convertFlow(top, { topLevel: true }))
    } else if (tag === 'aside' && hasClass(top, 'methods')) {
      currentSection = 'data-and-method'
      const h2 = top.querySelector('h2')
      if (!h2) throw new Error('Methods box without a heading')
      if (h2.id) contentNodes.push(anchor(h2.id, true))
      const label = normalizeSpace(h2.textContent)
      const paragraphs = elementChildren(top).filter((child) => tagOf(child) === 'p')
      const others = elementChildren(top).filter(
        (child) => tagOf(child) !== 'p' && tagOf(child) !== 'h2',
      )
      if (others.length) throw new Error('Unsupported element inside the archive methods box')
      contentNodes.push(
        blockNode('callout', {
          variant: 'method',
          label,
          body: lexicalDocFromParagraphs(paragraphs),
        }),
      )
    } else {
      throw new Error(`Unsupported top-level element <${tag}> in archive <main>`)
    }
  }

  const content = doc(contentNodes)
  const headerText = [eyebrow, h1, excerpt].join(' ')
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
      `Archive text parity check failed at compact index ${index}. Source: "${a.slice(Math.max(0, index - 70), index + 110)}" | Imported: "${b.slice(Math.max(0, index - 70), index + 110)}"`,
    )
  }

  if (sanitizerIssues.length) {
    throw new Error(
      `Archive legacy HTML sanitisation changed source fragments:\n${sanitizerIssues.join('\n')}`,
    )
  }

  const blockCount = contentNodes.filter((node) => node.type === 'block').length

  return {
    meta: {
      h1,
      eyebrow,
      excerpt,
      seoTitle,
      seoDescription,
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
        'No byline, author or publication/update date exists in the source; none were invented.',
        `Structured content has ${blockCount} blocks; ${legacyFragments.length} bespoke fragments remain HTML-editable inside Legacy visual blocks.`,
      ],
    },
  }
}
