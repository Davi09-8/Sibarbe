import type { Payload } from 'payload'

export async function logAnalyticsEvent(
  payload: Payload,
  params: {
    event: string
    city?: string
    area?: string
    listingId?: string | number
    userId?: string | number
    meta?: Record<string, unknown>
  },
) {
  try {
    await payload.create({
      collection: 'analytics-events',
      overrideAccess: true,
      data: {
        event: params.event.slice(0, 80),
        city: params.city?.slice(0, 40),
        area: params.area?.slice(0, 100),
        listingId: params.listingId !== undefined ? String(params.listingId) : undefined,
        userId: params.userId !== undefined ? String(params.userId) : undefined,
        meta: params.meta,
      },
    })
  } catch {
    // Analitik tidak boleh menggagalkan alur utama pengguna.
  }
}
