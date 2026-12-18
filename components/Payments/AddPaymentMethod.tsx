'use client'

import { useEffect, useState } from 'react'
import {
  Cancel01Icon,
  FloppyDiskIcon,
  Loading03Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { createClient } from '@/utils/SupabaseClient'

type Props = {
  onClose: () => void
}

const UPI_RE = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/

export default function AddPaymentMethod({ onClose }: Props) {
  const [upiId, setUpiId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        setLoading(false)
        return
      }
      const { data } = await supabase
        .from('sellers')
        .select('upi_id')
        .eq('id', user.id)
        .maybeSingle()

      if (data) setUpiId(data.upi_id ?? '')
      setLoading(false)
    })
  }, [])

  async function handleSave() {
    setError(null)
    setSuccess(false)

    const trimmedUpiId = upiId.trim()
    if (!UPI_RE.test(trimmedUpiId)) {
      setError('Enter a valid UPI ID (for example, name@upi).')
      return
    }

    setSaving(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      setError('Please sign in again.')
      setSaving(false)
      return
    }

    const { error: err } = await supabase
      .from('sellers')
      .update({ upi_id: trimmedUpiId })
      .eq('id', user.id)

    setSaving(false)
    if (err) {
      setError('Unable to save payment method right now.')
    } else {
      setSuccess(true)
      window.setTimeout(onClose, 700)
    }
  }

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
            Payout Method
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
              <div className="space-y-1.5">
                <label
                  htmlFor="upi-id"
                  className="text-xs font-semibold text-neutral-600"
                >
                  UPI ID / VPA
                </label>
                <input
                  id="upi-id"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@upi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-neutral-950 font-medium placeholder:text-neutral-400 outline-none focus:border-neutral-900 transition-colors"
                />
              </div>
              {error && (
                <p className="text-xs text-red-600 font-medium">{error}</p>
              )}
              {success && (
                <p className="text-xs text-emerald-700 font-semibold">
                  UPI ID saved successfully.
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
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 bg-neutral-950 text-white text-xs font-semibold px-5 py-2 rounded-full hover:bg-neutral-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={15}
                  className="animate-spin"
                />
              ) : (
                <HugeiconsIcon icon={FloppyDiskIcon} size={15} strokeWidth={2} />
              )}
              <span>{saving ? 'Saving…' : 'Save Method'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
