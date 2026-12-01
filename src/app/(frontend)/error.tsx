'use client'

import { useState } from 'react'
import { accountAction } from '@/components/account-panels'

export default function FrontendError({ reset, unstable_retry }: { error: Error & { digest?: string }; reset?: () => void; unstable_retry?: () => void }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const retry = () => (unstable_retry ?? reset)?.()
  return <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center text-[#243c4f]">
    <span className="text-2xl font-bold text-[#3979b5]">sibarbe.</span>
    <h1 className="mt-6 text-2xl font-semibold">Ada kendala saat memuat halaman.</h1>
    <p className="mt-3 text-sm leading-7 text-slate-600">Coba muat ulang. Jika kendala berkaitan dengan sesi akun, kamu juga bisa keluar lalu masuk kembali.</p>
    <button onClick={retry} className="mt-6 min-h-12 rounded-lg bg-[#356fa3] px-6 text-sm font-semibold text-white">Coba lagi</button>
    <button disabled={busy} onClick={async () => {
      setBusy(true); setMessage('')
      try { await accountAction({ action: 'logout' }); retry() }
      catch { setMessage('Belum berhasil keluar. Silakan coba lagi.'); setBusy(false) }
    }} className="mt-3 min-h-11 px-4 text-sm font-semibold text-[#356fa3]">{busy ? 'Memproses…' : 'Keluar dan coba lagi'}</button>
    {message && <p role="alert" className="mt-3 text-sm text-red-800">{message}</p>}
  </main>
}
