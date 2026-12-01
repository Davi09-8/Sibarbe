import { getPayload, type Payload } from 'payload'
import config from '@payload-config'
import { appAuth } from '@/lib/app-auth'
import { logAnalyticsEvent } from '@/lib/analytics'
import {
  getSafeCodSpots,
  inspectChatMessage,
  negotiationBounds,
} from '@/lib/sibarbe-domain'

type ID = string | number
type Ref = ID | { id: ID } | null | undefined
const idOf = (value: Ref) => (value && typeof value === 'object' ? value.id : (value ?? null))
const same = (a: Ref, b: Ref) => String(idOf(a)) === String(idOf(b))
const isID = (value: unknown): value is ID =>
  (typeof value === 'string' && value.length > 0 && value.length <= 64) ||
  (typeof value === 'number' && Number.isInteger(value))
const rupiah = (n: number) => 'Rp' + n.toLocaleString('id-ID')
const noStore = { 'Cache-Control': 'private, no-store' }

class ChatError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
function fail(error: unknown) {
  if (error instanceof ChatError)
    return Response.json({ error: error.message }, { status: error.status, headers: noStore })
  console.error('[chat]', error)
  return Response.json(
    { error: 'Chat belum dapat diproses. Coba lagi.' },
    { status: 503, headers: noStore },
  )
}

// Pemeriksaan peserta dilakukan di sini, karena query di bawah memakai overrideAccess.
async function ownConversation(payload: Payload, id: unknown, userID: ID) {
  const conversation = isID(id)
    ? await payload
        .findByID({
          collection: 'conversations',
          id,
          depth: 0,
          overrideAccess: true,
          disableErrors: true,
        })
        .catch(() => null)
    : null
  if (!conversation || (!same(conversation.buyer, userID) && !same(conversation.seller, userID)))
    throw new ChatError('Percakapan tidak ditemukan.', 404)
  return conversation
}

async function findListing(payload: Payload, id: unknown) {
  return isID(id)
    ? await payload
        .findByID({
          collection: 'listings',
          id,
          depth: 0,
          overrideAccess: true,
          disableErrors: true,
        })
        .catch(() => null)
    : null
}

async function verifyOwnedMedia(payload: Payload, mediaId: unknown, userID: ID) {
  if (!isID(mediaId)) throw new ChatError('Foto lampiran tidak valid.')
  const media = await payload
    .findByID({
      collection: 'media',
      id: mediaId,
      depth: 0,
      overrideAccess: true,
      disableErrors: true,
    })
    .catch(() => null)
  if (!media) throw new ChatError('Foto tidak ditemukan.', 404)
  const creator = media.createdBy
  const creatorId =
    creator?.relationTo === 'users'
      ? typeof creator.value === 'object'
        ? creator.value.id
        : creator.value
      : null
  if (String(creatorId) !== String(userID)) {
    throw new ChatError('Foto harus berasal dari unggahan akunmu.', 403)
  }
  return media
}

async function describe(
  payload: Payload,
  conversations: Awaited<ReturnType<typeof ownConversation>>[],
  userID: ID,
) {
  if (!conversations.length) return []
  const listingIDs = conversations.map((c) => idOf(c.listing)).filter(isID)
  const userIDs = conversations
    .map((c) => idOf(same(c.buyer, userID) ? c.seller : c.buyer))
    .filter(isID)
  const [listings, users] = await Promise.all([
    payload.find({
      collection: 'listings',
      where: { id: { in: listingIDs } },
      depth: 0,
      limit: 100,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'users',
      where: { id: { in: userIDs } },
      depth: 0,
      limit: 100,
      overrideAccess: true,
    }),
  ])
  return conversations.map((c) => {
    const isBuyer = same(c.buyer, userID)
    const listing = listings.docs.find((l) => same(l.id, c.listing))
    const other = users.docs.find((u) => same(u.id, isBuyer ? c.seller : c.buyer))
    const readAt = isBuyer ? c.buyerReadAt : c.sellerReadAt
    return {
      id: c.id,
      role: isBuyer ? 'buyer' : 'seller',
      status: c.status ?? 'active',
      otherName: other?.name ?? 'Pengguna',
      listing: {
        id: listing?.id ?? null,
        slug: listing?.slug ?? '',
        title: listing?.title ?? 'Barang sudah dihapus',
        price: listing?.price ?? 0,
        status: listing?.status ?? 'deleted',
        available: listing?.status === 'available',
        negotiationLimit: listing?.negotiationLimit ?? '10',
        city: listing?.city ?? 'Malang',
        area: listing?.area ?? '',
        source: listing?.source ?? 'penjual_sendiri',
        safeCodSpots: listing ? getSafeCodSpots(listing.city, listing.area) : [],
      },
      preview: c.lastPreview ?? '',
      lastMessageAt: c.lastMessageAt ?? null,
      unread:
        !!c.lastMessageAt &&
        !same(c.lastSender, userID) &&
        (!readAt || new Date(readAt) < new Date(c.lastMessageAt)),
    }
  })
}

async function touch(
  payload: Payload,
  conversationID: ID,
  senderID: ID,
  preview: string,
  at: string,
) {
  await payload.update({
    collection: 'conversations',
    id: conversationID,
    overrideAccess: true,
    data: { lastMessageAt: at, lastSender: senderID as never, lastPreview: preview.slice(0, 120) },
  })
}

async function limitRate(payload: Payload, userID: ID) {
  const recent = await payload.count({
    collection: 'messages',
    overrideAccess: true,
    where: {
      and: [
        { sender: { equals: userID } },
        { createdAt: { greater_than: new Date(Date.now() - 60_000).toISOString() } },
      ],
    },
  })
  if (recent.totalDocs >= 20) throw new ChatError('Terlalu banyak pesan. Tunggu sebentar, ya.', 429)
}

async function createDealAndReserve(
  payload: Payload,
  params: {
    listing: NonNullable<Awaited<ReturnType<typeof findListing>>>
    conversation: Awaited<ReturnType<typeof ownConversation>>
    agreedPrice: number
    actorID: ID
    sourceAction: string
  },
) {
  const { listing, conversation, agreedPrice, actorID, sourceAction } = params
  // Update listing hanya jika masih available.
  const reserved = await payload.update({
    collection: 'listings',
    overrideAccess: true,
    where: { and: [{ id: { equals: listing.id } }, { status: { equals: 'available' } }] },
    data: {
      status: 'reserved',
      lastConfirmedAt: new Date().toISOString(),
    },
  })
  if (!reserved.docs.length) {
    throw new ChatError('Barang sudah dipesan atau terjual.', 409)
  }

  const now = new Date().toISOString()
  const deal = await payload.create({
    collection: 'deals',
    overrideAccess: true,
    data: {
      listing: listing.id as never,
      conversation: conversation.id as never,
      buyer: idOf(conversation.buyer) as never,
      seller: idOf(conversation.seller) as never,
      agreedPrice,
      status: 'reserved',
      autoConfirmAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      auditLog: [{ at: now, actorId: String(actorID), action: sourceAction, price: agreedPrice }],
    },
  })

  // Tolak otomatis tawaran pending di percakapan lain untuk barang yang sama (FR-94).
  const otherConvs = await payload.find({
    collection: 'conversations',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    where: {
      and: [{ listing: { equals: listing.id } }, { id: { not_equals: conversation.id } }],
    },
  })
  for (const other of otherConvs.docs) {
    const pendingInOther = await payload.update({
      collection: 'messages',
      overrideAccess: true,
      where: {
        and: [{ conversation: { equals: other.id } }, { offerStatus: { equals: 'pending' } }],
      },
      data: { offerStatus: 'rejected' },
    })
    if (pendingInOther.docs.length) {
      const note =
        'Terima kasih atas tawaranmu. Barang ini sudah sepakat dengan pembeli lain dan berstatus dipesan.'
      const sysMsg = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: other.id as never,
          sender: actorID as never,
          kind: 'system',
          text: note,
        },
      })
      await touch(payload, other.id, actorID, note, sysMsg.createdAt)
    }
  }

  void logAnalyticsEvent(payload, {
    event: 'deal_created',
    city: listing.city,
    area: listing.area,
    listingId: listing.id,
    userId: actorID,
    meta: { agreedPrice, dealId: deal.id, sourceAction },
  })

  return deal
}

export async function GET(request: Request) {
  try {
    const user = await appAuth.currentUser()
    if (!user) throw new ChatError('Silakan masuk kembali.', 401)
    const payload = await getPayload({ config })
    const id = new URL(request.url).searchParams.get('id')

    if (!id) {
      const result = await payload.find({
        collection: 'conversations',
        overrideAccess: true,
        depth: 0,
        limit: 100,
        sort: '-lastMessageAt',
        where: {
          and: [
            { or: [{ buyer: { equals: user.id } }, { seller: { equals: user.id } }] },
            { lastMessageAt: { exists: true } },
          ],
        },
      })
      const conversations = await describe(payload, result.docs, user.id)
      return Response.json(
        { conversations, unread: conversations.filter((c) => c.unread).length },
        { headers: noStore },
      )
    }

    const conversationID = payload.db.defaultIDType === 'number' ? Number(id) : id
    const found = await ownConversation(payload, conversationID, user.id)
    const [[conversation], messages, deals] = await Promise.all([
      describe(payload, [found], user.id),
      payload.find({
        collection: 'messages',
        overrideAccess: true,
        depth: 1,
        limit: 200,
        sort: '-createdAt',
        where: { conversation: { equals: found.id } },
      }),
      payload.find({
        collection: 'deals',
        overrideAccess: true,
        depth: 1,
        limit: 5,
        sort: '-createdAt',
        where: { conversation: { equals: found.id } },
      }),
    ])

    // Tandai tawaran yang sudah melewati batas 24 jam sebagai kedaluwarsa (FR-92).
    const nowMs = Date.now()
    for (const m of messages.docs) {
      if (
        m.kind === 'offer' &&
        m.offerStatus === 'pending' &&
        m.expiresAt &&
        Date.parse(m.expiresAt) < nowMs
      ) {
        m.offerStatus = 'expired'
        await payload
          .update({
            collection: 'messages',
            id: m.id,
            overrideAccess: true,
            data: { offerStatus: 'expired' },
          })
          .catch(() => null)
      }
    }

    const offerRoundsUsed = messages.docs.filter((m) => m.kind === 'offer').length
    const latestDeal = deals.docs[0] ?? null

    return Response.json(
      {
        conversation,
        offerRoundsUsed,
        deal: latestDeal
          ? {
              id: latestDeal.id,
              agreedPrice: latestDeal.agreedPrice,
              status: latestDeal.status,
              meetupSchedule: latestDeal.meetupSchedule ?? '',
              meetupPoint: latestDeal.meetupPoint ?? '',
              handoverConfirmedAt: latestDeal.handoverConfirmedAt ?? null,
              handoverProofUrl:
                typeof latestDeal.handoverProof === 'object' && latestDeal.handoverProof
                  ? latestDeal.handoverProof.url ?? ''
                  : '',
              createdAt: latestDeal.createdAt,
            }
          : null,
        messages: messages.docs.reverse().map((m) => ({
          id: m.id,
          mine: same(m.sender, user.id),
          kind: m.kind,
          text: m.text ?? '',
          amount: m.amount ?? 0,
          round: m.round ?? 1,
          expiresAt: m.expiresAt ?? null,
          offerStatus: m.offerStatus ?? null,
          flagged: !!m.flagged,
          attachmentUrl:
            typeof m.attachment === 'object' && m.attachment ? m.attachment.url ?? '' : '',
          createdAt: m.createdAt,
        })),
      },
      { headers: noStore },
    )
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request) {
  if (
    !request.headers.get('content-type')?.includes('application/json') ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    return Response.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 })
  }
  try {
    const user = await appAuth.currentUser()
    if (!user) throw new ChatError('Silakan masuk kembali.', 401)
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') throw new ChatError('Isian tidak valid.')
    const payload = await getPayload({ config })

    if (body.action === 'start') {
      const listing = await findListing(payload, body.listingId)
      if (!listing) throw new ChatError('Barang tidak ditemukan.', 404)
      const sellerID = idOf(listing.owner)
      if (sellerID === null) {
        throw new ChatError(
          'Ini barang contoh tanpa akun penjual, jadi belum bisa di-chat.',
          409,
        )
      }
      if (same(sellerID, user.id)) {
        throw new ChatError(
          'Ini barangmu sendiri. Pesan dari pembeli akan muncul di menu Chat.',
          409,
        )
      }
      const key = `${listing.id}:${user.id}`
      const lookup = () =>
        payload.find({
          collection: 'conversations',
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { key: { equals: key } },
        })
      const existing = (await lookup()).docs[0]
      if (existing) return Response.json({ conversationId: existing.id })
      if (listing.status !== 'available') {
        throw new ChatError('Barang ini sudah tidak tersedia.', 409)
      }
      try {
        const created = await payload.create({
          collection: 'conversations',
          overrideAccess: true,
          data: {
            key,
            listing: listing.id as never,
            buyer: user.id as never,
            seller: sellerID as never,
            status: 'active',
          },
        })
        await payload
          .update({
            collection: 'listings',
            id: listing.id,
            overrideAccess: true,
            data: { contactClicksCount: (listing.contactClicksCount ?? 0) + 1 },
          })
          .catch(() => null)
        void logAnalyticsEvent(payload, {
          event: 'chat_start',
          city: listing.city,
          area: listing.area,
          listingId: listing.id,
          userId: user.id,
        })
        return Response.json({ conversationId: created.id })
      } catch (error) {
        const raced = (await lookup()).docs[0]
        if (raced) return Response.json({ conversationId: raced.id })
        throw error
      }
    }

    const conversation = await ownConversation(payload, body.conversationId, user.id)

    if (body.action === 'read') {
      const seen = Date.parse(body.seenAt)
      if (!conversation.lastMessageAt || Number.isNaN(seen)) return Response.json({ ok: true })
      const readAt = new Date(Math.min(seen, Date.parse(conversation.lastMessageAt))).toISOString()
      await payload.update({
        collection: 'conversations',
        id: conversation.id,
        overrideAccess: true,
        data: same(conversation.buyer, user.id)
          ? { buyerReadAt: readAt }
          : { sellerReadAt: readAt },
      })
      return Response.json({ ok: true })
    }

    if (body.action === 'block' || body.action === 'report') {
      const reason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim().slice(0, 500)
          : body.action === 'block'
            ? 'Pengguna memblokir percakapan'
            : 'Percakapan dilaporkan pengguna'
      await payload.update({
        collection: 'conversations',
        id: conversation.id,
        overrideAccess: true,
        data: {
          status: body.action === 'block' ? 'blocked' : 'reported',
          blockedBy: user.id as never,
          reportedReason: reason,
          reportedAt: new Date().toISOString(),
        },
      })
      return Response.json({ ok: true })
    }

    if ((conversation.status ?? 'active') !== 'active') {
      throw new ChatError('Percakapan ini telah diblokir atau dilaporkan dan tidak dapat menerima pesan baru.', 403)
    }

    if (body.action === 'send') {
      const rawText = typeof body.text === 'string' ? body.text.trim() : ''
      const hasAttachment = isID(body.attachmentId)
      if ((!rawText && !hasAttachment) || rawText.length > 1000) {
        throw new ChatError('Pesan harus berisi 1–1.000 karakter atau lampiran foto.')
      }
      await limitRate(payload, user.id)
      const attachment = hasAttachment
        ? await verifyOwnedMedia(payload, body.attachmentId, user.id)
        : null
      const inspection = rawText
        ? inspectChatMessage(rawText)
        : { sanitized: '', flagged: false, reasons: [], warning: null }
      const message = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: conversation.id as never,
          sender: user.id as never,
          kind: 'text',
          text: inspection.sanitized || '[Foto terlampir]',
          attachment: attachment ? (attachment.id as never) : undefined,
          flagged: inspection.flagged,
          flagReason: inspection.reasons.join(', ') || undefined,
        },
      })
      await touch(
        payload,
        conversation.id,
        user.id,
        inspection.sanitized || '[Foto terlampir]',
        message.createdAt,
      )
      return Response.json({ ok: true, warning: inspection.warning })
    }

    if (body.action === 'offer') {
      const listing = await findListing(payload, idOf(conversation.listing))
      if (!listing || listing.status !== 'available') {
        throw new ChatError('Barang sudah tidak tersedia untuk ditawar.', 409)
      }
      const bounds = negotiationBounds(listing.price, listing.negotiationLimit)
      if (!bounds.allowed) {
        throw new ChatError(
          'Penjual menetapkan harga pas untuk barang ini. Gunakan tombol Sepakat harga pas.',
          400,
        )
      }
      if (!Number.isInteger(body.amount) || body.amount < bounds.minPrice || body.amount > bounds.maxPrice) {
        throw new ChatError(
          `Tawaran harus berada dalam rentang ${rupiah(bounds.minPrice)} sampai ${rupiah(bounds.maxPrice)} (maks. diskon ${bounds.percent}%).`,
        )
      }
      const existingOffers = await payload.count({
        collection: 'messages',
        overrideAccess: true,
        where: {
          and: [{ conversation: { equals: conversation.id } }, { kind: { equals: 'offer' } }],
        },
      })
      if (existingOffers.totalDocs >= 3) {
        throw new ChatError(
          'Batas maksimal 3 putaran tawar-menawar tercapai. Sepakati harga pas atau bahas di chat.',
          409,
        )
      }
      await limitRate(payload, user.id)
      await payload.update({
        collection: 'messages',
        overrideAccess: true,
        where: {
          and: [
            { conversation: { equals: conversation.id } },
            { offerStatus: { equals: 'pending' } },
          ],
        },
        data: { offerStatus: 'replaced' },
      })
      const round = existingOffers.totalDocs + 1
      const message = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: conversation.id as never,
          sender: user.id as never,
          kind: 'offer',
          amount: body.amount,
          round,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          offerStatus: 'pending',
        },
      })
      await touch(
        payload,
        conversation.id,
        user.id,
        `Tawaran #${round}: ${rupiah(body.amount)}`,
        message.createdAt,
      )
      void logAnalyticsEvent(payload, {
        event: 'offer_send',
        city: listing.city,
        area: listing.area,
        listingId: listing.id,
        userId: user.id,
        meta: { amount: body.amount, round },
      })
      return Response.json({ ok: true })
    }

    if (body.action === 'buy_now') {
      if (!same(conversation.buyer, user.id)) {
        throw new ChatError('Hanya pembeli yang dapat menyepakati harga pas.', 403)
      }
      const listing = await findListing(payload, idOf(conversation.listing))
      if (!listing || listing.status !== 'available') {
        throw new ChatError('Barang sudah tidak tersedia.', 409)
      }
      const deal = await createDealAndReserve(payload, {
        listing,
        conversation,
        agreedPrice: listing.price,
        actorID: user.id,
        sourceAction: 'buy_now',
      })
      const note = `Pembeli sepakat membeli dengan harga pas ${rupiah(listing.price)}. Barang kini berstatus Dipesan. Silakan atur jadwal dan titik temu aman.`
      const msg = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: conversation.id as never,
          sender: user.id as never,
          kind: 'system',
          text: note,
        },
      })
      await touch(payload, conversation.id, user.id, note, msg.createdAt)
      return Response.json({ ok: true, dealId: deal.id })
    }

    if (body.action === 'respond') {
      const decision = body.decision as 'accepted' | 'rejected' | 'cancelled'
      if (!['accepted', 'rejected', 'cancelled'].includes(decision)) {
        throw new ChatError('Keputusan tidak dikenal.')
      }
      const message = isID(body.messageId)
        ? await payload
            .findByID({
              collection: 'messages',
              id: body.messageId,
              depth: 0,
              overrideAccess: true,
              disableErrors: true,
            })
            .catch(() => null)
        : null
      if (!message || message.kind !== 'offer' || !same(message.conversation, conversation.id)) {
        throw new ChatError('Tawaran tidak ditemukan.', 404)
      }
      if (message.expiresAt && Date.parse(message.expiresAt) < Date.now()) {
        await payload.update({
          collection: 'messages',
          id: message.id,
          overrideAccess: true,
          data: { offerStatus: 'expired' },
        })
        throw new ChatError('Tawaran ini sudah kedaluwarsa (melewati 24 jam).', 409)
      }
      const mine = same(message.sender, user.id)
      if (decision === 'cancelled' ? !mine : mine) {
        throw new ChatError(
          mine
            ? 'Tawaranmu harus dijawab oleh lawan bicara.'
            : 'Hanya pengirim yang bisa membatalkan tawaran.',
          403,
        )
      }
      const listing = await findListing(payload, idOf(conversation.listing))
      if (decision === 'accepted') {
        if (!listing || listing.status !== 'available') {
          throw new ChatError('Barang sudah tidak tersedia.', 409)
        }
      }
      const updated = await payload.update({
        collection: 'messages',
        overrideAccess: true,
        where: { and: [{ id: { equals: message.id } }, { offerStatus: { equals: 'pending' } }] },
        data: { offerStatus: decision },
      })
      if (!updated.docs.length) throw new ChatError('Tawaran ini sudah tidak aktif.', 409)

      if (decision === 'accepted' && listing) {
        await createDealAndReserve(payload, {
          listing,
          conversation,
          agreedPrice: message.amount ?? listing.price,
          actorID: user.id,
          sourceAction: 'offer_accepted',
        })
      }

      const label = { accepted: 'diterima', rejected: 'ditolak', cancelled: 'dibatalkan' }[decision]
      await touch(
        payload,
        conversation.id,
        user.id,
        `Tawaran ${rupiah(message.amount ?? 0)} ${label}`,
        new Date().toISOString(),
      )
      return Response.json({ ok: true })
    }

    if (body.action === 'set_meetup') {
      const meetupSchedule = typeof body.meetupSchedule === 'string' ? body.meetupSchedule.trim() : ''
      const meetupPoint = typeof body.meetupPoint === 'string' ? body.meetupPoint.trim() : ''
      if (!meetupSchedule || meetupSchedule.length > 160 || !meetupPoint || meetupPoint.length > 200) {
        throw new ChatError('Isi jadwal dan titik temu serah terima dengan lengkap.')
      }
      const deals = await payload.find({
        collection: 'deals',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        sort: '-createdAt',
        where: { conversation: { equals: conversation.id } },
      })
      const deal = deals.docs[0]
      if (!deal || !['reserved', 'handover'].includes(deal.status)) {
        throw new ChatError('Tidak ada deal aktif untuk diatur serah terimanya.', 409)
      }
      const log = Array.isArray(deal.auditLog) ? deal.auditLog : []
      await payload.update({
        collection: 'deals',
        id: deal.id,
        overrideAccess: true,
        data: {
          status: 'handover',
          meetupSchedule,
          meetupPoint,
          autoConfirmAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
          auditLog: [
            ...log,
            {
              at: new Date().toISOString(),
              actorId: String(user.id),
              action: 'set_meetup',
              meetupSchedule,
              meetupPoint,
            },
          ],
        },
      })
      const note = `Jadwal serah terima diatur: ${meetupSchedule} di ${meetupPoint}.`
      const msg = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: conversation.id as never,
          sender: user.id as never,
          kind: 'system',
          text: note,
        },
      })
      await touch(payload, conversation.id, user.id, note, msg.createdAt)
      return Response.json({ ok: true })
    }

    if (body.action === 'confirm_handover') {
      if (!same(conversation.buyer, user.id)) {
        throw new ChatError('Hanya pembeli yang mengonfirmasi penerimaan barang dengan foto bukti.', 403)
      }
      const proofMedia = await verifyOwnedMedia(payload, body.proofMediaId, user.id)
      const deals = await payload.find({
        collection: 'deals',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        sort: '-createdAt',
        where: { conversation: { equals: conversation.id } },
      })
      const deal = deals.docs[0]
      if (!deal || !['reserved', 'handover'].includes(deal.status)) {
        throw new ChatError('Deal tidak berada dalam status serah terima.', 409)
      }
      const now = new Date().toISOString()
      const log = Array.isArray(deal.auditLog) ? deal.auditLog : []
      await payload.update({
        collection: 'deals',
        id: deal.id,
        overrideAccess: true,
        data: {
          status: 'completed',
          handoverProof: proofMedia.id as never,
          handoverConfirmedAt: now,
          confirmedBy: 'buyer',
          auditLog: [
            ...log,
            { at: now, actorId: String(user.id), action: 'confirm_handover', proofId: String(proofMedia.id) },
          ],
        },
      })
      const listing = await findListing(payload, idOf(conversation.listing))
      if (listing) {
        await payload.update({
          collection: 'listings',
          id: listing.id,
          overrideAccess: true,
          data: { status: 'sold', lastConfirmedAt: now },
        })
        void logAnalyticsEvent(payload, {
          event: 'handover_confirmed',
          city: listing.city,
          area: listing.area,
          listingId: listing.id,
          userId: user.id,
          meta: { dealId: deal.id, agreedPrice: deal.agreedPrice },
        })
      }
      const note = 'Barang dikonfirmasi diterima oleh pembeli beserta foto bukti. Status barang menjadi Terjual.'
      const msg = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: conversation.id as never,
          sender: user.id as never,
          kind: 'system',
          text: note,
          attachment: proofMedia.id as never,
        },
      })
      await touch(payload, conversation.id, user.id, note, msg.createdAt)
      return Response.json({ ok: true })
    }

    if (body.action === 'cancel_deal') {
      const deals = await payload.find({
        collection: 'deals',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        sort: '-createdAt',
        where: { conversation: { equals: conversation.id } },
      })
      const deal = deals.docs[0]
      if (!deal || !['reserved', 'handover'].includes(deal.status)) {
        throw new ChatError('Tidak ada deal aktif yang dapat dibatalkan.', 409)
      }
      const now = new Date().toISOString()
      const log = Array.isArray(deal.auditLog) ? deal.auditLog : []
      await payload.update({
        collection: 'deals',
        id: deal.id,
        overrideAccess: true,
        data: {
          status: 'cancelled',
          auditLog: [...log, { at: now, actorId: String(user.id), action: 'cancel_deal' }],
        },
      })
      const listing = await findListing(payload, idOf(conversation.listing))
      if (listing && listing.status === 'reserved') {
        await payload.update({
          collection: 'listings',
          id: listing.id,
          overrideAccess: true,
          data: { status: 'available', lastConfirmedAt: now },
        })
      }
      const note = 'Deal dibatalkan. Barang kembali berstatus Tersedia.'
      const msg = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: conversation.id as never,
          sender: user.id as never,
          kind: 'system',
          text: note,
        },
      })
      await touch(payload, conversation.id, user.id, note, msg.createdAt)
      return Response.json({ ok: true })
    }

    if (body.action === 'open_dispute') {
      if (!same(conversation.buyer, user.id)) {
        throw new ChatError('Hanya pembeli yang dapat mengajukan sengketa.', 403)
      }
      const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
      if (!reason || reason.length > 1500) {
        throw new ChatError('Jelaskan alasan pengajuan sengketa (maks. 1.500 karakter).')
      }
      const deals = await payload.find({
        collection: 'deals',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        sort: '-createdAt',
        where: { conversation: { equals: conversation.id } },
      })
      const deal = deals.docs[0]
      if (!deal || !['reserved', 'handover', 'completed'].includes(deal.status)) {
        throw new ChatError('Deal belum dapat disengketakan.', 409)
      }
      if (deal.handoverConfirmedAt) {
        const elapsed = Date.now() - Date.parse(deal.handoverConfirmedAt)
        if (elapsed > 24 * 60 * 60 * 1000) {
          throw new ChatError('Batas waktu pengajuan sengketa (24 jam setelah serah terima) telah lewat.', 409)
        }
      }
      const photo = isID(body.photoId)
        ? await verifyOwnedMedia(payload, body.photoId, user.id)
        : null
      const listingId = idOf(conversation.listing)
      const dispute = await payload.create({
        collection: 'disputes',
        overrideAccess: true,
        data: {
          deal: deal.id as never,
          listing: listingId as never,
          reporter: user.id as never,
          reason,
          photo: photo ? (photo.id as never) : undefined,
          status: 'baru',
        },
      })
      const now = new Date().toISOString()
      const log = Array.isArray(deal.auditLog) ? deal.auditLog : []
      await payload.update({
        collection: 'deals',
        id: deal.id,
        overrideAccess: true,
        data: {
          status: 'disputed',
          auditLog: [
            ...log,
            { at: now, actorId: String(user.id), action: 'open_dispute', disputeId: String(dispute.id) },
          ],
        },
      })
      const listing = await findListing(payload, listingId)
      if (listing) {
        void logAnalyticsEvent(payload, {
          event: 'dispute_opened',
          city: listing.city,
          area: listing.area,
          listingId: listing.id,
          userId: user.id,
          meta: { disputeId: dispute.id },
        })
      }
      const note = 'Pembeli mengajukan sengketa. Tim admin Sibarbe akan meninjau percakapan dan bukti foto.'
      const msg = await payload.create({
        collection: 'messages',
        overrideAccess: true,
        data: {
          conversation: conversation.id as never,
          sender: user.id as never,
          kind: 'system',
          text: note,
        },
      })
      await touch(payload, conversation.id, user.id, note, msg.createdAt)
      return Response.json({ ok: true, disputeId: dispute.id })
    }

    throw new ChatError('Aksi tidak dikenal.')
  } catch (error) {
    return fail(error)
  }
}
