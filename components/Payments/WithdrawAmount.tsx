'use client'

import { useState } from 'react'
import { Loading03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import MacModal from '@/components/UI/MacModal'
import { useToast } from '@/components/UI/MacUIProvider'
import { trackSellerPayoutRequested } from '@/lib/analytics'
import {
  withdrawRequestSchema,
  type MaskedPayoutAccount,
} from '@/lib/payouts/bankSchema'
import type { WithdrawalRequest } from '@/components/Payments/PaymentsReceipt'

type Props = {
  account: MaskedPayoutAccount | null
  availableBalance: number
  onRequested: (withdrawal: WithdrawalRequest) => void
  onClose: () => void
}

export default function WithdrawAmount({
  account,
  availableBalance,
  onRequested,
  onClose,
}: Props) {
  const toast = useToast()
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const emptyBalance = availableBalance <= 0
  const isRejected = account?.verification_status === 'rejected'
  const canWithdraw = Boolean(account) && !emptyBalance && !isRejected

  async function handleRequest(event: React.FormEvent) {
    event.preventDefault()
    if (saving || !canWithdraw) return
    setError(null)

    const parsed = withdrawRequestSchema.safeParse({ amount })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid amount.')
      return
    }
    if (parsed.data.amount > availableBalance) {
      setError('Withdrawal amount exceeds your available balance.')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/payouts/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parsed.data.amount }),
      })

      const data = (await res.json().catch(() => ({}))) as {
        withdrawal?: WithdrawalRequest
        error?: string
      }

      if (!res.ok || !data.withdrawal) {
        setError(data.error || 'Unable to submit withdrawal request.')
        toast.error(data.error || 'Withdrawal request failed.')
        return
      }

      trackSellerPayoutRequested({ amount: parsed.data.amount })
      toast.success('Withdrawal request submitted.')
      onRequested(data.withdrawal)
      onClose()
    } catch {
      setError('Network error. Please try again.')
      toast.error('Network error.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <MacModal
      open
      onClose={() => {
        if (!saving) onClose()
      }}
      modalId="withdraw-amount-modal"
      title="Request Withdrawal"
      subtitle="Transfers are sent to your saved bank account."
      size="md"
      footer={
        <>
          <button type="button" disabled={saving} onClick={onClose} className="ui-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="withdraw-bank-form"
            disabled={saving || !canWithdraw}
            className="ui-btn-primary"
          >
            {saving && <HugeiconsIcon icon={Loading03Icon} size={15} className="animate-spin" />}
            <span>{saving ? 'Submitting…' : 'Confirm Withdrawal'}</span>
          </button>
        </>
      }
    >
      <form id="withdraw-bank-form" onSubmit={handleRequest} className="space-y-4">
        <div className="ui-card-subtle p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] text-[#6E6E73]">Destination</p>
            {account ? (
              <p className="text-[14px] font-medium text-[#1D1D1F] mt-0.5 truncate">
                {account.bank_name} · <span className="font-mono">{account.account_masked}</span>
              </p>
            ) : (
              <p className="text-[14px] font-medium text-[#D70015] mt-0.5">
                Add a bank account first
              </p>
            )}
          </div>
          <div className="text-right shrink-0">
            <p className="text-[12px] text-[#6E6E73]">Available</p>
            <p className="text-[15px] font-semibold text-[#1D1D1F] mt-0.5 tabular-nums">
              ₹{availableBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="withdraw-amount" className="text-[13px] font-medium text-[#1D1D1F]">
            Amount (INR)
          </label>
          <input
            id="withdraw-amount"
            type="number"
            min={1}
            step="0.01"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              if (error) setError(null)
            }}
            placeholder="0.00"
            disabled={!canWithdraw || saving}
            className="ui-input h-10 px-3 tabular-nums"
          />
        </div>

        {error && <p className="text-[13px] text-[#D70015]">{error}</p>}
      </form>
    </MacModal>
  )
}
