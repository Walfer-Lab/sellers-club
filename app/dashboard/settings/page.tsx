import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import SettingsClient, { type SettingsTab } from '@/components/Settings/SettingsClient'
import { toMaskedPayoutAccount, type MaskedPayoutAccount } from '@/lib/payouts/bankSchema'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Settings | MetricMart Sellers',
  description: 'Manage your storefront profile, payout link, legal policies, and account.',
}

export const dynamic = 'force-dynamic'

const VALID_TABS = new Set<SettingsTab>(['profile', 'contact', 'payouts', 'security', 'legal'])

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const params = await searchParams
  const rawTab = typeof params.tab === 'string' ? params.tab : Array.isArray(params.tab) ? params.tab[0] : ''
  const initialTab: SettingsTab = VALID_TABS.has(rawTab as SettingsTab)
    ? (rawTab as SettingsTab)
    : 'profile'

  const { supabase, user, profile } = await getCachedSellerContext()
  if (!user || !profile) {
    redirect('/login')
  }

  const { data: payoutRow, error: payoutError } = await supabase
    .from('seller_payout_accounts')
    .select(
      'id, account_holder_name, account_last4, ifsc_code, bank_name, branch_name, account_type, pan_last4, gstin, verification_status, terms_accepted_at, terms_version, updated_at'
    )
    .eq('seller_id', user.id)
    .maybeSingle()

  const payoutAccount: MaskedPayoutAccount | null =
    !payoutError && payoutRow ? toMaskedPayoutAccount(payoutRow) : null

  return (
    <SettingsClient
      key={initialTab}
      initialTab={initialTab}
      initialProfile={{
        full_name: profile.full_name,
        email: profile.email,
        phone_no: profile.phone_no,
        store_handle: profile.store_handle,
        store_bio: profile.bio,
      }}
      payoutAccount={payoutAccount}
    />
  )
}
