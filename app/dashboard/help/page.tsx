import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import HelpCenterClient from '@/components/Help/HelpCenterClient'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Help Center | MetricMart Sellers',
  description: 'Answers about fees, payouts, uploads, and Instagram DM sales.',
}

export const dynamic = 'force-dynamic'

export default async function HelpCenterPage() {
  const { user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  return <HelpCenterClient />
}
