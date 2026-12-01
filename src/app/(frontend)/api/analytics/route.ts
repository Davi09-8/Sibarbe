import { getPayload } from 'payload'
import config from '@payload-config'
import { appAuth } from '@/lib/app-auth'
import { logAnalyticsEvent } from '@/lib/analytics'

const ALLOWED_EVENTS = new Set([
  'home_view',
  'search_filter',
  'search_empty',
  'listing_view',
  'chat_start',
])

export async function POST(request: Request) {
  if (
    !request.headers.get('content-type')?.includes('application/json') ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    return Response.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || !ALLOWED_EVENTS.has(body.event)) {
      return Response.json({ ok: false }, { status: 400 })
    }
    const payload = await getPayload({ config })
    const user = await appAuth.currentUser().catch(() => null)

    if (
      body.event === 'listing_view' &&
      (typeof body.listingId === 'string' || typeof body.listingId === 'number')
    ) {
      const listing = await payload
        .findByID({
          collection: 'listings',
          id: body.listingId,
          depth: 0,
          overrideAccess: true,
          disableErrors: true,
        })
        .catch(() => null)
      if (listing) {
        await payload
          .update({
            collection: 'listings',
            id: listing.id,
            overrideAccess: true,
            data: { viewsCount: (listing.viewsCount ?? 0) + 1 },
          })
          .catch(() => null)
      }
    }

    await logAnalyticsEvent(payload, {
      event: body.event,
      city: typeof body.city === 'string' ? body.city : undefined,
      area: typeof body.area === 'string' ? body.area : undefined,
      listingId:
        typeof body.listingId === 'string' || typeof body.listingId === 'number'
          ? body.listingId
          : undefined,
      userId: user?.id,
      meta: typeof body.meta === 'object' && body.meta ? body.meta : undefined,
    })

    return Response.json({ ok: true })
  } catch {
    return Response.json({ ok: false })
  }
}
