import Link from 'next/link'
import { InfoFooter, InfoHeader } from '@/components/site-chrome'

export const metadata = {
  title: 'Cara Kerja — Sibarbe',
  description: 'Panduan mencari, menawar, menjual, dan serah terima barang bekas hunian di Sibarbe.',
}

export default function CaraKerjaPage() {
  const steps = [
    {
      title: '1. Cari dan saring sesuai kota & area',
      body: 'Pengunjung bisa langsung mencari barang di Padang atau Malang tanpa perlu login. Saring berdasarkan kategori, harga, kondisi, tipe area (kampus, kawasan kos, perumahan, dekat kantor), dan sumber listing.',
    },
    {
      title: '2. Chat dan tawar dalam batas wajar di website',
      body: 'Saat ingin bertanya atau menawar, kamu diminta masuk akun. Penjual menentukan batas nego (harga pas, maks. 5%, 10%, atau 15%). Maksimal 3 putaran tawar-menawar dan setiap tawaran berlaku 24 jam.',
    },
    {
      title: '3. Sepakat, atur titik temu aman, dan cek barang langsung',
      body: 'Setelah tawaran diterima atau sepakat harga pas, status barang berubah menjadi Dipesan. Pembeli dan penjual menyepakati jadwal serta titik temu ramai di dalam chat. Di Fase 1 MVP, pembayaran dilakukan langsung saat bertemu setelah barang dicek.',
    },
    {
      title: '4. Konfirmasi serah terima dengan foto bukti',
      body: 'Setelah bertemu dan barang sesuai, pembeli menekan tombol Barang diterima dan mengunggah satu foto bukti. Status barang menjadi Terjual dan tercatat sebagai transaksi nyata.',
    },
    {
      title: '5. Jual barang dengan izin & data tetap segar',
      body: 'Penjual mengisi form singkat 3–8 foto dan mencentang persetujuan tampil. Admin memeriksa listing sebelum tayang. Setiap hari ke-14 ada pengingat status dan hari ke-30 otomatis kedaluwarsa jika tidak dikonfirmasi.',
    },
  ]

  return (
    <div className="min-h-screen bg-[#fafcfe] text-[#243c4f]">
      <InfoHeader active="cara-kerja" />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <span className="text-xs font-semibold tracking-widest text-[#356fa3]">PANDUAN PENGGUNA</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Cara kerja Sibarbe</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">
          Sibarbe membantu anak kos, pekerja perantau, dan keluarga kecil di Padang dan Malang
          menemukan perabot serta perlengkapan rumah bekas yang jelas statusnya dan aman transaksinya.
        </p>

        <div className="mt-8 space-y-4">
          {steps.map((s) => (
            <section key={s.title} className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
              <h2 className="text-lg font-semibold">{s.title}</h2>
              <p className="mt-2 text-sm leading-7 text-slate-600">{s.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg bg-[#356fa3] px-5 text-sm font-semibold text-white"
          >
            Jelajahi katalog
          </Link>
          <Link
            href="/tips-aman"
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-[#243c4f]"
          >
            Baca tips aman COD
          </Link>
        </div>
      </main>
      <InfoFooter />
    </div>
  )
}
