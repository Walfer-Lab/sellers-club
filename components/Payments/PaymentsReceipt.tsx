'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { createClient } from '@/utils/SupabaseClient'

export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'rejected'

export type WithdrawalRequest = {
  id: string
  vpa: string
  amount: number
  status: PaymentStatus
  created_at: string
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatAmount(n: number) {
  return `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
}

const STATUS_STYLES: Record<PaymentStatus, string> = {
  completed: 'bg-[#ECFDF3] text-[#15803D]',
  pending: 'bg-amber-50 text-amber-700',
  processing: 'bg-neutral-100 text-neutral-800',
  rejected: 'bg-red-50 text-red-600',
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-general font-semibold capitalize ${
        STATUS_STYLES[status] ?? 'bg-neutral-100 text-neutral-600'
      }`}
    >
      {status}
    </span>
  )
}

export default function PaymentsReceipt({
  initialPayments,
  initialTotalWithdrawn,
}: {
  initialPayments?: WithdrawalRequest[]
  initialTotalWithdrawn?: number
}) {
  const hasInitial = initialPayments !== undefined
  const [payments, setPayments] = useState<WithdrawalRequest[]>(initialPayments ?? [])
  const [totalWithdrawn, setTotalWithdrawn] = useState(initialTotalWithdrawn ?? 0)
  const [loading, setLoading] = useState(!hasInitial)

  useEffect(() => {
    if (hasInitial) return
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        setLoading(false)
        return
      }
      const [walletRes, reqRes] = await Promise.all([
        supabase
          .from('wallets')
          .select('total_withdrawn')
          .eq('seller_id', user.id)
          .maybeSingle(),
        supabase
          .from('withdrawal_requests')
          .select('id, vpa, amount, status, created_at')
          .eq('seller_id', user.id)
          .order('created_at', { ascending: false }),
      ])

      if (walletRes.data) setTotalWithdrawn(Number(walletRes.data.total_withdrawn ?? 0))
      if (reqRes.data) setPayments((reqRes.data as WithdrawalRequest[]) ?? [])
      setLoading(false)
    })
  }, [hasInitial])

  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200/80 bg-[#FAFAFA]">
        <p className="font-cabinet text-sm font-bold tracking-tight text-neutral-950">
          Withdrawal Receipts
        </p>
        {!loading && (
          <p className="text-xs text-neutral-500 font-general font-medium">
            Total Withdrawn:{' '}
            <span className="text-neutral-950 font-semibold">
              {formatAmount(totalWithdrawn)}
            </span>
          </p>
        )}
      </div>

      {loading ? (
        <div className="p-5 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-9 w-full rounded-lg bg-neutral-100 animate-pulse" />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="py-12 px-4 flex flex-col items-center justify-center text-center gap-3">
          <Image
            src="/illustrations/empty-payments.svg"
            alt="No payouts yet"
            width={180}
            height={128}
            className="w-40 h-auto"
          />
          <div>
            <p className="text-sm font-semibold text-neutral-900">No payouts requested yet</p>
            <p className="text-xs font-medium text-neutral-500 mt-0.5">
              Once you request a withdrawal, its UPI status and receipt appear here.
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto scrollbar-none">
          <table className="w-full text-sm border-collapse min-w-[520px]">
            <thead>
              <tr className="border-b border-gray-200/80 bg-[#FAFAFA] text-[12px] font-semibold text-neutral-500">
                <th className="px-5 py-3 text-left">Date</th>
                <th className="px-5 py-3 text-left">UPI ID</th>
                <th className="px-5 py-3 text-left">Amount</th>
                <th className="px-5 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-neutral-50/70 transition-colors">
                  <td className="px-5 py-3.5 text-xs text-neutral-500 font-medium whitespace-nowrap">
                    {formatDate(p.created_at)}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-neutral-800 font-medium max-w-[180px] truncate">
                    {p.vpa}
                  </td>
                  <td className="px-5 py-3.5 text-[13px] text-neutral-950 font-semibold whitespace-nowrap">
                    {formatAmount(p.amount)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
