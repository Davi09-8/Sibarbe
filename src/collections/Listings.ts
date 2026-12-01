import type { Access, CollectionConfig, FieldAccess, Where } from 'payload'
import {
  AREA_TYPES,
  CITIES,
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  LISTING_SOURCES,
  LISTING_STATUSES,
  NEGOTIATION_LIMITS,
} from '../lib/sibarbe-domain'

const staff: FieldAccess = ({ req }) => req.user?.collection === 'admins'
const staffOrOwnerRead: FieldAccess = ({ req, doc }) => {
  if (req.user?.collection === 'admins') return true
  if (req.user?.collection !== 'users' || !doc) return false
  const ownerId = typeof doc.owner === 'object' ? doc.owner?.id : doc.owner
  return String(ownerId) === String(req.user.id)
}
const owned: Access = ({ req }) =>
  req.user?.collection === 'admins'
    ? true
    : req.user?.collection === 'users'
      ? { owner: { equals: req.user.id } }
      : false

const publicStatuses = ['available', 'reserved', 'sold']

export const Listings: CollectionConfig = {
  slug: 'listings',
  admin: {
    useAsTitle: 'title',
    group: 'Sibarbe',
    defaultColumns: ['title', 'city', 'area', 'price', 'status', 'source', 'createdAt'],
  },
  access: {
    create: ({ req }) => req.user?.collection === 'users' || req.user?.collection === 'admins',
    read: ({ req }): boolean | Where =>
      req.user?.collection === 'admins'
        ? true
        : req.user?.collection === 'users'
          ? { or: [{ status: { in: publicStatuses } }, { owner: { equals: req.user.id } }] }
          : { status: { in: publicStatuses } },
    update: owned,
    delete: ({ req }) => req.user?.collection === 'admins',
  },
  hooks: {
    beforeValidate: [
      async ({ data, req, operation }) => {
        if (data && req.user?.collection === 'users' && operation === 'create') {
          const now = Date.now()
          data.owner = req.user.id
          data.seller = req.user.name
          data.status = 'pending'
          data.verified = false
          data.source = 'penjual_sendiri'
          data.consentAt = new Date(now).toISOString()
          data.lastConfirmedAt = new Date(now).toISOString()
          data.expiresAt = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString()
          data.statusToken = crypto.randomUUID()
          data.viewsCount = 0
          data.contactClicksCount = 0
          data.reportCount = 0
        }
        if (data && req.user?.collection === 'admins' && operation === 'create') {
          const now = Date.now()
          if (!data.consentAt && data.consent) data.consentAt = new Date(now).toISOString()
          if (!data.lastConfirmedAt) data.lastConfirmedAt = new Date(now).toISOString()
          if (!data.expiresAt) data.expiresAt = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString()
          if (!data.statusToken) data.statusToken = crypto.randomUUID()
        }
        if (data && req.user?.collection === 'users' && data.photos) {
          if (!Array.isArray(data.photos) || new Set(data.photos).size !== data.photos.length)
            throw new Error('Pilih foto yang berbeda.')
          for (const id of data.photos) {
            const media = await req.payload.findByID({
              collection: 'media',
              id,
              req,
              user: req.user,
              overrideAccess: false,
              depth: 0,
            })
            const creator = media.createdBy
            if (
              creator?.relationTo !== 'users' ||
              (typeof creator.value === 'object' ? creator.value.id : creator.value) !== req.user.id
            )
              throw new Error('Foto harus berasal dari unggahan akunmu.')
          }
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 80 },
    { name: 'slug', type: 'slug', useAsSlug: 'title', index: true },
    { name: 'price', type: 'number', required: true, min: 1000, max: 100000000 },
    {
      name: 'negotiationLimit',
      label: 'Batas nego',
      type: 'select',
      defaultValue: '10',
      options: NEGOTIATION_LIMITS.map((n) => ({ label: n.label, value: n.value })),
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [...LISTING_CATEGORIES],
    },
    {
      name: 'tags',
      type: 'array',
      maxRows: 8,
      fields: [{ name: 'value', type: 'text', required: true, maxLength: 32 }],
    },
    {
      name: 'condition',
      type: 'select',
      required: true,
      options: [...LISTING_CONDITIONS],
    },
    { name: 'city', type: 'select', required: true, options: [...CITIES] },
    { name: 'area', type: 'text', required: true, maxLength: 100 },
    {
      name: 'areaType',
      label: 'Tipe area',
      type: 'select',
      defaultValue: 'kawasan_kos',
      options: AREA_TYPES.map((a) => ({ label: a.label, value: a.value })),
    },
    { name: 'description', type: 'textarea', maxLength: 2000 },
    { name: 'dimensions', label: 'Ukuran & spesifikasi', type: 'text', maxLength: 300 },
    { name: 'sellReason', label: 'Alasan menjual', type: 'text', maxLength: 300 },
    { name: 'sourcePostUrl', label: 'Link postingan asli', type: 'text', maxLength: 500 },
    {
      name: 'photos',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      required: true,
      minRows: 3,
      maxRows: 8,
    },
    {
      name: 'consent',
      type: 'checkbox',
      required: true,
      validate: (v: unknown) => v === true || 'Persetujuan diperlukan.',
    },
    { name: 'consentAt', type: 'date', admin: { readOnly: true } },
    {
      name: 'sellerWhatsapp',
      label: 'Nomor WhatsApp penjual (privat)',
      type: 'text',
      maxLength: 30,
      access: { read: staffOrOwnerRead },
    },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      access: { create: staff, update: staff, read: ({ req }) => !!req.user },
    },
    { name: 'seller', type: 'text', required: true, access: { create: staff, update: staff } },
    {
      name: 'source',
      label: 'Sumber listing',
      type: 'select',
      defaultValue: 'penjual_sendiri',
      options: LISTING_SOURCES.map((s) => ({ label: s.label, value: s.value })),
      access: { create: staff, update: staff },
    },
    {
      name: 'verified',
      type: 'checkbox',
      defaultValue: false,
      access: { create: staff, update: staff },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      required: true,
      options: LISTING_STATUSES.map((s) => ({ label: s.label, value: s.value })),
      access: { create: staff, update: staff },
    },
    { name: 'rejectionReason', label: 'Alasan penolakan', type: 'textarea', access: { create: staff, update: staff } },
    { name: 'lastConfirmedAt', type: 'date', access: { create: staff, update: staff } },
    { name: 'reminderSentAt', type: 'date', access: { create: staff, update: staff } },
    { name: 'expiresAt', type: 'date', access: { create: staff, update: staff } },
    {
      name: 'statusToken',
      type: 'text',
      index: true,
      access: { create: staff, update: staff, read: staffOrOwnerRead },
    },
    { name: 'deletionRequestedAt', type: 'date', access: { create: staff, update: staff } },
    { name: 'viewsCount', type: 'number', defaultValue: 0, access: { create: staff, update: staff } },
    { name: 'contactClicksCount', type: 'number', defaultValue: 0, access: { create: staff, update: staff } },
    { name: 'reportCount', type: 'number', defaultValue: 0, access: { create: staff, update: staff } },
  ],
}
