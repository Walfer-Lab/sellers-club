'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { Loading03Icon } from '@hugeicons/core-free-icons'
import { createClient } from '@/utils/SupabaseClient'
import EditInfo from '@/components/Settings/EditInfo'

interface ProfileProps {
  full_name: string
  email: string
  phone_no: string
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-[12px] text-neutral-500 font-medium">{label}</p>
      <p className="text-[14px] text-neutral-950 font-semibold truncate">
        {value || '—'}
      </p>
    </div>
  )
}

function FeeRow({
  label,
  value,
  note,
}: {
  label: string
  value: string
  note: string
}) {
  return (
    <div className="flex flex-row items-start justify-between gap-4 py-4 border-b border-gray-100 last:border-0 last:pb-0">
      <div className="max-w-[280px] sm:max-w-sm">
        <p className="text-[14px] text-neutral-950 font-semibold">{label}</p>
        <p className="text-[12px] text-neutral-500 mt-0.5 leading-relaxed">
          {note}
        </p>
      </div>
      <span className="shrink-0 text-[12px] font-semibold text-neutral-800 bg-neutral-100 px-2.5 py-1 rounded-full border border-gray-200/80">
        {value}
      </span>
    </div>
  )
}

export default function SettingsClient({
  initialProfile,
}: {
  initialProfile: ProfileProps
}) {
  const router = useRouter()
  const [showEditInfo, setShowEditInfo] = useState(false)
  const [profile, setProfile] = useState<ProfileProps>(initialProfile)
  const [loggingOut, setLoggingOut] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const handleCloseEdit = async () => {
    setShowEditInfo(false)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase
      .from('sellers')
      .select('full_name, email, phone_no')
      .eq('id', user.id)
      .maybeSingle()
    if (data) {
      setProfile({
        full_name: data.full_name ?? '',
        email: data.email ?? user.email ?? '',
        phone_no: data.phone_no ?? '',
      })
    }
    router.refresh()
  }

  const handleLogout = async () => {
    setLoggingOut(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.refresh()
    router.push('/login')
  }

  const isMatch = confirmText.trim() === 'DELETE'

  const handleDelete = async () => {
    if (!isMatch || deleting) return
    setDeleting(true)
    setDeleteError('')

    try {
      const res = await fetch('/api/seller/close-account', {
        method: 'POST',
      })

      if (!res.ok) {
        throw new Error('Unable to close account right now.')
      }

      router.replace('/login')
      router.refresh()
    } catch {
      setDeleteError('Unable to close account right now. Please try again.')
      setDeleting(false)
    }
  }

  return (
    <main className="max-w-3xl px-4 sm:px-7 py-6 space-y-6 font-general">
      <div>
        <h1 className="font-cabinet text-2xl sm:text-[26px] font-bold tracking-tight text-neutral-950">
          Settings
        </h1>
        <p className="text-xs sm:text-sm font-medium text-neutral-500 mt-0.5">
          Manage your seller profile, fees, and account preferences.
        </p>
      </div>

      <div className="space-y-5">
        <section className="bg-white border border-gray-200/80 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-cabinet text-base text-neutral-950 font-bold">
              Personal Details
            </h2>
            <button
              type="button"
              onClick={() => setShowEditInfo(true)}
              className="text-xs font-semibold text-neutral-800 hover:bg-neutral-100 px-3.5 py-1.5 rounded-full border border-gray-200 transition-colors cursor-pointer"
            >
              Edit
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8">
            <InfoRow label="Email Address" value={profile.email} />
            <InfoRow label="Full Name" value={profile.full_name} />
            <InfoRow label="Mobile Number" value={profile.phone_no} />
          </div>
        </section>

        <section className="bg-white border border-gray-200/80 rounded-2xl p-5 sm:p-6">
          <h2 className="font-cabinet text-base text-neutral-950 font-bold mb-1">
            Platform Fees
          </h2>
          <p className="text-xs text-neutral-500 mb-4">
            A clear breakdown of how fees are calculated per sale.
          </p>

          <div className="flex flex-col">
            <FeeRow
              label="Sales Commission"
              value="5%"
              note="Charged per successful sale for seller support and storefront discovery."
            />
            <FeeRow
              label="Infrastructure Fee"
              value="2%"
              note="Covers payment processing and private ZIP file delivery."
            />
          </div>
        </section>

        <section className="flex items-center justify-between gap-4 bg-white border border-gray-200/80 rounded-2xl p-5 sm:p-6">
          <div>
            <h2 className="font-cabinet text-base text-neutral-950 font-bold">
              Log Out
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              End your session on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-800 bg-white border border-gray-200 px-4 py-2 rounded-full hover:bg-neutral-100 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            {loggingOut && (
              <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
            )}
            <span>{loggingOut ? 'Logging out...' : 'Log Out'}</span>
          </button>
        </section>

        <section className="bg-white border border-red-200/70 rounded-2xl p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-cabinet text-base text-red-600 font-bold">
              Danger Zone
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Permanently close your seller account and remove all associated data.
            </p>
          </div>

          {!confirming ? (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-full transition-colors cursor-pointer"
            >
              Close Account
            </button>
          ) : (
            <div className="pt-1">
              <p className="text-xs text-neutral-700 mb-2">
                Type <span className="font-bold text-neutral-950">DELETE</span> to
                confirm.
              </p>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                disabled={deleting}
                autoFocus
                className="w-full sm:w-64 px-3.5 py-2 mb-3 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-neutral-400"
              />

              {deleteError && (
                <p className="text-xs text-red-600 mb-3">{deleteError}</p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={!isMatch || deleting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-600 text-white text-xs font-semibold rounded-full hover:bg-red-700 disabled:opacity-40 cursor-pointer"
                >
                  {deleting && (
                    <HugeiconsIcon icon={Loading03Icon} size={13} className="animate-spin" />
                  )}
                  <span>{deleting ? 'Closing…' : 'Confirm'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false)
                    setConfirmText('')
                    setDeleteError('')
                  }}
                  disabled={deleting}
                  className="px-4 py-2 bg-white border border-gray-200 text-neutral-700 text-xs font-semibold rounded-full hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {showEditInfo && <EditInfo onClose={handleCloseEdit} />}
    </main>
  )
}
