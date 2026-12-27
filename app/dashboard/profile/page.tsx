import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowRight01Icon,
  BankIcon,
  Contact01Icon,
  InstagramIcon,
  Store01Icon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { toMaskedPayoutAccount, type MaskedPayoutAccount } from '@/lib/payouts/bankSchema'
import { getStorefrontUrl } from '@/lib/seller/username'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Profile | MetricMart Sellers',
  description:
    'Your seller identity, contact number, store profile, and bank payout account details.',
}

export const dynamic = 'force-dynamic'

const SAFE_ACCOUNT_COLUMNS =
  'id, account_holder_name, account_last4, ifsc_code, bank_name, branch_name, account_type, pan_last4, gstin, verification_status, terms_accepted_at, terms_version, updated_at'

function verificationMeta(status: MaskedPayoutAccount['verification_status'] | undefined) {
  if (status === 'verified') {
    return { label: 'Verified', badge: 'ui-badge-success', dot: 'bg-emerald-500' }
  }
  if (status === 'rejected') {
    return { label: 'Needs update', badge: 'ui-badge-danger', dot: 'bg-red-500' }
  }
  if (status === 'pending') {
    return { label: 'Under review', badge: 'ui-badge-warning', dot: 'bg-amber-500' }
  }
  return { label: 'Not added', badge: 'ui-badge-neutral', dot: 'bg-[#86868B]' }
}

export default async function ProfilePage() {
  const { supabase, user, profile } = await getCachedSellerContext()
  if (!user || !profile) {
    redirect('/login')
  }

  const [accountRes, igRes] = await Promise.all([
    supabase
      .from('seller_payout_accounts')
      .select(SAFE_ACCOUNT_COLUMNS)
      .eq('seller_id', user.id)
      .maybeSingle(),
    supabase
      .from('ig_accounts')
      .select('username, profile_pic_url, is_connected')
      .eq('seller_id', user.id)
      .eq('is_connected', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const bankAccount: MaskedPayoutAccount | null =
    !accountRes.error && accountRes.data
      ? toMaskedPayoutAccount(accountRes.data)
      : null
  const igAccount = !igRes.error && igRes.data ? igRes.data : null
  const bankMeta = verificationMeta(bankAccount?.verification_status)
  const storefrontUrl = profile.store_handle ? getStorefrontUrl(profile.store_handle) : null
  const storeLinkLabel = profile.store_handle
    ? storefrontUrl!.replace(/^https?:\/\//i, '')
    : 'Not configured'

  return (
    <div className="space-y-6 w-full min-w-0">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Profile
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Your account identity, contact details, and connected payout bank
          </p>
        </div>

        <Link
          href="/dashboard/settings?tab=profile"
          className="ui-btn-secondary w-full justify-center sm:w-auto shrink-0"
        >
          <span>Edit Profile</span>
        </Link>
      </header>

      {/* Account Identity */}
      <section className="ui-card p-5 space-y-5">
        <div className="flex items-center gap-3.5">
          <svg viewBox="0 0 32 32" aria-hidden="true" className="w-12 h-12 shrink-0">
            <circle cx="16" cy="16" r="16" fill="#9CA3AF" />
            <circle cx="16" cy="12.2" r="5.2" fill="#FFFFFF" />
            <path
              d="M6.4 26.2c2.1-4.1 5.6-6.2 9.6-6.2s7.5 2.1 9.6 6.2a12.8 12.8 0 0 1-19.2 0Z"
              fill="#FFFFFF"
            />
          </svg>
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F] truncate">
              {profile.full_name || 'Seller'}
            </h2>
            <p className="text-[13px] text-[#6E6E73] truncate">{profile.email}</p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-[#E5E5EA] text-[13px]">
          <div className="space-y-0.5 min-w-0">
            <dt className="flex items-center gap-1.5 text-[12px] text-[#86868B]">
              <HugeiconsIcon icon={UserIcon} size={13} strokeWidth={1.75} />
              <span>Full Name</span>
            </dt>
            <dd className="font-medium text-[#1D1D1F] truncate">
              {profile.full_name || 'Not set'}
            </dd>
          </div>

          <div className="space-y-0.5 min-w-0">
            <dt className="flex items-center gap-1.5 text-[12px] text-[#86868B]">
              <HugeiconsIcon icon={Contact01Icon} size={13} strokeWidth={1.75} />
              <span>Email Address</span>
            </dt>
            <dd className="font-medium text-[#1D1D1F] truncate">
              {profile.email || 'Not set'}
            </dd>
          </div>

          <div className="space-y-0.5 min-w-0">
            <dt className="flex items-center gap-1.5 text-[12px] text-[#86868B]">
              <HugeiconsIcon icon={Contact01Icon} size={13} strokeWidth={1.75} />
              <span>Contact Number</span>
            </dt>
            <dd className="font-medium text-[#1D1D1F] tabular-nums truncate">
              {profile.phone_no || 'Not added'}
            </dd>
          </div>

          <div className="space-y-0.5 min-w-0">
            <dt className="flex items-center gap-1.5 text-[12px] text-[#86868B]">
              <HugeiconsIcon icon={Store01Icon} size={13} strokeWidth={1.75} />
              <span>Storefront URL</span>
            </dt>
            <dd className="font-medium truncate">
              {storefrontUrl ? (
                <a
                  href={storefrontUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0071E3] hover:underline"
                >
                  {storeLinkLabel}
                </a>
              ) : (
                <span className="text-[#6E6E73]">{storeLinkLabel}</span>
              )}
            </dd>
          </div>

          <div className="sm:col-span-2 space-y-0.5 min-w-0">
            <dt className="text-[12px] text-[#86868B]">Store Bio</dt>
            <dd className="font-medium text-[#1D1D1F] leading-relaxed">
              {profile.bio || 'No store bio provided'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Bank Account Details */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
            Bank Account
          </h2>
          <Link
            href="/dashboard/payouts/bank-account"
            className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-[#0071E3] hover:underline shrink-0"
          >
            <span>{bankAccount ? 'Manage' : 'Add bank account'}</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
          </Link>
        </div>

        <div className="ui-card p-5 space-y-4">
          {!bankAccount ? (
            <div className="flex items-start gap-3">
              <HugeiconsIcon
                icon={BankIcon}
                size={18}
                strokeWidth={1.75}
                className="text-[#6E6E73] shrink-0 mt-0.5"
              />
              <div className="space-y-0.5">
                <p className="text-[13.5px] font-medium text-[#1D1D1F]">
                  No bank account connected
                </p>
                <p className="text-[12.5px] text-[#6E6E73]">
                  Add your bank account and PAN to receive payouts from your sales
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <HugeiconsIcon
                    icon={BankIcon}
                    size={18}
                    strokeWidth={1.75}
                    className="text-[#6E6E73] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                      {bankAccount.bank_name}
                    </p>
                    <p className="text-[12.5px] font-mono text-[#6E6E73]">
                      {bankAccount.account_masked}
                    </p>
                  </div>
                </div>
                <span className={`ui-badge shrink-0 ${bankMeta.badge}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${bankMeta.dot}`} />
                  <span>{bankMeta.label}</span>
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#E5E5EA] text-[13px]">
                <div className="space-y-0.5">
                  <dt className="text-[12px] text-[#86868B]">Account Holder</dt>
                  <dd className="font-medium text-[#1D1D1F]">{bankAccount.account_holder_name}</dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[12px] text-[#86868B]">IFSC Code</dt>
                  <dd className="font-mono font-medium text-[#1D1D1F]">{bankAccount.ifsc_code}</dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[12px] text-[#86868B]">Account Type</dt>
                  <dd className="font-medium text-[#1D1D1F] capitalize">{bankAccount.account_type}</dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-[12px] text-[#86868B]">PAN (masked)</dt>
                  <dd className="font-mono font-medium text-[#1D1D1F]">{bankAccount.pan_masked}</dd>
                </div>
              </dl>
            </>
          )}
        </div>
      </section>

      {/* Connected Channel */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
            Connected Channels
          </h2>
          <Link
            href="/dashboard/channels/instagram"
            className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-[#0071E3] hover:underline shrink-0"
          >
            <span>Open Channels</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
          </Link>
        </div>

        <div className="ui-card p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {igAccount?.profile_pic_url ? (
              <Image
                src={igAccount.profile_pic_url}
                alt={`@${igAccount.username}`}
                width={36}
                height={36}
                unoptimized
                className="w-9 h-9 rounded-full object-cover shrink-0"
              />
            ) : (
              <HugeiconsIcon
                icon={InstagramIcon}
                size={18}
                strokeWidth={1.75}
                className="text-[#6E6E73] shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium text-[#1D1D1F] truncate">
                {igAccount ? `@${igAccount.username}` : 'Instagram not connected'}
              </p>
              <p className="text-[12px] text-[#6E6E73]">
                {igAccount
                  ? 'Comment replies and DM sales active'
                  : 'Connect an Instagram Creator or Business account anytime'}
              </p>
            </div>
          </div>

          <span className={`ui-badge shrink-0 ${igAccount ? 'ui-badge-success' : 'ui-badge-neutral'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${igAccount ? 'bg-emerald-500' : 'bg-[#86868B]'}`} />
            <span>{igAccount ? 'Connected' : 'Optional'}</span>
          </span>
        </div>
      </section>
    </div>
  )
}
