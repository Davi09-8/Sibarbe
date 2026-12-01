import { getPayload } from 'payload'
import config from '@payload-config'
import { appAuth } from '@/lib/app-auth'

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return Response.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 })
  const user = await appAuth.currentUser()
  if (!user) return Response.json({ error: 'Silakan masuk dahulu.' }, { status: 401 })
  try {
    const form = await request.formData()
    const file = form.get('file')
    if (!(file instanceof File) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024 || !file.size) return Response.json({ error: 'Gunakan JPG, PNG, atau WebP maksimal 5 MB.' }, { status: 400 })
    const payload = await getPayload({ config })
    const media = await payload.create({ collection: 'media', overrideAccess: false, user, data: { alt: 'Foto barang dari penjual' }, file: { data: Buffer.from(await file.arrayBuffer()), mimetype: file.type, name: file.name, size: file.size } })
    return Response.json({ id: media.id })
  } catch { return Response.json({ error: 'Foto gagal diunggah. Coba lagi.' }, { status: 400 }) }
}
