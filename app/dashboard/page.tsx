import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import OverviewClient from '@/components/Dashboard/OverviewClient'
import { loadSellerCommerceDataset } from '@/lib/dashboard/serverLoader'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Overview | MetricMart Sellers',
  description: 'Command center for revenue, orders, payouts, and products.',
}

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const { supabase, user, profile } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const dataset = await loadSellerCommerceDataset(supabase, user.id)
  const activeProductsCount = dataset.products.filter((p) => p.is_live).length
  const draftProductsCount = dataset.products.filter((p) => !p.is_live).length

  return (
    <OverviewClient
      sellerName={profile?.full_name || 'Seller'}
      storeHandle={profile?.store_handle || ''}
      sales={dataset.sales}
      products={dataset.products}
      totalViews={dataset.totalViews}
      activeProductsCount={activeProductsCount}
      draftProductsCount={draftProductsCount}
      availableBalance={dataset.wallet.available}
      bankAccount={dataset.bankAccount}
      igConnectedAccount={dataset.igConnectedAccount}
      igSessions={dataset.igSessions}
      nowMs={dataset.nowMs}
    />
  )
}
