import { getPayload } from 'payload'
import config from '@payload-config'
import { appAuth } from '@/lib/app-auth'
import { logAnalyticsEvent } from '@/lib/analytics'
import { REPORT_REASONS } from '@/lib/sibarbe-domain'

export async function POST(request: Request) {
  if (
    !request.headers.get('content-type')?.includes('application/json') ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    return Response.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return Response.json({ error: 'Isian tidak valid.' }, { status: 400 })
    }
    const reasonValid = REPORT_REASONS.some((r) => r.value === body.reason)
    if (!reasonValid || (typeof body.listingId !== 'string' && typeof body.listingId !== 'number')) {
      return Response.json({ error: 'Pilih barang dan alasan laporan yang valid.' }, { status: 400 })
    }
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : ''
    const payload = await getPayload({ config })
    const user = await appAuth.currentUser()
    const listing = await payload
      .findByID({
        collection: 'listings',
        id: body.listingId,
        depth: 0,
        overrideAccess: true,
        disableErrors: true,
      })
      .catch(() => null)

    if (!listing) {
      return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 })
    }

    await payload.create({
      collection: 'reports',
      overrideAccess: true,
      data: {
        listing: listing.id as never,
        reporter: user ? (user.id as never) : undefined,
        reason: body.reason,
        notes: notes || undefined,
        status: 'baru',
      },
    })

    await payload
      .update({
        collection: 'listings',
        id: listing.id,
        overrideAccess: true,
        data: { reportCount: (listing.reportCount ?? 0) + 1 },
      })
      .catch(() => null)

    void logAnalyticsEvent(payload, {
      event: 'report_submit',
      city: listing.city,
      area: listing.area,
      listingId: listing.id,
      userId: user?.id,
      meta: { reason: body.reason },
    })

    return Response.json({ ok: true })
  } catch {
    return Response.json({ error: 'Laporan gagal dikirim. Coba lagi.' }, { status: 500 })
  }
}
