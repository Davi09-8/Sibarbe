import Link from 'next/link'
import { InfoFooter, InfoHeader } from '@/components/site-chrome'

export const metadata = {
  title: 'Kontak & Laporan — Sibarbe',
  description: 'Hubungi tim Sibarbe Padang & Malang untuk bantuan, laporan pelanggaran, atau hapus listing.',
}

export default function KontakPage() {
  return (
    <div className="min-h-screen bg-[#fafcfe] text-[#243c4f]">
      <InfoHeader active="kontak" />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <span className="text-xs font-semibold tracking-widest text-[#356fa3]">PUSAT BANTUAN</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Kontak & Laporan</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">
          Butuh bantuan, ingin meminta penghapusan listing, atau melaporkan aktivitas mencurigakan? Tim
          operasional kota Padang dan Malang siap membantu.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
            <h2 className="text-lg font-semibold">Laporkan Listing atau Chat</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Gunakan tombol <strong>Laporkan barang ini</strong> di halaman detail barang, atau tombol{' '}
              <strong>Laporkan / Blokir</strong> di dalam jendela chat agar admin segera meninjau.
            </p>
          </section>

          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
            <h2 className="text-lg font-semibold">Permintaan Hapus Listing (Maks. 24 Jam)</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Penjual dapat menandai barang terjual atau meminta penghapusan langsung dari menu{' '}
              <strong>Akun → Barang saya</strong> atau melalui link pembaruan status pada pengingat.
            </p>
          </section>

          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6 sm:col-span-2">
            <h2 className="text-lg font-semibold">Cakupan Kota Uji Coba</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Saat ini Sibarbe aktif melayani area kampus, kawasan kos, perumahan, dan dekat kawasan kantor
              di <strong>Padang</strong> dan <strong>Malang</strong>. Untuk kerja sama titip jual atau
              pertanyaan umum, hubungi tim melalui kanal resmi Sibarbe di kota masing-masing.
            </p>
          </section>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg bg-[#356fa3] px-5 text-sm font-semibold text-white"
          >
            Kembali ke katalog
          </Link>
          <Link
            href="/kebijakan"
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-[#243c4f]"
          >
            Baca kebijakan & privasi
          </Link>
        </div>
      </main>
      <InfoFooter />
    </div>
  )
}
