import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import OrdersClient from '@/components/Orders/OrdersClient'
import { loadSellerCommerceDataset } from '@/lib/dashboard/serverLoader'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Orders | MetricMart Sellers',
  description: 'Search, filter, and inspect customer orders across Web and Instagram.',
}

export const dynamic = 'force-dynamic'

interface OrdersPageProps {
  searchParams: Promise<{ order?: string | string[] }>
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const params = await searchParams
  const rawOrder = params?.order
  const initialOrderId =
    typeof rawOrder === 'string'
      ? rawOrder.trim()
      : Array.isArray(rawOrder) && typeof rawOrder[0] === 'string'
        ? rawOrder[0].trim()
        : null

  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const dataset = await loadSellerCommerceDataset(supabase, user.id)
  return <OrdersClient orders={dataset.sales} initialOrderId={initialOrderId} />
}
