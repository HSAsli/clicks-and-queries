import type { JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import { RichText } from '@payloadcms/richtext-lexical/react'
import React from 'react'

/**
 * Inline formatting for nested rich-text fields (leads, callouts, FAQ answers).
 * Highlight state is stored by TextStateFeature under the "$" key.
 */
export const basicConverters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  text: (args) => {
    const rendered =
      typeof defaultConverters.text === 'function'
        ? defaultConverters.text(args)
        : (args.node as { text?: string }).text

    const state = (args.node as { $?: Record<string, string> }).$
    if (state?.highlight === 'ink') {
      return <mark className="hl">{rendered}</mark>
    }

    return rendered
  },
})

export function BasicRichText({ data }: { data: any }) {
  if (!data) return null

  return <RichText data={data} converters={basicConverters} disableContainer />
}
