import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import {
  Last30DaysCard,
  TotalProductsCard,
  TotalSalesCard,
  TotalViewsCard,
} from '@/modules/analytics/AnalyticsStats'
import AnalyticsChartWrapper from '@/components/Analytics/AnalyticsChartWrapper'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Analytics | Sellers Club',
  description:
    'Analyze your product performance, track sales trends, conversion rates, and traffic metrics over time.',
}

export const dynamic = 'force-dynamic'

function ChartSkeleton() {
  return (
    <div className="bg-[#FAFAFA] border border-gray-200/80 rounded-2xl p-5 space-y-4 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-5 w-32 bg-gray-200 rounded" />
        <div className="flex gap-2">
          <div className="h-7 w-14 bg-gray-200 rounded-full" />
          <div className="h-7 w-14 bg-gray-200 rounded-full" />
          <div className="h-7 w-14 bg-gray-200 rounded-full" />
        </div>
      </div>
      <div className="h-64 w-full bg-gray-200/70 rounded-xl" />
    </div>
  )
}

export default async function AnalyticsPage() {
  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const { data: metrics } = await supabase
    .from('seller_metrics')
    .select('total_views, total_products, total_sales_count, earnings_last_30_days')
    .eq('seller_id', user.id)
    .maybeSingle()

  return (
    <main className="px-4 sm:px-7 py-6 space-y-6 font-general">
      <div>
        <h1 className="font-cabinet text-2xl sm:text-[26px] font-bold tracking-tight text-neutral-950">
          Analytics
        </h1>
        <p className="text-xs sm:text-sm font-medium text-neutral-500 mt-0.5">
          Track product views, sales volume, and daily earnings trends.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <Last30DaysCard value={Number(metrics?.earnings_last_30_days ?? 0)} />
        <TotalViewsCard value={Number(metrics?.total_views ?? 0)} />
        <TotalProductsCard value={Number(metrics?.total_products ?? 0)} />
        <TotalSalesCard value={Number(metrics?.total_sales_count ?? 0)} />
      </div>

      <Suspense fallback={<ChartSkeleton />}>
        <AnalyticsChartWrapper sellerId={user.id} />
      </Suspense>
    </main>
  )
}
