import type { Access, CollectionConfig, Where } from 'payload'

const participant: Access = ({ req }): boolean | Where =>
  req.user?.collection === 'admins'
    ? true
    : req.user?.collection === 'users'
      ? {
          or: [
            { 'conversation.buyer': { equals: req.user.id } },
            { 'conversation.seller': { equals: req.user.id } },
          ] as Where[],
        }
      : false
const staffOnly: Access = ({ req }) => req.user?.collection === 'admins'

export const Messages: CollectionConfig = {
  slug: 'messages',
  admin: { group: 'Sibarbe', defaultColumns: ['conversation', 'sender', 'kind', 'flagged', 'createdAt'] },
  access: { read: participant, create: staffOnly, update: staffOnly, delete: staffOnly },
  fields: [
    {
      name: 'conversation',
      type: 'relationship',
      relationTo: 'conversations',
      required: true,
      index: true,
    },
    { name: 'sender', type: 'relationship', relationTo: 'users', required: true, index: true },
    {
      name: 'kind',
      type: 'select',
      required: true,
      options: ['text', 'offer', 'system'],
      defaultValue: 'text',
    },
    { name: 'text', type: 'textarea', maxLength: 1000 },
    { name: 'attachment', type: 'upload', relationTo: 'media' },
    { name: 'amount', type: 'number', min: 1000, max: 100000000 },
    { name: 'round', type: 'number', min: 1, max: 3 },
    { name: 'expiresAt', type: 'date' },
    {
      name: 'offerStatus',
      type: 'select',
      options: ['pending', 'accepted', 'rejected', 'cancelled', 'replaced', 'expired'],
    },
    { name: 'flagged', type: 'checkbox', defaultValue: false },
    { name: 'flagReason', type: 'text', maxLength: 200 },
  ],
}
