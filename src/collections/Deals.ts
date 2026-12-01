import type { Access, CollectionConfig, Where } from 'payload'

const participant: Access = ({ req }): boolean | Where =>
  req.user?.collection === 'admins'
    ? true
    : req.user?.collection === 'users'
      ? { or: [{ buyer: { equals: req.user.id } }, { seller: { equals: req.user.id } }] as Where[] }
      : false
const staffOnly: Access = ({ req }) => req.user?.collection === 'admins'

export const Deals: CollectionConfig = {
  slug: 'deals',
  admin: {
    group: 'Sibarbe',
    defaultColumns: ['listing', 'agreedPrice', 'status', 'createdAt'],
  },
  access: {
    read: participant,
    create: staffOnly,
    update: staffOnly,
    delete: staffOnly,
  },
  fields: [
    { name: 'listing', type: 'relationship', relationTo: 'listings', required: true, index: true },
    {
      name: 'conversation',
      type: 'relationship',
      relationTo: 'conversations',
      required: true,
      index: true,
    },
    { name: 'buyer', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'seller', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'agreedPrice', type: 'number', required: true, min: 1000, max: 100000000 },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'reserved',
      required: true,
      options: [
        { label: 'Dipesan', value: 'reserved' },
        { label: 'Dalam serah terima', value: 'handover' },
        { label: 'Selesai', value: 'completed' },
        { label: 'Sengketa', value: 'disputed' },
        { label: 'Dibatalkan', value: 'cancelled' },
      ],
    },
    { name: 'meetupSchedule', label: 'Jadwal serah terima', type: 'text', maxLength: 160 },
    { name: 'meetupPoint', label: 'Titik temu aman', type: 'text', maxLength: 200 },
    { name: 'handoverProof', label: 'Foto bukti serah terima', type: 'upload', relationTo: 'media' },
    { name: 'handoverConfirmedAt', type: 'date' },
    {
      name: 'confirmedBy',
      type: 'select',
      options: ['buyer', 'auto', 'seller'],
    },
    { name: 'autoConfirmAt', type: 'date' },
    { name: 'notes', type: 'textarea', maxLength: 1000 },
    { name: 'auditLog', type: 'json' },
  ],
}
