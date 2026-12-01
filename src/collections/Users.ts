import type { CollectionConfig, FieldAccess } from 'payload'
import { CITIES } from '../lib/sibarbe-domain'

const staff: FieldAccess = ({ req }) => req.user?.collection === 'admins'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: { tokenExpiration: 60 * 60 * 24 * 7, maxLoginAttempts: 8, lockTime: 600000 },
  admin: { useAsTitle: 'name', group: 'Sibarbe' },
  access: {
    admin: () => false,
    create: () => true,
    read: ({ req }) =>
      req.user?.collection === 'admins'
        ? true
        : req.user?.collection === 'users'
          ? { id: { equals: req.user.id } }
          : false,
    update: ({ req }) =>
      req.user?.collection === 'admins'
        ? true
        : req.user?.collection === 'users'
          ? { id: { equals: req.user.id } }
          : false,
    delete: () => false,
  },
  fields: [
    { name: 'name', type: 'text', required: true, minLength: 2, maxLength: 60 },
    { name: 'city', type: 'select', options: [...CITIES], defaultValue: 'Malang', required: true },
    { name: 'whatsapp', label: 'Nomor WhatsApp', type: 'text', maxLength: 30 },
    {
      name: 'phoneVerified',
      label: 'Nomor HP terverifikasi',
      type: 'checkbox',
      defaultValue: false,
      access: { create: staff, update: staff },
    },
    {
      name: 'verificationLevel',
      label: 'Tingkat verifikasi',
      type: 'select',
      defaultValue: 'none',
      options: [
        { label: 'Belum terverifikasi', value: 'none' },
        { label: 'Tingkat 1 (WhatsApp aktif)', value: 'level_1' },
        { label: 'Tingkat 2 (Identitas / KTM tercek admin)', value: 'level_2' },
      ],
      access: { create: staff, update: staff },
    },
    {
      name: 'deletionRequestedAt',
      label: 'Tanggal permintaan hapus akun',
      type: 'date',
      access: { create: staff, update: staff },
    },
    { name: 'favorites', type: 'relationship', relationTo: 'listings', hasMany: true },
  ],
}
