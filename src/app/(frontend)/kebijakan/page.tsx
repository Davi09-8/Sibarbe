import Link from 'next/link'
import { InfoFooter, InfoHeader } from '@/components/site-chrome'

export const metadata = {
  title: 'Kebijakan & Privasi — Sibarbe',
  description: 'Kebijakan privasi chat, hak hapus listing 24 jam, barang terlarang, dan disclaimer Fase 1.',
}

export default function KebijakanPage() {
  return (
    <div className="min-h-screen bg-[#fafcfe] text-[#243c4f]">
      <InfoHeader active="kebijakan" />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <span className="text-xs font-semibold tracking-widest text-[#356fa3]">KEBIJAKAN LAYANAN</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Kebijakan, Privasi, dan Aturan</h1>

        <div className="mt-8 space-y-5">
          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
            <h2 className="text-lg font-semibold">1. Izin Penjual & Hak Hapus</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              Semua barang yang tampil di Sibarbe berasal dari kiriman penjual sendiri (dengan persetujuan
              tertulis saat mengirim form) atau program titip jual resmi tim Sibarbe. Tidak ada pengambilan
              otomatis (scraping) konten media sosial. Penjual berhak meminta penghapusan listing kapan saja,
              dan listing akan dinonaktifkan maksimal 24 jam setelah permintaan diterima.
            </p>
          </section>

          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
            <h2 className="text-lg font-semibold">2. Privasi Nomor HP & Akses Chat oleh Admin</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              Nomor WhatsApp penjual hanya digunakan untuk pemberitahuan status/pesan dan{' '}
              <strong>tidak pernah ditampilkan ke publik</strong>. Percakapan antar pengguna bersifat privat;
              admin hanya membaca isi chat apabila percakapan dilaporkan, terdeteksi pelanggaran penyaringan
              berulang, atau terkait pengajuan sengketa serah terima.
            </p>
          </section>

          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
            <h2 className="text-lg font-semibold">3. Barang Terlarang & Batasan Kategori MVP</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              Dilarang menjual barang curian, barang palsu/bajakan, barang ilegal, hewan hidup, obat-obatan,
              dan benda berbahaya. Pada tahap MVP, Sibarbe berfokus pada perabot dan perlengkapan rumah tangga;
              kategori gadget/HP serta fashion bermerek ditunda untuk mencegah risiko barang bermasalah.
            </p>
          </section>

          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
            <h2 className="text-lg font-semibold">4. Disclaimer Transaksi (Fase 1 MVP)</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              Di Fase 1, Sibarbe menyediakan katalog terverifikasi, chat, tawar-menawar, dan pencatatan bukti
              serah terima. Pembayaran terjadi langsung antara pembeli dan penjual saat serah terima barang.
              Pembayaran melalui payment gateway dengan penahanan dana (escrow) disiapkan pada Fase 2.
            </p>
          </section>

          <section className="rounded-2xl border border-[#e3e8ed] bg-white p-6">
            <h2 className="text-lg font-semibold">5. Penghapusan Akun & Data Pribadi</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              Pengguna dapat mengajukan penghapusan akun dan data pribadi melalui menu Akun atau halaman Kontak.
              Dokumen verifikasi penjual disimpan terbatas dan dihapus sesuai kebijakan penyimpanan data.
            </p>
          </section>
        </div>

        <div className="mt-8">
          <Link
            href="/kontak"
            className="inline-flex min-h-11 items-center rounded-lg bg-[#356fa3] px-5 text-sm font-semibold text-white"
          >
            Hubungi tim atau kirim laporan
          </Link>
        </div>
      </main>
      <InfoFooter />
    </div>
  )
}
