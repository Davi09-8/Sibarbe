import 'server-only'
import { cookies } from 'next/headers'
import { getPayload, JWTAuthentication } from 'payload'
import config from '@payload-config'

const cookieOptions = { httpOnly: true, secure: true, sameSite: 'none' as const, path: '/', partitioned: true }

export function createAppAuth(appUserCollection: 'users') {
  return {
    async currentUser() {
      const token = (await cookies()).get('app-session')?.value
      if (!token) return null
      const payload = await getPayload({ config })
      const authHeaders = new Headers({ Authorization: `JWT ${token}` })
      let { user } = await payload.auth({ headers: authHeaders })
      // A running editor may predate the newly added auth collection. Use the
      // same official Payload verifier until a fresh runtime registers local-jwt.
      if (!user && !payload.authStrategies.some(s => s.name === 'local-jwt')) {
        user = (await JWTAuthentication({ headers: authHeaders, payload })).user
      }
      return user?.collection === appUserCollection ? user : null
    },
    async login(email: string, password: string) {
      const payload = await getPayload({ config })
      const result = await payload.login({ collection: appUserCollection, data: { email, password } })
      if (!result.token || !result.user) throw new Error('Login gagal.')
      ;(await cookies()).set('app-session', result.token, { ...cookieOptions, maxAge: 60 * 60 * 24 * 7 })
      return result.user
    },
    async logout() {
      ;(await cookies()).set('app-session', '', { ...cookieOptions, maxAge: 0 })
    },
  }
}
export const appAuth = createAppAuth('users')
