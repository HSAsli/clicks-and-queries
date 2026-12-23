import type { Block } from 'payload'

import { editorWithBlocks, nestedEditor } from './base'

const richBody = (name: string, label = 'Body') => ({
  name,
  label,
  type: 'richText' as const,
  required: true,
  editor: nestedEditor(),
})

export const AnchorBlock: Block = {
  slug: 'anchor',
  labels: { singular: 'Jump target (anchor)', plural: 'Jump targets' },
  admin: {
    group: 'Utility',
    disableBlockName: true,
  },
  fields: [
    {
      name: 'anchor',
      label: 'Anchor ID',
      type: 'text',
      required: true,
      admin: {
        description:
          'The HTML id used by in-page links, for example "template" for #template. Place this block just before the heading or content it should jump to.',
      },
    },
    {
      name: 'sectionStart',
      label: 'Starts a new section',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          'Used by the archive guide layout so a jump target carries the 64px section gap instead of collapsing above the heading.',
      },
    },
  ],
}

export const EyebrowBlock: Block = {
  slug: 'eyebrow',
  labels: { singular: 'Eyebrow label', plural: 'Eyebrow labels' },
  admin: { group: 'Text' },
  fields: [
    {
      name: 'text',
      type: 'text',
      required: true,
      admin: {
        description: 'Small uppercase orange section label, for example "Google Search Console · Archive".',
      },
    },
  ],
}

export const PromptBlock: Block = {
  slug: 'prompt',
  labels: { singular: 'Prompt card', plural: 'Prompt cards' },
  admin: { group: 'Code' },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: { description: 'Shown beside the badge, for example "OpenCode · Create project structure".' },
    },
    {
      name: 'badge',
      type: 'text',
      required: true,
      defaultValue: 'Prompt',
    },
    {
      name: 'text',
      label: 'Prompt text',
      type: 'textarea',
      required: true,
      admin: {
        rows: 10,
        description: 'The full prompt. Line breaks are preserved; the Copy button copies this text.',
      },
    },
    {
      name: 'collapsible',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description: 'Collapse long prompts to a preview with a Show full prompt toggle.',
      },
    },
  ],
}

export const LeadBlock: Block = {
  slug: 'lead',
  labels: { singular: 'Lead paragraph', plural: 'Lead paragraphs' },
  admin: { group: 'Text' },
  fields: [
    {
      ...richBody('text', 'Paragraph'),
      admin: {
        description: 'Larger introductory paragraph, styled like the opening of the measurement-plan guide.',
      },
    },
  ],
}

export const CalloutBlock: Block = {
  slug: 'callout',
  labels: { singular: 'Callout', plural: 'Callouts' },
  admin: { group: 'Text' },
  fields: [
    {
      name: 'variant',
      type: 'select',
      required: true,
      defaultValue: 'note',
      options: [
        { label: 'Tip', value: 'tip' },
        { label: 'Warning', value: 'warning' },
        { label: 'Note', value: 'note' },
        { label: 'Important', value: 'important' },
        { label: 'Example', value: 'example' },
        { label: 'Data and method', value: 'method' },
      ],
    },
    {
      name: 'label',
      type: 'text',
      admin: {
        description: 'Optional. Leave blank to use the variant name (for example "Tip" or "Data and method").',
      },
    },
    richBody('body'),
  ],
}

export const CodeBlock: Block = {
  slug: 'code',
  labels: { singular: 'Code block', plural: 'Code blocks' },
  admin: { group: 'Code' },
  fields: [
    {
      name: 'language',
      label: 'Language label',
      type: 'text',
      required: true,
      defaultValue: 'SQL',
      admin: { description: 'Shown in the block header, for example SQL, Python, TEXT, SCOPE or FILE.' },
    },
    {
      name: 'filename',
      type: 'text',
      admin: { description: 'Optional file name or short description shown beside the language label.' },
    },
    {
      name: 'code',
      type: 'code',
      required: true,
      admin: {
        language: 'plaintext',
        description: 'The code as plain text. The frontend adds line numbers and token colours where enabled.',
      },
    },
    {
      name: 'lineNumbers',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Show line numbers. The imported measurement-plan SQL block uses them.' },
    },
    {
      name: 'copy',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Show a Copy button in the header.' },
    },
    {
      name: 'wrap',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Wrap long lines instead of scrolling horizontally.' },
    },
    {
      name: 'caption',
      type: 'textarea',
      admin: { description: 'Optional small caption shown below the block.' },
    },
  ],
}

export const TableBlock: Block = {
  slug: 'table',
  labels: { singular: 'Table', plural: 'Tables' },
  admin: { group: 'Data' },
  fields: [
    {
      name: 'caption',
      type: 'textarea',
      admin: { description: 'Optional caption shown below the table.' },
    },
    {
      name: 'ariaLabel',
      label: 'Accessible label',
      type: 'text',
      admin: { description: 'Optional description for screen readers.' },
    },
    {
      name: 'variant',
      type: 'select',
      required: true,
      defaultValue: 'standard',
      options: [
        { label: 'Standard (Orange Ink guide)', value: 'standard' },
        { label: 'Responsive (stacked on mobile)', value: 'responsive' },
        { label: 'Score comparison', value: 'score' },
        { label: 'Decision table', value: 'decision' },
        { label: 'Scrollable sample', value: 'scroll' },
        { label: 'Plain table (browser default)', value: 'plain' },
      ],
    },
    {
      name: 'wrap',
      label: 'Scrollable table wrapper',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Wrap the table in a horizontally scrollable .table-wrap container (used by the archive guide).',
      },
    },
    {
      name: 'columns',
      label: 'Columns',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        { name: 'label', type: 'text', required: true },
        {
          name: 'mobileLabel',
          label: 'Mobile label',
          type: 'text',
          admin: {
            description: 'Short label shown in the stacked mobile table. Falls back to the column label.',
          },
        },
        {
          name: 'align',
          type: 'select',
          required: true,
          defaultValue: 'left',
          options: [
            { label: 'Left', value: 'left' },
            { label: 'Right', value: 'right' },
            { label: 'Center', value: 'center' },
          ],
        },
        {
          name: 'mono',
          type: 'checkbox',
          defaultValue: false,
          admin: { description: 'Use the monospace font for this column.' },
        },
        {
          name: 'muted',
          type: 'checkbox',
          defaultValue: false,
          admin: { description: 'Use muted ink for this column.' },
        },
      ],
    },
    {
      name: 'rows',
      label: 'Rows',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        {
          name: 'cells',
          type: 'array',
          required: true,
          minRows: 1,
          fields: [
            {
              name: 'text',
              type: 'textarea',
              required: true,
              admin: {
                rows: 2,
                description:
                  'Supports **bold**, `code`, [[KPI]], [[JOIN]], column letters such as [[A]], and line breaks. A bold first line followed by a line break renders as a cell note.',
              },
            },
          ],
        },
      ],
    },
  ],
}

export const ButtonLinkBlock: Block = {
  slug: 'buttonLink',
  labels: { singular: 'Button link', plural: 'Button links' },
  admin: { group: 'Text' },
  fields: [
    { name: 'label', type: 'text', required: true },
    {
      name: 'href',
      type: 'text',
      required: true,
      admin: { description: 'An in-page anchor such as #template, a route such as /about/, or a full https:// URL.' },
    },
    {
      name: 'note',
      type: 'text',
      admin: { description: 'Optional small note shown beside the button.' },
    },
    {
      name: 'newTab',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Open an external link in a new tab with rel="noopener noreferrer".' },
    },
  ],
}

export const DownloadBlock: Block = {
  slug: 'download',
  labels: { singular: 'Download', plural: 'Downloads' },
  admin: { group: 'Media & files' },
  fields: [
    {
      name: 'file',
      type: 'relationship',
      relationTo: 'media',
      required: true,
      admin: { description: 'Upload the CSV, ZIP or other file in Media first.' },
    },
    { name: 'label', type: 'text', required: true, defaultValue: 'Download the file' },
    {
      name: 'note',
      type: 'textarea',
      admin: { description: 'Optional note shown below the button.' },
    },
  ],
}

export const FigureBlock: Block = {
  slug: 'figure',
  labels: { singular: 'Image figure', plural: 'Image figures' },
  admin: { group: 'Media & files' },
  fields: [
    {
      name: 'image',
      type: 'relationship',
      relationTo: 'media',
      required: true,
      admin: { description: 'Upload a WebP, PNG, JPEG or AVIF image in Media first.' },
    },
    {
      name: 'caption',
      type: 'textarea',
      admin: { description: 'Optional caption shown below the image.' },
    },
    {
      name: 'width',
      type: 'select',
      required: true,
      defaultValue: 'normal',
      options: [
        { label: 'Article width', value: 'normal' },
        { label: 'Wide', value: 'wide' },
      ],
    },
  ],
}

export const FaqBlock: Block = {
  slug: 'faq',
  labels: { singular: 'FAQ list', plural: 'FAQ lists' },
  admin: { group: 'Text' },
  fields: [
    {
      name: 'items',
      label: 'Questions',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        { name: 'question', type: 'text', required: true },
        {
          name: 'answer',
          type: 'richText',
          required: true,
          editor: nestedEditor(),
        },
      ],
    },
  ],
}

export const LegacyVisualBlock: Block = {
  slug: 'legacyVisual',
  labels: { singular: 'Legacy visual (HTML)', plural: 'Legacy visuals (HTML)' },
  admin: { group: 'Legacy' },
  fields: [
    {
      name: 'label',
      type: 'text',
      required: true,
      admin: {
        description: 'Internal name shown in the admin panel, for example "Bridge figure" or "Failure 01".',
      },
    },
    {
      name: 'html',
      type: 'code',
      required: true,
      admin: {
        language: 'html',
        description:
          'Sanitised static HTML for a bespoke imported diagram or layout. Scripts, event handlers and javascript: URLs are stripped before saving and rendering. Not WYSIWYG.',
      },
    },
  ],
}

/**
 * Expandable setup guide used by the archive guide. Each section renders as a
 * real <section> inside <details>, with its own rich-text body that can hold
 * callouts, code, prompt cards, tables and paragraphs.
 */
export const createDisclosureBlock = (detailBlocks: Block[]): Block => ({
  slug: 'disclosure',
  labels: { singular: 'Setup disclosure', plural: 'Setup disclosures' },
  admin: { group: 'Layout' },
  fields: [
    { name: 'summaryTitle', type: 'text', required: true },
    { name: 'summarySubtitle', type: 'text' },
    {
      name: 'sections',
      label: 'Sections',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        { name: 'kicker', type: 'text' },
        { name: 'heading', type: 'text', required: true },
        {
          name: 'anchor',
          type: 'text',
          admin: { description: 'Optional HTML id for the section heading, for example "python-install".' },
        },
        {
          name: 'body',
          type: 'richText',
          required: true,
          editor: editorWithBlocks(detailBlocks),
        },
      ],
    },
  ],
})

export const articleBaseBlocks: Block[] = [
  AnchorBlock,
  LeadBlock,
  EyebrowBlock,
  CalloutBlock,
  CodeBlock,
  PromptBlock,
  TableBlock,
  ButtonLinkBlock,
  DownloadBlock,
  FigureBlock,
  FaqBlock,
  LegacyVisualBlock,
]
