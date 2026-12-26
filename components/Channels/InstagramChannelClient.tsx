'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Film01Icon,
  FlashIcon,
  InstagramIcon,
  Link01Icon,
  Loading03Icon,
  Message01Icon,
  PackageIcon,
  PencilEdit02Icon,
  PlusSignIcon,
  RefreshIcon,
} from '@hugeicons/core-free-icons'
import InfoTip from '@/components/UI/InfoTip'
import MacModal from '@/components/UI/MacModal'
import Select from '@/components/UI/Select'
import { useToast } from '@/components/UI/MacUIProvider'
import type { IgMediaReel } from '@/lib/instagram/graph'
import type { SellerAutomationItem, TriggerMode } from '@/lib/instagram/validation'

export interface ConnectedIgAccount {
  id: string
  ig_user_id: string
  username: string
  profile_pic_url: string | null
  token_expires_at: string | null
  is_connected: boolean
}

export interface SellerProductOption {
  id: string
  title: string
  price: number
  is_live: boolean
  image_url: string | null
}

interface Props {
  initialAccount: ConnectedIgAccount | null
  initialAutomations: SellerAutomationItem[]
  products: SellerProductOption[]
  metaLoginConfigured: boolean
  justConnected: boolean
  initialError: string
}

const DEFAULT_WELCOME_MESSAGE =
  "Hey! Thanks for commenting. Tap the button below and I'll send you the link right away."

function getTokenLabel(iso: string | null): { label: string; tip?: string } {
  if (!iso) return { label: 'Connected' }
  const daysLeft = Math.ceil((new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (daysLeft <= 0) {
    return {
      label: 'Reconnect needed',
      tip: 'Your Instagram connection expired. Reconnect to keep automatic replies working.',
    }
  }
  if (daysLeft <= 10) {
    return {
      label: `${daysLeft}d left`,
      tip: 'Reconnect soon so your automatic replies do not pause.',
    }
  }
  return { label: `Active · ${daysLeft}d left` }
}

function formatPriceLabel(price: number) {
  if (!Number.isFinite(price) || price <= 0) return 'Free'
  return `₹${price.toLocaleString('en-IN')}`
}

export default function InstagramChannelClient({
  initialAccount,
  initialAutomations,
  products,
  metaLoginConfigured,
  justConnected,
  initialError,
}: Props) {
  const router = useRouter()
  const toast = useToast()

  const [account, setAccount] = useState<ConnectedIgAccount | null>(initialAccount)
  const [automations, setAutomations] = useState<SellerAutomationItem[]>(initialAutomations)
  const [refreshing, setRefreshing] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<SellerAutomationItem | null>(null)

  const [activeModal, setActiveModal] = useState<'none' | 'reel_picker' | 'builder'>('none')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [reels, setReels] = useState<IgMediaReel[]>([])
  const [reelsLoading, setReelsLoading] = useState(false)
  const [reelsError, setReelsError] = useState('')

  const [selectedReel, setSelectedReel] = useState<IgMediaReel | null>(null)
  const [triggerMode, setTriggerMode] = useState<TriggerMode>('keywords')
  const [keywordInput, setKeywordInput] = useState('')
  const [keywords, setKeywords] = useState<string[]>(['link', 'price'])
  const [productId, setProductId] = useState<string>(products[0]?.id ?? '')
  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_WELCOME_MESSAGE)
  const [ctaLabel, setCtaLabel] = useState('Get Link')
  const [publicRepliesText, setPublicRepliesText] = useState('Check your DMs!\nJust sent the link.')
  const [savingAutomation, setSavingAutomation] = useState(false)
  const [builderError, setBuilderError] = useState('')

  const selectedProduct = products.find((p) => p.id === productId) ?? null

  const openReelPicker = async (keepEditing = false) => {
    if (!keepEditing) {
      setEditingId(null)
      setTriggerMode('keywords')
      setKeywords(['link', 'price'])
      setKeywordInput('')
      setProductId(products[0]?.id ?? '')
      setWelcomeMessage(DEFAULT_WELCOME_MESSAGE)
      setCtaLabel('Get Link')
      setPublicRepliesText('Check your DMs!\nJust sent the link.')
    }
    setReelsError('')
    setActiveModal('reel_picker')
    if (reels.length > 0) return

    setReelsLoading(true)
    try {
      const res = await fetch('/api/integrations/instagram/reels')
      const data = (await res.json().catch(() => ({}))) as {
        reels?: IgMediaReel[]
        error?: string
      }
      if (!res.ok || !Array.isArray(data.reels)) {
        setReelsError(data.error || 'Could not load Reels from Instagram.')
        return
      }
      setReels(data.reels)
    } catch {
      setReelsError('Could not reach Instagram. Please try again.')
    } finally {
      setReelsLoading(false)
    }
  }

  const openEditAutomation = (item: SellerAutomationItem) => {
    setEditingId(item.id)
    setSelectedReel({
      id: item.media_id,
      caption: item.media_caption ?? '',
      thumbnailUrl: item.media_thumbnail_url,
      permalink: null,
      mediaType: 'REELS',
      timestamp: null,
    })
    setTriggerMode(item.trigger_mode)
    setKeywords(item.trigger_keywords)
    setKeywordInput('')
    setProductId(item.product_id)
    setWelcomeMessage(item.welcome_message)
    setCtaLabel(item.cta_button_label)
    setPublicRepliesText(item.public_reply_variants.join('\n'))
    setBuilderError('')
    setActiveModal('builder')
  }

  const handleSelectReel = (reel: IgMediaReel) => {
    setSelectedReel(reel)
    setBuilderError('')
    setActiveModal('builder')
  }

  const handleAddKeyword = () => {
    const clean = keywordInput.trim().toLowerCase()
    if (!clean) return
    if (keywords.includes(clean)) {
      setKeywordInput('')
      return
    }
    if (keywords.length >= 15) {
      toast.info('You can add up to 15 words per Reel.')
      return
    }
    setKeywords((prev) => [...prev, clean])
    setKeywordInput('')
  }

  const handleSaveAutomation = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedReel || savingAutomation) return
    setBuilderError('')

    if (triggerMode === 'keywords' && keywords.length === 0) {
      setBuilderError('Add at least one trigger word, or switch to Every comment.')
      return
    }
    if (!productId) {
      setBuilderError('Choose a published product first.')
      return
    }

    const payload = {
      media_id: selectedReel.id,
      media_thumbnail_url: selectedReel.thumbnailUrl,
      media_caption: selectedReel.caption,
      trigger_mode: triggerMode,
      trigger_keywords: triggerMode === 'any_comment' ? [] : keywords,
      product_id: productId,
      welcome_message: welcomeMessage.trim(),
      cta_button_label: ctaLabel.trim() || 'Get Link',
      public_reply_variants: publicRepliesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    }

    setSavingAutomation(true)
    try {
      if (editingId) {
        const res = await fetch(`/api/integrations/instagram/automations/${editingId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const data = (await res.json().catch(() => ({}))) as {
          automation?: Partial<SellerAutomationItem>
          error?: string
        }
        if (!res.ok || !data.automation) {
          setBuilderError(data.error || 'Could not update this auto-reply.')
          return
        }
        setAutomations((prev) =>
          prev.map((row) =>
            row.id === editingId ? { ...row, ...data.automation } : row
          )
        )
        setActiveModal('none')
        setEditingId(null)
        setSelectedReel(null)
        toast.success('Auto-reply updated.')
        router.refresh()
        return
      }

      const res = await fetch('/api/integrations/instagram/automations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, is_active: true }),
      })

      const data = (await res.json().catch(() => ({}))) as {
        automation?: SellerAutomationItem
        error?: string
      }

      if (!res.ok || !data.automation) {
        setBuilderError(data.error || 'Could not save this auto-reply.')
        return
      }

      setAutomations((prev) => [data.automation!, ...prev])
      setActiveModal('none')
      setSelectedReel(null)
      toast.success('Auto-reply saved.')
      router.refresh()
    } catch {
      setBuilderError('Network error. Please try again.')
    } finally {
      setSavingAutomation(false)
    }
  }

  const handleToggleAutomation = async (item: SellerAutomationItem) => {
    setBusyId(item.id)
    const nextState = !item.is_active
    try {
      const res = await fetch(`/api/integrations/instagram/automations/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: nextState }),
      })
      if (!res.ok) {
        toast.error('Could not update status.')
        return
      }
      setAutomations((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, is_active: nextState } : row))
      )
      toast.success(nextState ? 'Auto-reply turned on.' : 'Auto-reply paused.')
    } finally {
      setBusyId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      const res = await fetch(`/api/integrations/instagram/automations/${deleteTarget.id}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        toast.error('Could not delete auto-reply.')
        return
      }
      setAutomations((prev) => prev.filter((row) => row.id !== deleteTarget.id))
      setDeleteTarget(null)
      toast.success('Auto-reply deleted.')
    } finally {
      setBusyId(null)
    }
  }

  const stripFacebookOAuthHash = () => {
    if (typeof window !== 'undefined' && window.location.hash === '#_=_') {
      const cleanUrl = `${window.location.pathname}${window.location.search}`
      window.history.replaceState(null, '', cleanUrl)
    }
  }

  useEffect(() => {
    stripFacebookOAuthHash()
  }, [])

  const handleRefresh = async () => {
    if (refreshing) return
    stripFacebookOAuthHash()
    setRefreshing(true)
    try {
      const res = await fetch('/api/integrations/instagram/automations', {
        cache: 'no-store',
      })
      const data = (await res.json().catch(() => ({}))) as {
        account?: ConnectedIgAccount | null
        automations?: SellerAutomationItem[]
        error?: string
      }
      if (!res.ok) {
        toast.error(data.error || 'Could not refresh Instagram status.')
        return
      }
      if ('account' in data) {
        setAccount(data.account ?? null)
      }
      if (Array.isArray(data.automations)) {
        setAutomations(data.automations)
      }
      toast.success('Instagram status refreshed.')
    } catch {
      toast.error('Network error while refreshing.')
    } finally {
      setRefreshing(false)
    }
  }

  const handleDisconnect = async () => {
    if (disconnecting) return
    setDisconnecting(true)
    try {
      const res = await fetch('/api/integrations/instagram/disconnect', {
        method: 'POST',
      })
      if (!res.ok) {
        toast.error('Could not disconnect Instagram.')
        return
      }
      setAccount(null)
      setReels([])
      toast.success('Instagram disconnected.')
      router.refresh()
    } finally {
      setDisconnecting(false)
    }
  }

  const tokenMeta = account ? getTokenLabel(account.token_expires_at) : null

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Channels
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Automatically reply to Instagram comments and send your buying links in chat
          </p>
        </div>

        {account && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
              aria-label="Refresh Instagram status and stats"
              title="Refresh"
              className="ui-btn-secondary w-8 px-0 justify-center sm:w-auto sm:px-3.5 shrink-0"
            >
              <HugeiconsIcon
                icon={RefreshIcon}
                size={14}
                strokeWidth={1.85}
                className={refreshing ? 'animate-spin text-[#1D1D1F]' : 'text-[#6E6E73]'}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => void openReelPicker(false)}
              className="ui-btn-primary flex-1 justify-center sm:flex-none whitespace-nowrap"
            >
              <HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2.1} className="shrink-0" />
              <span>New Automation</span>
            </button>
          </div>
        )}
      </header>

      {justConnected && (
        <div
          role="status"
          className="rounded-[10px] bg-[#ECFDF3] px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] text-[#166534]"
        >
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} className="shrink-0" />
          <span>Your Instagram account is connected and ready to reply to comments.</span>
        </div>
      )}

      {/* Not Connected Card */}
      {!account ? (
        <section className="ui-card p-4 sm:p-6 space-y-5">
          {/* Banner with reserved image space */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_280px] gap-4 md:gap-6 items-center">
            <div className="space-y-2.5 min-w-0">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 min-w-0">
                  <HugeiconsIcon
                    icon={InstagramIcon}
                    size={19}
                    strokeWidth={1.75}
                    className="text-[#1D1D1F] shrink-0"
                  />
                  <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F] truncate">
                    Instagram Chat Sales
                  </h2>
                </div>

                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6E6E73] shrink-0">
                  <span>Not connected</span>
                  {initialError && (
                    <InfoTip text={initialError} ariaLabel="Connection notice" align="right" />
                  )}
                </span>
              </div>

              <p className="text-[13px] text-[#6E6E73] leading-relaxed max-w-xl">
                Turn comments on your Reels into private Cashfree payment links and instant product delivery—completely optional
              </p>
            </div>

            <div
              aria-label="Instagram channel banner image placeholder"
              className="aspect-[16/9] md:aspect-[16/10] w-full rounded-[12px] bg-[#E5E5EA] flex items-center justify-center px-3 text-center"
            >
              <span className="text-[11px] font-medium font-mono text-[#86868B]">
                /public/ig-banner.png
              </span>
            </div>
          </div>

          {/* 3 Steps with reserved gray image spaces & concentric corner rounding */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[14px] bg-[#F5F5F7] p-3 flex flex-col gap-3">
              <div
                aria-label="Step 1 image placeholder"
                className="aspect-[16/10] w-full rounded-[10px] bg-[#E5E5EA] flex items-center justify-center"
              >
                <span className="text-[11px] font-medium font-mono text-[#86868B]">
                  /public/ig-step-1.png
                </span>
              </div>
              <div className="px-1 pb-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <HugeiconsIcon icon={Film01Icon} size={14} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
                  <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                    1. Pick a Reel and trigger
                  </span>
                </div>
                <p className="text-[12px] text-[#6E6E73] leading-relaxed">
                  Reply to specific words like &ldquo;link&rdquo; or reply to every comment automatically
                </p>
              </div>
            </div>

            <div className="rounded-[14px] bg-[#F5F5F7] p-3 flex flex-col gap-3">
              <div
                aria-label="Step 2 image placeholder"
                className="aspect-[16/10] w-full rounded-[10px] bg-[#E5E5EA] flex items-center justify-center"
              >
                <span className="text-[11px] font-medium font-mono text-[#86868B]">
                  /public/ig-step-2.png
                </span>
              </div>
              <div className="px-1 pb-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <HugeiconsIcon icon={Message01Icon} size={14} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
                  <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                    2. Send a welcome message
                  </span>
                </div>
                <p className="text-[12px] text-[#6E6E73] leading-relaxed">
                  When they tap the button in DMs, we automatically send them the Cashfree payment link
                </p>
              </div>
            </div>

            <div className="rounded-[14px] bg-[#F5F5F7] p-3 flex flex-col gap-3">
              <div
                aria-label="Step 3 image placeholder"
                className="aspect-[16/10] w-full rounded-[10px] bg-[#E5E5EA] flex items-center justify-center"
              >
                <span className="text-[11px] font-medium font-mono text-[#86868B]">
                  /public/ig-step-3.png
                </span>
              </div>
              <div className="px-1 pb-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <HugeiconsIcon icon={FlashIcon} size={14} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
                  <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                    3. Send the download automatically
                  </span>
                </div>
                <p className="text-[12px] text-[#6E6E73] leading-relaxed">
                  Once they pay (or immediately for freebies), we send their download link in chat
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-[#E5E5EA] pt-4">
            <div className="inline-flex items-center gap-1.5 text-[12px] text-[#6E6E73]">
              <span>Requires a public Instagram Creator or Business account</span>
              <InfoTip
                text="In Instagram, open Settings → Messages → Connected Tools and turn on Allow Access to Messages."
                ariaLabel="Instagram setup steps"
                align="left"
              />
            </div>

            <div className="w-full sm:w-auto">
              <a
                href="/api/integrations/instagram/start"
                className={`ui-btn-primary w-full justify-center sm:w-auto shrink-0 ${!metaLoginConfigured ? 'pointer-events-none opacity-50' : ''}`}
              >
                <HugeiconsIcon icon={Link01Icon} size={14} strokeWidth={2} />
                <span>Connect Instagram</span>
              </a>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Connected Account Status Bar */}
          <section className="ui-card px-4 sm:px-5 py-4 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 sm:gap-y-0.5">
            <div className="row-start-1 sm:row-span-2 self-center shrink-0">
              {account.profile_pic_url ? (
                <Image
                  src={account.profile_pic_url}
                  alt={`@${account.username}`}
                  width={36}
                  height={36}
                  unoptimized
                  className="w-9 h-9 rounded-full object-cover"
                />
              ) : (
                <HugeiconsIcon icon={InstagramIcon} size={20} className="text-[#6E6E73]" />
              )}
            </div>

            <div className="col-start-2 row-start-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p className="text-[14px] font-semibold text-[#1D1D1F] truncate">
                @{account.username}
              </p>
              {tokenMeta && (
                <span className="inline-flex items-center gap-1 text-[12px] text-[#6E6E73] whitespace-nowrap">
                  <span>· {tokenMeta.label}</span>
                  {tokenMeta.tip && (
                    <InfoTip text={tokenMeta.tip} ariaLabel="Connection status info" align="left" />
                  )}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={disconnecting}
              onClick={handleDisconnect}
              className="ui-btn-danger col-start-3 row-start-1 sm:row-span-2 self-center shrink-0 whitespace-nowrap"
            >
              {disconnecting && <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />}
              <span>{disconnecting ? 'Disconnecting…' : 'Disconnect'}</span>
            </button>

            <p className="col-span-3 sm:col-span-1 sm:col-start-2 sm:row-start-2 text-[12px] text-[#6E6E73] leading-relaxed">
              Keep Allow Access to Messages turned on inside Instagram
            </p>
          </section>

          {/* Reel Automations */}
          <section className="space-y-3">
            <div>
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                Reel Automations
              </h2>
              <p className="hidden sm:block text-[12.5px] text-[#6E6E73] mt-1 leading-snug">
                Active comment replies, Cashfree links sent, and sales for each Reel
              </p>
            </div>

            {automations.length === 0 ? (
              <div className="ui-card px-5 py-12 text-center">
                <p className="text-[13.5px] font-medium text-[#1D1D1F]">
                  No automations yet
                </p>
                <p className="text-[12.5px] text-[#6E6E73] mt-1">
                  Click New Automation to pick a Reel and link a product
                </p>
              </div>
            ) : (
              <div className="ui-card divide-y divide-[#E5E5EA]">
                {automations.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center gap-4 ${
                      busyId === item.id ? 'opacity-50 pointer-events-none' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-11 h-14 rounded-[10px] bg-[#ECECF1] overflow-hidden shrink-0 flex items-center justify-center">
                        {item.media_thumbnail_url ? (
                          <Image
                            src={item.media_thumbnail_url}
                            alt={item.media_caption || 'Instagram Reel'}
                            width={44}
                            height={56}
                            unoptimized
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <HugeiconsIcon icon={InstagramIcon} size={16} className="text-[#6E6E73]" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13.5px] font-medium text-[#1D1D1F] truncate max-w-[260px]">
                            {item.product_title}
                          </p>
                          <span className="text-[11.5px] font-medium text-[#6E6E73]">
                            {formatPriceLabel(item.product_price)}
                          </span>
                          <span
                            className={`ui-badge ${
                              item.is_active ? 'ui-badge-success' : 'ui-badge-neutral'
                            }`}
                          >
                            {item.is_active ? 'On' : 'Paused'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.trigger_mode === 'any_comment' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EBF3FE] text-[#0071E3] text-[11px] font-medium">
                              Every comment
                            </span>
                          ) : (
                            item.trigger_keywords.map((kw) => (
                              <span
                                key={kw}
                                className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F2F2F7] text-[#515154] text-[11px] font-medium"
                              >
                                {kw}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 w-full pt-3 border-t border-[#F2F2F7] sm:w-auto sm:flex-row sm:items-center sm:justify-end sm:gap-4 sm:pt-0 sm:border-t-0">
                      <div className="grid grid-cols-4 gap-2 w-full sm:w-auto sm:flex sm:items-center sm:gap-4 text-[12.5px] tabular-nums">
                        <div className="min-w-0">
                          <span className="text-[#86868B] text-[11px] block truncate">Comments</span>
                          <span className="font-medium text-[#1D1D1F]">{item.trigger_count}</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[#86868B] text-[11px] block truncate">Links sent</span>
                          <span className="font-medium text-[#1D1D1F]">{item.links_sent_count}</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[#86868B] text-[11px] block truncate">Orders</span>
                          <span className="font-medium text-[#1D1D1F]">{item.paid_conversions_count}</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[#86868B] text-[11px] block truncate">Earned</span>
                          <span className="font-medium text-[#1D1D1F] block truncate">
                            ₹{Number(item.revenue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between w-full pt-3 border-t border-[#F2F2F7] sm:w-auto sm:pt-0 sm:border-t-0 sm:gap-1.5">
                        <div className="flex items-center gap-2 sm:mr-1">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.is_active}
                            aria-label={`Toggle automation for ${item.product_title}`}
                            onClick={() => handleToggleAutomation(item)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full border-0 transition-colors cursor-pointer shrink-0 ${
                              item.is_active ? 'bg-[#0071E3]' : 'bg-[#D2D2D7]'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                item.is_active ? 'translate-x-[18px]' : 'translate-x-[2px]'
                              }`}
                            />
                          </button>
                          <span className="text-[12px] font-medium text-[#515154] sm:hidden">
                            {item.is_active ? 'Active · On' : 'Paused'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditAutomation(item)}
                            title="Edit automation"
                            aria-label={`Edit automation for ${item.product_title}`}
                            className="inline-flex h-7 px-2.5 gap-1.5 sm:px-0 sm:w-7 items-center justify-center rounded-[8px] bg-[#F2F2F7] sm:bg-transparent text-[12px] font-medium text-[#1D1D1F] sm:text-[#6E6E73] hover:bg-[#E5E5EA] sm:hover:bg-[#F2F2F7] sm:hover:text-[#1D1D1F] border-0 transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon icon={PencilEdit02Icon} size={14} />
                            <span className="sm:hidden">Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete automation"
                            aria-label="Delete automation"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#F2F2F7] sm:bg-transparent text-[#6E6E73] hover:bg-[#E5E5EA] sm:hover:bg-[#F2F2F7] hover:text-[#D70015] border-0 transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon icon={Delete02Icon} size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Step 1 — Reel Picker Modal */}
      <MacModal
        open={activeModal === 'reel_picker'}
        onClose={() => setActiveModal('none')}
        modalId="ig-reel-picker"
        title="Step 1 · Select a Reel"
        subtitle="Choose which Reel should reply to comments"
        size="lg"
      >
        {reelsLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-[#6E6E73]">
            <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin text-[#0071E3]" />
            <span>Loading Reels…</span>
          </div>
        ) : reelsError ? (
          <div className="rounded-[10px] bg-[#F5F5F7] p-4 text-[13px] text-[#515154]">
            {reelsError}
          </div>
        ) : reels.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-[#6E6E73]">
            No Reels found on this account yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {reels.map((reel) => (
              <button
                key={reel.id}
                type="button"
                onClick={() => handleSelectReel(reel)}
                className="text-left rounded-[10px] border border-[#E5E5EA] bg-white hover:border-[#0071E3] overflow-hidden transition-colors cursor-pointer"
              >
                <div className="relative aspect-[3/4] w-full bg-[#F5F5F7]">
                  {reel.thumbnailUrl ? (
                    <Image
                      src={reel.thumbnailUrl}
                      alt={reel.caption || 'Instagram Reel'}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#6E6E73]">
                      <HugeiconsIcon icon={InstagramIcon} size={20} />
                    </div>
                  )}
                </div>
                <p className="p-2.5 text-[12px] text-[#1D1D1F] line-clamp-2">
                  {reel.caption || 'Untitled Reel'}
                </p>
              </button>
            ))}
          </div>
        )}
      </MacModal>

      {/* Steps 2–4 — Automation Builder Modal (New & Edit) */}
      <MacModal
        open={activeModal === 'builder'}
        onClose={() => {
          if (!savingAutomation) {
            setActiveModal('none')
            setEditingId(null)
          }
        }}
        modalId="ig-automation-builder"
        title={editingId ? 'Edit Automation' : 'New Automation'}
        subtitle="Set the comment trigger, linked product, and welcome DM"
        size="lg"
        footer={
          <>
            <button
              type="button"
              disabled={savingAutomation}
              onClick={() => void openReelPicker(true)}
              className="ui-btn-secondary"
            >
              Change Reel
            </button>
            <button
              type="submit"
              form="ig-automation-form"
              disabled={savingAutomation}
              className="ui-btn-primary"
            >
              {savingAutomation && <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />}
              <span>
                {savingAutomation
                  ? 'Saving…'
                  : editingId
                    ? 'Save Changes'
                    : 'Save Automation'}
              </span>
            </button>
          </>
        }
      >
        <form id="ig-automation-form" onSubmit={handleSaveAutomation} className="space-y-5">
          {/* Selected Reel preview */}
          {selectedReel && (
            <div className="ui-card-subtle p-3 flex items-center gap-3">
              <div className="w-10 h-13 rounded-[6px] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                {selectedReel.thumbnailUrl ? (
                  <Image
                    src={selectedReel.thumbnailUrl}
                    alt={selectedReel.caption || 'Selected Reel'}
                    width={40}
                    height={52}
                    unoptimized
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <HugeiconsIcon icon={Film01Icon} size={16} className="text-[#6E6E73]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#86868B]">
                  Step 1 · Selected Reel
                </p>
                <p className="text-[12.5px] text-[#1D1D1F] line-clamp-2 mt-0.5">
                  {selectedReel.caption || `Reel ${selectedReel.id}`}
                </p>
              </div>
            </div>
          )}

          {builderError && (
            <p role="alert" className="rounded-[8px] bg-red-50 px-3 py-2 text-[12.5px] text-red-700">
              {builderError}
            </p>
          )}

          {/* Step 2 — Comment Trigger Rule */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#86868B]">
              Step 2 · Comment Trigger Rule
            </p>

            <div
              role="tablist"
              aria-label="Comment trigger rule"
              className="grid grid-cols-2 p-0.5 rounded-[10px] bg-[#F2F2F7]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={triggerMode === 'keywords'}
                onClick={() => setTriggerMode('keywords')}
                className={`h-8 rounded-[8px] text-[12.5px] font-medium border-0 outline-none cursor-pointer transition-colors ${
                  triggerMode === 'keywords'
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                Specific words
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={triggerMode === 'any_comment'}
                onClick={() => setTriggerMode('any_comment')}
                className={`h-8 rounded-[8px] text-[12.5px] font-medium border-0 outline-none cursor-pointer transition-colors ${
                  triggerMode === 'any_comment'
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                Every comment
              </button>
            </div>

            {triggerMode === 'keywords' ? (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    id="ig-keyword-input"
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddKeyword()
                      }
                    }}
                    placeholder="Type a word (e.g., link, price, send)"
                    className="ui-input flex-1 h-9 px-3"
                  />
                  <button
                    type="button"
                    onClick={handleAddKeyword}
                    className="ui-btn-secondary h-9 shrink-0"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {keywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2F2F7] text-[12px] font-medium text-[#1D1D1F]"
                    >
                      {kw}
                      <button
                        type="button"
                        onClick={() => setKeywords((prev) => prev.filter((item) => item !== kw))}
                        aria-label={`Remove ${kw}`}
                        className="text-[#6E6E73] hover:text-[#D70015] border-0 cursor-pointer"
                      >
                        <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[12.5px] text-[#6E6E73]">
                Every new comment on this Reel will automatically receive your welcome DM.
              </p>
            )}
          </div>

          {/* Step 3 — Link a Product */}
          <div className="space-y-2.5 pt-4 border-t border-[#E5E5EA]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#86868B]">
              Step 3 · Link a Product
            </p>
            <Select
              id="ig-product-select"
              ariaLabel="Link a product"
              value={productId}
              onChange={(val) => setProductId(val)}
              disabled={products.length === 0}
              placeholder="No live products yet"
              options={products.map((p) => ({
                value: p.id,
                label: `${p.title} — ${formatPriceLabel(p.price)}`,
              }))}
              size="md"
              className="w-full"
            />
            {selectedProduct && (
              <div className="ui-card-subtle p-2.5 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[6px] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                  {selectedProduct.image_url ? (
                    <Image
                      src={selectedProduct.image_url}
                      alt={selectedProduct.title}
                      width={32}
                      height={32}
                      unoptimized
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <HugeiconsIcon icon={PackageIcon} size={14} className="text-[#6E6E73]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium text-[#1D1D1F] truncate">
                    {selectedProduct.title}
                  </p>
                  <p className="text-[11.5px] text-[#6E6E73]">
                    {selectedProduct.price <= 0
                      ? 'Free — download link sent immediately after button tap'
                      : `${formatPriceLabel(selectedProduct.price)} — Cashfree payment link sent after button tap`}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Step 4 — Customize Welcome DM */}
          <div className="space-y-3 pt-4 border-t border-[#E5E5EA]">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#86868B]">
              Step 4 · Customize Welcome DM
            </p>

            <div className="space-y-1.5">
              <label htmlFor="ig-welcome-msg" className="text-[12.5px] font-medium text-[#1D1D1F]">
                Welcome Message
              </label>
              <textarea
                id="ig-welcome-msg"
                rows={3}
                maxLength={600}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                className="ui-input p-3 leading-relaxed resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5">
                <label htmlFor="ig-cta-label" className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Button Text
                </label>
                <InfoTip
                  text="Instagram allows up to 20 characters on a chat button."
                  ariaLabel="Button text limit"
                  align="left"
                />
              </div>
              <input
                id="ig-cta-label"
                type="text"
                maxLength={20}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Get Link"
                className="ui-input h-9 px-3"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ig-public-replies" className="text-[12.5px] font-medium text-[#1D1D1F]">
                Public Comment Replies <span className="text-[#86868B] font-normal">(Optional, one per line)</span>
              </label>
              <textarea
                id="ig-public-replies"
                rows={2}
                value={publicRepliesText}
                onChange={(e) => setPublicRepliesText(e.target.value)}
                className="ui-input p-3 text-[13px] leading-relaxed resize-none"
              />
            </div>
          </div>
        </form>
      </MacModal>

      <MacModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        modalId="ig-delete-automation"
        title="Delete automation?"
        subtitle={
          deleteTarget
            ? deleteTarget.trigger_mode === 'any_comment'
              ? 'Comments on this Reel will stop sending automatic DMs.'
              : `Comments with "${deleteTarget.trigger_keywords.join(', ')}" will stop sending automatic DMs.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setDeleteTarget(null)} className="ui-btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(deleteTarget && busyId === deleteTarget.id)}
              onClick={handleConfirmDelete}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-[10px] bg-[#D70015] text-white text-[13px] font-medium border-0 outline-none hover:bg-[#B80012] disabled:bg-[#F2F2F7] disabled:text-[#AEAEB2] cursor-pointer"
            >
              <HugeiconsIcon icon={Delete02Icon} size={13} />
              <span>Delete</span>
            </button>
          </>
        }
      >
        <p className="text-[13px] text-[#6E6E73]">
          Counts tied to this Reel will also be removed.
        </p>
      </MacModal>
    </div>
  )
}
