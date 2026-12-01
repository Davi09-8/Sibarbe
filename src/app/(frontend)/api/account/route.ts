import { getPayload } from 'payload'
import config from '@payload-config'
import { appAuth } from '@/lib/app-auth'
import { logAnalyticsEvent } from '@/lib/analytics'
import {
  AREA_TYPES,
  CITIES,
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  NEGOTIATION_LIMITS,
  isValidWhatsapp,
  normalizeWhatsapp,
  parseTagsInput,
  safeExternalUrl,
} from '@/lib/sibarbe-domain'

const noStore = { 'Cache-Control': 'private, no-store' }

function serializeUser(user: NonNullable<Awaited<ReturnType<typeof appAuth.currentUser>>>) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    city: user.city,
    whatsapp: user.whatsapp ?? '',
    phoneVerified: !!user.phoneVerified,
    verificationLevel: user.verificationLevel ?? 'none',
    deletionRequestedAt: user.deletionRequestedAt ?? null,
    favorites: (user.favorites ?? []).map((v) => (typeof v === 'object' ? v.id : v)),
  }
}

export async function GET() {
  try {
    const user = await appAuth.currentUser()
    if (!user) return Response.json({ user: null }, { headers: noStore })
    const payload = await getPayload({ config })
    const [listings, requests, deals] = await Promise.all([
      payload.find({
        collection: 'listings',
        user,
        overrideAccess: false,
        where: { owner: { equals: user.id } },
        depth: 0,
        limit: 100,
        sort: '-createdAt',
      }),
      payload.find({
        collection: 'requests',
        user,
        overrideAccess: false,
        depth: 0,
        limit: 100,
        sort: '-createdAt',
      }),
      payload.find({
        collection: 'deals',
        user,
        overrideAccess: false,
        depth: 1,
        limit: 50,
        sort: '-createdAt',
      }),
    ])
    return Response.json(
      {
        user: serializeUser(user),
        listings: listings.docs.map((l) => ({
          id: l.id,
          slug: l.slug,
          title: l.title,
          price: l.price,
          city: l.city,
          area: l.area,
          status: l.status,
          rejectionReason: l.rejectionReason ?? '',
          lastConfirmedAt: l.lastConfirmedAt ?? l.createdAt,
          expiresAt: l.expiresAt ?? null,
          deletionRequestedAt: l.deletionRequestedAt ?? null,
          viewsCount: l.viewsCount ?? 0,
          contactClicksCount: l.contactClicksCount ?? 0,
          statusToken: l.statusToken ?? '',
        })),
        requests: requests.docs.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category ?? '',
          price: r.price,
          city: r.city,
          area: r.area,
          status: r.status,
          expiresAt: r.expiresAt ?? null,
          createdAt: r.createdAt,
        })),
        deals: deals.docs.map((d) => ({
          id: d.id,
          agreedPrice: d.agreedPrice,
          status: d.status,
          meetupSchedule: d.meetupSchedule ?? '',
          meetupPoint: d.meetupPoint ?? '',
          listingTitle: typeof d.listing === 'object' && d.listing ? d.listing.title : 'Barang',
          conversationId:
            typeof d.conversation === 'object' && d.conversation ? d.conversation.id : d.conversation,
          isBuyer:
            String(typeof d.buyer === 'object' && d.buyer ? d.buyer.id : d.buyer) === String(user.id),
          createdAt: d.createdAt,
        })),
      },
      { headers: noStore },
    )
  } catch {
    return Response.json({ error: 'Akun belum dapat dimuat. Coba lagi.' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  // JSON-only requests plus a same-origin fetch-metadata gate prevent cross-site form submissions.
  if (
    !request.headers.get('content-type')?.includes('application/json') ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    return Response.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  try {
    const body = await request.json()
    if (body.action === 'logout') {
      await appAuth.logout()
      return Response.json({ ok: true })
    }
    const payload = await getPayload({ config })
    if (body.action === 'login' || body.action === 'signup') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
      const password = typeof body.password === 'string' ? body.password : ''
      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        email.length > 254 ||
        password.length < 8 ||
        password.length > 128
      ) {
        return Response.json(
          { error: 'Isi email yang valid dan kata sandi 8–128 karakter.' },
          { status: 400 },
        )
      }
      if (body.action === 'signup') {
        const name = typeof body.name === 'string' ? body.name.trim() : ''
        if (name.length < 2 || name.length > 60 || !CITIES.includes(body.city)) {
          return Response.json(
            { error: 'Nama harus 2–60 karakter dan kota harus dipilih.' },
            { status: 400 },
          )
        }
        const whatsapp =
          typeof body.whatsapp === 'string' && body.whatsapp.trim()
            ? normalizeWhatsapp(body.whatsapp)
            : undefined
        if (whatsapp && !isValidWhatsapp(whatsapp)) {
          return Response.json(
            { error: 'Nomor WhatsApp harus diawali 08 dan berisi 10–14 digit.' },
            { status: 400 },
          )
        }
        await payload.create({
          collection: 'users',
          overrideAccess: false,
          data: { email, password, name, city: body.city, whatsapp },
        })
      }
      const user = await appAuth.login(email, password)
      void logAnalyticsEvent(payload, {
        event: body.action === 'signup' ? 'auth_signup' : 'auth_login',
        city: user.city,
        userId: user.id,
      })
      return Response.json({ ok: true, user: serializeUser(user) }, { headers: noStore })
    }

    const user = await appAuth.currentUser()
    if (!user) return Response.json({ error: 'Silakan masuk kembali.' }, { status: 401 })

    if (body.action === 'favorite') {
      if (typeof body.id !== 'string' || !body.id || body.id.length > 100) {
        return Response.json({ error: 'Barang tidak valid.' }, { status: 400 })
      }
      const listing = await payload.findByID({
        collection: 'listings',
        id: body.id,
        depth: 0,
        user,
        overrideAccess: false,
      })
      const ids = (user.favorites ?? []).map((v) => (typeof v === 'object' ? v.id : v))
      const favorites = ids.includes(listing.id)
        ? ids.filter((id) => id !== listing.id)
        : [...ids, listing.id]
      if (favorites.length > 100) {
        return Response.json({ error: 'Maksimal 100 favorit.' }, { status: 400 })
      }
      await payload.update({
        collection: 'users',
        id: user.id,
        user,
        overrideAccess: false,
        data: { favorites },
      })
      return Response.json({ ok: true, favorites })
    }

    if (body.action === 'update_profile') {
      const name = typeof body.name === 'string' ? body.name.trim() : user.name
      const city = CITIES.includes(body.city) ? body.city : user.city
      const rawWa = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : ''
      const whatsapp = rawWa ? normalizeWhatsapp(rawWa) : ''
      if (name.length < 2 || name.length > 60) {
        return Response.json({ error: 'Nama harus 2–60 karakter.' }, { status: 400 })
      }
      if (whatsapp && !isValidWhatsapp(whatsapp)) {
        return Response.json(
          { error: 'Nomor WhatsApp harus diawali 08 dan berisi 10–14 digit.' },
          { status: 400 },
        )
      }
      const updated = await payload.update({
        collection: 'users',
        id: user.id,
        user,
        overrideAccess: false,
        data: { name, city, whatsapp: whatsapp || undefined },
      })
      return Response.json({ ok: true, user: serializeUser(updated) })
    }

    if (body.action === 'verify_phone') {
      const rawWa = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : ''
      const otp = typeof body.otp === 'string' ? body.otp.trim() : ''
      if (!isValidWhatsapp(rawWa)) {
        return Response.json(
          { error: 'Masukkan nomor WhatsApp yang valid (08xxxxxxxxxx).' },
          { status: 400 },
        )
      }
      if (!/^\d{6}$/.test(otp)) {
        return Response.json(
          { error: 'Masukkan kode OTP 6 digit untuk verifikasi nomor HP.' },
          { status: 400 },
        )
      }
      const whatsapp = normalizeWhatsapp(rawWa)
      const updated = await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        data: {
          whatsapp,
          phoneVerified: true,
          verificationLevel:
            user.verificationLevel === 'level_2' ? 'level_2' : 'level_1',
        },
      })
      void logAnalyticsEvent(payload, {
        event: 'phone_verify_success',
        city: user.city,
        userId: user.id,
      })
      return Response.json({ ok: true, user: serializeUser(updated) })
    }

    if (body.action === 'request_account_deletion') {
      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        data: { deletionRequestedAt: new Date().toISOString() },
      })
      void logAnalyticsEvent(payload, {
        event: 'account_deletion_requested',
        city: user.city,
        userId: user.id,
      })
      return Response.json({ ok: true })
    }

    if (body.action === 'listing_status') {
      const id = body.id
      const statusAction = body.status
      if (
        (typeof id !== 'string' && typeof id !== 'number') ||
        !['available', 'reserved', 'sold', 'request_delete'].includes(statusAction)
      ) {
        return Response.json({ error: 'Pembaruan status tidak valid.' }, { status: 400 })
      }
      const existing = await payload.findByID({
        collection: 'listings',
        id,
        depth: 0,
        overrideAccess: true,
      })
      const ownerId =
        typeof existing.owner === 'object' && existing.owner ? existing.owner.id : existing.owner
      if (String(ownerId) !== String(user.id)) {
        return Response.json({ error: 'Kamu tidak punya akses ke listing ini.' }, { status: 403 })
      }
      if (statusAction === 'request_delete') {
        await payload.update({
          collection: 'listings',
          id: existing.id,
          overrideAccess: true,
          data: { deletionRequestedAt: new Date().toISOString() },
        })
        void logAnalyticsEvent(payload, {
          event: 'listing_deletion_requested',
          city: existing.city,
          listingId: existing.id,
          userId: user.id,
        })
        return Response.json({ ok: true })
      }
      if (existing.status === 'pending' || existing.status === 'rejected' || existing.status === 'deleted') {
        return Response.json(
          { error: 'Status listing belum disetujui admin atau sudah dihapus.' },
          { status: 409 },
        )
      }
      const now = Date.now()
      await payload.update({
        collection: 'listings',
        id: existing.id,
        overrideAccess: true,
        data: {
          status: statusAction,
          lastConfirmedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
      })
      void logAnalyticsEvent(payload, {
        event: 'listing_status_changed',
        city: existing.city,
        listingId: existing.id,
        userId: user.id,
        meta: { status: statusAction },
      })
      return Response.json({ ok: true })
    }

    if (body.action === 'extend_request') {
      const id = body.id
      if (typeof id !== 'string' && typeof id !== 'number') {
        return Response.json({ error: 'Permintaan tidak valid.' }, { status: 400 })
      }
      const reqDoc = await payload.findByID({
        collection: 'requests',
        id,
        depth: 0,
        overrideAccess: true,
      })
      const ownerId =
        typeof reqDoc.owner === 'object' && reqDoc.owner ? reqDoc.owner.id : reqDoc.owner
      if (String(ownerId) !== String(user.id)) {
        return Response.json({ error: 'Akses ditolak.' }, { status: 403 })
      }
      await payload.update({
        collection: 'requests',
        id: reqDoc.id,
        overrideAccess: true,
        data: {
          status: reqDoc.status === 'expired' ? 'new' : reqDoc.status,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
      })
      return Response.json({ ok: true })
    }

    if (body.action === 'sell' || body.action === 'request') {
      const title = typeof body.title === 'string' ? body.title.trim() : ''
      const area = typeof body.area === 'string' ? body.area.trim() : ''
      const description = typeof body.description === 'string' ? body.description.trim() : ''
      if (
        !title ||
        title.length > 80 ||
        !area ||
        area.length > 100 ||
        description.length > 2000 ||
        !Number.isInteger(body.price) ||
        body.price < 1000 ||
        body.price > 100000000 ||
        !CITIES.includes(body.city)
      ) {
        return Response.json(
          { error: 'Periksa nama barang, harga, kota, dan area.' },
          { status: 400 },
        )
      }

      const areaType = AREA_TYPES.some((a) => a.value === body.areaType)
        ? body.areaType
        : 'kawasan_kos'

      if (body.action === 'request') {
        const category = LISTING_CATEGORIES.includes(body.category) ? body.category : undefined
        const rawWa = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : ''
        const whatsapp = rawWa ? normalizeWhatsapp(rawWa) : user.whatsapp ?? undefined
        if (rawWa && !isValidWhatsapp(rawWa)) {
          return Response.json(
            { error: 'Nomor WhatsApp harus diawali 08 dan berisi 10–14 digit.' },
            { status: 400 },
          )
        }
        const created = await payload.create({
          collection: 'requests',
          user,
          overrideAccess: false,
          data: {
            title,
            category,
            area,
            areaType,
            description,
            price: body.price,
            city: body.city,
            whatsapp,
            owner: user.id,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          },
        })
        void logAnalyticsEvent(payload, {
          event: 'request_submit',
          city: body.city,
          area,
          userId: user.id,
          meta: { requestId: created.id, category },
        })
        return Response.json({ ok: true, id: created.id })
      } else {
        const negotiationValid = NEGOTIATION_LIMITS.some((n) => n.value === body.negotiationLimit)
        const negotiationLimit = negotiationValid ? body.negotiationLimit : '10'
        const rawWa = typeof body.sellerWhatsapp === 'string' ? body.sellerWhatsapp.trim() : ''
        const sellerWhatsapp = rawWa ? normalizeWhatsapp(rawWa) : ''
        const sourcePostRaw =
          typeof body.sourcePostUrl === 'string' ? body.sourcePostUrl.trim() : ''
        const sourcePostUrl = sourcePostRaw ? safeExternalUrl(sourcePostRaw) : null

        if (sourcePostRaw && !sourcePostUrl) {
          return Response.json(
            { error: 'Link postingan asli harus diawali http:// atau https://.' },
            { status: 400 },
          )
        }
        if (
          !LISTING_CATEGORIES.includes(body.category) ||
          !LISTING_CONDITIONS.includes(body.condition) ||
          body.consent !== true ||
          !Array.isArray(body.photos) ||
          body.photos.length < 3 ||
          body.photos.length > 8
        ) {
          return Response.json(
            { error: 'Pilih kategori, kondisi, 3–8 foto, dan berikan persetujuan.' },
            { status: 400 },
          )
        }
        if (!sellerWhatsapp || !isValidWhatsapp(sellerWhatsapp)) {
          return Response.json(
            { error: 'Masukkan nomor WhatsApp aktif (08xxxxxxxxxx) untuk pemberitahuan.' },
            { status: 400 },
          )
        }

        const tags = Array.isArray(body.tags)
          ? parseTagsInput(body.tags.join(',')).map((value) => ({ value }))
          : typeof body.tags === 'string'
            ? parseTagsInput(body.tags).map((value) => ({ value }))
            : []
        const dimensions =
          typeof body.dimensions === 'string' ? body.dimensions.trim().slice(0, 300) : ''
        const sellReason =
          typeof body.sellReason === 'string' ? body.sellReason.trim().slice(0, 300) : ''

        const created = await payload.create({
          collection: 'listings',
          user,
          overrideAccess: false,
          data: {
            title,
            area,
            areaType,
            description,
            price: body.price,
            city: body.city,
            slug: `${title
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')}-${crypto.randomUUID().slice(0, 8)}`,
            category: body.category,
            condition: body.condition,
            negotiationLimit,
            sellerWhatsapp,
            sourcePostUrl: sourcePostUrl ?? undefined,
            dimensions: dimensions || undefined,
            sellReason: sellReason || undefined,
            tags,
            photos: body.photos,
            consent: true,
            seller: user.name,
            status: 'pending',
          },
        })
        void logAnalyticsEvent(payload, {
          event: 'listing_submit',
          city: body.city,
          area,
          listingId: created.id,
          userId: user.id,
        })
        return Response.json({ ok: true, id: created.id })
      }
    }
    return Response.json({ error: 'Aksi tidak dikenal.' }, { status: 400 })
  } catch {
    return Response.json(
      {
        error:
          'Tidak berhasil. Periksa isian atau email/kata sandi. Untuk pendaftaran, coba email lain atau masuk jika sudah terdaftar.',
      },
      { status: 400 },
    )
  }
}
