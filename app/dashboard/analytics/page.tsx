import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import AnalyticsDashboardClient from '@/components/Analytics/AnalyticsDashboardClient'
import { loadSellerCommerceDataset } from '@/lib/dashboard/serverLoader'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Analytics | MetricMart Sellers',
  description:
    'Gross revenue, net earnings, sales channels, Instagram funnel, and top products.',
}

export const dynamic = 'force-dynamic'

export default async function AnalyticsPage() {
  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const dataset = await loadSellerCommerceDataset(supabase, user.id)

  return (
    <AnalyticsDashboardClient
      sales={dataset.sales}
      products={dataset.products}
      totalViews={dataset.totalViews}
      igSessions={dataset.igSessions}
      igConnected={Boolean(dataset.igConnectedAccount)}
      nowMs={dataset.nowMs}
    />
  )
}
