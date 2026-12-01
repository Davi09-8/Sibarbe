import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { InfoFooter, InfoHeader } from '@/components/site-chrome'
import { StatusLinkClient } from '@/components/status-link-client'

export const dynamic = 'force-dynamic'

export default async function StatusTokenPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'listings',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { statusToken: { equals: token } },
  })
  const listing = result.docs[0]
  if (!listing) notFound()

  return (
    <div className="min-h-screen bg-[#fafcfe] text-[#243c4f]">
      <InfoHeader />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <Link href="/" className="mb-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#356fa3]">
          ← Kembali ke katalog
        </Link>
        <StatusLinkClient token={token} currentStatus={listing.status} title={listing.title} />
      </main>
      <InfoFooter />
    </div>
  )
}
