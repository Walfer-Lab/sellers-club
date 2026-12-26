'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  IS_GA_ENABLED,
  getSavedConsentChoice,
  isExcludedAnalyticsPath,
  persistConsentChoice,
  setSellerGaIdentity,
  trackSellerButtonClick,
} from '@/lib/analytics'

export default function GoogleAnalyticsSetup({
  userId = null,
}: {
  userId?: string | null
}) {
  const pathname = usePathname()
  const excluded = isExcludedAnalyticsPath(pathname)
  const [showBanner, setShowBanner] = useState(false)

  useEffect(() => {
    if (!IS_GA_ENABLED || excluded) return
    setSellerGaIdentity(userId)

    const saved = getSavedConsentChoice()
    if (!saved) {
      const timer = window.setTimeout(() => setShowBanner(true), 250)
      return () => window.clearTimeout(timer)
    }
  }, [excluded, userId])

  if (!IS_GA_ENABLED || excluded || !showBanner) {
    return null
  }

  return (
    <aside
      role="dialog"
      aria-live="polite"
      aria-label="Analytics cookie consent"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-80 ui-popover p-4"
    >
      <p className="text-[13px] text-[#6E6E73] leading-relaxed">
        MetricMart Sellers uses privacy-friendly cookies to keep storefront and seller analytics accurate. No personal data is shared.
      </p>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            persistConsentChoice('denied')
            setShowBanner(false)
          }}
          className="ui-btn-secondary min-h-[32px] px-3 text-[13px]"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => {
            persistConsentChoice('granted')
            trackSellerButtonClick({
              label: 'cookie_consent_accept',
              location: 'seller_consent_banner',
            })
            setShowBanner(false)
          }}
          className="ui-btn-primary min-h-[32px] px-3.5 text-[13px]"
        >
          Accept
        </button>
      </div>
    </aside>
  )
}
