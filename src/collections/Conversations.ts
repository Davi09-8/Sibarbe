import type { Access, CollectionConfig, Where } from 'payload'

// Peserta hanya boleh membaca percakapannya sendiri. Semua penulisan lewat /api/chat.
const participant: Access = ({ req }): boolean | Where =>
  req.user?.collection === 'admins'
    ? true
    : req.user?.collection === 'users'
      ? { or: [{ buyer: { equals: req.user.id } }, { seller: { equals: req.user.id } }] as Where[] }
      : false
const staffOnly: Access = ({ req }) => req.user?.collection === 'admins'

export const Conversations: CollectionConfig = {
  slug: 'conversations',
  admin: { useAsTitle: 'key', group: 'Sibarbe' },
  access: { read: participant, create: staffOnly, update: staffOnly, delete: staffOnly },
  fields: [
    // Satu percakapan untuk setiap pasangan barang + pembeli.
    { name: 'key', type: 'text', required: true, unique: true },
    { name: 'listing', type: 'relationship', relationTo: 'listings', required: true },
    { name: 'buyer', type: 'relationship', relationTo: 'users', required: true, index: true },
    { name: 'seller', type: 'relationship', relationTo: 'users', required: true, index: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: ['active', 'blocked', 'reported'],
    },
    { name: 'blockedBy', type: 'relationship', relationTo: 'users' },
    { name: 'reportedReason', type: 'text', maxLength: 500 },
    { name: 'reportedAt', type: 'date' },
    { name: 'lastMessageAt', type: 'date', index: true },
    { name: 'lastSender', type: 'relationship', relationTo: 'users' },
    { name: 'lastPreview', type: 'text' },
    { name: 'buyerReadAt', type: 'date' },
    { name: 'sellerReadAt', type: 'date' },
  ],
}
