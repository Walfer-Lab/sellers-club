'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft01Icon,
  BankIcon,
  PencilEdit02Icon,
  PlusSignIcon,
  SecurityIcon,
} from '@hugeicons/core-free-icons'
import AddPaymentMethod from '@/components/Payments/AddPaymentMethod'
import type { MaskedPayoutAccount } from '@/lib/payouts/bankSchema'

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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function BankAccountClient({
  initialAccount,
}: {
  initialAccount: MaskedPayoutAccount | null
}) {
  const router = useRouter()
  const [account, setAccount] = useState<MaskedPayoutAccount | null>(initialAccount)
  const [showModal, setShowModal] = useState(false)

  const statusMeta = verificationMeta(account?.verification_status)

  return (
    <div className="space-y-6 w-full min-w-0">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          <Link
            href="/dashboard/payouts"
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071E3] hover:underline"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} />
            <span>Payouts</span>
          </Link>
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Bank Account
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] leading-snug truncate">
            Where we send your earnings and tax details for payouts
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="ui-btn-primary w-full justify-center sm:w-auto shrink-0"
        >
          <HugeiconsIcon
            icon={account ? PencilEdit02Icon : PlusSignIcon}
            size={14}
            strokeWidth={2}
            className="shrink-0"
          />
          <span>{account ? 'Edit Bank Details' : 'Add Bank Account'}</span>
        </button>
      </header>

      {!account ? (
        <section className="ui-card p-6 sm:p-8 text-center space-y-2.5">
          <HugeiconsIcon
            icon={BankIcon}
            size={24}
            strokeWidth={1.75}
            className="text-[#86868B] mx-auto"
          />
          <p className="text-[14px] font-semibold text-[#1D1D1F]">
            No bank account added yet
          </p>
          <p className="text-[13px] text-[#6E6E73] max-w-md mx-auto leading-relaxed">
            Add your bank account and PAN so we can verify your details and send completed earnings
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          <section className="lg:col-span-8 ui-card p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <HugeiconsIcon
                  icon={BankIcon}
                  size={18}
                  strokeWidth={1.75}
                  className="text-[#6E6E73] shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] truncate">
                    {account.bank_name}
                  </h2>
                  <p className="text-[12.5px] font-mono text-[#6E6E73]">
                    {account.account_masked}
                  </p>
                </div>
              </div>

              <span className={`ui-badge shrink-0 ${statusMeta.badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                <span>{statusMeta.label}</span>
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E5E5EA] text-[13px]">
              <div className="space-y-0.5">
                <dt className="text-[12px] text-[#86868B]">Account Holder</dt>
                <dd className="font-medium text-[#1D1D1F]">{account.account_holder_name}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[12px] text-[#86868B]">IFSC Code</dt>
                <dd className="font-mono font-medium text-[#1D1D1F]">{account.ifsc_code}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[12px] text-[#86868B]">Branch</dt>
                <dd className="font-medium text-[#1D1D1F]">{account.branch_name || '—'}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[12px] text-[#86868B]">Account Type</dt>
                <dd className="font-medium text-[#1D1D1F] capitalize">{account.account_type}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[12px] text-[#86868B]">PAN (masked)</dt>
                <dd className="font-mono font-medium text-[#1D1D1F]">{account.pan_masked}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[12px] text-[#86868B]">GSTIN</dt>
                <dd className="font-mono font-medium text-[#1D1D1F]">{account.gstin || 'Not provided'}</dd>
              </div>
            </dl>
          </section>

          <aside className="lg:col-span-4 ui-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <HugeiconsIcon icon={SecurityIcon} size={15} strokeWidth={1.75} className="text-[#6E6E73]" />
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                Payout Schedule
              </h2>
            </div>

            <div className="space-y-2.5 text-[12.5px] text-[#515154] leading-relaxed">
              <p>Sales become ready to withdraw 7 days after purchase</p>
              <p>Valid payout requests are sent to this bank account within 7 business days</p>
            </div>

            <div className="pt-3 border-t border-[#E5E5EA] space-y-1 text-[12px] text-[#86868B]">
              <p>Terms accepted: {formatDate(account.terms_accepted_at)}</p>
              <p>Last updated: {formatDate(account.updated_at)}</p>
            </div>
          </aside>
        </div>
      )}

      {showModal && (
        <AddPaymentMethod
          initialAccount={account}
          onSaved={(saved) => {
            setAccount(saved)
            router.refresh()
          }}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  )
}
