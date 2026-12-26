'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/utils/SupabaseClient'

export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'rejected'

export type WithdrawalRequest = {
  id: string
  destination: string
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
  return `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const STATUS_BADGE: Record<PaymentStatus, { className: string; dot: string }> = {
  completed: { className: 'ui-badge-success', dot: 'bg-emerald-500' },
  pending: { className: 'ui-badge-warning', dot: 'bg-amber-500' },
  processing: { className: 'ui-badge-neutral', dot: 'bg-slate-400' },
  rejected: { className: 'ui-badge-danger', dot: 'bg-red-500' },
}

export default function PaymentsReceipt({
  initialPayments,
}: {
  initialPayments?: WithdrawalRequest[]
}) {
  const hasInitial = initialPayments !== undefined
  const [payments, setPayments] = useState<WithdrawalRequest[]>(initialPayments ?? [])
  const [loading, setLoading] = useState(!hasInitial)

  useEffect(() => {
    if (hasInitial) return
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        setLoading(false)
        return
      }
      const { data } = await supabase
        .from('withdrawal_requests')
        .select('id, destination:vpa, amount, status, created_at')
        .eq('seller_id', user.id)
        .order('created_at', { ascending: false })

      if (data) {
        setPayments(
          data.map((row) => ({
            id: String(row.id),
            destination: String(row.destination ?? 'Bank account'),
            amount: Number(row.amount ?? 0),
            status:
              row.status === 'completed' ||
              row.status === 'processing' ||
              row.status === 'rejected'
                ? row.status
                : 'pending',
            created_at: String(row.created_at),
          }))
        )
      }
      setLoading(false)
    })
  }, [hasInitial])

  if (loading) {
    return <div className="ui-card h-36 animate-pulse" />
  }

  if (payments.length === 0) {
    return (
      <div className="ui-card px-6 py-12 text-center">
        <p className="text-[13.5px] font-medium text-[#1D1D1F]">No transfers yet</p>
        <p className="text-[12.5px] text-[#6E6E73] mt-1 max-w-md mx-auto">
          Your withdrawal history and bank status will appear here once you request a payout.
        </p>
      </div>
    )
  }

  return (
    <div className="ui-card overflow-hidden">
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[11.5px] font-medium text-[#6E6E73]">
              <th className="px-4 py-2">Date</th>
              <th className="px-3 py-2">Amount</th>
              <th className="px-3 py-2">Bank Account</th>
              <th className="px-3 py-2">Reference</th>
              <th className="px-4 py-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5EA] text-[13px]">
            {payments.map((p) => {
              const badge = STATUS_BADGE[p.status]
              return (
                <tr key={p.id} className="hover:bg-[#FAFAFC] transition-colors">
                  <td className="px-4 py-2.5 text-[#6E6E73] whitespace-nowrap tabular-nums">
                    {formatDate(p.created_at)}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-[#1D1D1F] whitespace-nowrap tabular-nums">
                    {formatAmount(p.amount)}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12px] text-[#1D1D1F] max-w-[260px] truncate">
                    {p.destination}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12px] text-[#6E6E73] whitespace-nowrap">
                    {p.id.slice(0, 12)}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <span className={`ui-badge capitalize ${badge.className}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                      <span>{p.status}</span>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="sm:hidden divide-y divide-[#E5E5EA]">
        {payments.map((p) => {
          const badge = STATUS_BADGE[p.status]
          return (
            <div key={p.id} className="p-3.5 space-y-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13.5px] font-semibold text-[#1D1D1F] tabular-nums">
                  {formatAmount(p.amount)}
                </span>
                <span className={`ui-badge capitalize ${badge.className}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                  <span>{p.status}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-[12px] text-[#6E6E73]">
                <span className="font-mono truncate">{p.destination}</span>
                <span className="shrink-0 tabular-nums">{formatDate(p.created_at)}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
