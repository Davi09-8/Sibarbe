import Link from 'next/link'

export function InfoHeader({ active }: { active?: 'cara-kerja' | 'tips-aman' | 'kebijakan' | 'kontak' }) {
  const linkClass = (name: string) =>
    `min-h-11 inline-flex items-center text-sm font-medium ${active === name ? 'text-[#3475af] font-semibold' : 'text-slate-600 hover:text-[#3475af]'}`

  return (
    <header className="border-b border-slate-100 bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-4 lg:px-10">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-[25px] font-extrabold tracking-[-1.5px] text-[#3979b5]"
        >
          sibarbe<span className="-ml-1 text-[#82add0]">.</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-5">
          <Link href="/" className={linkClass('home')}>
            Katalog
          </Link>
          <Link href="/cara-kerja" className={linkClass('cara-kerja')}>
            Cara kerja
          </Link>
          <Link href="/tips-aman" className={linkClass('tips-aman')}>
            Tips aman
          </Link>
          <Link href="/kebijakan" className={linkClass('kebijakan')}>
            Kebijakan
          </Link>
          <Link href="/kontak" className={linkClass('kontak')}>
            Kontak & laporan
          </Link>
        </nav>
      </div>
    </header>
  )
}

export function InfoFooter() {
  return (
    <footer className="mt-12 border-t border-[#e7edf1] bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-5 px-5 py-7 text-sm text-[#6c7e8c] lg:px-10">
        <div>
          <Link href="/" className="text-xl font-bold tracking-[-1px] text-[#3979b5]">
            sibarbe.
          </Link>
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
  )
}
