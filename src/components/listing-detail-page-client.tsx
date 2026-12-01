'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { Product } from '@/lib/listing-mapper'
import { ListingDetailView } from './listing-detail-view'
import { AuthPanel, type PublicUser } from './account-panels'
import { ChatPanel, type ChatTarget } from './chat-panel'

export function ListingDetailPageClient({
  product,
  similarProducts,
  initialUser,
}: {
  product: Product
  similarProducts: Product[]
  initialUser: PublicUser | null
}) {
  const [user, setUser] = useState(initialUser)
  const [modal, setModal] = useState<'login' | 'chat' | null>(null)
  const [pendingTarget, setPendingTarget] = useState<ChatTarget | null>(null)
  const [chatTarget, setChatTarget] = useState<ChatTarget | null>(null)

  function handleStartChat(intent: ChatTarget['intent']) {
    const target: ChatTarget = { listingId: product.id, intent }
    if (!user) {
      setPendingTarget(target)
      setModal('login')
    } else {
      setChatTarget(target)
      setModal('chat')
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <Link href="/" className="min-h-11 inline-flex items-center text-sm font-semibold text-[#356fa3]">
          ← Kembali ke katalog
        </Link>
        {user ? (
          <span className="text-xs text-slate-600">Masuk sebagai {user.name}</span>
        ) : (
          <button
            type="button"
            onClick={() => setModal('login')}
            className="min-h-11 text-sm font-semibold text-[#356fa3]"
          >
            Masuk
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-[#e3e8ed] bg-white p-5 sm:p-8">
        <ListingDetailView
          product={product}
          similarProducts={similarProducts}
          onStartChat={handleStartChat}
          isStandalonePage
        />
      </div>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1e3448]/45 p-4 backdrop-blur-sm"
          onClick={() => setModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modal === 'login' ? 'Masuk ke Sibarbe' : 'Chat penjual'}
            className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              aria-label="Tutup"
              onClick={() => setModal(null)}
              className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg shadow-sm"
            >
              ✕
            </button>
            {modal === 'login' ? (
              <AuthPanel
                onSuccess={(u) => {
                  setUser(u)
                  if (pendingTarget) {
                    setChatTarget(pendingTarget)
                    setPendingTarget(null)
                    setModal('chat')
                  } else {
                    setModal(null)
                  }
                }}
              />
            ) : (
              <ChatPanel key={user?.id} target={chatTarget} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
