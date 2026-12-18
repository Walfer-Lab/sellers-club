'use client'

import { useEffect, useState } from 'react'
import { Cancel01Icon, Loading03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { createClient } from '@/utils/SupabaseClient'

type EditInfoProps = {
  onClose: () => void
}

export default function EditInfo({ onClose }: EditInfoProps) {
  const [fullName, setFullName] = useState('')
  const [phoneNo, setPhoneNo] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      
      const { data } = await supabase
        .from('sellers')
        .select('full_name, phone_no')
        .eq('id', user.id)
        .single()
        
      if (data) {
        setFullName(data.full_name ?? '')
        setPhoneNo(data.phone_no ?? '')
      }
      setLoading(false)
    })
  }, [])

  async function handleSave() {
    setError(null)
    setSuccess(false)

    const trimmedName = fullName.trim()
    if (!trimmedName || trimmedName.length < 2) {
      setError('Name must be at least 2 characters.')
      return
    }

    setSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setError('Not signed in.'); setSaving(false); return }

    const { error: err } = await supabase
      .from('sellers')
      .update({ full_name: trimmedName, phone_no: phoneNo.trim() })
      .eq('id', user.id)

    setSaving(false)
    if (err) {
      setError('Failed to save changes.')
    } else {
      setSuccess(true)
      setTimeout(onClose, 800)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center font-general p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/20 backdrop-blur-sm transition-opacity animate-in fade-in duration-200" onClick={onClose} />

      <div className="relative z-50 w-full max-w-sm bg-white border border-gray-200 shadow-xl rounded-2xl animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
        
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <span className="text-[15px] font-medium text-gray-900 tracking-tight">Edit Information</span>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-800 transition-colors" aria-label="Close">
            <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="px-5 py-5 space-y-4">
          {loading ? (
            <div className="flex justify-center py-6">
              <HugeiconsIcon icon={Loading03Icon} size={20} className="text-gray-400 animate-spin" />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="edit-name" className="text-[13px] font-medium text-gray-600">
                  Full Name
                </label>
                <input
                  id="edit-name"
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-white text-[14px] text-gray-900 placeholder-gray-400 outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400 transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-phone" className="text-[13px] font-medium text-gray-600">
                  Mobile Number
                </label>
                <input
                  id="edit-phone"
                  type="tel"
                  value={phoneNo}
                  onChange={e => setPhoneNo(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-white text-[14px] text-gray-900 placeholder-gray-400 outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400 transition-all"
                />
              </div>

              {error && <p className="text-[13px] text-red-600">{error}</p>}
              {success && <p className="text-[13px] text-green-600">Saved successfully.</p>}
            </>
          )}
        </div>

        {!loading && (
          <div className="px-5 pb-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-full border border-gray-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 bg-neutral-950 text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-neutral-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving && (
                <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
              )}
              <span>{saving ? 'Saving…' : 'Save'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}