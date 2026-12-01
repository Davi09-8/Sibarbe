import { getPayload } from 'payload'
import config from '@payload-config'
import { logAnalyticsEvent } from '@/lib/analytics'

export async function POST(request: Request) {
  if (
    !request.headers.get('content-type')?.includes('application/json') ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    return Response.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  try {
    const body = await request.json().catch(() => null)
    const token = typeof body?.token === 'string' ? body.token.trim() : ''
    const status = body?.status
    if (!token || !['available', 'reserved', 'sold'].includes(status)) {
      return Response.json({ error: 'Tautan atau status tidak valid.' }, { status: 400 })
    }
    const payload = await getPayload({ config })
    const found = await payload.find({
      collection: 'listings',
      overrideAccess: true,
      limit: 1,
      depth: 0,
      where: { statusToken: { equals: token } },
    })
    const listing = found.docs[0]
    if (!listing) {
      return Response.json({ error: 'Tautan pembaruan status tidak ditemukan.' }, { status: 404 })
    }
    if (listing.status === 'deleted' || listing.status === 'rejected') {
      return Response.json({ error: 'Listing ini sudah tidak aktif.' }, { status: 409 })
    }
    const now = Date.now()
    await payload.update({
      collection: 'listings',
      id: listing.id,
      overrideAccess: true,
      data: {
        status,
        lastConfirmedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    })
    void logAnalyticsEvent(payload, {
      event: 'listing_status_changed_via_link',
      city: listing.city,
      listingId: listing.id,
      meta: { status },
    })
    return Response.json({ ok: true, status })
  } catch {
    return Response.json({ error: 'Gagal memperbarui status.' }, { status: 500 })
  }
}
