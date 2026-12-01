'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { compressImageForUpload } from './account-panels'
import {
  QUICK_REPLIES_SELLER,
  allowedQuickOffers,
  inspectChatMessage,
  negotiationBounds,
  negotiationLabel,
  sourceLabel,
} from '@/lib/sibarbe-domain'

type ID = string | number
export type ChatTarget = { listingId: ID; intent: 'chat' | 'offer' | 'buy_now' }
type Conversation = {
  id: ID
  role: 'buyer' | 'seller'
  status: 'active' | 'blocked' | 'reported'
  otherName: string
  listing: {
    id: ID | null
    slug: string
    title: string
    price: number
    status: string
    available: boolean
    negotiationLimit: string
    city: string
    area: string
    source: string
    safeCodSpots: string[]
  }
  preview: string
  lastMessageAt: string | null
  unread: boolean
}
type DealInfo = {
  id: ID
  agreedPrice: number
  status: 'reserved' | 'handover' | 'completed' | 'disputed' | 'cancelled'
  meetupSchedule: string
  meetupPoint: string
  handoverConfirmedAt: string | null
  handoverProofUrl: string
  createdAt: string
}
type Message = {
  id: ID
  mine: boolean
  kind: 'text' | 'offer' | 'system'
  text: string
  amount: number
  round: number
  expiresAt: string | null
  offerStatus: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'replaced' | 'expired' | null
  flagged: boolean
  attachmentUrl: string
  createdAt: string
}

const READ_EVENT = 'sibarbe:chat-read'
const rupiah = (n: number) => 'Rp' + n.toLocaleString('id-ID')
const time = (value: string) =>
  new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const primary =
  'min-h-11 rounded-lg bg-[#356fa3] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:bg-slate-400'
const secondary =
  'min-h-11 rounded-lg border border-[#9bbbd4] bg-white px-4 text-sm font-semibold text-[#356e9e] disabled:cursor-wait disabled:opacity-60'
const input = 'min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm'

async function chatRequest(url: string, body?: Record<string, unknown>) {
  const response = await fetch(
    url,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  )
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Terjadi kendala. Coba lagi.')
  return result
}
const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Terjadi kendala. Coba lagi.'

// Memuat ulang secara berkala selama tab terlihat, tanpa permintaan yang menumpuk.
function usePolling(task: () => Promise<void>, delay: number) {
  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function run(first: boolean) {
      if (first || !document.hidden) await task()
      if (!stopped) timer = setTimeout(() => void run(false), delay)
    }
    void run(true)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [task, delay])
}

export function ChatButton({ onClick }: { onClick: () => void }) {
  const [unread, setUnread] = useState(0)
  const load = useCallback(async () => {
    try {
      setUnread((await chatRequest('/api/chat')).unread)
    } catch {
      /* lencana boleh gagal diam-diam */
    }
  }, [])
  usePolling(load, 20000)
  useEffect(() => {
    const refresh = () => void load()
    window.addEventListener(READ_EVENT, refresh)
    return () => window.removeEventListener(READ_EVENT, refresh)
  }, [load])
  return (
    <button
      onClick={onClick}
      aria-label={unread ? `Chat, ${unread} belum dibaca` : 'Chat'}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-600"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.2-4.6A8 8 0 1 1 21 12Z" />
        <path d="M9 11h7M9 14h4" />
      </svg>
      {unread > 0 && (
        <span className="absolute right-0 top-0 rounded-full bg-[#c2415b] px-1.5 text-xs text-white">
          {unread}
        </span>
      )}
    </button>
  )
}

export function ProductChatActions({
  allowNegotiation = true,
  onStart,
}: {
  allowNegotiation?: boolean
  onStart: (intent: ChatTarget['intent']) => void
}) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <button className={primary} onClick={() => onStart('chat')}>
          Chat penjual
        </button>
        {allowNegotiation ? (
          <button className={secondary} onClick={() => onStart('offer')}>
            Tawar harga
          </button>
        ) : (
          <button className={secondary} onClick={() => onStart('buy_now')}>
            Sepakat harga pas
          </button>
        )}
      </div>
      <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm leading-6 text-[#355775]">
        Pembayaran dilakukan langsung saat serah terima setelah barang dicek. Jangan transfer di
        awal.
      </p>
    </div>
  )
}

export function ChatPanel({ target }: { target: ChatTarget | null }) {
  const [active, setActive] = useState<ID | null>(null)
  const [initialIntent, setInitialIntent] = useState<ChatTarget['intent']>('chat')
  const [starting, setStarting] = useState(!!target)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!target) return
    let cancelled = false
    setStarting(true)
    setError('')
    chatRequest('/api/chat', { action: 'start', listingId: target.listingId })
      .then((result) => {
        if (!cancelled) {
          setInitialIntent(target.intent)
          setActive(result.conversationId)
        }
      })
      .catch((e) => {
        if (!cancelled) setError(messageOf(e))
      })
      .finally(() => {
        if (!cancelled) setStarting(false)
      })
    return () => {
      cancelled = true
    }
  }, [target])

  if (starting) {
    return (
      <p role="status" className="py-10 text-sm text-slate-600">
        Membuka percakapan…
      </p>
    )
  }
  if (error) {
    return (
      <div className="pt-10">
        <p role="alert" className="rounded-lg bg-blue-50 p-4 text-sm leading-6 text-[#355775]">
          {error}
        </p>
        <button className={`${secondary} mt-4 w-full`} onClick={() => setError('')}>
          Lihat semua chat
        </button>
      </div>
    )
  }
  return active === null ? (
    <ConversationList
      onOpen={(id) => {
        setInitialIntent('chat')
        setActive(id)
      }}
    />
  ) : (
    <Thread
      key={active}
      id={active}
      initialIntent={initialIntent}
      onBack={() => setActive(null)}
    />
  )
}

function ConversationList({ onOpen }: { onOpen: (id: ID) => void }) {
  const [items, setItems] = useState<Conversation[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try {
      setItems((await chatRequest('/api/chat')).conversations)
      setError('')
    } catch (e) {
      setError(messageOf(e))
    }
  }, [])
  usePolling(load, 6000)

  return (
    <div className="py-1">
      <h2 className="pr-10 text-2xl font-semibold">Chat saya</h2>
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {!items && !error && (
        <p role="status" className="py-8 text-sm text-slate-600">
          Memuat percakapan…
        </p>
      )}
      {items && !items.length && (
        <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-600">
          Belum ada percakapan. Buka salah satu barang, lalu pilih “Chat penjual” atau “Tawar
          harga”.
        </p>
      )}
      {!!items?.length && (
        <ul className="mt-5 space-y-2">
          {items.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => onOpen(c.id)}
                className={`w-full rounded-xl border p-3 text-left hover:bg-slate-50 ${
                  c.unread ? 'border-[#a6c5df] bg-[#edf4fb]' : 'border-slate-200'
                }`}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-semibold">
                    {c.otherName}
                    <span className="ml-2 font-normal text-slate-500">
                      {c.role === 'buyer'
                        ? c.listing.source === 'titip_jual_tim'
                          ? 'Admin titip jual'
                          : 'Penjual'
                        : 'Pembeli'}
                    </span>
                  </span>
                  {c.unread && (
                    <span className="shrink-0 rounded-full bg-[#356fa3] px-2 py-0.5 text-xs text-white">
                      Baru
                    </span>
                  )}
                </span>
                <span className="mt-1 block truncate text-sm text-[#356e9e]">
                  {c.listing.title}
                </span>
                <span className="mt-1 flex justify-between gap-3 text-sm text-slate-600">
                  <span className="truncate">{c.preview}</span>
                  {c.lastMessageAt && (
                    <span className="shrink-0 text-xs text-slate-500">{time(c.lastMessageAt)}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Thread({
  id,
  initialIntent,
  onBack,
}: {
  id: ID
  initialIntent: ChatTarget['intent']
  onBack: () => void
}) {
  const [data, setData] = useState<{
    conversation: Conversation
    offerRoundsUsed: number
    deal: DealInfo | null
    messages: Message[]
  } | null>(null)
  const [text, setText] = useState('')
  const [amount, setAmount] = useState('')
  const [offering, setOffering] = useState(initialIntent === 'offer')
  const [meetupOpen, setMeetupOpen] = useState(false)
  const [meetupSchedule, setMeetupSchedule] = useState('')
  const [meetupPoint, setMeetupPoint] = useState('')
  const [handoverOpen, setHandoverOpen] = useState(false)
  const [disputeOpen, setDisputeOpen] = useState(false)
  const [disputeReason, setDisputeReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [loadError, setLoadError] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const sequence = ++latest.current
    try {
      const result = await chatRequest(`/api/chat?id=${encodeURIComponent(id)}`)
      if (sequence !== latest.current) return
      setData(result)
      setLoadError('')
      if (result.conversation.unread) {
        await chatRequest('/api/chat', {
          action: 'read',
          conversationId: id,
          seenAt: result.conversation.lastMessageAt,
        })
        window.dispatchEvent(new Event(READ_EVENT))
      }
    } catch (e) {
      if (sequence === latest.current) setLoadError(messageOf(e))
    }
  }, [id])

  usePolling(load, 4000)

  const count = data?.messages.length ?? 0
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [count])

  async function act(body: Record<string, unknown>) {
    if (busy) return null
    setBusy(true)
    setError('')
    try {
      const result = await chatRequest('/api/chat', { ...body, conversationId: id })
      if (result?.warning) setWarning(result.warning)
      await load()
      return result
    } catch (e) {
      setError(messageOf(e))
      await load()
      return null
    } finally {
      setBusy(false)
    }
  }

  async function uploadSinglePhoto(file: File): Promise<ID> {
    const compressed = await compressImageForUpload(file)
    const form = new FormData()
    form.set('file', compressed)
    const response = await fetch('/api/upload', { method: 'POST', body: form })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.error || 'Foto gagal diunggah.')
    return result.id
  }

  async function send(e: FormEvent) {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    const result = await act({ action: 'send', text: value })
    if (result) setText('')
  }

  async function sendAttachment(file: File | undefined) {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      const attachmentId = await uploadSinglePhoto(file)
      await chatRequest('/api/chat', {
        action: 'send',
        conversationId: id,
        text: text.trim(),
        attachmentId,
      })
      setText('')
      await load()
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  async function offer(e: FormEvent) {
    e.preventDefault()
    if (await act({ action: 'offer', amount: Number(amount) })) {
      setAmount('')
      setOffering(false)
    }
  }

  async function submitMeetup(e: FormEvent) {
    e.preventDefault()
    if (await act({ action: 'set_meetup', meetupSchedule, meetupPoint })) {
      setMeetupOpen(false)
    }
  }

  async function submitHandover(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const file = formData.get('proof')
    if (!(file instanceof File) || !file.size) {
      setError('Unggah 1 foto bukti serah terima barang.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const proofMediaId = await uploadSinglePhoto(file)
      await chatRequest('/api/chat', {
        action: 'confirm_handover',
        conversationId: id,
        proofMediaId,
      })
      setHandoverOpen(false)
      await load()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function submitDispute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const file = formData.get('photo')
    setBusy(true)
    setError('')
    try {
      let photoId: ID | undefined
      if (file instanceof File && file.size > 0) {
        photoId = await uploadSinglePhoto(file)
      }
      await chatRequest('/api/chat', {
        action: 'open_dispute',
        conversationId: id,
        reason: disputeReason,
        photoId,
      })
      setDisputeOpen(false)
      setDisputeReason('')
      await load()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  const statusMap = {
    pending: 'Menunggu jawaban',
    accepted: '✓ Diterima',
    rejected: 'Ditolak',
    cancelled: 'Dibatalkan',
    replaced: 'Diganti tawaran baru',
    expired: 'Kedaluwarsa (24 jam)',
  }

  const conversation = data?.conversation
  const deal = data?.deal ?? null
  const roundsUsed = data?.offerRoundsUsed ?? 0
  const bounds = conversation
    ? negotiationBounds(conversation.listing.price, conversation.listing.negotiationLimit)
    : { allowed: false, percent: 0, minPrice: 0, maxPrice: 0 }
  const quickOffers = conversation
    ? allowedQuickOffers(conversation.listing.price, conversation.listing.negotiationLimit)
    : []
  const liveInspection = text ? inspectChatMessage(text) : null

  return (
    <div className="py-1">
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="min-h-11 text-sm font-semibold text-[#356fa3]">
          ← Semua chat
        </button>
        {conversation && conversation.status === 'active' && (
          <div className="flex gap-3 text-xs">
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ action: 'report', reason: 'Dilaporkan dari chat' })}
              className="min-h-9 text-slate-500 hover:text-red-700 underline"
            >
              Laporkan
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ action: 'block' })}
              className="min-h-9 text-slate-500 hover:text-red-700 underline"
            >
              Blokir
            </button>
          </div>
        )}
      </div>

      {!data && (
        <p role={loadError ? 'alert' : 'status'} className="py-8 text-sm text-slate-600">
          {loadError || 'Memuat pesan…'}
        </p>
      )}

      {data && conversation && (
        <>
          <div className="mt-1 rounded-xl bg-[#edf4fa] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">
                {conversation.otherName}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  {conversation.role === 'buyer'
                    ? sourceLabel(conversation.listing.source)
                    : 'Pembeli'}
                </span>
              </h2>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#356fa3]">
                {negotiationLabel(conversation.listing.negotiationLimit)}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#355775]">
              {conversation.listing.title} · <strong>{rupiah(conversation.listing.price)}</strong>
            </p>
            {!conversation.listing.available && !deal && (
              <p className="mt-1 text-xs font-medium text-amber-800">
                Status barang: {conversation.listing.status}
              </p>
            )}
          </div>

          {deal && (
            <div className="mt-3 rounded-xl border border-[#b6d1e6] bg-[#f7fbff] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#243c4f]">
                  Deal: {rupiah(deal.agreedPrice)} · Status: {deal.status.toUpperCase()}
                </span>
                {deal.meetupSchedule && (
                  <span className="text-slate-600">
                    📅 {deal.meetupSchedule} · {deal.meetupPoint}
                  </span>
                )}
              </div>

              {['reserved', 'handover'].includes(deal.status) && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMeetupSchedule(deal.meetupSchedule || '')
                      setMeetupPoint(
                        deal.meetupPoint || conversation.listing.safeCodSpots[0] || '',
                      )
                      setMeetupOpen(!meetupOpen)
                    }}
                    className="min-h-9 rounded-md border border-[#9bbbd4] bg-white px-3 font-semibold text-[#356fa3]"
                  >
                    Atur titik temu
                  </button>
                  {conversation.role === 'buyer' && (
                    <button
                      type="button"
                      onClick={() => setHandoverOpen(!handoverOpen)}
                      className="min-h-9 rounded-md bg-green-700 px-3 font-semibold text-white"
                    >
                      Barang diterima
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act({ action: 'cancel_deal' })}
                    className="min-h-9 px-2 font-medium text-red-700 underline"
                  >
                    Batalkan deal
                  </button>
                </div>
              )}

              {['handover', 'completed'].includes(deal.status) &&
                conversation.role === 'buyer' && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setDisputeOpen(!disputeOpen)}
                      className="text-[11px] font-semibold text-red-700 underline"
                    >
                      Barang tidak sesuai? Ajukan sengketa
                    </button>
                  </div>
                )}

              {meetupOpen && (
                <form onSubmit={submitMeetup} className="mt-3 space-y-2 border-t border-slate-200 pt-2.5">
                  <input
                    required
                    value={meetupSchedule}
                    onChange={(e) => setMeetupSchedule(e.target.value)}
                    placeholder="Contoh: Besok sore jam 16.30"
                    className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm"
                  />
                  <input
                    required
                    value={meetupPoint}
                    onChange={(e) => setMeetupPoint(e.target.value)}
                    placeholder="Titik temu ramai dan terang"
                    className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm"
                  />
                  {conversation.listing.safeCodSpots.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {conversation.listing.safeCodSpots.map((spot) => (
                        <button
                          key={spot}
                          type="button"
                          onClick={() => setMeetupPoint(spot)}
                          className="rounded bg-white px-2 py-1 text-[11px] text-[#356fa3] border border-slate-200"
                        >
                          + {spot}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    disabled={busy}
                    className="min-h-9 rounded-md bg-[#356fa3] px-3 font-semibold text-white"
                  >
                    Simpan jadwal temu
                  </button>
                </form>
              )}

              {handoverOpen && (
                <form
                  onSubmit={submitHandover}
                  className="mt-3 space-y-2 border-t border-slate-200 pt-2.5"
                >
                  <p className="font-medium text-slate-700">
                    Unggah 1 foto barang saat diterima sebagai bukti serah terima (wajib):
                  </p>
                  <input
                    name="proof"
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    className="block w-full text-xs"
                  />
                  <button
                    disabled={busy}
                    className="min-h-9 rounded-md bg-green-700 px-3 font-semibold text-white"
                  >
                    {busy ? 'Mengunggah…' : 'Konfirmasi barang diterima'}
                  </button>
                </form>
              )}

              {disputeOpen && (
                <form
                  onSubmit={submitDispute}
                  className="mt-3 space-y-2 border-t border-slate-200 pt-2.5"
                >
                  <textarea
                    required
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    rows={2}
                    placeholder="Jelaskan masalah barang atau transaksi…"
                    className="w-full rounded-md border border-slate-300 bg-white p-2 text-sm"
                  />
                  <input
                    name="photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="block w-full text-xs"
                  />
                  <button
                    disabled={busy}
                    className="min-h-9 rounded-md bg-red-700 px-3 font-semibold text-white"
                  >
                    Kirim sengketa ke admin
                  </button>
                </form>
              )}
            </div>
          )}

          <div
            ref={box}
            role="log"
            aria-label="Isi percakapan"
            className="mt-3 flex h-[34dvh] min-h-[200px] flex-col gap-3 overflow-y-auto px-1 py-2"
          >
            {!data.messages.length && (
              <p className="m-auto max-w-[260px] text-center text-sm leading-6 text-slate-500">
                Mulai percakapan. Tanyakan kondisi barang atau ajukan tawaran.
              </p>
            )}
            {data.messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] shrink-0 ${
                  m.kind === 'system'
                    ? 'self-center text-center max-w-[95%]'
                    : m.mine
                      ? 'self-end text-right'
                      : 'self-start'
                }`}
              >
                {m.kind === 'system' ? (
                  <div className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
                    <p>{m.text}</p>
                    {m.attachmentUrl && (
                      <img
                        src={m.attachmentUrl}
                        alt="Bukti serah terima"
                        className="mx-auto mt-2 max-h-36 rounded-lg object-cover"
                      />
                    )}
                  </div>
                ) : m.kind === 'offer' ? (
                  <div className="rounded-xl border border-[#a6c5df] bg-white p-3 text-left">
                    <p className="text-xs font-semibold text-slate-500">
                      {m.mine ? 'Tawaranmu' : `Tawaran dari ${conversation.otherName}`} · Putaran{' '}
                      {m.round}/3
                    </p>
                    <p className="mt-1 text-xl font-bold text-[#376f9f]">{rupiah(m.amount)}</p>
                    <p
                      className={`mt-1 text-sm font-medium ${
                        m.offerStatus === 'accepted'
                          ? 'text-green-700'
                          : m.offerStatus === 'pending'
                            ? 'text-amber-800'
                            : 'text-slate-500'
                      }`}
                    >
                      {statusMap[m.offerStatus ?? 'pending']}
                    </p>
                    {m.offerStatus === 'pending' && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {m.mine ? (
                          <button
                            disabled={busy}
                            className={secondary}
                            onClick={() =>
                              void act({
                                action: 'respond',
                                messageId: m.id,
                                decision: 'cancelled',
                              })
                            }
                          >
                            Batalkan
                          </button>
                        ) : (
                          <>
                            <button
                              disabled={busy || !conversation.listing.available}
                              className={primary}
                              onClick={() =>
                                void act({
                                  action: 'respond',
                                  messageId: m.id,
                                  decision: 'accepted',
                                })
                              }
                            >
                              Terima
                            </button>
                            <button
                              disabled={busy}
                              className={secondary}
                              onClick={() =>
                                void act({
                                  action: 'respond',
                                  messageId: m.id,
                                  decision: 'rejected',
                                })
                              }
                            >
                              Tolak
                            </button>
                            {conversation.listing.available && roundsUsed < 3 && bounds.allowed && (
                              <button className={secondary} onClick={() => setOffering(true)}>
                                Tawar balik
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-left text-sm leading-6 ${
                      m.mine ? 'bg-[#356fa3] text-white' : 'bg-slate-100'
                    }`}
                  >
                    {m.attachmentUrl && (
                      <img
                        src={m.attachmentUrl}
                        alt="Lampiran chat"
                        className="mb-2 max-h-44 rounded-lg object-cover"
                      />
                    )}
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  </div>
                )}
                <span className="mt-1 block text-xs text-slate-500">{time(m.createdAt)}</span>
              </div>
            ))}
          </div>

          {(error || loadError) && (
            <p
              role="alert"
              className="mb-3 rounded-lg bg-red-50 p-3 text-sm leading-6 text-red-800"
            >
              {error || loadError}
            </p>
          )}

          {(warning || liveInspection?.flagged) && (
            <p role="status" className="mb-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
              {warning || liveInspection?.warning}
            </p>
          )}

          {conversation.status !== 'active' ? (
            <p className="rounded-lg bg-slate-100 p-3 text-center text-xs text-slate-600">
              Percakapan ini telah diblokir atau dilaporkan.
            </p>
          ) : (
            <>
              {offering && conversation.listing.available && (
                <form onSubmit={offer} className="mb-3 rounded-xl bg-[#f1f6fa] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-sm font-medium" htmlFor="chat-offer">
                      Tawaran (Putaran {Math.min(3, roundsUsed + 1)}/3)
                    </label>
                    <span className="text-xs text-slate-600">
                      {bounds.allowed
                        ? `${rupiah(bounds.minPrice)} – ${rupiah(bounds.maxPrice)}`
                        : 'Harga pas'}
                    </span>
                  </div>
                  {bounds.allowed && roundsUsed < 3 ? (
                    <>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {quickOffers.map((q) => (
                          <button
                            key={q.label}
                            type="button"
                            onClick={() => setAmount(String(q.amount))}
                            className="rounded-md border border-[#9bbbd4] bg-white px-2.5 py-1 text-xs font-semibold text-[#356fa3]"
                          >
                            {q.label} ({rupiah(q.amount)})
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <input
                          id="chat-offer"
                          type="number"
                          required
                          min={bounds.minPrice}
                          max={bounds.maxPrice}
                          step={1000}
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder={`${bounds.minPrice} – ${bounds.maxPrice}`}
                          className={input}
                        />
                        <button disabled={busy} className={primary}>
                          Kirim
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-slate-600">
                      {roundsUsed >= 3
                        ? 'Maksimal 3 putaran tawaran tercapai.'
                        : 'Penjual tidak membuka tawar-menawar untuk barang ini.'}
                    </p>
                  )}
                  <button
                    type="button"
                    className="mt-1 min-h-10 text-xs text-slate-600 underline"
                    onClick={() => setOffering(false)}
                  >
                    Tutup tawaran
                  </button>
                </form>
              )}

              {conversation.role === 'seller' && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {QUICK_REPLIES_SELLER.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      disabled={busy}
                      onClick={() => void act({ action: 'send', text: reply })}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={send} className="flex items-center gap-2 border-t border-slate-100 pt-3">
                <label
                  title="Kirim foto"
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
                >
                  📷
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      void sendAttachment(f)
                    }}
                  />
                </label>
                <input
                  aria-label="Tulis pesan"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={1000}
                  placeholder="Tulis pesan…"
                  className={input}
                />
                <button disabled={busy || !text.trim()} className={primary}>
                  Kirim
                </button>
              </form>

              {conversation.listing.available && !deal && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {bounds.allowed && roundsUsed < 3 && !offering && (
                    <button
                      type="button"
                      className={secondary}
                      onClick={() => setOffering(true)}
                    >
                      Tawar harga
                    </button>
                  )}
                  {conversation.role === 'buyer' && (
                    <button
                      type="button"
                      disabled={busy}
                      className={`${primary} ${!bounds.allowed || roundsUsed >= 3 || offering ? 'col-span-2' : ''}`}
                      onClick={() => void act({ action: 'buy_now' })}
                    >
                      Sepakat harga pas
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
