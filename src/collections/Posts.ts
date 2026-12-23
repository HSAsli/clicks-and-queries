import type { CollectionConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../access'
import { articleEditor } from '../editor/features'
import { slugify } from '../lib/slug'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Post', plural: 'Posts' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'category', '_status', 'contentUpdatedAt'],
    description:
      'Articles for Clicks & Queries. Save as draft until reviewed, then publish to show the post on the homepage and at its public URL.',
    preview: (doc) => {
      const slug = typeof doc.slug === 'string' ? doc.slug.trim() : ''
      const secret = process.env.PREVIEW_SECRET
      const baseUrl = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/+$/, '')

      if (!slug || !secret) return null

      return `${baseUrl}/next/preview/?secret=${encodeURIComponent(secret)}&slug=${encodeURIComponent(slug)}`
    },
  },
  access: {
    create: isAdmin,
    delete: isAdmin,
    read: publishedOrAdmin,
    readVersions: isAdmin,
    update: isAdmin,
  },
  versions: {
    drafts: true,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: {
        description: 'The article H1. It does not have to match the homepage card title or SEO title.',
      },
    },
    {
      name: 'slug',
      label: 'Slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      hooks: {
        beforeValidate: [
          ({ data, value }) => {
            const current = typeof value === 'string' ? value.trim() : ''
            if (current) return slugify(current)
            const title = typeof data?.title === 'string' ? data.title : ''
            return title ? slugify(title) : value
          },
        ],
      },
      admin: {
        description: 'URL segment. The public route is /{slug}/. Auto-generated from the title when left blank.',
      },
    },
    {
      name: 'eyebrow',
      type: 'text',
      admin: {
        description: 'Small orange uppercase line above the title, for example "Measurement · Guide".',
      },
    },
    {
      name: 'excerpt',
      label: 'Excerpt / dek',
      type: 'textarea',
      admin: {
        description: 'The introductory paragraph below the article title.',
      },
    },
    {
      name: 'content',
      label: 'Article content',
      type: 'richText',
      required: true,
      editor: articleEditor(),
      admin: {
        description:
          'Use the toolbar for normal prose and the + menu to insert tables, code, callouts, downloads, FAQ lists and legacy visuals.',
      },
    },
    {
      name: 'card',
      label: 'Homepage card',
      type: 'group',
      fields: [
        {
          name: 'title',
          label: 'Card title',
          type: 'text',
          admin: { description: 'Title shown on the homepage. Falls back to the article title.' },
        },
        {
          name: 'description',
          label: 'Card description',
          type: 'textarea',
          admin: { description: 'Short summary shown on the homepage. Falls back to the excerpt.' },
        },
        {
          name: 'ariaLabel',
          label: 'Card link accessible label',
          type: 'text',
          admin: {
            description:
              'Optional aria-label for the Read more link, for example "Read more about building an analytics measurement plan".',
          },
        },
      ],
    },
    {
      name: 'seo',
      label: 'SEO',
      type: 'group',
      fields: [
        {
          name: 'title',
          label: 'SEO title',
          type: 'text',
          admin: {
            description: 'Browser tab / search title. Falls back to the article title.',
          },
        },
        {
          name: 'description',
          label: 'SEO description',
          type: 'textarea',
          admin: {
            description: 'Meta description. Falls back to the excerpt.',
          },
        },
      ],
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      required: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'authors',
      admin: {
        position: 'sidebar',
        description: 'Optional. Leave blank when the source article has no byline.',
      },
    },
    {
      name: 'styleVariant',
      label: 'Article design',
      type: 'select',
      required: true,
      defaultValue: 'measurement',
      options: [
        { label: 'Orange Ink — measurement guide', value: 'measurement' },
        { label: 'Orange Ink — archive guide (not imported yet)', value: 'archive' },
        { label: 'Orange Ink — content decay guide (not imported yet)', value: 'decay' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Which supplied article stylesheet renders this post and its legacy visuals.',
      },
    },
    {
      name: 'publishedAt',
      label: 'Publication date',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' },
        description: 'Only set this when a real publication date is known. Leave blank otherwise.',
      },
    },
    {
      name: 'contentUpdatedAt',
      label: 'Content updated date',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' },
        description: 'Shown in the byline as "Updated …" when a source article supplies one.',
      },
    },
    {
      name: 'order',
      label: 'Homepage order',
      type: 'number',
      required: true,
      defaultValue: 100,
      admin: {
        position: 'sidebar',
        description: 'Lower numbers appear first on the homepage. Imported guides use 10, 20 and 30.',
      },
    },
    {
      name: 'legacySource',
      type: 'text',
      admin: { hidden: true },
    },
    {
      name: 'legacySourceHash',
      type: 'text',
      admin: { hidden: true },
    },
  ],
}
