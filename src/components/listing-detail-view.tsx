'use client'

import { useEffect, useState, type FormEvent } from 'react'
import NextImage from 'next/image'
import Link from 'next/link'
import type { Product } from '@/lib/listing-mapper'
import {
  REPORT_REASONS,
  areaTypeLabel,
  formatListingAge,
  getSafeCodSpots,
  negotiationBounds,
  negotiationLabel,
  sourceLabel,
} from '@/lib/sibarbe-domain'
import { ProductChatActions, type ChatTarget } from './chat-panel'

const rupiah = (n: number) => 'Rp' + n.toLocaleString('id-ID')

function SafeImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(!src)
  useEffect(() => {
    setFailed(!src)
  }, [src])

  if (failed) {
    return (
      <div className={`${className} flex items-center justify-center bg-blue-50 text-xs text-blue-800`}>
        <span>{alt}</span>
      </div>
    )
  }
  return (
    <NextImage
      width={1100}
      height={800}
      sizes="(max-width: 768px) 100vw, 640px"
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  )
}

export function ListingDetailView({
  product,
  similarProducts,
  onStartChat,
  onSelectSimilar,
  isStandalonePage = false,
}: {
  product: Product
  similarProducts: Product[]
  onStartChat: (intent: ChatTarget['intent']) => void
  onSelectSimilar?: (item: Product) => void
  isStandalonePage?: boolean
}) {
  const photos = product.images.length ? product.images : product.image ? [product.image] : []
  const [activePhoto, setActivePhoto] = useState(0)
  const [reporting, setReporting] = useState(false)
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0].value)
  const [reportNotes, setReportNotes] = useState('')
  const [reportBusy, setReportBusy] = useState(false)
  const [reportMsg, setReportMsg] = useState('')
  const [reportErr, setReportErr] = useState('')

  useEffect(() => {
    setActivePhoto(0)
    setReporting(false)
    setReportMsg('')
    setReportErr('')
    void fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'listing_view',
        city: product.city,
        area: product.area,
        listingId: product.id,
      }),
    }).catch(() => null)
  }, [product.id, product.city, product.area])

  const bounds = negotiationBounds(product.price, product.negotiationLimit)
  const isAvailable = product.status === 'available'
  const isReserved = product.status === 'reserved'
  const isSold = product.status === 'sold'
  const codSpots = getSafeCodSpots(product.city, product.area)

  const statusConfig: Record<string, { label: string; color: string }> = {
    available: { label: 'Tersedia', color: 'text-green-700 bg-green-50 border-green-200' },
    reserved: { label: 'Dipesan', color: 'text-amber-800 bg-amber-50 border-amber-200' },
    sold: { label: 'Terjual', color: 'text-slate-700 bg-slate-100 border-slate-200' },
    expired: { label: 'Kedaluwarsa', color: 'text-slate-600 bg-slate-100 border-slate-200' },
  }
  const badge = statusConfig[product.status] ?? statusConfig.available

  async function submitReport(e: FormEvent) {
    e.preventDefault()
    if (reportBusy) return
    setReportBusy(true)
    setReportErr('')
    setReportMsg('')
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: product.id,
          reason: reportReason,
          notes: reportNotes,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Gagal mengirim laporan.')
      setReportMsg('Laporan diterima dan akan ditinjau oleh admin Sibarbe.')
      setReportNotes('')
      setReporting(false)
    } catch (err) {
      setReportErr(err instanceof Error ? err.message : 'Laporan gagal dikirim.')
    } finally {
      setReportBusy(false)
    }
  }

  return (
    <div>
      <div className="mb-4">
        <div className="relative overflow-hidden rounded-xl bg-slate-100">
          <SafeImage
            src={photos[activePhoto] ?? ''}
            alt={`${product.title} — foto ${activePhoto + 1}`}
            className="aspect-[1.45] w-full object-cover"
          />
          {photos.length > 1 && (
            <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
              {activePhoto + 1} / {photos.length}
            </span>
          )}
        </div>
        {photos.length > 1 && (
          <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
            {photos.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setActivePhoto(idx)}
                aria-label={`Lihat foto ${idx + 1}`}
                className={`h-14 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                  idx === activePhoto ? 'border-[#356fa3]' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <SafeImage src={src} alt={`${product.title} ${idx + 1}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${badge.color}`}>
          ● {badge.label}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
          {product.condition}
        </span>
        <span className="rounded-full bg-[#edf4fb] px-2.5 py-1 text-xs font-medium text-[#356e9e]">
          {sourceLabel(product.source)}
        </span>
      </div>

      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#243c4f]">{product.title}</h1>
      <p className="mt-2 text-2xl font-bold text-[#3979b5]">{rupiah(product.price)}</p>
      <p className="mt-1 text-xs font-medium text-slate-600">
        {negotiationLabel(product.negotiationLimit)}
        {bounds.allowed && ` (rentang tawaran ${rupiah(bounds.minPrice)} – ${rupiah(bounds.maxPrice)})`}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-700">
        <span>
          📍 {product.area}, {product.city}
          {product.areaType ? ` · ${areaTypeLabel(product.areaType)}` : ''}
        </span>
        <span className="text-xs text-slate-500">
          Masuk: {formatListingAge(product.createdAt)} · Dikonfirmasi:{' '}
          {new Date(product.lastConfirmedAt).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      </div>

      {!isStandalonePage && product.slug && (
        <div className="mt-2">
          <Link
            href={`/barang/${product.slug}`}
            className="text-xs font-semibold text-[#356fa3] underline"
          >
            Buka halaman penuh barang ini ↗
          </Link>
        </div>
      )}

      <div className="my-5 rounded-xl bg-slate-50 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-[#243c4f]">
            {product.seller}{' '}
            <span className={`ml-2 text-xs font-medium ${product.verified ? 'text-green-700' : 'text-slate-500'}`}>
              {product.verified ? '✓ Penjual terverifikasi' : 'Belum diverifikasi'}
            </span>
          </p>
          <span className="text-xs text-slate-500">{product.category}</span>
        </div>
        <p className="mt-2 whitespace-pre-line leading-6 text-slate-700">
          {product.description ||
            `Barang preloved dalam kondisi ${product.condition.toLowerCase()}. Silakan cek langsung sebelum bertransaksi.`}
        </p>
        {(product.dimensions || product.sellReason) && (
          <dl className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-xs text-slate-600">
            {product.dimensions && (
              <div>
                <dt className="inline font-semibold">Ukuran/spesifikasi: </dt>
                <dd className="inline">{product.dimensions}</dd>
              </div>
            )}
            {product.sellReason && (
              <div>
                <dt className="inline font-semibold">Alasan dijual: </dt>
                <dd className="inline">{product.sellReason}</dd>
              </div>
            )}
          </dl>
        )}
        {product.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {product.tags.map((tag) => (
              <span key={tag} className="rounded-md bg-white px-2 py-0.5 text-xs text-slate-600 border border-slate-200">
                #{tag}
              </span>
            ))}
          </div>
        )}
        {product.sourcePostUrl && (
          <div className="mt-3 border-t border-slate-200 pt-3">
            <a
              href={product.sourcePostUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center text-xs font-semibold text-[#356fa3] underline"
            >
              Lihat postingan asli ↗
            </a>
          </div>
        )}
      </div>

      {isAvailable ? (
        <ProductChatActions
          allowNegotiation={bounds.allowed}
          onStart={onStartChat}
        />
      ) : isReserved ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Barang ini sedang dipesan pembeli lain.</p>
          <p className="mt-1 text-xs leading-5">
            Jika kesepakatan batal, status akan kembali menjadi Tersedia. Lihat barang serupa di bawah.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 text-sm text-slate-700">
          <p className="font-semibold">{isSold ? 'Barang ini sudah terjual.' : 'Barang tidak tersedia lagi.'}</p>
          <p className="mt-1 text-xs">Tombol Chat dan Tawar dinonaktifkan. Cek barang serupa di bawah.</p>
        </div>
      )}

      <div className="mt-4 rounded-xl border border-[#dce8f2] bg-[#f6fafe] p-4 text-xs leading-6 text-[#355775]">
        <p className="font-semibold text-[#243c4f]">Tips aman transaksi COD:</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          <li>Cek kondisi dan fungsi barang secara langsung sebelum membayar.</li>
          <li>Bertemu di tempat ramai dan terang. Jangan transfer uang sebelum melihat barang.</li>
          {codSpots.length > 0 && (
            <li>Saran titik temu di {product.city}: {codSpots.slice(0, 2).join(', ')}.</li>
          )}
        </ul>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setReporting(!reporting)}
          className="min-h-11 text-xs font-semibold text-slate-600 hover:text-red-700 underline"
        >
          {reporting ? 'Tutup form laporan' : 'Laporkan barang ini'}
        </button>
        <span className="text-xs text-slate-500">Nomor WhatsApp penjual dirahasiakan demi keamanan</span>
      </div>

      {reportMsg && (
        <p role="status" className="mt-2 rounded-lg bg-green-50 p-3 text-xs font-medium text-green-800">
          {reportMsg}
        </p>
      )}
      {reportErr && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-xs text-red-800">
          {reportErr}
        </p>
      )}

      {reporting && (
        <form onSubmit={submitReport} className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="block text-xs font-semibold text-slate-700">
            Alasan laporan
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Catatan tambahan (opsional)
            <textarea
              value={reportNotes}
              onChange={(e) => setReportNotes(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Ceritakan singkat kendala atau kejanggalan listing ini…"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal"
            />
          </label>
          <button
            disabled={reportBusy}
            className="min-h-11 rounded-lg bg-red-700 px-4 text-xs font-semibold text-white disabled:opacity-50"
          >
            {reportBusy ? 'Mengirim…' : 'Kirim laporan ke admin'}
          </button>
        </form>
      )}

      {similarProducts.length > 0 && (
        <div className="mt-6 border-t border-slate-200 pt-5">
          <h2 className="text-sm font-semibold text-[#243c4f]">Barang serupa di {product.city}</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {similarProducts.slice(0, 4).map((item) =>
              onSelectSimilar ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSimilar(item)}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left hover:border-[#356fa3]"
                >
                  <div className="aspect-[1.4] bg-slate-100">
                    <SafeImage src={item.image} alt={item.title} className="h-full w-full object-cover" />
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-xs font-semibold text-[#243c4f]">{item.title}</p>
                    <p className="mt-1 text-sm font-bold text-[#356fa3]">{rupiah(item.price)}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.area}</p>
                  </div>
                </button>
              ) : (
                <Link
                  key={item.id}
                  href={`/barang/${item.slug}`}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left hover:border-[#356fa3]"
                >
                  <div className="aspect-[1.4] bg-slate-100">
                    <SafeImage src={item.image} alt={item.title} className="h-full w-full object-cover" />
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-xs font-semibold text-[#243c4f]">{item.title}</p>
                    <p className="mt-1 text-sm font-bold text-[#356fa3]">{rupiah(item.price)}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.area}</p>
                  </div>
                </Link>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  )
}
