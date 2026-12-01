import { getPayload } from 'payload'
import config from '@payload-config'
import Sibarbe from '@/components/sibarbe'
import { appAuth } from '@/lib/app-auth'
import { serializeListing } from '@/lib/listing-mapper'

// Live marketplace inventory and user sessions are operational, request-time data.
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const payload = await getPayload({ config })
  const user = await appAuth.currentUser()
  const listings = await payload.find({
    collection: 'listings',
    overrideAccess: false,
    where: { status: { in: ['available', 'reserved'] } },
    sort: '-createdAt',
    limit: 100,
    depth: 1,
  })
  const products = listings.docs.map(serializeListing)
  return (
    <Sibarbe
      products={products}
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
              favorites: (user.favorites ?? []).map((v) => (typeof v === 'object' ? v.id : v)),
            }
          : null
      }
    />
  )
}
