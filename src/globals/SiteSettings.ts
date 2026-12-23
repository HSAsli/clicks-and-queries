import type { GlobalConfig } from 'payload'

import { isAdmin } from '../access'
import { nestedEditor } from '../editor/base'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site Settings',
  admin: {
    description:
      'Homepage masthead, the About and Subscribe panels (shown through the existing #about / #subscribe navigation) and the disabled Subscribe placeholder.',
  },
  access: {
    read: () => true,
    update: isAdmin,
  },
  fields: [
    {
      name: 'brand',
      label: 'Brand and homepage',
      type: 'group',
      fields: [
        { name: 'brandName', label: 'Brand name', type: 'text', required: true },
        { name: 'tagline', type: 'text', required: true },
        { name: 'homeHeading', label: 'Homepage heading', type: 'text', required: true },
        {
          name: 'description',
          label: 'Site meta description',
          type: 'textarea',
          required: true,
          admin: { description: 'Used as the default meta description for the homepage, About and Subscribe.' },
        },
      ],
    },
    {
      name: 'about',
      label: 'About panel',
      type: 'group',
      fields: [
        { name: 'heading', type: 'text', required: true },
        { name: 'eyebrow', type: 'text', required: true },
        {
          name: 'content',
          type: 'richText',
          required: true,
          editor: nestedEditor(),
        },
      ],
    },
    {
      name: 'subscribe',
      label: 'Subscribe panel',
      type: 'group',
      fields: [
        { name: 'heading', type: 'text', required: true },
        { name: 'eyebrow', type: 'text', required: true },
        {
          name: 'content',
          type: 'richText',
          required: true,
          editor: nestedEditor(),
        },
        {
          name: 'form',
          label: 'Placeholder form',
          type: 'group',
          fields: [
            { name: 'label', type: 'text', required: true },
            { name: 'inputPlaceholder', type: 'text', required: true },
            { name: 'buttonLabel', type: 'text', required: true },
            { name: 'note', type: 'textarea', required: true },
          ],
        },
      ],
    },
  ],
}
