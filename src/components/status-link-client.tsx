'use client'

import { useState } from 'react'

export function StatusLinkClient({
  token,
  currentStatus,
  title,
}: {
  token: string
  currentStatus: string
  title: string
}) {
  const [status, setStatus] = useState(currentStatus)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function update(nextStatus: 'available' | 'reserved' | 'sold') {
    if (busy) return
    setBusy(true)
    setMsg('')
    setErr('')
    try {
      const response = await fetch('/api/status-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, status: nextStatus }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Gagal memperbarui status.')
      setStatus(nextStatus)
      setMsg('Status barang berhasil diperbarui dan masa aktif diperpanjang 30 hari.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal memperbarui status.')
    } finally {
      setBusy(false)
    }
  }

  const label: Record<string, string> = {
    available: 'Masih tersedia',
    reserved: 'Dipesan',
    sold: 'Terjual',
    expired: 'Kedaluwarsa',
    pending: 'Menunggu persetujuan',
  }

  return (
    <div className="rounded-2xl border border-[#e3e8ed] bg-white p-6 sm:p-8">
      <p className="text-xs font-semibold tracking-wide text-[#356fa3]">PEMBARUAN STATUS LISTING</p>
      <h1 className="mt-2 text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">
        Status saat ini: <strong className="text-[#243c4f]">{label[status] ?? status}</strong>
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <button
          disabled={busy}
          onClick={() => void update('available')}
          className="min-h-12 rounded-lg bg-[#356fa3] px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Masih tersedia
        </button>
        <button
          disabled={busy}
          onClick={() => void update('reserved')}
          className="min-h-12 rounded-lg border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 disabled:opacity-50"
        >
          Dipesan
        </button>
        <button
          disabled={busy}
          onClick={() => void update('sold')}
          className="min-h-12 rounded-lg border border-slate-300 bg-slate-100 px-4 text-sm font-semibold text-slate-800 disabled:opacity-50"
        >
          Sudah terjual
        </button>
      </div>
      {msg && (
        <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
          {msg}
        </p>
      )}
      {err && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {err}
        </p>
      )}
    </div>
  )
}
