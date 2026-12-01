import type { Access, CollectionConfig } from 'payload'

const staffOnly: Access = ({ req }) => req.user?.collection === 'admins'

export const AnalyticsEvents: CollectionConfig = {
  slug: 'analytics-events',
  admin: {
    group: 'Sibarbe',
    defaultColumns: ['event', 'city', 'area', 'createdAt'],
  },
  access: {
    read: staffOnly,
    create: staffOnly,
    update: staffOnly,
    delete: staffOnly,
  },
  fields: [
    { name: 'event', type: 'text', required: true, index: true, maxLength: 80 },
    { name: 'city', type: 'text', index: true, maxLength: 40 },
    { name: 'area', type: 'text', maxLength: 100 },
    { name: 'listingId', type: 'text', maxLength: 64 },
    { name: 'userId', type: 'text', maxLength: 64 },
    { name: 'meta', type: 'json' },
  ],
}
