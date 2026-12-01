import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

// Read-only by default. Opt-in writes exercise the real app, using clearly
// labelled test accounts and private records. No credentials/tokens are logged.
const base = process.env.SIBARBE_TEST_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}`
const writeTests = process.env.SIBARBE_TEST_WRITES === '1'
let checks = 0
const pass = label => { checks++; console.log(`PASS ${label}`) }
const request = (path, options = {}) => fetch(new URL(path, base), { ...options, signal: AbortSignal.timeout(45000) })
function client() {
  let cookie = ''
  return {
    async get(path) {
      const response = await request(path, { headers: cookie ? { Cookie: cookie } : {} })
      return { response, data: await response.json() }
    },
    async post(body, status = 200, extraHeaders = {}) {
      const response = await request('/api/account', {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...extraHeaders },
        body: JSON.stringify(body),
      })
      const data = await response.json()
      assert.equal(response.status, status, `Aksi ${body.action}: ${data.error ?? 'status tidak sesuai'}`)
      for (const value of response.headers.getSetCookie()) {
        assert.equal(value.split('=')[0], 'app-session', 'App tidak boleh mengubah cookie admin')
        assert.match(value, /HttpOnly/i)
        assert.match(value, /Secure/i)
        cookie = value.split(';')[0]
      }
      return data
    },
  }
}
const anonymous = client()
const home = await request('/')
const html = await home.text()
assert.equal(home.status, 200)
assert.ok(html.includes('Rumah nyaman'))
assert.ok(!html.includes('Internal Server Error'))
pass('Beranda dapat dibuka tanpa akun')
assert.equal((await request('/halaman-uji-tidak-ada')).status, 404)
pass('Tautan tidak dikenal memberikan 404')
const account = await anonymous.get('/api/account')
assert.equal(account.data.user, null)
assert.match(account.response.headers.get('cache-control') ?? '', /no-store/)
pass('Sesi anonim kosong dan tidak di-cache')
assert.equal((await request('/api/chat')).status, 401)
pass('Chat meminta login')
const upload = await request('/api/upload', { method: 'POST', body: new FormData() })
assert.equal(upload.status, 401)
pass('Unggah foto meminta login')
await anonymous.post({ action: 'request' }, 401)
await anonymous.post({ action: 'logout' }, 403, { 'sec-fetch-site': 'cross-site' })
pass('Mutasi anonim dan lintas situs ditolak')
await anonymous.post({ action: 'signup', email: 'salah', password: 'short' }, 400)
pass('Validasi email dan kata sandi dilakukan server')

const imageSources = [...new Set([...html.matchAll(/src="([^"]*\/api\/media\/file\/[^"]*)"/g)].map(m => m[1].replaceAll('&amp;', '&')))]
for (const src of imageSources) {
  const image = await request(src)
  assert.equal(image.status, 200)
  assert.match(image.headers.get('content-type') ?? '', /^image\//)
}
assert.ok(imageSources.length, 'Gambar katalog harus ada untuk pengujian ini')
pass(`${imageSources.length} gambar katalog terkirim`)

if (writeTests) {
  const suffix = Date.now()
  const a = client()
  const b = client()
  const credentials = { email: `uji-qa-a-${suffix}@sibarbe.example.invalid`, password: randomBytes(24).toString('hex') }
  await a.post({ action: 'signup', ...credentials, name: 'Penguji QA A', city: 'Malang' })
  let own = await a.get('/api/account')
  assert.ok(own.data.user)
  pass('Daftar akun dan sesi cookie berhasil')
  const requestTitle = `[Uji QA ${suffix}] Meja belajar`
  await a.post({ action: 'request', title: requestTitle, price: 250000, city: 'Malang', area: 'Lowokwaru', description: 'Rekaman pengujian otomatis, bukan permintaan nyata.' })
  own = await a.get('/api/account')
  assert.ok(own.data.requests.some(record => record.title === requestTitle))
  pass('Permintaan tersimpan dan terbaca oleh pemilik')
  await b.post({ action: 'signup', email: `uji-qa-b-${suffix}@sibarbe.example.invalid`, password: randomBytes(24).toString('hex'), name: 'Penguji QA B', city: 'Padang' })
  const other = await b.get('/api/account')
  assert.equal(other.data.requests.length, 0)
  assert.equal(other.data.listings.length, 0)
  assert.notEqual(other.data.user.id, own.data.user.id)
  pass('Data pribadi terisolasi antara dua akun')
  const listingMatch = html.match(/"id":"([^"]+)","title":"Contoh/)
  // Initial props are escaped in the RSC stream; support both representations.
  const escapedMatch = html.replaceAll('\\"', '"').match(/"id":"([^"]+)","title":"Contoh/)
  const listingID = (listingMatch ?? escapedMatch)?.[1]
  assert.ok(listingID, 'Barang contoh diperlukan untuk uji favorit')
  await a.post({ action: 'favorite', id: listingID })
  own = await a.get('/api/account')
  assert.ok(own.data.user.favorites.includes(listingID))
  pass('Favorit tersimpan di akun')
  await a.post({ action: 'logout' })
  assert.equal((await a.get('/api/account')).data.user, null)
  await a.post({ action: 'login', ...credentials, password: 'kata-sandi-salah' }, 400)
  await a.post({ action: 'login', ...credentials })
  own = await a.get('/api/account')
  assert.ok(own.data.requests.some(record => record.title === requestTitle))
  assert.ok(own.data.user.favorites.includes(listingID))
  pass('Logout, penolakan sandi salah, login ulang, dan persistensi data')
  await a.post({ action: 'favorite', id: {} }, 400)
  await a.post({ action: 'request', title: ' ', price: -1, city: 'Jakarta', area: '' }, 400)
  await a.post({ action: 'sell', title: 'Uji validasi', price: 10000, city: 'Malang', area: 'Lowokwaru', category: 'Meja & belajar', condition: 'Baik', consent: false, photos: [] }, 400)
  pass('ID favorit, harga, kota, persetujuan, dan jumlah foto divalidasi')
  assert.equal((await request('/admin')).status, 200)
  pass('Halaman admin tetap dapat diakses terpisah dari sesi app')
  await a.post({ action: 'logout' })
  await b.post({ action: 'logout' })
} else {
  console.log('SKIP Pengujian tulis — aktifkan SIBARBE_TEST_WRITES=1 untuk membuat akun dan permintaan QA.')
}
console.log(`Selesai: ${checks} pemeriksaan HTTP lolos.`)
