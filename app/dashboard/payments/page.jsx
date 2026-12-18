import { redirect } from 'next/navigation'
import PaymentsClient from '@/components/Payments/PaymentsClient'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata = {
  title: 'Finances | Sellers Club',
  description:
    'Manage your seller balance, UPI payout details, and withdrawal history.',
}

export const dynamic = 'force-dynamic'

export default async function PaymentsPage() {
  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const [walletRes, metricsRes, withdrawalsRes] = await Promise.all([
    supabase
      .from('wallets')
      .select('available_to_withdraw, total_withdrawn')
      .eq('seller_id', user.id)
      .maybeSingle(),
    supabase
      .from('seller_metrics')
      .select('earnings_last_30_days, total_sales_count')
      .eq('seller_id', user.id)
      .maybeSingle(),
    supabase
      .from('withdrawal_requests')
      .select('id, vpa, amount, status, created_at')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false }),
  ])

  const initialBalance = Number(walletRes.data?.available_to_withdraw ?? 0)
  const initialTotalWithdrawn = Number(walletRes.data?.total_withdrawn ?? 0)
  const initialEarningsLast30Days = Number(
    metricsRes.data?.earnings_last_30_days ?? 0
  )
  const initialTotalSales = Number(metricsRes.data?.total_sales_count ?? 0)

  return (
    <PaymentsClient
      initialBalance={initialBalance}
      initialTotalWithdrawn={initialTotalWithdrawn}
      initialEarningsLast30Days={initialEarningsLast30Days}
      initialTotalSales={initialTotalSales}
      initialPayments={withdrawalsRes.data ?? []}
    />
  )
}
