import type { Access, CollectionConfig } from 'payload'
import { REPORT_REASONS } from '../lib/sibarbe-domain'

const staffOnly: Access = ({ req }) => req.user?.collection === 'admins'

export const Reports: CollectionConfig = {
  slug: 'reports',
  admin: {
    group: 'Sibarbe',
    useAsTitle: 'reason',
    defaultColumns: ['listing', 'reason', 'status', 'createdAt'],
  },
  access: {
    create: staffOnly,
    read: staffOnly,
    update: staffOnly,
    delete: staffOnly,
  },
  fields: [
    { name: 'listing', type: 'relationship', relationTo: 'listings', required: true, index: true },
    { name: 'reporter', type: 'relationship', relationTo: 'users' },
    {
      name: 'reason',
      type: 'select',
      required: true,
      options: REPORT_REASONS.map((r) => ({ label: r.label, value: r.value })),
    },
    { name: 'notes', type: 'textarea', maxLength: 1000 },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'baru',
      required: true,
      options: [
        { label: 'Baru', value: 'baru' },
        { label: 'Ditinjau', value: 'ditinjau' },
        { label: 'Selesai', value: 'selesai' },
      ],
    },
  ],
}
