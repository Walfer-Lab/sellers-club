'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  BankIcon,
  CreditCardIcon,
  MoneyReceive01Icon,
  RupeeShieldIcon,
} from '@hugeicons/core-free-icons'
import {
  EarningsCard,
  Last30DaysCard,
  TotalSalesCard,
} from '@/modules/analytics/AnalyticsStats'
import PaymentsReceipt, {
  type WithdrawalRequest,
} from '@/components/Payments/PaymentsReceipt'

const AddPaymentMethod = dynamic(
  () => import('@/components/Payments/AddPaymentMethod'),
  { ssr: false }
)
const WithdrawAmount = dynamic(
  () => import('@/components/Payments/WithdrawAmount'),
  { ssr: false }
)

export default function PaymentsClient({
  initialBalance,
  initialTotalWithdrawn,
  initialEarningsLast30Days,
  initialTotalSales,
  initialPayments,
}: {
  initialBalance: number
  initialTotalWithdrawn: number
  initialEarningsLast30Days: number
  initialTotalSales: number
  initialPayments: WithdrawalRequest[]
}) {
  const [showAddPaymentMethod, setShowAddPaymentMethod] = useState(false)
  const [showWithdrawAmount, setShowWithdrawAmount] = useState(false)

  const formatBalance = (n: number) => {
    if (n >= 1_000_000) return `₹${(n / 1_000_000).toFixed(1)}M`
    if (n >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`
    return `₹${n.toLocaleString('en-IN')}`
  }

  return (
    <main className="px-4 sm:px-7 py-6 space-y-6 font-general">
      <div>
        <h1 className="font-cabinet text-2xl sm:text-[26px] font-bold tracking-tight text-neutral-950">
          Finances
        </h1>
        <p className="text-xs sm:text-sm font-medium text-neutral-500 mt-0.5">
          Manage your UPI payout method, available balance, and withdrawal history.
        </p>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="flex flex-col bg-neutral-950 text-white p-4 rounded-2xl gap-2.5 border border-neutral-900">
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-neutral-400 font-semibold uppercase tracking-wider">
              Balance
            </p>
            <HugeiconsIcon
              icon={BankIcon}
              size={17}
              strokeWidth={1.7}
              className="text-neutral-400"
            />
          </div>
          <p className="font-cabinet text-2xl font-bold tracking-tight">
            {formatBalance(initialBalance)}
          </p>
        </div>

        <Last30DaysCard value={initialEarningsLast30Days} />
        <EarningsCard value={initialBalance + initialTotalWithdrawn} />
        <TotalSalesCard value={initialTotalSales} />
      </div>

      {/* Action Cards (Light Minimalist Reference Styling + B&W Illustrations) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-gray-200/80 p-5 sm:p-6 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex flex-col gap-3 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <HugeiconsIcon icon={CreditCardIcon} size={15} strokeWidth={1.8} />
              <span>Payout Method</span>
            </div>
            <div>
              <h2 className="font-cabinet text-lg font-bold tracking-tight text-neutral-950">
                Link your UPI ID
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 font-medium leading-relaxed mt-1">
                Add or update your UPI VPA to receive wallet payouts directly.
              </p>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAddPaymentMethod(true)}
                className="inline-flex items-center justify-center py-2.5 px-5 rounded-full border border-gray-200 bg-white text-neutral-950 text-xs font-semibold hover:bg-neutral-100 transition-colors cursor-pointer"
              >
                Manage Methods
              </button>
            </div>
          </div>

          <div className="w-full sm:w-32 h-24 sm:h-28 rounded-xl bg-[#FAFAFA] border border-gray-200/70 flex items-center justify-center p-2 shrink-0">
            <Image
              src="/illustrations/payout-method.svg"
              alt="UPI payout method illustration"
              width={160}
              height={120}
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAFAFA] border border-gray-200/80 p-5 sm:p-6 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex flex-col gap-3 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <HugeiconsIcon icon={MoneyReceive01Icon} size={15} strokeWidth={1.8} />
              <span>Withdraw Funds</span>
            </div>
            <div>
              <h2 className="font-cabinet text-lg font-bold tracking-tight text-neutral-950">
                Transfer to your bank
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 font-medium leading-relaxed mt-1">
                Request a payout from your available seller balance anytime.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowWithdrawAmount(true)}
                className="inline-flex items-center justify-center py-2.5 px-5 rounded-full bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Request Withdraw
              </button>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                <HugeiconsIcon icon={RupeeShieldIcon} size={13} />
                <span>Verified UPI payouts</span>
              </span>
            </div>
          </div>

          <div className="w-full sm:w-32 h-24 sm:h-28 rounded-xl bg-white border border-gray-200/70 flex items-center justify-center p-2 shrink-0">
            <Image
              src="/illustrations/withdraw-funds.svg"
              alt="Withdraw funds illustration"
              width={160}
              height={120}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      </div>

      {/* Receipts Table */}
      <PaymentsReceipt
        initialPayments={initialPayments}
        initialTotalWithdrawn={initialTotalWithdrawn}
      />

      {showAddPaymentMethod && (
        <AddPaymentMethod onClose={() => setShowAddPaymentMethod(false)} />
      )}
      {showWithdrawAmount && (
        <WithdrawAmount onClose={() => setShowWithdrawAmount(false)} />
      )}
    </main>
  )
}
