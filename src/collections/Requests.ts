import type { Access, CollectionConfig } from 'payload'
import { AREA_TYPES, CITIES, LISTING_CATEGORIES } from '../lib/sibarbe-domain'

const ownerOrStaff: Access = ({ req }) =>
  req.user?.collection === 'admins'
    ? true
    : req.user?.collection === 'users'
      ? { owner: { equals: req.user.id } }
      : false

export const Requests: CollectionConfig = {
  slug: 'requests',
  admin: {
    useAsTitle: 'title',
    group: 'Sibarbe',
    defaultColumns: ['title', 'city', 'area', 'price', 'status', 'createdAt'],
  },
  access: {
    create: ({ req }) => req.user?.collection === 'users',
    read: ownerOrStaff,
    update: ({ req }) => req.user?.collection === 'admins',
    delete: ({ req }) => req.user?.collection === 'admins',
  },
  hooks: {
    beforeValidate: [
      ({ data, req, operation }) => {
        if (data && req.user?.collection === 'users' && operation === 'create') {
          data.owner = req.user.id
          if (!data.expiresAt) {
            data.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
          }
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 80 },
    {
      name: 'category',
      type: 'select',
      options: [...LISTING_CATEGORIES],
    },
    { name: 'price', label: 'Budget maksimal', type: 'number', required: true, min: 1000, max: 100000000 },
    { name: 'city', type: 'select', options: [...CITIES], required: true },
    { name: 'area', type: 'text', required: true, maxLength: 100 },
    {
      name: 'areaType',
      label: 'Tipe area',
      type: 'select',
      options: AREA_TYPES.map((a) => ({ label: a.label, value: a.value })),
    },
    { name: 'whatsapp', label: 'Nomor WhatsApp pembeli', type: 'text', maxLength: 30 },
    { name: 'description', type: 'textarea', maxLength: 2000 },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      access: { create: () => false, update: () => false },
    },
    {
      name: 'status',
      type: 'select',
      options: ['new', 'matched', 'completed', 'expired'],
      defaultValue: 'new',
      access: { create: () => false, update: ({ req }) => req.user?.collection === 'admins' },
    },
    {
      name: 'matchedListing',
      label: 'Listing yang dicocokkan',
      type: 'relationship',
      relationTo: 'listings',
      access: { create: ({ req }) => req.user?.collection === 'admins', update: ({ req }) => req.user?.collection === 'admins' },
    },
    { name: 'expiresAt', type: 'date' },
  ],
}
