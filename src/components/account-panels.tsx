'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import type { User, Listing } from '@/payload-types'
import {
  AREA_TYPES,
  CITIES,
  CITY_AREA_SUGGESTIONS,
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  NEGOTIATION_LIMITS,
} from '@/lib/sibarbe-domain'

export type PublicUser = Pick<User, 'id' | 'name' | 'email' | 'city'> & {
  whatsapp?: string
  phoneVerified?: boolean
  verificationLevel?: string
  deletionRequestedAt?: string | null
  favorites: Listing['id'][]
}

export async function accountAction(body: Record<string, unknown>) {
  const response = await fetch('/api/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await response
    .json()
    .catch(() => ({ error: 'Layanan belum merespons. Coba lagi sebentar.' }))
  if (!response.ok) throw new Error(result.error || 'Terjadi kendala. Coba lagi.')
  return result
}

// Kompres gambar di sisi klien (maks. 1280px) agar unggahan cepat di jaringan seluler (FR-24).
export async function compressImageForUpload(file: File): Promise<File> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) return file
  if (file.size <= 350 * 1024) return file
  try {
    const bitmap = await createImageBitmap(file)
    const maxDim = 1280
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const targetType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg'
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetType, 0.82),
    )
    if (!blob || blob.size >= file.size) return file
    const ext = targetType === 'image/webp' ? '.webp' : '.jpg'
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'foto-sibarbe'
    return new File([blob], `${baseName}${ext}`, { type: targetType })
  } catch {
    return file
  }
}

const field = 'mt-2 min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm'
const primary =
  'min-h-12 w-full rounded-lg bg-[#356fa3] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:bg-slate-500'

export function AuthPanel({ onSuccess }: { onSuccess: (user: PublicUser) => void }) {
  const [signup, setSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    if (busy) {
      e.preventDefault()
      return
    }
    e.preventDefault()
    setError('')
    setBusy(true)
    const form = new FormData(e.currentTarget)
    if (signup && form.get('password') !== form.get('confirm')) {
      setError('Konfirmasi kata sandi tidak sama.')
      setBusy(false)
      return
    }
    try {
      const result = await accountAction({
        action: signup ? 'signup' : 'login',
        email: form.get('email'),
        password: form.get('password'),
        name: form.get('name'),
        city: form.get('city'),
        whatsapp: form.get('whatsapp'),
      })
      onSuccess({ ...result.user, favorites: result.user.favorites ?? [] })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tidak berhasil. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="py-3">
      <span className="text-3xl font-bold tracking-[-1px] text-[#3979b5]">sibarbe.</span>
      <h2 className="mt-6 text-2xl font-semibold">
        {signup ? 'Mulai cerita barumu.' : 'Senang kamu kembali.'}
      </h2>
      <p className="mt-3 text-sm leading-6 text-slate-600">
        {signup
          ? 'Buat akun untuk menyimpan favorit, chat, menawar, dan mengirim barang.'
          : 'Masuk untuk melanjutkan aktivitasmu di Sibarbe.'}
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {signup && (
          <>
            <label className="block text-sm font-medium">
              Nama tampil
              <input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={60}
                className={field}
                placeholder="Nama panggilan atau inisial"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Kota
                <select name="city" className={field}>
                  {CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                WhatsApp (opsional)
                <input
                  name="whatsapp"
                  type="tel"
                  placeholder="08xxxxxxxxxx"
                  className={field}
                />
              </label>
            </div>
          </>
        )}
        <label className="block text-sm font-medium">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
            className={field}
            placeholder="nama@email.com"
          />
        </label>
        <label className="block text-sm font-medium">
          Kata sandi
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete={signup ? 'new-password' : 'current-password'}
            className={field}
            placeholder="Minimal 8 karakter"
          />
        </label>
        {signup && (
          <label className="block text-sm font-medium">
            Ulangi kata sandi
            <input
              name="confirm"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              className={field}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm leading-6 text-red-800">
            {error}
          </p>
        )}
        <button disabled={busy} className={primary}>
          {busy ? 'Mohon tunggu…' : signup ? 'Buat akun' : 'Masuk'}
        </button>
      </form>
      <button
        disabled={busy}
        onClick={() => {
          setSignup(!signup)
          setError('')
        }}
        className="mt-3 min-h-11 w-full text-sm font-medium text-[#356fa3]"
      >
        {signup ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
      </button>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        Tahap MVP uji coba: gunakan email & kata sandi unik. Opsi masuk Google menyusul saat
        peluncuran penuh.
      </p>
    </div>
  )
}

type AccountData = {
  user: PublicUser
  listings: {
    id: string | number
    slug?: string
    title: string
    price: number
    city: string
    area: string
    status: string
    rejectionReason?: string
    expiresAt?: string | null
    deletionRequestedAt?: string | null
    viewsCount?: number
    contactClicksCount?: number
  }[]
  requests: {
    id: string | number
    title: string
    category?: string
    price: number
    city: string
    area: string
    status: string
    expiresAt?: string | null
  }[]
  deals?: {
    id: string | number
    agreedPrice: number
    status: string
    meetupSchedule?: string
    meetupPoint?: string
    listingTitle: string
    isBuyer: boolean
  }[]
}

export function AccountPanel({
  user,
  onLogout,
  onUserUpdate,
}: {
  user: PublicUser
  onLogout: () => void
  onUserUpdate?: (user: PublicUser) => void
}) {
  const [data, setData] = useState<AccountData | null>(null)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [verifyingPhone, setVerifyingPhone] = useState(false)
  const [otpInput, setOtpInput] = useState('')
  const [waInput, setWaInput] = useState(user.whatsapp ?? '')
  const [demoOtp, setDemoOtp] = useState('')

  async function load() {
    try {
      setError('')
      const response = await fetch('/api/account', { cache: 'no-store' })
      const body = await response.json()
      if (!response.ok || !body.user) {
        throw new Error('Sesi berakhir atau akun tidak dapat dimuat.')
      }
      setData(body)
      setWaInput(body.user.whatsapp ?? '')
      onUserUpdate?.(body.user)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat akun.')
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function updateListingStatus(
    id: string | number,
    nextStatus: 'available' | 'reserved' | 'sold' | 'request_delete',
  ) {
    setBusy(true)
    setError('')
    setMsg('')
    try {
      await accountAction({ action: 'listing_status', id, status: nextStatus })
      setMsg(
        nextStatus === 'request_delete'
          ? 'Permintaan penghapusan dicatat. Admin akan menghapus paling lambat 24 jam.'
          : 'Status barang diperbarui dan masa aktif diperpanjang 30 hari.',
      )
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memperbarui status.')
    } finally {
      setBusy(false)
    }
  }

  async function extendRequest(id: string | number) {
    setBusy(true)
    setError('')
    setMsg('')
    try {
      await accountAction({ action: 'extend_request', id })
      setMsg('Masa aktif permintaan diperpanjang 30 hari.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memperpanjang permintaan.')
    } finally {
      setBusy(false)
    }
  }

  async function submitPhoneOtp(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMsg('')
    try {
      await accountAction({ action: 'verify_phone', whatsapp: waInput, otp: otpInput })
      setMsg('Nomor WhatsApp berhasil diverifikasi (Tingkat 1).')
      setVerifyingPhone(false)
      setOtpInput('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verifikasi gagal.')
    } finally {
      setBusy(false)
    }
  }

  async function requestDeletion() {
    setBusy(true)
    setError('')
    setMsg('')
    try {
      await accountAction({ action: 'request_account_deletion' })
      setMsg('Permintaan penghapusan akun & data tercatat untuk diproses tim Sibarbe.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengirim permintaan.')
    } finally {
      setBusy(false)
    }
  }

  const statusMap: Record<string, string> = {
    pending: 'Menunggu pemeriksaan admin',
    available: 'Tersedia',
    reserved: 'Dipesan',
    sold: 'Terjual',
    expired: 'Kedaluwarsa',
    rejected: 'Ditolak',
    deleted: 'Dihapus',
    new: 'Permintaan baru',
    matched: 'Sudah dicocokkan',
    completed: 'Selesai',
  }

  const activeUser = data?.user ?? user

  return (
    <div className="py-3">
      <span className="text-xs font-semibold tracking-wider text-[#3979b5]">AKUN SIBARBE</span>
      <h2 className="mt-2 text-2xl font-semibold">Halo, {activeUser.name}.</h2>
      <p className="mt-1 break-all text-sm text-slate-600">
        {activeUser.email} · {activeUser.city}
      </p>

      <div className="mt-4 rounded-xl border border-[#dce8f2] bg-[#f4f8fc] p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[#243c4f]">
            {activeUser.phoneVerified
              ? '✓ Nomor WhatsApp terverifikasi (Tingkat 1)'
              : 'Nomor HP belum terverifikasi'}
          </span>
          <button
            type="button"
            onClick={() => {
              setVerifyingPhone(!verifyingPhone)
              if (!demoOtp) setDemoOtp(String(Math.floor(100000 + Math.random() * 900000)))
            }}
            className="font-semibold text-[#356fa3] underline"
          >
            {verifyingPhone ? 'Tutup' : activeUser.phoneVerified ? 'Ubah / verifikasi ulang' : 'Verifikasi OTP'}
          </button>
        </div>
        {verifyingPhone && (
          <form onSubmit={submitPhoneOtp} className="mt-3 space-y-2 border-t border-[#dce8f2] pt-3">
            <p className="text-slate-600">
              Mode uji coba OTP: gunakan kode <strong>{demoOtp}</strong> setelah mengisi nomor WhatsApp.
            </p>
            <input
              type="tel"
              required
              value={waInput}
              onChange={(e) => setWaInput(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Kode OTP 6 digit"
                className="min-h-10 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm"
              />
              <button
                disabled={busy}
                className="min-h-10 rounded-md bg-[#356fa3] px-4 text-xs font-semibold text-white"
              >
                Verifikasi
              </button>
            </div>
          </form>
        )}
      </div>

      {msg && (
        <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-xs font-medium text-green-800">
          {msg}
        </p>
      )}
      {error && (
        <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}{' '}
          <button className="ml-2 underline" onClick={() => void load()}>
            Coba lagi
          </button>
        </div>
      )}

      {!data && !error && (
        <p role="status" className="py-8 text-sm">
          Memuat aktivitas akun…
        </p>
      )}

      {data && (
        <div className="mt-6 space-y-6">
          <section>
            <h3 className="font-semibold">Barang saya ({data.listings.length})</h3>
            {data.listings.length ? (
              <ul className="mt-3 space-y-3">
                {data.listings.map((item) => (
                  <li key={item.id} className="rounded-xl border border-slate-200 p-3.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {item.slug && ['available', 'reserved', 'sold'].includes(item.status) ? (
                          <Link
                            href={`/barang/${item.slug}`}
                            className="font-semibold text-[#243c4f] hover:text-[#356fa3] underline"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          <p className="font-semibold text-[#243c4f]">{item.title}</p>
                        )}
                        <p className="mt-0.5 text-xs text-slate-500">
                          Rp{item.price.toLocaleString('id-ID')} · {item.area}, {item.city}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#edf4fb] px-2.5 py-0.5 text-xs font-semibold text-[#356fa3]">
                        {statusMap[item.status] ?? item.status}
                      </span>
                    </div>
                    {item.rejectionReason && (
                      <p className="mt-2 rounded bg-red-50 p-2 text-xs text-red-800">
                        Alasan penolakan: {item.rejectionReason}
                      </p>
                    )}
                    {item.deletionRequestedAt && (
                      <p className="mt-2 text-xs font-medium text-amber-800">
                        Permintaan hapus dikirim (diproses maks. 24 jam).
                      </p>
                    )}
                    {['available', 'reserved', 'sold', 'expired'].includes(item.status) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {item.status !== 'available' && (
                          <button
                            disabled={busy}
                            onClick={() => void updateListingStatus(item.id, 'available')}
                            className="min-h-9 rounded-md border border-slate-300 px-2.5 text-xs font-medium hover:bg-slate-50"
                          >
                            Tandai tersedia
                          </button>
                        )}
                        {item.status === 'available' && (
                          <button
                            disabled={busy}
                            onClick={() => void updateListingStatus(item.id, 'reserved')}
                            className="min-h-9 rounded-md border border-amber-300 bg-amber-50 px-2.5 text-xs font-medium text-amber-900"
                          >
                            Tandai dipesan
                          </button>
                        )}
                        {item.status !== 'sold' && (
                          <button
                            disabled={busy}
                            onClick={() => void updateListingStatus(item.id, 'sold')}
                            className="min-h-9 rounded-md border border-green-300 bg-green-50 px-2.5 text-xs font-medium text-green-800"
                          >
                            Tandai terjual
                          </button>
                        )}
                        {!item.deletionRequestedAt && (
                          <button
                            disabled={busy}
                            onClick={() => void updateListingStatus(item.id, 'request_delete')}
                            className="min-h-9 px-2 text-xs font-medium text-red-700 underline"
                          >
                            Minta hapus
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                Belum ada barang yang kamu kirim.
              </p>
            )}
          </section>

          <section>
            <h3 className="font-semibold">Permintaan saya ({data.requests.length})</h3>
            {data.requests.length ? (
              <ul className="mt-3 space-y-2">
                {data.requests.map((item) => (
                  <li key={item.id} className="rounded-xl border border-slate-200 p-3.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{item.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Maks. Rp{item.price.toLocaleString('id-ID')} · {item.area}, {item.city}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#356fa3]">
                        {statusMap[item.status] ?? item.status}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {item.expiresAt
                          ? `Aktif s/d ${new Date(item.expiresAt).toLocaleDateString('id-ID')}`
                          : 'Aktif 30 hari'}
                      </span>
                      <button
                        disabled={busy}
                        onClick={() => void extendRequest(item.id)}
                        className="font-semibold text-[#356fa3] underline"
                      >
                        Perpanjang +30 hari
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                Belum ada permintaan barang.
              </p>
            )}
          </section>

          {!!data.deals?.length && (
            <section>
              <h3 className="font-semibold">Riwayat deal ({data.deals.length})</h3>
              <ul className="mt-3 space-y-2">
                {data.deals.map((d) => (
                  <li key={d.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                    <p className="font-medium">
                      {d.listingTitle} · Rp{d.agreedPrice.toLocaleString('id-ID')}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Peran: {d.isBuyer ? 'Pembeli' : 'Penjual'} · Status: <strong>{d.status}</strong>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <div className="mt-7 space-y-3">
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await accountAction({ action: 'logout' })
              onLogout()
            } catch {
              setError('Gagal keluar. Coba lagi.')
              setBusy(false)
            }
          }}
          className="min-h-12 w-full rounded-lg border border-slate-300 text-sm font-semibold"
        >
          {busy ? 'Memproses…' : 'Keluar dari akun'}
        </button>

        {!activeUser.deletionRequestedAt ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void requestDeletion()}
            className="min-h-10 w-full text-xs font-medium text-slate-500 hover:text-red-700 underline"
          >
            Ajukan penghapusan akun & data pribadi
          </button>
        ) : (
          <p className="text-center text-xs text-amber-800">
            Permintaan penghapusan akun sudah dicatat untuk diproses admin.
          </p>
        )}
      </div>
    </div>
  )
}

export function SubmissionPanel({
  mode,
  city,
  initialWhatsapp = '',
  onSuccess,
}: {
  mode: 'sell' | 'request'
  city: string
  initialWhatsapp?: string
  onSuccess: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [photoIDs, setPhotoIDs] = useState<Listing['id'][]>([])
  const [files, setFiles] = useState<File[]>([])
  const [selectedCity, setSelectedCity] = useState<string>(city)
  const [done, setDone] = useState(false)

  const areaSuggestions =
    CITY_AREA_SUGGESTIONS[selectedCity as keyof typeof CITY_AREA_SUGGESTIONS] ?? []

  async function submit(e: FormEvent<HTMLFormElement>) {
    if (busy) {
      e.preventDefault()
      return
    }
    e.preventDefault()
    setError('')
    setBusy(true)
    const form = new FormData(e.currentTarget)
    try {
      const ids = [...photoIDs]
      if (mode === 'sell') {
        if (files.length < 3 || files.length > 8) {
          throw new Error('Pilih minimal 3 dan maksimal 8 foto barang.')
        }
        if (
          files.some(
            (f) =>
              f.size > 10 * 1024 * 1024 ||
              !['image/jpeg', 'image/png', 'image/webp'].includes(f.type),
          )
        ) {
          throw new Error('Setiap foto harus JPG, PNG, atau WebP.')
        }
        for (let i = ids.length; i < files.length; i++) {
          setProgress(`Mengompres & mengunggah foto ${i + 1} dari ${files.length}…`)
          const compressed = await compressImageForUpload(files[i])
          if (compressed.size > 5 * 1024 * 1024) {
            throw new Error(`Foto ke-${i + 1} masih lebih dari 5 MB setelah kompresi.`)
          }
          const upload = new FormData()
          upload.set('file', compressed)
          const response = await fetch('/api/upload', { method: 'POST', body: upload })
          const result = await response.json().catch(() => ({}))
          if (!response.ok) {
            throw new Error(
              result.error ||
                `Foto ke-${i + 1} gagal diunggah. Isianmu aman — tekan kirim untuk coba ulang.`,
            )
          }
          ids.push(result.id)
          setPhotoIDs([...ids])
        }
      }
      setProgress('Menyimpan…')
      await accountAction({
        action: mode,
        title: form.get('title'),
        price: Number(form.get('price')),
        city: form.get('city'),
        area: form.get('area'),
        areaType: form.get('areaType'),
        description: form.get('description'),
        category: form.get('category'),
        condition: form.get('condition'),
        negotiationLimit: form.get('negotiationLimit'),
        sellerWhatsapp: form.get('whatsapp'),
        whatsapp: form.get('whatsapp'),
        tags: form.get('tags'),
        dimensions: form.get('dimensions'),
        sellReason: form.get('sellReason'),
        sourcePostUrl: form.get('sourcePostUrl'),
        photos: ids,
        consent: form.get('consent') === 'on',
      })
      setDone(true)
      onSuccess()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan. Coba lagi.')
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  const sellCategories = LISTING_CATEGORIES.filter((c) => c !== 'Perabot hunian')

  return (
    <>
      <h2 className="pr-8 text-2xl font-semibold">
        {mode === 'sell' ? 'Beri barangmu cerita baru.' : 'Lagi cari barang apa?'}
      </h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        {mode === 'sell'
          ? 'Isian singkat dari HP. Barangmu akan diperiksa admin sebelum tampil di katalog.'
          : 'Permintaanmu tersimpan dan dicocokkan oleh tim Sibarbe. Jika ada yang cocok, kami kabari lewat WhatsApp.'}
      </p>

      {done ? (
        <div className="py-10 text-center">
          <span className="text-3xl text-green-700">✓</span>
          <h3 className="mt-4 text-xl font-semibold">
            {mode === 'sell' ? 'Terima kasih! Barang terkirim' : 'Permintaan berhasil disimpan!'}
          </h3>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {mode === 'sell'
              ? 'Tim admin memeriksa kelengkapan foto dan informasi dalam estimasi 1×24 jam. Pantau statusnya di menu Akun.'
              : 'Permintaan aktif selama 30 hari dan bisa diperpanjang kapan saja dari menu Akun.'}
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block text-sm font-medium">
            Nama barang
            <input
              name="title"
              required
              maxLength={80}
              placeholder={mode === 'sell' ? 'Contoh: Meja belajar kayu jati' : 'Contoh: Kipas angin berdiri'}
              className={field}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium">
              {mode === 'sell' ? 'Harga (Rp)' : 'Budget maksimal (Rp)'}
              <input
                name="price"
                required
                type="number"
                min={1000}
                max={100000000}
                step={1000}
                placeholder="150000"
                className={field}
              />
            </label>
            <label className="block text-sm font-medium">
              Kota
              <select
                name="city"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className={field}
              >
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium">
              Area
              <input
                name="area"
                required
                maxLength={100}
                list="sibarbe-area-list"
                placeholder={selectedCity === 'Padang' ? 'Contoh: Pauh' : 'Contoh: Lowokwaru'}
                className={field}
              />
              <datalist id="sibarbe-area-list">
                {areaSuggestions.map((a) => (
                  <option key={a.name} value={a.name} />
                ))}
              </datalist>
            </label>
            <label className="block text-sm font-medium">
              Tipe area
              <select name="areaType" defaultValue="kawasan_kos" className={field}>
                {AREA_TYPES.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {mode === 'request' && (
            <label className="block text-sm font-medium">
              Kategori (opsional)
              <select name="category" defaultValue="" className={field}>
                <option value="">Semua kategori</option>
                {sellCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode === 'sell' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium">
                  Kategori
                  <select name="category" className={field}>
                    {sellCategories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Kondisi
                  <select name="condition" className={field}>
                    {LISTING_CONDITIONS.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-sm font-medium">
                Batas tawar-menawar
                <select name="negotiationLimit" defaultValue="10" className={field}>
                  {NEGOTIATION_LIMITS.map((n) => (
                    <option key={n.value} value={n.value}>
                      {n.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Foto barang (3–8 foto, kamera atau galeri)
                <input
                  disabled={busy}
                  type="file"
                  required
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    setFiles(Array.from(e.target.files ?? []))
                    setPhotoIDs([])
                  }}
                  className="mt-2 block min-h-12 w-full rounded-lg border border-dashed border-slate-300 p-3 text-sm"
                />
                <span className="mt-1 block text-xs font-normal text-slate-600">
                  Otomatis dikompres sebelum unggah agar hemat kuota.{' '}
                  {files.length > 0 && `(${files.length} foto dipilih${photoIDs.length > 0 ? `, ${photoIDs.length} sudah terunggah` : ''})`}
                </span>
              </label>
            </>
          )}

          <label className="block text-sm font-medium">
            Nomor WhatsApp aktif (untuk pemberitahuan, tidak ditampilkan ke publik)
            <input
              name="whatsapp"
              required
              type="tel"
              defaultValue={initialWhatsapp}
              placeholder="08xxxxxxxxxx"
              className={field}
            />
          </label>

          {mode === 'sell' && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs font-semibold text-slate-600">Detail opsional (membantu pencarian)</p>
              <label className="block text-xs font-medium text-slate-700">
                Tag tambahan (pisahkan dengan koma, mis. merek atau ukuran)
                <input
                  name="tags"
                  placeholder="Contoh: miyako, 16 inch, hemat listrik"
                  className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-700">
                  Ukuran / spesifikasi
                  <input
                    name="dimensions"
                    maxLength={300}
                    placeholder="Contoh: 100 x 60 cm"
                    className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Alasan menjual
                  <input
                    name="sellReason"
                    maxLength={300}
                    placeholder="Contoh: Lulus / pindah kos"
                    className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </label>
              </div>
              <label className="block text-xs font-medium text-slate-700">
                Link postingan asli (IG/FB/TikTok, opsional)
                <input
                  name="sourcePostUrl"
                  type="url"
                  maxLength={500}
                  placeholder="https://instagram.com/p/..."
                  className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                />
              </label>
            </div>
          )}

          <label className="block text-sm font-medium">
            Catatan / deskripsi
            <textarea
              name="description"
              maxLength={2000}
              rows={3}
              className={`${field} py-3`}
              placeholder={
                mode === 'sell'
                  ? 'Ceritakan kondisi pemakaian, minus (jika ada), atau kelengkapan…'
                  : 'Ukuran, kondisi minimal, atau catatan lokasi…'
              }
            />
          </label>

          {mode === 'sell' && (
            <label className="flex items-start gap-3 text-sm leading-6">
              <input name="consent" required type="checkbox" className="mt-1 h-5 w-5 shrink-0" />
              <span>
                Saya menyetujui barang dan foto ini ditampilkan di katalog Sibarbe, dan berhak meminta
                penghapusan kapan saja (maks. 24 jam diproses).
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm leading-6 text-red-800">
              {error}
            </p>
          )}
          <button disabled={busy} className={primary}>
            {busy
              ? progress || 'Memproses…'
              : error && mode === 'sell' && photoIDs.length > 0
                ? 'Coba kirim ulang'
                : mode === 'sell'
                  ? 'Kirim untuk diperiksa'
                  : 'Simpan permintaan'}
          </button>
        </form>
      )}
    </>
  )
}
