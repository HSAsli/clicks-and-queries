import { HTMLElement, Node, NodeType, parse, TextNode } from 'node-html-parser'

import {
  blockNode,
  doc,
  heading,
  linkNode,
  listNode,
  paragraph,
  textNode,
  type LexicalNode,
  type LexicalState,
  type TextOptions,
} from '../../lib/lexical'
import { sanitizeLegacyHtml } from '../../lib/sanitize'

export { HTMLElement, Node, NodeType, TextNode }

/**
 * Parse HTML without executing anything. Unlike node-html-parser's defaults,
 * <pre> is parsed as elements (so code-line spans are visible) and SVG/head
 * <title> elements remain real nodes.
 */
export function parseDoc(html: string): HTMLElement {
  return parse(html, {
    comment: false,
    blockTextElements: {
      script: true,
      noscript: true,
      style: true,
      textarea: true,
      iframe: true,
      xmp: true,
      noembed: true,
      noframes: true,
    },
  })
}

export type Position = {
  file: string
  section?: string
  element?: string
}

/** Parse HTML and assert that the expected element exists. */
export function must<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Legacy import assertion failed: ${message}`)
  }
  return value
}

export function elements(node: Node | HTMLElement): HTMLElement[] {
  return (node.childNodes || []).filter(
    (child): child is HTMLElement => child.nodeType === NodeType.ELEMENT_NODE,
  )
}

export function elementChildren(node: HTMLElement): HTMLElement[] {
  return elements(node)
}

export function tagOf(node: Node | HTMLElement): string {
  return (node as HTMLElement).rawTagName?.toLowerCase() || ''
}

export function hasClass(node: Element | HTMLElement, name: string): boolean {
  return Boolean((node as HTMLElement).classList?.contains(name))
}

export function normalizeSpace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export function collapseSpace(value: string): string {
  return value.replace(/\s+/g, ' ')
}

/* ------------------------------------------------------------------ */
/* HTML -> Lexical inline nodes                                        */
/* ------------------------------------------------------------------ */

function linebreakNode(): LexicalNode {
  return { type: 'linebreak', version: 1 }
}

/**
 * Convert the inline children of a DOM element into Lexical text/link nodes.
 * HTML's whitespace collapsing is emulated so indentation in the source files
 * never leaks into paragraphs.
 */
export function inlineFromNodes(
  nodes: Node[],
  style: TextOptions = {},
  options: { skipClass?: string } = {},
): LexicalNode[] {
  const out: LexicalNode[] = []

  for (const child of nodes) {
    if (child.nodeType === NodeType.TEXT_NODE) {
      const value = collapseSpace(child.textContent || '')
      if (value) out.push(textNode(value, style))
      continue
    }

    if (child.nodeType !== NodeType.ELEMENT_NODE) continue
    const el = child as HTMLElement
    const tag = tagOf(el)

    if (options.skipClass && hasClass(el, options.skipClass)) continue

    if (tag === 'br') {
      out.push(linebreakNode())
      continue
    }

    if (tag === 'a') {
      const href = el.getAttribute('href') || ''
      const children = trimInline(inlineFromNodes(el.childNodes, style, options))
      if (!children.length && href) {
        out.push(linkNode(href, [textNode(normalizeSpace(el.textContent))], { newTab: el.getAttribute('target') === '_blank' }))
      } else if (children.length) {
        out.push(linkNode(href, children, { newTab: el.getAttribute('target') === '_blank' }))
      }
      continue
    }

    const nextStyle: TextOptions = { ...style }
    if (tag === 'strong' || tag === 'b') nextStyle.bold = true
    if (tag === 'em' || tag === 'i') nextStyle.italic = true
    if (tag === 'code') nextStyle.code = true
    if (tag === 'mark' && hasClass(el, 'hl')) nextStyle.highlight = true

    out.push(...inlineFromNodes(el.childNodes, nextStyle, options))
  }

  return out
}

function trimLeading(nodes: LexicalNode[]): LexicalNode[] {
  const copy = [...nodes]
  while (copy.length) {
    const first = copy[0]
    if (first.type === 'text') {
      const trimmed = (first.text as string).replace(/^\s+/, '')
      if (!trimmed) {
        copy.shift()
        continue
      }
      copy[0] = { ...first, text: trimmed }
      break
    }
    if (Array.isArray(first.children)) {
      const children = trimLeading(first.children)
      if (!children.length) {
        copy.shift()
        continue
      }
      copy[0] = { ...first, children }
      break
    }
    break
  }
  return copy
}

function trimTrailing(nodes: LexicalNode[]): LexicalNode[] {
  const copy = [...nodes]
  while (copy.length) {
    const last = copy[copy.length - 1]
    if (last.type === 'text') {
      const trimmed = (last.text as string).replace(/\s+$/, '')
      if (!trimmed) {
        copy.pop()
        continue
      }
      copy[copy.length - 1] = { ...last, text: trimmed }
      break
    }
    if (Array.isArray(last.children)) {
      const children = trimTrailing(last.children)
      if (!children.length) {
        copy.pop()
        continue
      }
      copy[copy.length - 1] = { ...last, children }
      break
    }
    break
  }
  return copy
}

export function trimInline(nodes: LexicalNode[]): LexicalNode[] {
  return trimTrailing(trimLeading(nodes))
}

export function inlineOfElement(el: HTMLElement, options: { skipClass?: string } = {}): LexicalNode[] {
  return trimInline(inlineFromNodes(el.childNodes, {}, options))
}

export function paragraphFromElement(el: HTMLElement): LexicalNode {
  return paragraph(inlineOfElement(el))
}

export function lexicalDocFromParagraphs(elementsList: HTMLElement[]): LexicalState {
  return doc(elementsList.map((el) => paragraphFromElement(el)))
}

/** Convert arbitrary inline content (e.g. FAQ answers with paragraphs and lists). */
export function lexicalDocFromContent(el: HTMLElement): LexicalState {
  const children: LexicalNode[] = []

  for (const child of elementChildren(el)) {
    const tag = tagOf(child)
    if (tag === 'p') {
      children.push(paragraphFromElement(child))
    } else if (tag === 'ol' || tag === 'ul') {
      // Includes the first FAQ answer's <ol class="faq-steps"> list, kept in place.
      const items = elementChildren(child)
        .filter((item) => tagOf(item) === 'li')
        .map((item) => inlineOfElement(item))
      children.push(listNode(tag === 'ol' ? 'number' : 'bullet', items))
    } else {
      throw new Error(`Unsupported FAQ answer child <${tag}> in legacy import`)
    }
  }

  return doc(children)
}

/* ------------------------------------------------------------------ */
/* Table conversion                                                    */
/* ------------------------------------------------------------------ */

export function tableCellMarkup(cell: HTMLElement): string {
  const walk = (node: Node): string => {
    if (node.nodeType === NodeType.TEXT_NODE) {
      return collapseSpace(node.textContent || '')
    }
    if (node.nodeType !== NodeType.ELEMENT_NODE) return ''
    const el = node as HTMLElement
    const tag = tagOf(el)
    const inner = (el.childNodes || []).map(walk).join('')

    if (tag === 'strong' || tag === 'b') return `**${inner.trim()}**`
    if (tag === 'code') return `\`${el.textContent}\``
    if (hasClass(el, 'cell-note')) return `\n${inner.trim()}`
    if (hasClass(el, 'pill-kpi')) return '[[KPI]]'
    if (hasClass(el, 'pill-join')) return '[[JOIN]]'
    if (hasClass(el, 'col-letter')) return `[[${el.textContent.trim()}]]`
    if (tag === 'br') return '\n'
    return inner
  }

  return (cell.childNodes || [])
    .map(walk)
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim()
}

export function parseLegacyTable(table: HTMLElement, position: Position) {
  const ths = table.querySelectorAll('thead th')
  if (!ths.length) {
    throw new Error(`Table has no <thead> columns in ${position.file} (${position.section || 'unknown section'})`)
  }

  const trs = table.querySelectorAll('tbody tr')
  if (!trs.length) {
    throw new Error(`Table has no <tbody> rows in ${position.file} (${position.section || 'unknown section'})`)
  }

  const bodyCells = trs.map((tr) => tr.querySelectorAll('td'))
  const columns = ths.map((th, index) => {
    const firstCell = bodyCells.find((cells) => cells[index])?.[index]
    const mobileLabel = firstCell?.getAttribute('data-label') || undefined
    return {
      label: normalizeSpace(th.textContent),
      ...(mobileLabel ? { mobileLabel } : {}),
      align: th.classList.contains('num') ? 'right' : 'left',
      mono: Boolean(firstCell?.classList.contains('mono')),
      muted: Boolean(firstCell?.classList.contains('muted')),
    }
  })

  const rows = bodyCells.map((cells) => ({
    cells: columns.map((_, index) => ({
      text: cells[index] ? tableCellMarkup(cells[index]) : '',
    })),
  }))

  return { columns, rows }
}

/* ------------------------------------------------------------------ */
/* Sanitisation audit                                                  */
/* ------------------------------------------------------------------ */

type DomStats = {
  tags: Record<string, number>
  classes: Record<string, number>
  attrs: Record<string, number>
  text: string
}

function bump(record: Record<string, number>, key: string) {
  record[key] = (record[key] || 0) + 1
}

function collectStats(root: HTMLElement): DomStats {
  const stats: DomStats = { tags: {}, classes: {}, attrs: {}, text: '' }
  let text = ''

  const walk = (node: Node) => {
    if (node.nodeType === NodeType.TEXT_NODE) {
      text += node.textContent || ''
      return
    }
    if (node.nodeType !== NodeType.ELEMENT_NODE) return
    const el = node as HTMLElement
    const tag = (el.rawTagName || '').toLowerCase()
    bump(stats.tags, tag)
    for (const cls of el.classList?.values?.() || []) bump(stats.classes, `${tag}.${cls}`)
    for (const [name, value] of Object.entries(el.attributes || {})) {
      bump(stats.attrs, `${tag}[${name.toLowerCase()}=${value}]`)
    }
    for (const child of el.childNodes || []) walk(child)
  }

  for (const child of root.childNodes || []) walk(child)
  stats.text = normalizeSpace(text)
  return stats
}

function diffCounts(before: Record<string, number>, after: Record<string, number>): string[] {
  const issues: string[] = []
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  for (const key of keys) {
    const b = before[key] || 0
    const a = after[key] || 0
    if (b !== a) issues.push(`${key}: before ${b}, after ${a}`)
  }
  return issues
}

export type SanitizeAudit = {
  ok: boolean
  issues: string[]
  stats: { tags: number; classes: number; attrs: number; textLength: number }
}

/** Verify that sanitising a source fragment removed nothing it should have kept. */
export function auditLegacyFragment(originalHtml: string): {
  sanitizedHtml: string
  audit: SanitizeAudit
} {
  const sanitizedHtml = sanitizeLegacyHtml(originalHtml)
  const before = collectStats(parseDoc(originalHtml))
  const after = collectStats(parseDoc(sanitizedHtml))

  const issues: string[] = []
  if (before.text !== after.text) issues.push('Visible text changed during sanitisation')
  issues.push(...diffCounts(before.tags, after.tags).map((x) => `tag ${x}`))
  issues.push(...diffCounts(before.classes, after.classes).map((x) => `class ${x}`))
  issues.push(...diffCounts(before.attrs, after.attrs).map((x) => `attribute ${x}`))

  return {
    sanitizedHtml,
    audit: {
      ok: issues.length === 0,
      issues,
      stats: {
        tags: Object.values(after.tags).reduce((a, b) => a + b, 0),
        classes: Object.values(after.classes).reduce((a, b) => a + b, 0),
        attrs: Object.values(after.attrs).reduce((a, b) => a + b, 0),
        textLength: after.text.length,
      },
    },
  }
}

/* ------------------------------------------------------------------ */
/* Plain-text extraction for parity checks                             */
/* ------------------------------------------------------------------ */

export function lexicalNodeText(node: LexicalNode): string {
  if (node.type === 'text') return node.text || ''
  if (node.type === 'linebreak') return ' '
  if (Array.isArray(node.children)) return node.children.map(lexicalNodeText).join('')
  return ''
}

export function lexicalStateText(state: LexicalState | null | undefined): string {
  if (!state?.root?.children) return ''
  return state.root.children.map(lexicalNodeText).join(' ')
}

export function tableCellPlainText(markup: string): string {
  return markup
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\[\[JOIN\]\]/g, 'Join')
    .replace(/\[\[KPI\]\]/g, 'KPI')
    .replace(/\[\[([A-Za-z0-9]+)\]\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

function blockPlainText(fields: Record<string, any>): string {
  switch (fields.blockType) {
    case 'anchor':
      return ''
    case 'lead':
      return lexicalStateText(fields.text)
    case 'eyebrow':
      return fields.text || ''
    case 'prompt':
      return [
        fields.badge || 'Prompt',
        fields.title || '',
        'Copy prompt',
        fields.text || '',
        fields.collapsible ? 'Show full prompt ↓' : '',
      ].join(' ')
    case 'disclosure':
      return [
        fields.summaryTitle || '',
        fields.summarySubtitle || '',
        ...(fields.sections || []).map(
          (section: any) =>
            `${section.kicker || ''} ${section.heading || ''} ${contentPlainText(section.body)}`,
        ),
      ].join(' ')
    case 'callout':
      return `${fields.label || ''} ${lexicalStateText(fields.body)}`
    case 'code':
      return [fields.language, fields.filename, fields.code, fields.caption].filter(Boolean).join(' ')
    case 'table':
      return [
        ...(fields.columns || []).map((c: any) => c.label),
        ...(fields.rows || []).flatMap((row: any) =>
          (row.cells || []).map((cell: any) => tableCellPlainText(cell.text || '')),
        ),
        fields.caption || '',
      ].join(' ')
    case 'buttonLink':
      return `${fields.label || ''} ${fields.note || ''}`
    case 'download':
      return `${fields.label || ''} ${fields.note || ''}`
    case 'figure':
      return fields.caption || ''
    case 'faq':
      return (fields.items || [])
        .map(
          (item: any, index: number) =>
            `${String(index + 1).padStart(2, '0')} ${item.question || ''} ${lexicalStateText(item.answer)}`,
        )
        .join(' ')
    case 'legacyVisual':
      return parseDoc(fields.html || '').textContent || ''
    default:
      throw new Error(`No plain-text extractor for block type "${fields.blockType}"`)
  }
}

export function contentPlainText(state: LexicalState): string {
  return (state.root.children || [])
    .map((node: LexicalNode) =>
      node.type === 'block' ? blockPlainText(node.fields || {}) : lexicalNodeText(node),
    )
    .join(' ')
}

export function countBlocks(content: LexicalState): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const node of content.root.children) {
    if (node.type === 'block') {
      const type = node.fields?.blockType || 'unknown'
      counts[type] = (counts[type] || 0) + 1
    } else {
      counts[node.type] = (counts[node.type] || 0) + 1
    }
  }
  return counts
}

/** Replace a placeholder field on every block of a given type (used for media IDs). */
export function replaceBlockField(
  state: LexicalState,
  blockType: string,
  field: string,
  value: unknown,
): void {
  for (const node of state.root.children) {
    if (node.type === 'block' && node.fields?.blockType === blockType) {
      node.fields[field] = value
    }
  }
}

export function anchorNode(anchor: string): LexicalNode {
  return blockNode('anchor', { anchor })
}

export { heading }
