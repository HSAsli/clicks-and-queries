import type { CollectionConfig } from 'payload'

import { isAdmin } from '../access'

export const Authors: CollectionConfig = {
  slug: 'authors',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'role', 'updatedAt'],
  },
  access: {
    create: isAdmin,
    delete: isAdmin,
    read: () => true,
    update: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'text',
      admin: {
        description: 'Optional public role shown after the name in the byline.',
      },
    },
    {
      name: 'bio',
      type: 'textarea',
    },
    {
      name: 'url',
      type: 'text',
      admin: {
        description: 'Optional author page URL. Left blank for the imported placeholder; the byline then keeps the source href="#".',
      },
    },
    {
      name: 'sourceKey',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        hidden: true,
        description: 'Stable key used by the legacy importer.',
      },
    },
  ],
}
