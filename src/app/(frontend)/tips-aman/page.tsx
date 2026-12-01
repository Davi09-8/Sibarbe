import Link from 'next/link'
import { CITY_AREA_SUGGESTIONS } from '@/lib/sibarbe-domain'
import { InfoFooter, InfoHeader } from '@/components/site-chrome'

export const metadata = {
  title: 'Tips Transaksi Aman — Sibarbe',
  description: 'Panduan COD aman, saran titik temu ramai di Padang dan Malang, serta anti-penipuan.',
}

export default function TipsAmanPage() {
  return (
    <div className="min-h-screen bg-[#fafcfe] text-[#243c4f]">
      <InfoHeader active="tips-aman" />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <span className="text-xs font-semibold tracking-widest text-[#356fa3]">KEAMANAN & COD</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Tips transaksi aman di Sibarbe</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">
          Pada tahap MVP Fase 1, pembayaran dilakukan langsung antara pembeli dan penjual saat bertemu.
          Ikuti panduan ini agar transaksi tetap nyaman.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {[
            [
              'Jangan transfer sebelum lihat barang',
              'Hindari DP atau transfer penuh sebelum kamu melihat dan mencoba langsung kondisi barang.',
            ],
            [
              'Cek fungsi & kelengkapan langsung',
              'Untuk elektronik kos (kipas, rice cooker, setrika), colok dan uji nyala saat bertemu.',
            ],
            [
              'Tetap berkomunikasi di chat Sibarbe',
              'Jangan mudah diajak pindah ke WhatsApp atau mengklik tautan luar agar bukti diskusi tetap tercatat.',
            ],
            [
              'Gunakan tombol Laporkan & Sengketa',
              'Jika menemukan indikasi penipuan, harga tidak wajar, atau barang tidak sesuai, laporkan ke admin.',
            ],
          ].map(([title, desc]) => (
            <section key={title} className="rounded-2xl border border-[#e3e8ed] bg-white p-5">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{desc}</p>
            </section>
          ))}
        </div>

        <section className="mt-8 rounded-2xl border border-[#dce8f2] bg-[#edf4fa] p-6">
          <h2 className="text-lg font-semibold">Saran titik temu aman (tempat ramai & terang)</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            {(['Malang', 'Padang'] as const).map((city) => (
              <div key={city}>
                <h3 className="font-semibold text-[#356fa3]">{city}</h3>
                <ul className="mt-2 space-y-2 text-sm text-slate-700">
                  {CITY_AREA_SUGGESTIONS[city].map((area) => (
                    <li key={area.name}>
                      <strong>{area.name}:</strong> {area.codSpots.join(', ')}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-8">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg bg-[#356fa3] px-5 text-sm font-semibold text-white"
          >
            Kembali ke katalog
          </Link>
        </div>
      </main>
      <InfoFooter />
    </div>
  )
}
