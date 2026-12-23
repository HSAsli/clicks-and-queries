import type { CollectionConfig } from 'payload'

import { isAdmin } from '../access'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'alt', 'mimeType', 'filesize', 'updatedAt'],
  },
  access: {
    create: isAdmin,
    delete: isAdmin,
    read: () => true,
    update: isAdmin,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      admin: {
        description: 'Describe the image for screen readers. Not required for downloadable CSV/ZIP files.',
      },
    },
    {
      name: 'sourceKey',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        hidden: true,
        description: 'Stable key used by the legacy importer so re-runs reuse this file.',
      },
    },
  ],
  upload: {
    mimeTypes: [
      'image/webp',
      'image/png',
      'image/jpeg',
      'image/avif',
      'image/gif',
      'text/csv',
      'application/csv',
      'application/vnd.ms-excel',
      'application/zip',
      'application/x-zip-compressed',
    ],
  },
}
