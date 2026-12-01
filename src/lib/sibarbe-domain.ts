export const LISTING_CATEGORIES = [
  'Perabot hunian',
  'Tempat tidur & lemari',
  'Meja & belajar',
  'Elektronik kos',
  'Dapur & makan',
  'Kebersihan & rumah',
  'Perlengkapan kuliah',
  'Paket pindahan',
  'Lainnya',
] as const

export const LISTING_CONDITIONS = [
  'Seperti baru',
  'Baik',
  'Layak pakai',
  'Perlu perbaikan',
] as const

export const CITIES = ['Malang', 'Padang'] as const

export const AREA_TYPES = [
  { value: 'kampus', label: 'Kampus' },
  { value: 'kawasan_kos', label: 'Kawasan kos' },
  { value: 'perumahan', label: 'Perumahan' },
  { value: 'dekat_kawasan_kantor', label: 'Dekat kawasan kantor' },
] as const

export type AreaType = (typeof AREA_TYPES)[number]['value']

export const NEGOTIATION_LIMITS = [
  { value: 'none', label: 'Tidak bisa nego (harga pas)', percent: 0 },
  { value: '5', label: 'Nego maks. 5%', percent: 5 },
  { value: '10', label: 'Nego maks. 10%', percent: 10 },
  { value: '15', label: 'Nego maks. 15%', percent: 15 },
] as const

export type NegotiationLimit = (typeof NEGOTIATION_LIMITS)[number]['value']

export const LISTING_SOURCES = [
  { value: 'penjual_sendiri', label: 'Penjual sendiri' },
  { value: 'titip_jual_tim', label: 'Titip jual tim' },
  { value: 'mitra', label: 'Mitra' },
] as const

export type ListingSource = (typeof LISTING_SOURCES)[number]['value']

export const LISTING_STATUSES = [
  { value: 'pending', label: 'Menunggu persetujuan' },
  { value: 'available', label: 'Tersedia' },
  { value: 'reserved', label: 'Dipesan' },
  { value: 'sold', label: 'Terjual' },
  { value: 'expired', label: 'Kedaluwarsa' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'deleted', label: 'Dihapus' },
] as const

export const REPORT_REASONS = [
  { value: 'penipuan', label: 'Indikasi penipuan' },
  { value: 'tidak_sesuai', label: 'Barang tidak sesuai deskripsi' },
  { value: 'sudah_terjual', label: 'Barang sudah terjual' },
  { value: 'konten_tidak_pantas', label: 'Konten tidak pantas / dilarang' },
] as const

export const QUICK_REPLIES_SELLER = [
  'Masih ada, silakan cek fotonya ya.',
  'Bisa COD di titik temu area ramai.',
  'Kondisi sesuai foto dan deskripsi.',
  'Boleh dilihat dulu saat ketemuan.',
] as const

export const CITY_AREA_SUGGESTIONS: Record<
  (typeof CITIES)[number],
  { name: string; type: AreaType; codSpots: string[] }[]
> = {
  Malang: [
    {
      name: 'Lowokwaru',
      type: 'kampus',
      codSpots: ['Gerbang UB Jl. Veteran', 'Area parkir Malang Town Square', 'Indomaret Jl. Soekarno-Hatta'],
    },
    {
      name: 'Dinoyo',
      type: 'kawasan_kos',
      codSpots: ['Mall Dinoyo City lobi depan', 'Area ramai Jl. MT Haryono'],
    },
    {
      name: 'Sumbersari',
      type: 'kawasan_kos',
      codSpots: ['Gerbang UM Jl. Semarang', 'Alfamart Jl. Gajayana'],
    },
    {
      name: 'Klojen',
      type: 'dekat_kawasan_kantor',
      codSpots: ['Alun-Alun Kota Malang', 'Halaman Stasiun Malang Kota Baru'],
    },
    {
      name: 'Sawojajar',
      type: 'perumahan',
      codSpots: ['Area ruko Danau Toba Sawojajar', 'Minimarket Jl. Danau Bratan'],
    },
    {
      name: 'Blimbing',
      type: 'perumahan',
      codSpots: ['Plaza Araya', 'Terminal/area ramai Jl. A. Yani'],
    },
  ],
  Padang: [
    {
      name: 'Pauh',
      type: 'kampus',
      codSpots: ['Gerbang Utama Unand Limau Manis', 'Area ramai Pasar Baru Pauh'],
    },
    {
      name: 'Padang Utara',
      type: 'kampus',
      codSpots: ['Gerbang Utama UNP Air Tawar', 'Basko Grand Mall lobi depan'],
    },
    {
      name: 'Nanggalo',
      type: 'kawasan_kos',
      codSpots: ['Area ramai Simpang Tinju Siteba', 'Minimarket Jl. Raya Siteba'],
    },
    {
      name: 'Kuranji',
      type: 'perumahan',
      codSpots: ['Simpang Ketaping By Pass', 'Area ramai Pasar Belimbing'],
    },
    {
      name: 'Padang Timur',
      type: 'dekat_kawasan_kantor',
      codSpots: ['Plaza Andalas', 'Stasiun Kereta Api Simpang Haru'],
    },
    {
      name: 'Padang Barat',
      type: 'dekat_kawasan_kantor',
      codSpots: ['Taman Budaya / GOR Agus Salim', 'Transmart Padang'],
    },
  ],
}

export function getSafeCodSpots(city: string, area?: string): string[] {
  const list = CITY_AREA_SUGGESTIONS[city as (typeof CITIES)[number]] ?? []
  const matched = area
    ? list.find((item) => item.name.toLowerCase() === area.trim().toLowerCase())
    : undefined
  if (matched) return matched.codSpots
  return list.flatMap((item) => item.codSpots).slice(0, 4)
}

export function areaTypeLabel(value?: string | null): string {
  return AREA_TYPES.find((item) => item.value === value)?.label ?? ''
}

export function sourceLabel(value?: string | null): string {
  return LISTING_SOURCES.find((item) => item.value === value)?.label ?? 'Penjual sendiri'
}

export function negotiationLabel(value?: string | null): string {
  return NEGOTIATION_LIMITS.find((item) => item.value === value)?.label ?? 'Nego maks. 10%'
}

export function negotiationBounds(price: number, limit?: string | null) {
  const entry = NEGOTIATION_LIMITS.find((item) => item.value === limit) ?? NEGOTIATION_LIMITS[2]
  if (entry.percent === 0) {
    return { allowed: false, percent: 0, minPrice: price, maxPrice: price }
  }
  const minPrice = Math.max(1000, Math.ceil(price * (1 - entry.percent / 100)))
  return { allowed: true, percent: entry.percent, minPrice, maxPrice: price }
}

export function allowedQuickOffers(price: number, limit?: string | null) {
  const bounds = negotiationBounds(price, limit)
  if (!bounds.allowed) return []
  const steps = [5, 10, 15].filter((pct) => pct <= bounds.percent)
  const picks: { label: string; amount: number }[] = [{ label: 'Harga pas', amount: price }]
  for (const pct of steps) {
    const raw = Math.max(bounds.minPrice, Math.round((price * (1 - pct / 100)) / 1000) * 1000)
    const clamped = Math.min(price, Math.max(bounds.minPrice, raw))
    if (!picks.some((p) => p.amount === clamped)) {
      picks.push({ label: `-${pct}%`, amount: clamped })
    }
  }
  return picks
}

export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export function formatListingAge(dateValue?: string | null, now = Date.now()): string {
  if (!dateValue) return ''
  const parsed = Date.parse(dateValue)
  if (Number.isNaN(parsed)) return ''
  const diffDays = Math.max(0, Math.floor((now - parsed) / (1000 * 60 * 60 * 24)))
  if (diffDays === 0) return 'Baru hari ini'
  if (diffDays === 1) return '1 hari lalu'
  if (diffDays < 30) return `${diffDays} hari lalu`
  return new Date(parsed).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}

export function inspectChatMessage(text: string): {
  sanitized: string
  flagged: boolean
  reasons: string[]
  warning: string | null
} {
  const reasons: string[] = []
  let sanitized = text

  const phoneRegex = /(?:\+?62|0)[\s.-]?8\d(?:[\s.-]?\d){6,11}/g
  if (phoneRegex.test(sanitized)) {
    reasons.push('nomor_telepon')
    sanitized = sanitized.replace(phoneRegex, '[nomor disaring]')
  }

  const urlRegex = /(?:https?:\/\/|www\.|wa\.me\/|t\.me\/|bit\.ly\/|s\.id\/)\S+/gi
  if (urlRegex.test(sanitized)) {
    reasons.push('tautan_eksternal')
    sanitized = sanitized.replace(urlRegex, '[tautan disaring]')
  }

  const offPlatformRegex =
    /\b(?:lanjut\s+wa|chat\s+wa|pindah\s+wa|whatsapp|transfer\s+langsung|tf\s+langsung|dm\s+ig)\b/i
  if (offPlatformRegex.test(text)) {
    reasons.push('ajakan_luar_website')
  }

  const flagged = reasons.length > 0
  const warning = flagged
    ? 'Demi keamanan, nomor HP dan tautan luar disaring. Tetap berdiskusi dan catat kesepakatan di dalam Sibarbe.'
    : null

  return { sanitized, flagged, reasons, warning }
}

export function parseTagsInput(raw: string): string[] {
  return [...new Set(raw.split(',').map((t) => t.trim()).filter((t) => t.length > 0 && t.length <= 32))].slice(0, 8)
}

export function normalizeWhatsapp(raw: string): string {
  const digits = raw.replace(/[^0-9+]/g, '')
  if (digits.startsWith('+62')) return `0${digits.slice(3)}`
  if (digits.startsWith('62')) return `0${digits.slice(2)}`
  return digits
}

export function isValidWhatsapp(raw: string): boolean {
  const normalized = normalizeWhatsapp(raw)
  return /^08\d{8,12}$/.test(normalized)
}
