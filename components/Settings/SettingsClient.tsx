'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowRight01Icon,
  BankIcon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Contact01Icon,
  File02Icon,
  Loading03Icon,
  Logout01Icon,
  SecurityIcon,
  Store01Icon,
} from '@hugeicons/core-free-icons'
import { createClient } from '@/utils/SupabaseClient'
import InfoTip from '@/components/UI/InfoTip'
import { useToast } from '@/components/UI/MacUIProvider'
import type { MaskedPayoutAccount } from '@/lib/payouts/bankSchema'
import { getStorefrontBaseUrl, getStorefrontUrl, normalizeUsername, validateUsername } from '@/lib/seller/username'

interface ProfileProps {
  full_name: string
  email: string
  phone_no: string
  store_handle: string
  store_bio: string
}

export type SettingsTab = 'profile' | 'contact' | 'payouts' | 'security' | 'legal'

const TABS: Array<{ key: SettingsTab; label: string; icon: typeof Store01Icon }> = [
  { key: 'profile', label: 'Store Profile', icon: Store01Icon },
  { key: 'contact', label: 'Contact', icon: Contact01Icon },
  { key: 'payouts', label: 'Bank Details', icon: BankIcon },
  { key: 'security', label: 'Account', icon: SecurityIcon },
  { key: 'legal', label: 'Legal', icon: File02Icon },
]

const LEGAL_LINKS: Array<{ title: string; subtitle: string; href: string }> = [
  {
    title: 'Terms of Service',
    subtitle: 'Fees, payouts, holds, copyright complaints, and seller rules',
    href: '/terms',
  },
  {
    title: 'Privacy Policy',
    subtitle: 'What we collect, encrypt, store, and retain',
    href: '/privacy',
  },
  {
    title: 'Data Use Policy',
    subtitle: 'How operational, payment, and Instagram API data is used',
    href: '/data-use',
  },
]

function sanitizeHandle(raw: string) {
  return raw
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 32)
}

export default function SettingsClient({
  initialTab = 'profile',
  initialProfile,
  payoutAccount,
}: {
  initialTab?: SettingsTab
  initialProfile: ProfileProps
  payoutAccount: MaskedPayoutAccount | null
}) {
  const router = useRouter()
  const toast = useToast()

  const [tab, setTab] = useState<SettingsTab>(initialTab)
  const [savedProfile, setSavedProfile] = useState<ProfileProps>(initialProfile)
  const [displayName, setDisplayName] = useState(initialProfile.full_name)
  const [storeHandle, setStoreHandle] = useState(initialProfile.store_handle)
  const [storeBio, setStoreBio] = useState(initialProfile.store_bio)
  const [phoneNo, setPhoneNo] = useState(initialProfile.phone_no)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  const normalizedHandle = normalizeUsername(storeHandle)
  const previewHandle = normalizedHandle || normalizeUsername(savedProfile.store_handle) || ''
  const storefrontBase = getStorefrontBaseUrl()
  const storefrontHost = storefrontBase.replace(/^https?:\/\//i, '')
  const storefrontUrl = getStorefrontUrl(previewHandle)
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'MM'

  const profileDirty =
    displayName.trim() !== savedProfile.full_name.trim() ||
    normalizedHandle !== savedProfile.store_handle ||
    storeBio.trim() !== savedProfile.store_bio.trim()
  const contactDirty = phoneNo.trim() !== savedProfile.phone_no.trim()

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profileDirty || saving) return

    const trimmedName = displayName.trim()
    const trimmedBio = storeBio.trim().slice(0, 160)
    if (trimmedName.length < 2) {
      setFormError('Enter at least 2 characters for your store name.')
      return
    }

    const handleCheck = validateUsername(storeHandle)
    if (!handleCheck.ok) {
      setFormError(handleCheck.error)
      return
    }

    setFormError('')
    setSaving(true)

    try {
      const res = await fetch('/api/seller/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: trimmedName,
          store_handle: handleCheck.value,
          bio: trimmedBio,
        }),
      })
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string
        full_name?: string
        store_handle?: string
        bio?: string
      }

      if (!res.ok) {
        setSaving(false)
        setFormError(payload.error || 'Unable to save store profile right now.')
        return
      }

      const nextHandle = payload.store_handle ?? handleCheck.value
      const nextBio = payload.bio ?? trimmedBio
      const nextName = payload.full_name ?? trimmedName

      setSaving(false)
      setStoreHandle(nextHandle)
      setStoreBio(nextBio)
      setSavedProfile((prev) => ({
        ...prev,
        full_name: nextName,
        store_handle: nextHandle,
        store_bio: nextBio,
      }))
      toast.success('Profile updated.')
      router.refresh()
    } catch {
      setSaving(false)
      setFormError('Network error while saving your profile. Please try again.')
    }
  }

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contactDirty || saving) return

    setFormError('')
    setSaving(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setFormError('Please sign in again.')
      setSaving(false)
      return
    }

    const nextPhone = phoneNo.trim()
    const { error } = await supabase
      .from('sellers')
      .update({ phone_no: nextPhone })
      .eq('id', user.id)

    setSaving(false)
    if (error) {
      setFormError('Could not save your contact number right now.')
      toast.error('Could not save changes.')
      return
    }

    setSavedProfile((prev) => ({ ...prev, phone_no: nextPhone }))
    toast.success('Changes saved.')
    router.refresh()
  }

  const handleCopyStoreUrl = async () => {
    try {
      await navigator.clipboard.writeText(storefrontUrl)
      toast.success('Store link copied.')
    } catch {
      toast.error('Could not copy link.')
    }
  }

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
      await fetch('/logout', { method: 'POST' })
    } finally {
      window.location.assign('/login')
    }
  }

  const statusLabel =
    payoutAccount?.verification_status === 'verified'
      ? 'Verified'
      : payoutAccount?.verification_status === 'rejected'
        ? 'Needs update'
        : payoutAccount?.verification_status === 'pending'
          ? 'Under review'
          : 'Not added'

  return (
    <div className="space-y-6 w-full min-w-0">
      <header className="min-w-0">
        <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
          Settings
        </h1>
        <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
          Update your store profile, contact number, and account settings
        </p>
      </header>

      {/* Horizontal Tabs — monochrome naked icons */}
      <div className="border-b border-[#E5E5EA] flex items-center gap-5 overflow-x-auto">
        {TABS.map((item) => {
          const active = tab === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key)
                setFormError('')
              }}
              className={`pb-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap border-b-2 transition-colors outline-none cursor-pointer ${
                active
                  ? 'border-[#0071E3] text-[#1D1D1F]'
                  : 'border-transparent text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              <HugeiconsIcon
                icon={item.icon}
                size={14}
                strokeWidth={active ? 2 : 1.75}
                className={active ? 'text-[#0071E3]' : 'text-[#6E6E73]'}
              />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* Store Profile Tab */}
      {tab === 'profile' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          <div className="lg:col-span-4 space-y-1">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              Store Profile
            </h2>
            <p className="hidden sm:block text-[12.5px] text-[#6E6E73] leading-relaxed">
              Your store name, web link, and a short intro
            </p>
          </div>
          <form onSubmit={handleSaveProfile} className="lg:col-span-8 ui-card overflow-hidden">
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-3 pb-4 border-b border-[#E5E5EA]">
                <div className="w-10 h-10 rounded-full bg-[#1D1D1F] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
                    {displayName.trim() || 'Your Store Name'}
                  </p>
                  <a
                    href={storefrontUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[12px] font-medium text-[#0071E3] hover:underline truncate block"
                  >
                    {previewHandle ? `${storefrontHost}/@${previewHandle}` : storefrontHost}
                  </a>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settings-display-name" className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Store Name
                </label>
                <input
                  id="settings-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value)
                    if (formError) setFormError('')
                  }}
                  placeholder="Your name or brand"
                  className="ui-input h-9 px-3"
                />
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5">
                  <label htmlFor="settings-handle" className="text-[12.5px] font-medium text-[#1D1D1F]">
                    Storefront URL
                  </label>
                  <InfoTip
                    text="Unique lowercase username used for your public MetricMart storefront."
                    ariaLabel="About storefront URL"
                    align="left"
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex-1 flex items-center rounded-[10px] bg-white border border-[#D2D2D7] overflow-hidden transition-colors focus-within:border-[#0071E3]">
                    <span className="h-9 pl-3 pr-0.5 inline-flex items-center text-[12.5px] text-[#6E6E73] shrink-0">
                      {storefrontHost}/@
                    </span>
                    <input
                      id="settings-handle"
                      type="text"
                      value={storeHandle}
                      onChange={(e) => {
                        setStoreHandle(sanitizeHandle(e.target.value))
                        if (formError) setFormError('')
                      }}
                      placeholder="username"
                      className="h-9 flex-1 min-w-0 pr-3 bg-transparent text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] border-0 outline-none shadow-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyStoreUrl}
                    className="ui-btn-secondary h-9 w-full justify-center sm:w-auto shrink-0"
                  >
                    <HugeiconsIcon icon={Copy01Icon} size={13} className="text-[#6E6E73]" />
                    <span>Copy Link</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="settings-bio" className="text-[12.5px] font-medium text-[#1D1D1F]">
                    Store Bio
                  </label>
                  <span className="text-[11px] text-[#86868B] tabular-nums">
                    {storeBio.length}/160
                  </span>
                </div>
                <textarea
                  id="settings-bio"
                  rows={2}
                  maxLength={160}
                  value={storeBio}
                  onChange={(e) => {
                    setStoreBio(e.target.value)
                    if (formError) setFormError('')
                  }}
                  placeholder="A quick line about what you make or sell."
                  className="ui-input px-3 py-2 text-[13px] leading-relaxed resize-none"
                />
              </div>

              {formError && <p className="text-[12.5px] text-[#B42318]">{formError}</p>}
            </div>
            <div className="px-4 sm:px-5 py-3 border-t border-[#E5E5EA] bg-[#F5F5F7] flex justify-end">
              <button type="submit" disabled={!profileDirty || saving} className="ui-btn-primary">
                <HugeiconsIcon
                  icon={saving ? Loading03Icon : CheckmarkCircle02Icon}
                  size={14}
                  className={saving ? 'animate-spin' : ''}
                />
                <span>{saving ? 'Saving…' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Contact Tab */}
      {tab === 'contact' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          <div className="lg:col-span-4 space-y-1">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              Contact
            </h2>
            <p className="hidden sm:block text-[12.5px] text-[#6E6E73] leading-relaxed">
              Phone number we can use for payout questions or buyer support
            </p>
          </div>
          <form onSubmit={handleSaveContact} className="lg:col-span-8 ui-card overflow-hidden">
            <div className="p-4 sm:p-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="settings-phone" className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Phone Number
                </label>
                <input
                  id="settings-phone"
                  type="tel"
                  value={phoneNo}
                  onChange={(e) => {
                    setPhoneNo(e.target.value)
                    if (formError) setFormError('')
                  }}
                  placeholder="+91 98765 43210"
                  className="ui-input h-9 px-3"
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-[12.5px] font-medium text-[#1D1D1F]">Email Address</p>
                <p className="ui-card-subtle h-9 px-3 flex items-center text-[13px] text-[#6E6E73] truncate">
                  {savedProfile.email}
                </p>
              </div>
              {formError && <p className="text-[12.5px] text-[#B42318]">{formError}</p>}
            </div>
            <div className="px-4 sm:px-5 py-3 border-t border-[#E5E5EA] bg-[#F5F5F7] flex justify-end">
              <button type="submit" disabled={!contactDirty || saving} className="ui-btn-primary">
                <HugeiconsIcon
                  icon={saving ? Loading03Icon : CheckmarkCircle02Icon}
                  size={14}
                  className={saving ? 'animate-spin' : ''}
                />
                <span>{saving ? 'Saving…' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Bank Details Tab */}
      {tab === 'payouts' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          <div className="lg:col-span-4 space-y-1">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              Bank Details
            </h2>
            <p className="hidden sm:block text-[12.5px] text-[#6E6E73] leading-relaxed">
              Where we send your earnings
            </p>
          </div>
          <div className="lg:col-span-8 ui-card p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13.5px] font-medium text-[#1D1D1F]">
                  {payoutAccount
                    ? `${payoutAccount.bank_name} · ${payoutAccount.account_masked}`
                    : 'No bank account added'}
                </p>
                <span className="text-[12px] text-[#6E6E73]">· {statusLabel}</span>
              </div>
              <p className="text-[12.5px] text-[#6E6E73]">
                {payoutAccount
                  ? `IFSC ${payoutAccount.ifsc_code} · PAN ${payoutAccount.pan_masked}`
                  : 'Add your bank details so we can transfer your earnings.'}
              </p>
            </div>
            <Link href="/dashboard/payouts" className="ui-btn-secondary w-full justify-center sm:w-auto shrink-0">
              <HugeiconsIcon icon={BankIcon} size={14} className="text-[#6E6E73]" />
              <span>Manage Payouts</span>
            </Link>
          </div>
        </section>
      )}

      {/* Account Tab */}
      {tab === 'security' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          <div className="lg:col-span-4 space-y-1">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              Account
            </h2>
            <p className="hidden sm:block text-[12.5px] text-[#6E6E73] leading-relaxed">
              You sign in securely with Google or a one-time email code
            </p>
          </div>
          <div className="lg:col-span-8 ui-card p-4 sm:p-5 space-y-4">
            <div>
              <p className="text-[11.5px] text-[#6E6E73]">Sign-in Email</p>
              <p className="text-[13.5px] font-medium text-[#1D1D1F] mt-0.5 truncate">
                {savedProfile.email}
              </p>
            </div>
            <div className="border-t border-[#E5E5EA] pt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[13px] font-medium text-[#1D1D1F]">Sign out of this device</p>
                <p className="text-[12px] text-[#6E6E73]">You can sign back in anytime.</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="ui-btn-danger w-full justify-center sm:w-auto shrink-0"
              >
                <HugeiconsIcon
                  icon={signingOut ? Loading03Icon : Logout01Icon}
                  size={14}
                  className={signingOut ? 'animate-spin' : ''}
                />
                <span>{signingOut ? 'Signing out…' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Legal Tab */}
      {tab === 'legal' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          <div className="lg:col-span-4 space-y-1">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              Legal &amp; Policies
            </h2>
            <p className="hidden sm:block text-[12.5px] text-[#6E6E73] leading-relaxed">
              Effective 27 December 2026
            </p>
          </div>
          <div className="lg:col-span-8 ui-card divide-y divide-[#E5E5EA] overflow-hidden">
            {LEGAL_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#FAFAFC] transition-colors group"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[13.5px] font-medium text-[#1D1D1F] group-hover:text-[#0071E3] truncate">
                    {item.title}
                  </p>
                  <p className="text-[12.5px] text-[#6E6E73] leading-snug">
                    {item.subtitle}
                  </p>
                </div>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={15}
                  strokeWidth={1.9}
                  className="text-[#86868B] group-hover:text-[#0071E3] shrink-0"
                />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
