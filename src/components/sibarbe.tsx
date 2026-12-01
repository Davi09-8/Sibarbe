'use client'

import { useEffect, useRef, useState } from 'react'
import NextImage from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AuthPanel,
  AccountPanel,
  SubmissionPanel,
  accountAction,
  type PublicUser,
} from './account-panels'
import type { Listing } from '@/payload-types'
import { filterCatalog } from '@/lib/catalog'
import type { Product } from '@/lib/listing-mapper'
import {
  AREA_TYPES,
  CITIES,
  LISTING_CONDITIONS,
  LISTING_SOURCES,
  areaTypeLabel,
  formatListingAge,
  sourceLabel,
} from '@/lib/sibarbe-domain'
import { ChatButton, ChatPanel, type ChatTarget } from './chat-panel'
import { ListingDetailView } from './listing-detail-view'

export type { Product } from '@/lib/listing-mapper'

// Autofill browser bisa mengirim event keydown tanpa getModifierState; beri nilai aman.
if (typeof window !== 'undefined' && !('getModifierState' in Event.prototype)) {
  Object.defineProperty(Event.prototype, 'getModifierState', {
    value: () => false,
    configurable: true,
    writable: true,
  })
}

type IconName =
  | 'search'
  | 'pin'
  | 'heart'
  | 'arrow'
  | 'shield'
  | 'plus'
  | 'close'
  | 'sofa'
  | 'bed'
  | 'desk'
  | 'plug'
  | 'pot'
  | 'spark'
  | 'box'
  | 'book'
  | 'check'

function Icon({
  name,
  size = 20,
  className = '',
}: {
  name: IconName
  size?: number
  className?: string
}) {
  const paths: Record<IconName, React.ReactNode> = {
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 4 4" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
    ),
    arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
    shield: (
      <>
        <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    sofa: (
      <path d="M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M5 18v3m14-3v3M3 11a2 2 0 0 1 4 0v3h10v-3a2 2 0 0 1 4 0v7H3Z" />
    ),
    bed: <path d="M3 19V5m18 14V9H3m0 7h18M7 9V5h10v4" />,
    desk: <path d="M3 9h18M5 9v12M19 9v12M8 4h8v5M14 13h5" />,
    plug: <path d="M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-12 0Zm6 9v5" />,
    pot: <path d="M5 9h14v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM3 9h18M9 5h6m-3 0V3M2 13h3m14 0h3" />,
    spark: <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z" />,
    box: <path d="m3 7 9-4 9 4v11l-9 4-9-4Zm0 0 9 4 9-4m-9 4v11M7 5l9 4" />,
    book: (
      <>
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {paths[name]}
    </svg>
  )
}

const photo = (id: string, width = 800) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`

const categories: { label: string; icon: IconName }[] = [
  { label: 'Semua barang', icon: 'sofa' },
  { label: 'Tempat tidur & lemari', icon: 'bed' },
  { label: 'Meja & belajar', icon: 'desk' },
  { label: 'Elektronik kos', icon: 'plug' },
  { label: 'Dapur & makan', icon: 'pot' },
  { label: 'Kebersihan & rumah', icon: 'spark' },
  { label: 'Perlengkapan kuliah', icon: 'book' },
  { label: 'Paket pindahan', icon: 'box' },
  { label: 'Lainnya', icon: 'sofa' },
]

const rupiah = (n: number) => 'Rp' + n.toLocaleString('id-ID')

function Image({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(!src)
  useEffect(() => {
    setFailed(!src)
  }, [src])
  return failed ? (
    <div className={`${className} flex items-center justify-center bg-blue-50 text-blue-800`}>
      <Icon name="sofa" size={48} />
      <span className="sr-only">{alt}</span>
    </div>
  ) : (
    <NextImage
      width={1100}
      height={800}
      sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 600px"
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  )
}

const LOCATION_STORAGE_KEY = 'sibarbe:location'

export default function Sibarbe({
  products,
  initialUser,
}: {
  products: Product[]
  initialUser: PublicUser | null
}) {
  const router = useRouter()
  const [user, setUser] = useState(initialUser)
  const [notice, setNotice] = useState('')
  const [favoriteBusy, setFavoriteBusy] = useState(false)
  const [resume, setResume] = useState<'sell' | 'request' | 'chat' | null>(null)
  const [resumeFavorite, setResumeFavorite] = useState<Listing['id'] | null>(null)
  const [chatTarget, setChatTarget] = useState<ChatTarget | null>(null)

  const [city, setCity] = useState<string>(initialUser?.city ?? 'Malang')
  const [areaType, setAreaType] = useState<string>('')
  const [areaQuery, setAreaQuery] = useState<string>('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Semua barang')
  const [sort, setSort] = useState('new')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [condition, setCondition] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [includeReserved, setIncludeReserved] = useState(false)
  const [filters, setFilters] = useState(false)
  const [favorites, setFavorites] = useState<Listing['id'][]>(initialUser?.favorites ?? [])
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const [selected, setSelected] = useState<Product | null>(null)
  const [modal, setModal] = useState<
    'login' | 'sell' | 'request' | 'how' | 'safe' | 'account' | 'chat' | null
  >(null)

  // Ingat pilihan kota dan tipe area di perangkat (FR-01).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCATION_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (CITIES.includes(parsed.city)) setCity(parsed.city)
        if (typeof parsed.areaType === 'string') setAreaType(parsed.areaType)
      }
    } catch {
      /* abaikan error localStorage */
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify({ city, areaType }))
    } catch {
      /* abaikan error localStorage */
    }
  }, [city, areaType])

  useEffect(() => {
    setUser(initialUser)
    setFavorites(initialUser?.favorites ?? [])
  }, [initialUser])

  async function toggleFavorite(id: Listing['id']) {
    if (!user) {
      open('login')
      setResumeFavorite(id)
      return
    }
    if (favoriteBusy) return
    setFavoriteBusy(true)
    try {
      const data = await accountAction({ action: 'favorite', id })
      setFavorites(data.favorites)
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Gagal menyimpan favorit.')
    } finally {
      setFavoriteBusy(false)
    }
  }

  const closeRef = useRef<HTMLButtonElement>(null)
  const isOpen = !!modal || !!selected

  useEffect(() => {
    if (!isOpen) return
    const previous = document.activeElement as HTMLElement
    closeRef.current?.focus()
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal(null)
        setSelected(null)
      }
      if (e.key === 'Tab') {
        const els = [
          ...document.querySelectorAll<HTMLElement>(
            '[role="dialog"] button:not(:disabled), [role="dialog"] input:not(:disabled), [role="dialog"] select:not(:disabled), [role="dialog"] textarea:not(:disabled), [role="dialog"] a[href]',
          ),
        ].filter((el) => el.getClientRects().length > 0)
        const first = els[0]
        const last = els[els.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    document.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handler)
      document.body.style.overflow = ''
      previous?.focus()
    }
  }, [isOpen, modal, selected?.id])

  const open = (m: typeof modal) => {
    setResumeFavorite(null)
    setSelected(null)
    setNotice('')
    if ((m === 'sell' || m === 'request' || m === 'chat') && !user) {
      setResume(m)
      setModal('login')
    } else {
      setResume(null)
      setModal(m)
    }
  }

  const reset = () => {
    setSearch('')
    setCategory('Semua barang')
    setMinPrice('')
    setMaxPrice('')
    setCondition('')
    setAreaType('')
    setAreaQuery('')
    setSourceFilter('')
    setIncludeReserved(false)
    setOnlyFavorites(false)
  }

  const visible = filterCatalog(products, {
    city,
    search,
    category,
    minPrice,
    maxPrice,
    condition,
    area: areaQuery,
    areaType,
    source: sourceFilter,
    includeReserved,
    onlyFavorites,
    favorites,
    sort,
  })

  const similarForSelected = selected
    ? products.filter(
        (p) =>
          p.id !== selected.id &&
          p.status === 'available' &&
          p.city === selected.city &&
          (p.category === selected.category || p.area === selected.area),
      )
    : []

  return (
    <div className="min-h-screen bg-white text-[#243c4f]">
      <div className="bg-[#eaf3fb] px-5 py-2.5 text-center text-sm text-[#355775]">
        Barang lama, cerita baru. Layanan tersedia di Padang & Malang.{' '}
        <Link href="/cara-kerja" className="ml-1 font-semibold underline">
          Pelajari cara kerja ↗
        </Link>
      </div>
      {notice && (
        <div
          role="alert"
          className="flex items-center justify-center gap-4 bg-red-50 px-5 py-3 text-sm text-red-800"
        >
          {notice}
          <button onClick={() => setNotice('')} className="min-h-11 underline">
            Tutup
          </button>
        </div>
      )}
      <header className="border-b border-slate-100">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-4 py-5 sm:gap-5 lg:px-10">
          <a
            href="#"
            onClick={reset}
            className="flex shrink-0 items-center gap-2 text-[25px] sm:text-[29px] font-extrabold tracking-[-1.5px] text-[#3979b5]"
          >
            <span className="hidden h-9 w-9 items-center justify-center rounded-xl bg-[#e9f2fa] sm:flex">
              <Icon name="sofa" size={25} />
            </span>
            sibarbe<span className="-ml-1 text-[#82add0]">.</span>
          </a>
          <nav className="hidden items-center gap-7 text-sm font-medium md:flex">
            <a href="#katalog" className="text-[#3475af]">
              Cari barang
            </a>
            <Link href="/cara-kerja" className="min-h-11 inline-flex items-center hover:text-[#3475af]">
              Cara kerja
            </Link>
            <Link href="/tips-aman" className="min-h-11 inline-flex items-center hover:text-[#3475af]">
              Tips aman
            </Link>
            <Link href="/kebijakan" className="min-h-11 inline-flex items-center hover:text-[#3475af]">
              Kebijakan
            </Link>
          </nav>
          <div className="flex items-center gap-1 sm:gap-4">
            <button
              aria-label="Lihat barang favorit"
              aria-pressed={onlyFavorites}
              onClick={() => {
                setOnlyFavorites(!onlyFavorites)
                document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' })
              }}
              className={`relative flex h-11 w-11 items-center justify-center rounded-full ${onlyFavorites ? 'bg-blue-100 text-blue-700' : 'text-slate-600'}`}
            >
              <Icon name="heart" />
              {favorites.length > 0 && (
                <span className="absolute right-0 top-0 rounded-full bg-[#3979b5] px-1.5 text-xs text-white">
                  {favorites.length}
                </span>
              )}
            </button>
            {user && (
              <ChatButton
                key={user.id}
                onClick={() => {
                  setChatTarget(null)
                  open('chat')
                }}
              />
            )}
            <button
              onClick={() => open(user ? 'account' : 'login')}
              className="min-h-11 px-2 text-sm font-semibold"
            >
              {user ? 'Akun' : 'Masuk'}
            </button>
            <button
              onClick={() => open('sell')}
              className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg bg-[#407eb6] px-3 text-sm font-semibold text-white"
            >
              <Icon name="plus" size={17} />
              <span className="sr-only sm:not-sr-only">Jual barang</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-5 lg:px-10">
        <section className="relative my-7 grid overflow-hidden rounded-2xl bg-[#edf4fa] md:grid-cols-[1.05fr_1fr]">
          <div className="relative z-10 px-7 py-10 sm:px-11 sm:py-12 lg:py-14">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d5e4ed] bg-white/70 px-3 py-1.5 text-xs font-semibold tracking-wide text-[#477391]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6b9d82]" /> LEBIH HEMAT, LEBIH BERARTI
            </span>
            <h1 className="max-w-lg text-[38px] leading-[1.15] font-semibold tracking-[-1.6px] sm:text-[48px]">
              Rumah nyaman,
              <br />
              nggak harus{' '}
              <span className="relative text-[#427fb5]">
                serba baru.
                <svg
                  viewBox="0 0 250 12"
                  className="absolute -bottom-3 left-0 w-full text-[#a9c9e2]"
                  fill="none"
                >
                  <path
                    d="M2 8Q110-2 245 5"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>
            <p className="mt-7 max-w-[380px] text-[15px] leading-7 text-[#576c7c]">
              Temukan perabot dan perlengkapan rumah preloved yang masih layak, dengan harga yang
              lebih bersahabat.
            </p>
            <a
              href="#katalog"
              className="mt-7 inline-flex min-h-12 items-center gap-6 rounded-lg bg-[#407eb6] px-5 text-sm font-semibold text-white"
            >
              Temukan barangmu <Icon name="arrow" size={18} />
            </a>
            <div className="mt-7 flex items-center gap-2 text-sm text-[#597183]">
              <Icon name="pin" size={16} /> Dekat kamu, di Padang & Malang
            </div>
          </div>
          <div className="relative min-h-[300px] md:min-h-full">
            <Image
              src={photo('photo-1616486338812-3dadae4b4ace', 1100)}
              alt="Ruang hunian hangat dengan sofa, perabot kayu, dan tanaman"
              className="absolute h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#edf4fa] via-transparent to-transparent max-md:hidden" />
            <div className="absolute right-5 top-6 flex rotate-6 items-center gap-2 rounded-full bg-[#f6f1df] px-4 py-2.5 text-sm font-medium text-[#655e45]">
              <Icon name="spark" size={17} /> Masih bagus, lho!
            </div>
            <div className="absolute bottom-7 left-7 flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-lg shadow-slate-900/5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#edf5ef] text-[#527b62]">
                <Icon name="heart" size={20} />
              </span>
              <div className="text-sm font-semibold">
                Kesempatan kedua.
                <p className="mt-0.5 text-sm font-normal text-slate-500">
                  Untuk barang, untuk cerita baru.
                </p>
              </div>
            </div>
          </div>
        </section>
        <div className="grid gap-4 border-b border-[#e9edf0] px-1 pb-7 pt-1 text-sm sm:grid-cols-3">
          {[
            ['shield', 'Penjual terverifikasi', 'Kenalan dulu, belanja lebih tenang.'],
            ['pin', 'Barang dekat kamu', 'Cek langsung, ambil lebih gampang.'],
            ['spark', 'Data selalu segar', 'Status jelas: tersedia, dipesan, terjual.'],
          ].map(([icon, title, desc]) => (
            <div key={title} className="flex items-center justify-start gap-3 sm:justify-center">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f0f5f9] text-[#5984a7]">
                <Icon name={icon as IconName} />
              </span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-sm text-[#687986]">{desc}</p>
              </div>
            </div>
          ))}
        </div>
        <section id="katalog" className="scroll-mt-6 pb-12 pt-9">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold tracking-[2px] text-[#5a82a0]">
                CARI YANG KAMU BUTUHKAN
              </span>
              <h2 className="mt-2 text-[27px] font-semibold tracking-[-0.7px]">
                Barang baik, harga lebih baik.
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-11 items-center gap-2 rounded-lg border border-[#dde5ea] px-3 text-sm">
                <Icon name="pin" size={17} />
                <span className="text-slate-500">Kota:</span>
                <select
                  aria-label="Pilih kota"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="min-h-11 bg-transparent font-semibold outline-offset-0"
                >
                  <option>Malang</option>
                  <option>Padang</option>
                </select>
              </label>
              <select
                aria-label="Pilih tipe area"
                value={areaType}
                onChange={(e) => setAreaType(e.target.value)}
                className="min-h-11 rounded-lg border border-[#dde5ea] bg-white px-3 text-sm font-medium"
              >
                <option value="">Semua tipe area</option>
                {AREA_TYPES.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mb-4 text-xs text-slate-500">
            Layanan baru tersedia di Padang dan Malang. Pilihan lokasi diingat di perangkat ini.
          </p>
          <div className="flex gap-3">
            <div className="flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-lg border border-[#dce4ea] bg-[#fcfdfe] px-4">
              <Icon name="search" className="shrink-0 text-[#6b8191]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Lagi cari apa? Coba “kipas” atau “meja belajar”"
                aria-label="Cari barang"
                className="min-w-0 flex-1 bg-transparent py-3.5 text-sm outline-none"
              />
              {search && (
                <button
                  aria-label="Hapus pencarian"
                  onClick={() => setSearch('')}
                  className="flex h-11 w-11 items-center justify-center"
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>
            <button
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
              className={`flex items-center gap-2 rounded-lg border px-4 text-sm font-medium ${filters ? 'border-[#407eb6] bg-blue-50' : 'border-[#dce4ea]'}`}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M3 6h18M3 12h18M3 18h18" />
                <circle cx="8" cy="6" r="2" fill="white" />
                <circle cx="16" cy="12" r="2" fill="white" />
                <circle cx="9" cy="18" r="2" fill="white" />
              </svg>
              Filter
            </button>
          </div>
          {filters && (
            <div className="mt-3 grid gap-4 rounded-lg bg-[#f1f6fa] p-4 sm:grid-cols-2 lg:grid-cols-6 items-end">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Harga minimal
                <input
                  type="number"
                  min="0"
                  placeholder="Contoh: 50000"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Harga maksimal
                <input
                  type="number"
                  min="0"
                  placeholder="Contoh: 500000"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Kondisi
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm font-normal"
                >
                  <option value="">Semua kondisi</option>
                  {LISTING_CONDITIONS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Nama area
                <input
                  type="text"
                  placeholder="Misal: Lowokwaru / Pauh"
                  value={areaQuery}
                  onChange={(e) => setAreaQuery(e.target.value)}
                  className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm font-normal"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Sumber listing
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm font-normal"
                >
                  <option value="">Semua sumber</option>
                  {LISTING_SOURCES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeReserved}
                    onChange={(e) => setIncludeReserved(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Tampilkan barang dipesan
                </label>
                <button
                  className="min-h-9 text-left text-xs font-semibold text-[#346da0] underline"
                  onClick={reset}
                >
                  Reset semua filter
                </button>
              </div>
            </div>
          )}
          <div className="my-6 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
            {categories.map((c) => (
              <button
                key={c.label}
                onClick={() => setCategory(c.label)}
                aria-pressed={category === c.label}
                className={`flex min-h-[92px] flex-col items-center justify-center gap-2.5 rounded-xl border px-2 text-center text-xs sm:text-sm transition-colors ${category === c.label ? 'border-[#a6c5df] bg-[#edf4fb] font-semibold text-[#356e9e]' : 'border-transparent text-[#596e7e] hover:bg-slate-50'}`}
              >
                <Icon name={c.icon} size={25} />
                <span>{c.label}</span>
              </button>
            ))}
          </div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <p className="text-sm text-[#6b7c89]">
              {onlyFavorites ? 'Favoritmu' : 'Pilihan terbaru di'}{' '}
              <strong className="font-semibold text-[#304e64]">{city}</strong>
              {areaType && ` (${areaTypeLabel(areaType)})`}
              <span className="mx-2 text-slate-300">|</span>
              {visible.length} barang {includeReserved ? 'tersedia & dipesan' : 'tersedia'}
            </p>
            <label className="flex items-center gap-2 text-sm text-[#6b7c89]">
              Urutkan:
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-h-11 bg-white font-medium text-[#304e64]"
              >
                <option value="new">Terbaru</option>
                <option value="low">Harga terendah</option>
                <option value="high">Harga tertinggi</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
            {visible.map((p) => (
              <article
                key={p.id}
                className="group min-w-0 overflow-hidden rounded-xl border border-[#e3e8ed] bg-white"
              >
                <div className="relative aspect-[1.22] overflow-hidden bg-[#f0efec]">
                  <button
                    onClick={() => setSelected(p)}
                    className="h-full w-full"
                    aria-label={`Lihat ${p.title}`}
                  >
                    <Image
                      src={p.image}
                      alt={p.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </button>
                  <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2 py-1 text-xs font-medium text-[#3c6052]">
                    {p.condition}
                  </span>
                  {p.status === 'reserved' && (
                    <span className="absolute bottom-2 left-3 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                      Dipesan
                    </span>
                  )}
                  <button
                    disabled={favoriteBusy}
                    onClick={() => void toggleFavorite(p.id)}
                    aria-label={`${favorites.includes(p.id) ? 'Hapus' : 'Simpan'} ${p.title} ${favorites.includes(p.id) ? 'dari' : 'ke'} favorit`}
                    aria-pressed={favorites.includes(p.id)}
                    className={`absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 ${favorites.includes(p.id) ? 'text-rose-600' : 'text-[#526879]'}`}
                  >
                    <Icon
                      name="heart"
                      size={19}
                      className={favorites.includes(p.id) ? 'fill-rose-100' : ''}
                    />
                  </button>
                </div>
                <div className="p-3.5 sm:p-4">
                  <button
                    onClick={() => setSelected(p)}
                    className="min-h-11 text-left text-[14px] leading-6 font-medium hover:text-[#3979b5]"
                  >
                    {p.title}
                  </button>
                  <p className="mt-2 text-[19px] font-bold tracking-[-0.4px] text-[#376f9f]">
                    {rupiah(p.price)}
                  </p>
                  <p className="mt-2 flex items-center gap-1 text-xs sm:text-sm text-[#71818b]">
                    <Icon name="pin" size={14} />
                    {p.area}, {p.city}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-3">
                    <span className="flex items-center gap-1 text-xs font-medium text-[#55816d]">
                      <Icon name="shield" size={13} />
                      {p.verified ? 'Terverifikasi' : sourceLabel(p.source)}
                    </span>
                    <span className="text-xs text-[#71818b]">{formatListingAge(p.createdAt)}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!visible.length && (
            <div className="rounded-xl bg-slate-50 px-5 py-14 text-center">
              <h3 className="text-xl font-semibold">Belum ketemu yang cocok?</h3>
              <p className="mt-3 text-sm text-slate-600">
                Coba kata kunci lain atau buat permintaan barang agar kami kabari saat ada yang
                cocok.
              </p>
              <button
                onClick={reset}
                className="mr-4 mt-5 min-h-11 text-sm font-semibold text-[#3979b5]"
              >
                Reset pencarian
              </button>
              <button
                onClick={() => open('request')}
                className="min-h-11 rounded-lg bg-[#407eb6] px-5 text-sm text-white"
              >
                Buat permintaan
              </button>
            </div>
          )}
        </section>
        <section className="mb-12 flex flex-col items-start justify-between gap-5 rounded-xl bg-[#edf4fa] px-7 py-7 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="hidden h-14 w-14 items-center justify-center rounded-full bg-white text-[#5585ad] sm:flex">
              <Icon name="search" size={27} />
            </span>
            <div>
              <h3 className="text-lg font-semibold">Belum nemu barang incaran?</h3>
              <p className="mt-1.5 text-sm text-[#5d7486]">
                Ceritakan yang kamu cari. Kami kabari lewat WhatsApp saat ada yang cocok.
              </p>
            </div>
          </div>
          <button
            onClick={() => open('request')}
            className="flex min-h-11 shrink-0 items-center gap-4 rounded-lg border border-[#9bbbd4] bg-white px-5 text-sm font-semibold text-[#3b739f]"
          >
            Buat permintaan <Icon name="arrow" size={17} />
          </button>
        </section>
      </main>
      <footer className="border-t border-[#e7edf1]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-5 px-5 py-7 text-sm text-[#6c7e8c] lg:px-10">
          <div>
            <span className="text-xl font-bold tracking-[-1px] text-[#3979b5]">sibarbe.</span>
            <span className="ml-4">Barang lama. Cerita baru.</span>
          </div>
          <div className="flex flex-wrap gap-5">
            <Link href="/cara-kerja" className="min-h-11 inline-flex items-center hover:text-[#356fa3]">
              Cara kerja
            </Link>
            <Link href="/tips-aman" className="min-h-11 inline-flex items-center hover:text-[#356fa3]">
              Tips aman
            </Link>
            <Link href="/kebijakan" className="min-h-11 inline-flex items-center hover:text-[#356fa3]">
              Kebijakan & privasi
            </Link>
            <Link href="/kontak" className="min-h-11 inline-flex items-center hover:text-[#356fa3]">
              Kontak & laporan
            </Link>
          </div>
          <span className="text-xs">© {new Date().getFullYear()} Sibarbe</span>
        </div>
      </footer>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1e3448]/45 p-4 backdrop-blur-sm"
          onClick={() => {
            setModal(null)
            setSelected(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selected?.title || 'Informasi Sibarbe'}
            className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              ref={closeRef}
              aria-label="Tutup"
              onClick={() => {
                setModal(null)
                setSelected(null)
              }}
              className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm"
            >
              <Icon name="close" />
            </button>
            {selected ? (
              <ListingDetailView
                product={selected}
                similarProducts={similarForSelected}
                onSelectSimilar={(item) => setSelected(item)}
                onStartChat={(intent) => {
                  setChatTarget({ listingId: selected.id, intent })
                  open('chat')
                }}
              />
            ) : modal === 'how' || modal === 'safe' ? (
              <>
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon name={modal === 'safe' ? 'shield' : 'sofa'} size={25} />
                </span>
                <h2 className="text-2xl font-semibold">
                  {modal === 'safe'
                    ? 'Belanja tenang, tetap waspada.'
                    : 'Barang lama, perjalanan baru.'}
                </h2>
                <div className="mt-6 space-y-5">
                  {(modal === 'safe'
                    ? [
                        [
                          'Cek barang secara langsung',
                          'Pastikan kondisi dan fungsi barang sesuai sebelum sepakat.',
                        ],
                        [
                          'Pilih titik temu yang aman',
                          'Bertemu di tempat ramai dan terang. Ajak teman jika perlu.',
                        ],
                        [
                          'Jangan transfer di awal',
                          'Pembayaran dilakukan langsung setelah kamu mengecek barang. Label verifikasi bukan jaminan transaksi.',
                        ],
                      ]
                    : [
                        [
                          'Temukan yang cocok',
                          'Pilih kota, cari barang, dan sesuaikan dengan kebutuhan serta budgetmu.',
                        ],
                        [
                          'Kenalan dengan penjual',
                          'Tanya kondisi barang dan tawar harga lewat chat di dalam website.',
                        ],
                        [
                          'Cek, sepakat, bawa pulang',
                          'Atur pertemuan, cek kondisi, lalu bayar langsung ke penjual.',
                        ],
                      ]
                  ).map(([title, desc], i) => (
                    <div key={title} className="flex gap-4">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="font-semibold">{title}</h3>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-6 rounded-lg bg-blue-50 p-3 text-sm text-slate-600">
                  Uji coba terbatas. Barang berlabel contoh bukan penawaran penjual aktif.
                </p>
              </>
            ) : modal === 'account' && user ? (
              <AccountPanel
                user={user}
                onUserUpdate={(updated) => setUser(updated)}
                onLogout={() => {
                  setUser(null)
                  setFavorites([])
                  setModal(null)
                  router.refresh()
                }}
              />
            ) : modal === 'chat' && user ? (
              <ChatPanel key={user.id} target={chatTarget} />
            ) : modal === 'login' ? (
              <AuthPanel
                onSuccess={async (u) => {
                  setUser(u)
                  setFavorites(u.favorites)
                  setModal(resume)
                  setResume(null)
                  if (resumeFavorite && !u.favorites.includes(resumeFavorite)) {
                    try {
                      const result = await accountAction({ action: 'favorite', id: resumeFavorite })
                      setFavorites(result.favorites)
                    } catch (error) {
                      setNotice(
                        error instanceof Error ? error.message : 'Gagal menyimpan favorit.',
                      )
                    }
                    setResumeFavorite(null)
                  }
                  setResumeFavorite(null)
                  router.refresh()
                }}
              />
            ) : modal === 'sell' || modal === 'request' ? (
              <SubmissionPanel
                mode={modal}
                city={city}
                initialWhatsapp={user?.whatsapp ?? ''}
                onSuccess={() => router.refresh()}
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
