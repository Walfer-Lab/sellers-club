import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import BankAccountClient from '@/components/Payments/BankAccountClient'
import { toMaskedPayoutAccount, type MaskedPayoutAccount } from '@/lib/payouts/bankSchema'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Bank Account | MetricMart Sellers',
  description: 'View and update your bank account and tax details for payouts.',
}

export const dynamic = 'force-dynamic'

const SAFE_ACCOUNT_COLUMNS =
  'id, account_holder_name, account_last4, ifsc_code, bank_name, branch_name, account_type, pan_last4, gstin, verification_status, terms_accepted_at, terms_version, updated_at'

export default async function BankAccountPage() {
  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const { data: accountRow, error } = await supabase
    .from('seller_payout_accounts')
    .select(SAFE_ACCOUNT_COLUMNS)
    .eq('seller_id', user.id)
    .maybeSingle()

  const initialAccount: MaskedPayoutAccount | null =
    !error && accountRow ? toMaskedPayoutAccount(accountRow) : null

  return <BankAccountClient initialAccount={initialAccount} />
}
