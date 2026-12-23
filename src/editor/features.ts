import type { Block } from 'payload'

import { editorWithBlocks } from './base'
import { articleBaseBlocks, createDisclosureBlock } from './blocks'

/**
 * Blocks allowed inside a setup-guide section (Disclosure block). Disclosure
 * itself is intentionally excluded so the editor cannot nest indefinitely.
 */
const detailBlockSlugs = new Set([
  'anchor',
  'lead',
  'eyebrow',
  'callout',
  'code',
  'table',
  'buttonLink',
  'prompt',
  'legacyVisual',
])

export const detailBlocks: Block[] = articleBaseBlocks.filter((block) =>
  detailBlockSlugs.has(block.slug),
)

export const DisclosureBlock: Block = createDisclosureBlock(detailBlocks)

export const articleBlocks: Block[] = [...articleBaseBlocks, DisclosureBlock]

/** Root editor for Posts and other public pages. */
export const articleEditor = () => editorWithBlocks(articleBlocks)
