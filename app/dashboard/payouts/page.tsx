import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import PaymentsClient from '@/components/Payments/PaymentsClient'
import type { PaymentStatus, WithdrawalRequest } from '@/components/Payments/PaymentsReceipt'
import { toMaskedPayoutAccount, type MaskedPayoutAccount } from '@/lib/payouts/bankSchema'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Payouts | MetricMart Sellers',
  description:
    'Balance breakdown, verified bank payout account, and settlement history.',
}

export const dynamic = 'force-dynamic'

const SAFE_ACCOUNT_COLUMNS =
  'id, account_holder_name, account_last4, ifsc_code, bank_name, branch_name, account_type, pan_last4, gstin, verification_status, terms_accepted_at, terms_version, updated_at'

function normalizePaymentStatus(raw: string | null | undefined): PaymentStatus {
  if (raw === 'completed' || raw === 'processing' || raw === 'rejected') {
    return raw
  }
  return 'pending'
}

export default async function PayoutsPage() {
  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const [walletRes, accountRes, withdrawalsRes] = await Promise.all([
    supabase
      .from('wallets')
      .select('available_to_withdraw, total_withdrawn')
      .eq('seller_id', user.id)
      .maybeSingle(),
    supabase
      .from('seller_payout_accounts')
      .select(SAFE_ACCOUNT_COLUMNS)
      .eq('seller_id', user.id)
      .maybeSingle(),
    supabase
      .from('withdrawal_requests')
      .select('id, destination:vpa, amount, status, created_at')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false }),
  ])

  const initialAccount: MaskedPayoutAccount | null =
    !accountRes.error && accountRes.data
      ? toMaskedPayoutAccount(accountRes.data)
      : null

  const initialPayments: WithdrawalRequest[] = (withdrawalsRes.data ?? []).map(
    (row) => ({
      id: String(row.id),
      destination: String(row.destination ?? 'Bank account'),
      amount: Number(row.amount ?? 0),
      status: normalizePaymentStatus(row.status),
      created_at: String(row.created_at),
    })
  )

  const pendingSettlement = initialPayments
    .filter((p) => p.status === 'pending' || p.status === 'processing')
    .reduce((sum, p) => sum + p.amount, 0)

  return (
    <PaymentsClient
      initialBalance={Number(walletRes.data?.available_to_withdraw ?? 0)}
      initialPendingSettlement={pendingSettlement}
      initialTotalWithdrawn={Number(walletRes.data?.total_withdrawn ?? 0)}
      initialAccount={initialAccount}
      initialPayments={initialPayments}
    />
  )
}
