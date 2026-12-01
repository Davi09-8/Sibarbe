import type { Access, CollectionConfig, Where } from 'payload'

const participantOrStaff: Access = ({ req }): boolean | Where =>
  req.user?.collection === 'admins'
    ? true
    : req.user?.collection === 'users'
      ? { reporter: { equals: req.user.id } }
      : false
const staffOnly: Access = ({ req }) => req.user?.collection === 'admins'

export const Disputes: CollectionConfig = {
  slug: 'disputes',
  admin: {
    group: 'Sibarbe',
    defaultColumns: ['deal', 'listing', 'status', 'decision', 'createdAt'],
  },
  access: {
    read: participantOrStaff,
    create: staffOnly,
    update: staffOnly,
    delete: staffOnly,
  },
  fields: [
    { name: 'deal', type: 'relationship', relationTo: 'deals', required: true, index: true },
    { name: 'listing', type: 'relationship', relationTo: 'listings', required: true },
    { name: 'reporter', type: 'relationship', relationTo: 'users', required: true },
    { name: 'reason', type: 'textarea', required: true, maxLength: 1500 },
    { name: 'photo', type: 'upload', relationTo: 'media' },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'baru',
      required: true,
      options: [
        { label: 'Baru', value: 'baru' },
        { label: 'Ditinjau', value: 'ditinjau' },
        { label: 'Diputuskan', value: 'diputuskan' },
      ],
    },
    {
      name: 'decision',
      type: 'select',
      options: [
        { label: 'Lanjutkan selesai', value: 'lanjut_selesai' },
        { label: 'Batalkan & kembalikan tersedia', value: 'batal_tersedia' },
        { label: 'Catatan admin', value: 'catatan_admin' },
      ],
    },
    { name: 'adminNotes', type: 'textarea', maxLength: 1500 },
  ],
}
