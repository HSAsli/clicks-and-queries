/**
 * Tiny, dependency-free builders for the serialized Lexical JSON stored by
 * Payload. Used by the legacy importer and by default site copy.
 */

export const FORMAT = {
  BOLD: 1,
  ITALIC: 2,
  STRIKETHROUGH: 4,
  UNDERLINE: 8,
  CODE: 16,
  SUBSCRIPT: 32,
  SUPERSCRIPT: 64,
} as const

export type TextOptions = {
  bold?: boolean
  italic?: boolean
  code?: boolean
  underline?: boolean
  strikethrough?: boolean
  highlight?: boolean
}

export type LexicalNode = Record<string, any>
export type LexicalState = { root: LexicalNode }

export function createObjectId(): string {
  const bytes = new Uint8Array(12)
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function formatOf(options: TextOptions = {}): number {
  return (
    (options.bold ? FORMAT.BOLD : 0) |
    (options.italic ? FORMAT.ITALIC : 0) |
    (options.strikethrough ? FORMAT.STRIKETHROUGH : 0) |
    (options.underline ? FORMAT.UNDERLINE : 0) |
    (options.code ? FORMAT.CODE : 0)
  )
}

export function textNode(value: string, options: TextOptions = {}): LexicalNode {
  const node: LexicalNode = {
    type: 'text',
    detail: 0,
    format: formatOf(options),
    mode: 'normal',
    style: '',
    text: value,
    version: 1,
  }
  if (options.highlight) {
    node.$ = { highlight: 'ink' }
  }
  return node
}

export function linkNode(
  url: string,
  children: LexicalNode[],
  options: { newTab?: boolean } = {},
): LexicalNode {
  return {
    type: 'link',
    version: 3,
    id: createObjectId(),
    fields: {
      linkType: 'custom',
      newTab: Boolean(options.newTab),
      url,
    },
    format: '',
    indent: 0,
    direction: null,
    children,
  }
}

export function paragraph(children: (LexicalNode | string)[]): LexicalNode {
  const kids = children
    .flatMap((child) => (typeof child === 'string' ? (child.length ? [textNode(child)] : []) : [child]))
  return {
    type: 'paragraph',
    version: 1,
    format: '',
    indent: 0,
    direction: null,
    textFormat: 0,
    textStyle: '',
    children: kids.length ? kids : [textNode('')],
  }
}

export function heading(tag: 'h2' | 'h3' | 'h4', children: (LexicalNode | string)[]): LexicalNode {
  return {
    type: 'heading',
    tag,
    version: 1,
    format: '',
    indent: 0,
    direction: null,
    children: children.map((c) => (typeof c === 'string' ? textNode(c) : c)),
  }
}

export function listItem(children: (LexicalNode | string)[], value: number): LexicalNode {
  return {
    type: 'listitem',
    version: 1,
    format: '',
    indent: 0,
    direction: null,
    value,
    children: children.map((c) => (typeof c === 'string' ? textNode(c) : c)),
  }
}

export function listNode(
  listType: 'bullet' | 'number',
  items: (LexicalNode | string)[][],
): LexicalNode {
  return {
    type: 'list',
    listType,
    tag: listType === 'number' ? 'ol' : 'ul',
    start: 1,
    version: 1,
    format: '',
    indent: 0,
    direction: null,
    children: items.map((children, index) => listItem(children, index + 1)),
  }
}

export function blockNode(blockType: string, fields: Record<string, any> = {}): LexicalNode {
  return {
    type: 'block',
    version: 2,
    format: '',
    fields: {
      id: createObjectId(),
      blockType,
      ...fields,
    },
  }
}

export function doc(children: LexicalNode[]): LexicalState {
  return {
    root: {
      type: 'root',
      version: 1,
      format: '',
      indent: 0,
      direction: 'ltr',
      children,
    },
  }
}

export function plainParagraphs(lines: string[]): LexicalState {
  return doc(lines.map((line) => paragraph([textNode(line)])))
}
