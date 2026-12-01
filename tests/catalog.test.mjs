import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterCatalog } from '../src/lib/catalog.ts'
import {
  allowedQuickOffers,
  inspectChatMessage,
  isValidWhatsapp,
  negotiationBounds,
  safeExternalUrl,
} from '../src/lib/sibarbe-domain.ts'

const products = [
  {
    id: 'a',
    title: 'Meja kayu',
    description: 'Cocok untuk belajar',
    category: 'Meja & belajar',
    area: 'Lowokwaru',
    areaType: 'kampus',
    city: 'Malang',
    condition: 'Baik',
    price: 200000,
    createdAt: '2026-11-01',
    tags: ['jati', '100cm'],
    source: 'penjual_sendiri',
    status: 'available',
  },
  {
    id: 'b',
    title: 'Sofa',
    description: 'Warna biru',
    category: 'Perabot hunian',
    area: 'Klojen',
    areaType: 'dekat_kawasan_kantor',
    city: 'Malang',
    condition: 'Layak pakai',
    price: 350000,
    createdAt: '2026-11-03',
    tags: ['minimalis'],
    source: 'titip_jual_tim',
    status: 'available',
  },
  {
    id: 'c',
    title: 'Meja lipat',
    description: '',
    category: 'Meja & belajar',
    area: 'Kuranji',
    areaType: 'perumahan',
    city: 'Padang',
    condition: 'Perlu perbaikan',
    price: 50000,
    createdAt: '2026-11-02',
    tags: ['ringan'],
    source: 'mitra',
    status: 'available',
  },
  {
    id: 'd',
    title: 'Kipas angin',
    description: 'Sudah dipesan pembeli',
    category: 'Elektronik kos',
    area: 'Dinoyo',
    areaType: 'kawasan_kos',
    city: 'Malang',
    condition: 'Baik',
    price: 120000,
    createdAt: '2026-11-04',
    tags: ['miyako'],
    source: 'penjual_sendiri',
    status: 'reserved',
  },
]
const defaults = {
  city: 'Malang',
  search: '',
  category: 'Semua barang',
  maxPrice: '',
  condition: '',
  onlyFavorites: false,
  favorites: [],
  sort: 'new',
}
const find = (overrides) => filterCatalog(products, { ...defaults, ...overrides }).map((p) => p.id)

test('kota dan urutan terbaru saling sesuai', () => assert.deepEqual(find({}), ['b', 'a']))
test('pindah kota langsung mengganti hasil', () => assert.deepEqual(find({ city: 'Padang' }), ['c']))
test('pencarian mengabaikan huruf besar dan spasi tepi', () =>
  assert.deepEqual(find({ search: '  MEJA  ' }), ['a']))
test('deskripsi dan area dapat dicari', () => {
  assert.deepEqual(find({ search: 'biru' }), ['b'])
  assert.deepEqual(find({ search: 'Lowokwaru' }), ['a'])
})
test('tag dapat dicari lewat kata kunci', () => {
  assert.deepEqual(find({ search: 'jati' }), ['a'])
})
test('kategori perabot hunian tersedia', () =>
  assert.deepEqual(find({ category: 'Perabot hunian' }), ['b']))
test('kondisi layak pakai dan perlu perbaikan didukung', () => {
  assert.deepEqual(find({ condition: 'Layak pakai' }), ['b'])
  assert.deepEqual(find({ city: 'Padang', condition: 'Perlu perbaikan' }), ['c'])
})
test('semua filter digabung, bukan saling menimpa', () => {
  assert.deepEqual(
    find({
      search: 'meja',
      category: 'Meja & belajar',
      condition: 'Baik',
      maxPrice: '200000',
      onlyFavorites: true,
      favorites: ['a'],
    }),
    ['a'],
  )
  assert.deepEqual(find({ maxPrice: '199999', condition: 'Baik' }), [])
})
test('filter harga minimal, tipe area, sumber listing, dan status dipesan', () => {
  assert.deepEqual(find({ minPrice: '250000' }), ['b'])
  assert.deepEqual(find({ areaType: 'kampus' }), ['a'])
  assert.deepEqual(find({ source: 'titip_jual_tim' }), ['b'])
  assert.deepEqual(find({ includeReserved: true }), ['d', 'b', 'a'])
})
test('favorit tidak menampilkan barang di luar pilihan', () =>
  assert.deepEqual(find({ onlyFavorites: true, favorites: ['a', 'c'] }), ['a']))
test('urutan harga rendah dan tinggi', () => {
  assert.deepEqual(find({ sort: 'low' }), ['a', 'b'])
  assert.deepEqual(find({ sort: 'high' }), ['b', 'a'])
})
test('harga negatif atau bukan angka menghasilkan hasil kosong', () => {
  for (const maxPrice of ['-1', 'abc', 'Infinity']) assert.deepEqual(find({ maxPrice }), [])
})
test('hasil kosong aman', () => assert.deepEqual(filterCatalog([], defaults), []))
test('filter tidak mengubah sumber data', () => {
  const before = JSON.stringify(products)
  find({ sort: 'low' })
  assert.equal(JSON.stringify(products), before)
})

test('batas nego menghitung rentang yang valid', () => {
  assert.deepEqual(negotiationBounds(100000, 'none'), {
    allowed: false,
    percent: 0,
    minPrice: 100000,
    maxPrice: 100000,
  })
  assert.deepEqual(negotiationBounds(100000, '10'), {
    allowed: true,
    percent: 10,
    minPrice: 90000,
    maxPrice: 100000,
  })
  assert.equal(allowedQuickOffers(100000, 'none').length, 0)
  assert.ok(allowedQuickOffers(100000, '15').some((p) => p.amount === 85000))
})

test('penyaringan chat mendeteksi nomor HP, tautan, dan ajakan ke luar website', () => {
  const clean = inspectChatMessage('Bisa ketemuan di gerbang UB sore ini?')
  assert.equal(clean.flagged, false)
  assert.equal(clean.sanitized, 'Bisa ketemuan di gerbang UB sore ini?')

  const phone = inspectChatMessage('Hubungi WA saya 0812-3456-7890 ya')
  assert.equal(phone.flagged, true)
  assert.ok(!phone.sanitized.includes('0812'))

  const link = inspectChatMessage('Cek https://wa.me/628123456789')
  assert.equal(link.flagged, true)
  assert.ok(!link.sanitized.includes('wa.me'))
})

test('validasi URL eksternal dan nomor WhatsApp aman', () => {
  assert.equal(safeExternalUrl('https://instagram.com/p/abc'), 'https://instagram.com/p/abc')
  assert.equal(safeExternalUrl('javascript:alert(1)'), null)
  assert.equal(isValidWhatsapp('+62 812-3456-7890'), true)
  assert.equal(isValidWhatsapp('12345'), false)
})
