import {
  BlocksFeature,
  lexicalEditor,
  TextStateFeature,
} from '@payloadcms/richtext-lexical'
import type { Block } from 'payload'

import { textState } from './textState'

const textStateFeature = () =>
  TextStateFeature({
    state: textState as unknown as Record<
      string,
      Record<string, { css: Record<string, string>; label: string }>
    >,
  })

/**
 * Rich text used inside structured blocks (lead paragraphs, callouts, FAQ
 * answers, disclosure sections). It has no BlocksFeature of its own unless
 * blocks are passed explicitly, so nested editors cannot recurse forever.
 */
export const nestedEditor = () =>
  lexicalEditor({
    features: ({ defaultFeatures }) => [...defaultFeatures, textStateFeature()],
  })

/** Editor with the standard Lexical features plus a specific block list. */
export const editorWithBlocks = (blocks: Block[]) =>
  lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      BlocksFeature({ blocks }),
      textStateFeature(),
    ],
  })
