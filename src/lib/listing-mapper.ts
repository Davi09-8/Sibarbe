import type { Listing } from '@/payload-types'
import { safeExternalUrl } from './sibarbe-domain'

export type Product = {
  id: Listing['id']
  title: string
  slug: string
  price: number
  negotiationLimit: string
  category: string
  tags: string[]
  area: string
  areaType: string
  city: string
  condition: string
  status: string
  source: string
  image: string
  images: string[]
  seller: string
  verified: boolean
  createdAt: string
  lastConfirmedAt: string
  description: string
  dimensions: string
  sellReason: string
  sourcePostUrl: string | null
}

export function serializeListing(p: Listing): Product {
  const photos = (p.photos ?? [])
    .map((item) => (typeof item === 'object' && item ? item.url ?? '' : ''))
    .filter(Boolean)

  const tags = (p.tags ?? [])
    .map((t) => (typeof t === 'object' && t && typeof t.value === 'string' ? t.value.trim() : ''))
    .filter(Boolean)

  return {
    id: p.id,
    title: p.title,
    slug: p.slug ?? String(p.id),
    price: p.price,
    negotiationLimit: p.negotiationLimit ?? '10',
    category: p.category,
    tags,
    area: p.area,
    areaType: p.areaType ?? 'kawasan_kos',
    city: p.city,
    condition: p.condition,
    status: p.status,
    source: p.source ?? 'penjual_sendiri',
    image: photos[0] ?? '',
    images: photos,
    seller: p.seller,
    verified: !!p.verified,
    createdAt: p.createdAt,
    lastConfirmedAt: p.lastConfirmedAt ?? p.createdAt,
    description: p.description ?? '',
    dimensions: p.dimensions ?? '',
    sellReason: p.sellReason ?? '',
    sourcePostUrl: safeExternalUrl(p.sourcePostUrl),
  }
}
