'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowUpRight01Icon,
  BankIcon,
  Clock01Icon,
  PlusSignIcon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons'
import PaymentsReceipt, {
  type WithdrawalRequest,
} from '@/components/Payments/PaymentsReceipt'
import InfoTip from '@/components/UI/InfoTip'
import { formatInr } from '@/lib/dashboard/analyticsData'
import type {
  MaskedPayoutAccount,
  VerificationStatus,
} from '@/lib/payouts/bankSchema'

const AddPaymentMethod = dynamic(
  () => import('@/components/Payments/AddPaymentMethod'),
  { ssr: false }
)
const WithdrawAmount = dynamic(
  () => import('@/components/Payments/WithdrawAmount'),
  { ssr: false }
)

const STATUS_META: Record<VerificationStatus, { label: string; dot: string; text: string }> = {
  verified: { label: 'Verified', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  pending: { label: 'Under review', dot: 'bg-amber-500', text: 'text-amber-700' },
  rejected: { label: 'Action needed', dot: 'bg-red-500', text: 'text-red-700' },
  unverified: { label: 'Not added', dot: 'bg-slate-400', text: 'text-[#6E6E73]' },
}

export default function PaymentsClient({
  initialBalance,
  initialPendingSettlement,
  initialTotalWithdrawn,
  initialAccount,
  initialPayments,
}: {
  initialBalance: number
  initialPendingSettlement: number
  initialTotalWithdrawn: number
  initialAccount: MaskedPayoutAccount | null
  initialPayments: WithdrawalRequest[]
}) {
  const router = useRouter()
  const [account, setAccount] = useState<MaskedPayoutAccount | null>(initialAccount)
  const [payments, setPayments] = useState<WithdrawalRequest[]>(initialPayments)
  const [balance, setBalance] = useState(initialBalance)
  const [pendingSettlement, setPendingSettlement] = useState(initialPendingSettlement)
  const [showAddPaymentMethod, setShowAddPaymentMethod] = useState(false)
  const [showWithdrawAmount, setShowWithdrawAmount] = useState(false)

  const statusMeta = STATUS_META[account?.verification_status ?? 'unverified']
  const isRejected = account?.verification_status === 'rejected'
  const withdrawDisabledReason = !account
    ? 'Add a bank account below to enable withdrawals'
    : isRejected
      ? 'Update your bank details below to enable withdrawals'
      : balance < 1
        ? 'You need at least ₹1.00 ready to withdraw'
        : null

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* 1. Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Payouts
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Withdraw your earnings directly to your bank account
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={Boolean(withdrawDisabledReason)}
            onClick={() => setShowWithdrawAmount(true)}
            className="ui-btn-primary flex-1 justify-center sm:flex-none whitespace-nowrap"
          >
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} strokeWidth={2} className="shrink-0" />
            <span>Withdraw Funds</span>
          </button>
          {withdrawDisabledReason && (
            <InfoTip
              text={withdrawDisabledReason}
              ariaLabel="Why withdrawals are unavailable"
              align="right"
            />
          )}
        </div>
      </header>

      {/* 2. Balance Strip (3 clean cards, inline icons) */}
      <section aria-label="Balance breakdown" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={Wallet01Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span>Ready to withdraw</span>
          </div>
          <p className="text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(balance, 2)}
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1">Available to transfer now</p>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={Clock01Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span>On the way</span>
          </div>
          <p className="text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(pendingSettlement, 2)}
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1">Arrives in 2–3 business days</p>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span>Total paid out</span>
          </div>
          <p className="text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(initialTotalWithdrawn, 2)}
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1">Sent to your bank so far</p>
        </div>
      </section>

      {/* 3. Bank Account Card (one clean card, zero extra gray bars) */}
      <section className="space-y-3">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
          Bank Account
        </h2>

        <div className="ui-card p-5">
          {!account ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <HugeiconsIcon
                  icon={BankIcon}
                  size={18}
                  strokeWidth={1.75}
                  className="text-[#6E6E73] shrink-0 mt-0.5"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                    Add your bank account
                  </p>
                  <p className="text-[13px] text-[#6E6E73] mt-0.5">
                    Earnings are sent straight to your bank in 2–3 business days
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddPaymentMethod(true)}
                className="ui-btn-primary w-full justify-center sm:w-auto shrink-0 whitespace-nowrap"
              >
                <HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2.1} className="shrink-0" />
                <span>Add Bank Account</span>
              </button>
            </div>
          ) : (
            <div className="flex items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <HugeiconsIcon
                  icon={BankIcon}
                  size={18}
                  strokeWidth={1.75}
                  className="text-[#6E6E73] shrink-0 mt-0.5"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-semibold text-[#1D1D1F]">
                      {account.bank_name} · <span className="font-mono text-[13px] font-medium">{account.account_masked}</span>
                    </p>
                    <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${statusMeta.text}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                      <span>{statusMeta.label}</span>
                    </span>
                  </div>
                  <p className="text-[13px] text-[#6E6E73]">
                    {account.account_holder_name} · IFSC {account.ifsc_code}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddPaymentMethod(true)}
                className="text-[13px] font-medium text-[#0071E3] hover:underline shrink-0 border-0 bg-transparent p-0 cursor-pointer"
              >
                Edit
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. Past Transfers */}
      <section className="space-y-3">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
          Past Transfers
        </h2>
        <PaymentsReceipt initialPayments={payments} />
      </section>

      {showAddPaymentMethod && (
        <AddPaymentMethod
          initialAccount={account}
          onSaved={(saved) => {
            setAccount(saved)
            router.refresh()
          }}
          onClose={() => setShowAddPaymentMethod(false)}
        />
      )}
      {showWithdrawAmount && (
        <WithdrawAmount
          account={account}
          availableBalance={balance}
          onRequested={(created) => {
            setPayments((prev) => [created, ...prev])
            setBalance((prev) => Math.max(0, prev - created.amount))
            setPendingSettlement((prev) => prev + created.amount)
            router.refresh()
          }}
          onClose={() => setShowWithdrawAmount(false)}
        />
      )}
    </div>
  )
}
