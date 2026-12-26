'use client'

import { useEffect } from 'react'
import { setSellerGaIdentity } from '@/lib/analytics'

export default function SellerIdentitySync({ userId }: { userId: string | null }) {
  useEffect(() => {
    setSellerGaIdentity(userId)
  }, [userId])

  return null
}
