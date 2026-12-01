import Link from "next/link"

/**
 * Custom not-found page for the frontend.
 * This renders when `notFound()` is called from any page in the (frontend) route group.
 *
 * Customize this component to match your app's design and provide helpful navigation.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-center justify-center px-8 py-16 text-center">
      <p className="mb-3 text-sm font-semibold text-[#356fa3]">SIBARBE · 404</p>
      <h1 className="text-3xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="mt-4 text-zinc-600">
        Tautan ini mungkin sudah berubah. Yuk, kembali mencari barang yang kamu butuhkan.
      </p>
      <Link
        className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-[#356fa3] px-5 text-sm font-semibold text-white"
        href="/"
      >
        &larr; Kembali ke katalog
      </Link>
    </main>
  )
}
