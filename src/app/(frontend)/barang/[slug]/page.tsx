import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { findBySlug } from '@/lib/payload'
import { appAuth } from '@/lib/app-auth'
import { serializeListing } from '@/lib/listing-mapper'
import { ListingDetailPageClient } from '@/components/listing-detail-page-client'
import { InfoFooter, InfoHeader } from '@/components/site-chrome'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const doc = await findBySlug('listings', slug, { depth: 1 }).catch(() => null)
  if (!doc) {
    return { title: 'Barang tidak tersedia — Sibarbe' }
  }
  const price = 'Rp' + doc.price.toLocaleString('id-ID')
  return {
    title: `${doc.title} (${price}) · ${doc.city} — Sibarbe`,
    description:
      doc.description?.slice(0, 155) ||
      `${doc.title} kondisi ${doc.condition} di ${doc.area}, ${doc.city}. Cek katalog barang hunian bekas Sibarbe.`,
  }
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config })
  const [doc, user] = await Promise.all([
    findBySlug('listings', slug, { depth: 1 }).catch(() => null),
    appAuth.currentUser(),
  ])

  if (!doc) {
    // Periksa dengan overrideAccess jika barang ada tetapi berstatus kedaluwarsa/dihapus (Section 11).
    const hidden = await payload
      .find({
        collection: 'listings',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { slug: { equals: slug } },
      })
      .catch(() => null)
    const foundHidden = hidden?.docs[0]
    if (!foundHidden) notFound()

    return (
      <div className="min-h-screen bg-[#fafcfe] text-[#243c4f]">
        <InfoHeader />
        <main className="mx-auto max-w-xl px-5 py-16 text-center">
          <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            Status: {foundHidden.status === 'expired' ? 'Kedaluwarsa' : 'Tidak aktif'}
          </span>
          <h1 className="mt-4 text-2xl font-semibold">Barang tidak tersedia lagi</h1>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            Listing <strong>{foundHidden.title}</strong> sudah melewati masa aktif 30 hari atau telah
            dihapus oleh penjual.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-lg bg-[#356fa3] px-5 text-sm font-semibold text-white"
            >
              Cari barang serupa di katalog
            </Link>
          </div>
        </main>
        <InfoFooter />
      </div>
    )
  }

  const similarResult = await payload.find({
    collection: 'listings',
    overrideAccess: false,
    depth: 1,
    limit: 6,
    sort: '-createdAt',
    where: {
      and: [
        { status: { equals: 'available' } },
        { city: { equals: doc.city } },
        { id: { not_equals: doc.id } },
        {
          or: [{ category: { equals: doc.category } }, { area: { equals: doc.area } }],
        },
      ],
    },
  })

  const product = serializeListing(doc)
  const similarProducts = similarResult.docs.map(serializeListing)

  return (
    <div className="min-h-screen bg-[#fafcfe] text-[#243c4f]">
      <InfoHeader />
      <ListingDetailPageClient
        product={product}
        similarProducts={similarProducts}
        initialUser={
          user
            ? {
                id: user.id,
                name: user.name,
                email: user.email,
                city: user.city,
                whatsapp: user.whatsapp ?? '',
                phoneVerified: !!user.phoneVerified,
                verificationLevel: user.verificationLevel ?? 'none',
                deletionRequestedAt: user.deletionRequestedAt ?? null,
                favorites: (user.favorites ?? []).map((v) =>
                  typeof v === 'object' ? v.id : v,
                ),
              }
            : null
        }
      />
      <InfoFooter />
    </div>
  )
}
