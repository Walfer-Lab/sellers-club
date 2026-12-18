import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import SettingsClient from '@/components/Settings/SettingsClient'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Settings | Sellers Club',
  description: 'Manage your seller account preferences and profile on Sellers Club.',
}

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const { user, profile } = await getCachedSellerContext()
  if (!user || !profile) {
    redirect('/login')
  }

  return (
    <SettingsClient
      initialProfile={{
        full_name: profile.full_name,
        email: profile.email,
        phone_no: profile.phone_no,
      }}
    />
  )
}
