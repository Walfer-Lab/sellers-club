'use client'

import { useEffect, useState } from 'react'
import {
  Cancel01Icon,
  Loading03Icon,
  MoneyExchange02Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { createClient } from '@/utils/SupabaseClient'
import { trackSellerPayoutRequested } from '@/lib/analytics'

type Props = {
  onClose: () => void
}

export default function WithdrawAmount({ onClose }: Props) {
  const [amount, setAmount] = useState('')
  const [vpa, setVpa] = useState('')
  const [availableBalance, setAvailableBalance] = useState<number | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setLoading(false)
        return
      }
      setUserId(user.id)

      const { data: wallet } = await supabase
        .from('wallets')
        .select('available_to_withdraw, vpa')
        .eq('seller_id', user.id)
        .maybeSingle()

      if (wallet) {
        setVpa(wallet.vpa ?? '')
        setAvailableBalance(Number(wallet.available_to_withdraw ?? 0))
      } else {
        setAvailableBalance(0)
      }
      setLoading(false)
    }

    load()
  }, [])

  async function handleRequest() {
    setError(null)

    const parsedAmount = parseFloat(amount)
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid withdrawal amount.')
      return
    }
    if (availableBalance !== null && parsedAmount > availableBalance) {
      setError('Withdrawal amount exceeds your available balance.')
      return
    }
    if (!userId || !vpa) {
      setError('Please add a UPI ID in Payout Method first.')
      return
    }

    setSaving(true)
    const supabase = createClient()

    const { error: insertErr } = await supabase
      .from('withdrawal_requests')
      .insert({
        seller_id: userId,
        amount: parsedAmount,
        vpa,
      })

    setSaving(false)

    if (insertErr) {
      setError('Unable to submit withdrawal request right now. Please try again.')
    } else {
      trackSellerPayoutRequested({ amount: parsedAmount })
      setSuccess(true)
      window.setTimeout(onClose, 900)
    }
  }

  const formatBalance = (n: number) =>
    `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
  const emptyBalance = availableBalance === null || availableBalance <= 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center font-general"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />
      <div className="relative z-50 w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border-t sm:border border-gray-200 shadow-2xl overflow-hidden">
        <div className="mx-auto mt-3 mb-1 h-1.5 w-10 rounded-full bg-neutral-300 sm:hidden" />
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-gray-100">
          <h2 className="font-cabinet text-lg font-bold tracking-tight text-neutral-950">
            Withdraw Funds
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
          </button>
        </div>

        <div className="px-5 py-5 space-y-4">
          {loading ? (
            <div className="flex justify-center py-8">
              <HugeiconsIcon
                icon={Loading03Icon}
                size={22}
                className="text-neutral-900 animate-spin"
              />
            </div>
          ) : (
            <>
              <div className="bg-[#FAFAFA] border border-gray-200/80 rounded-xl p-3.5">
                <p className="text-xs font-medium text-neutral-500">
                  Destination UPI ID
                </p>
                <p className="text-sm font-semibold text-neutral-950 mt-0.5 truncate">
                  {vpa || (
                    <span className="text-red-600">No UPI ID linked yet</span>
                  )}
                </p>
              </div>

              <div className="bg-neutral-950 text-white rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-neutral-400 font-semibold uppercase tracking-wider">
                    Available Balance
                  </p>
                  <p className="font-cabinet text-2xl font-bold mt-0.5">
                    {availableBalance !== null
                      ? formatBalance(availableBalance)
                      : '—'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="withdraw-amount"
                  className="text-xs font-semibold text-neutral-600"
                >
                  Withdrawal Amount (INR)
                </label>
                <input
                  id="withdraw-amount"
                  type="number"
                  min={1}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  disabled={emptyBalance || !vpa}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-neutral-950 font-medium placeholder:text-neutral-400 outline-none focus:border-neutral-900 transition-colors disabled:opacity-50"
                />
              </div>

              {error && (
                <p className="text-xs text-red-600 font-medium">{error}</p>
              )}
              {success && (
                <p className="text-xs text-emerald-700 font-semibold">
                  Withdrawal request submitted.
                </p>
              )}
            </>
          )}
        </div>

        {!loading && (
          <div className="px-5 pb-5 pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-gray-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRequest}
              disabled={saving || emptyBalance || !vpa}
              className="inline-flex items-center justify-center gap-2 bg-neutral-950 text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-neutral-800 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {saving ? (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={15}
                  className="animate-spin"
                />
              ) : (
                <HugeiconsIcon
                  icon={MoneyExchange02Icon}
                  size={15}
                  strokeWidth={2}
                />
              )}
              <span>{saving ? 'Requesting…' : 'Request Withdraw'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
