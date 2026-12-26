'use client'

import { sendGAEvent } from '@next/third-parties/google'

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}

export type ConsentChoice = 'granted' | 'denied'

export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || ''

export const IS_GA_DEBUG = process.env.NEXT_PUBLIC_GA_DEBUG === 'true'

export const IS_GA_ENABLED =
  Boolean(GA_MEASUREMENT_ID) &&
  (process.env.NODE_ENV === 'production' || IS_GA_DEBUG)

export const CONSENT_COOKIE_NAME = 'mm_ga_consent'

export function isExcludedAnalyticsPath(pathname?: string | null): boolean {
  if (!pathname) return false
  return (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next')
  )
}

function callGtag(...args: unknown[]) {
  if (typeof window === 'undefined') return
  if (typeof window.gtag === 'function') {
    window.gtag(...args)
    return
  }
  const win = window as unknown as { dataLayer?: unknown[] }
  win.dataLayer = win.dataLayer || []
  win.dataLayer.push(args)
}

function emitGaEvent(eventName: string, params: Record<string, unknown>) {
  if (typeof window === 'undefined' || !IS_GA_ENABLED) return
  if (isExcludedAnalyticsPath(window.location.pathname)) return
  const payload = IS_GA_DEBUG ? { ...params, debug_mode: true } : params
  sendGAEvent('event', eventName, payload)
}

export function getSavedConsentChoice(): ConsentChoice | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE_NAME}=`))

  if (match) {
    const val = decodeURIComponent(match.split('=').slice(1).join('='))
    if (val === 'granted' || val === 'denied') return val
  }

  try {
    const stored = window.localStorage.getItem(CONSENT_COOKIE_NAME)
    if (stored === 'granted' || stored === 'denied') return stored
  } catch {
    // Ignore
  }
  return null
}

export function persistConsentChoice(choice: ConsentChoice): void {
  if (typeof document === 'undefined') return
  const isProdMetricMart =
    window.location.hostname === 'metricmart.in' ||
    window.location.hostname.endsWith('.metricmart.in')
  const domainPart = isProdMetricMart ? '; domain=.metricmart.in' : ''
  const securePart = window.location.protocol === 'https:' ? '; Secure' : ''
  const maxAgeSeconds = 180 * 24 * 60 * 60

  document.cookie = `${CONSENT_COOKIE_NAME}=${choice}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${domainPart}${securePart}`

  try {
    window.localStorage.setItem(CONSENT_COOKIE_NAME, choice)
  } catch {
    // Ignore
  }

  callGtag('consent', 'update', {
    analytics_storage: choice,
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
}

/**
 * Sets non-PII Supabase user UUID + user_role user property.
 */
export function setSellerGaIdentity(userId: string | null) {
  if (!IS_GA_ENABLED || typeof window === 'undefined') return
  if (userId) {
    callGtag('set', { user_id: userId })
  }
  callGtag('set', 'user_properties', { user_role: 'seller' })
}

export function trackSellerLogin(method: 'email_otp') {
  emitGaEvent('login', { method })
}

export function trackSellerProductCreated(params: {
  productId: string
  category: string
  price: number
}) {
  emitGaEvent('seller_product_created', {
    item_id: params.productId,
    item_category: params.category,
    value: Number(params.price) || 0,
    currency: 'INR',
  })
}

export function trackSellerProductPublished(params: {
  productId: string
  isLive: boolean
  category?: string | null
}) {
  emitGaEvent('seller_product_published', {
    item_id: params.productId,
    is_live: params.isLive,
    ...(params.category ? { item_category: params.category } : {}),
  })
}

export function trackSellerPayoutRequested(params: { amount: number }) {
  emitGaEvent('seller_payout_requested', {
    value: Number(params.amount) || 0,
    currency: 'INR',
  })
}

export function trackSellerButtonClick(params: {
  label: string
  location: string
}) {
  emitGaEvent('ui_button_click', {
    button_label: params.label,
    ui_location: params.location,
  })
}
