import Image from 'next/image'
import Link from 'next/link'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons'

export type LegalTab = 'terms' | 'privacy' | 'data-use'

const LEGAL_TABS: Array<{ key: LegalTab; label: string; href: string }> = [
  { key: 'terms', label: 'Terms of Service', href: '/terms' },
  { key: 'privacy', label: 'Privacy Policy', href: '/privacy' },
  { key: 'data-use', label: 'Data Use Policy', href: '/data-use' },
]

export default function LegalShell({
  activeTab,
  title,
  subtitle,
  effectiveDate = 'Effective 27 December 2026',
  children,
}: {
  activeTab: LegalTab
  title: string
  subtitle: string
  effectiveDate?: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-dvh bg-white text-[#1D1D1F]">
      <header className="sticky top-0 z-50 h-14 bg-white/95 backdrop-blur border-b border-[#E5E5EA]">
        <div className="max-w-3xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link
            href="/dashboard"
            aria-label="MetricMart Sellers home"
            className="inline-flex items-center shrink-0"
          >
            <Image
              src="/LOGO_MAIN_TRIM.png"
              alt="MetricMart"
              width={921}
              height={127}
              priority
              unoptimized
              className="h-[19px] sm:h-[21px] w-auto object-contain"
            />
          </Link>

          <Link
            href="/dashboard/settings?tab=legal"
            className="ui-btn-secondary shrink-0"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} className="text-[#6E6E73]" />
            <span>Back</span>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight">
              {title}
            </h1>
            <p className="text-[13px] text-[#6E6E73] leading-snug">{subtitle}</p>
            <p className="text-[12px] text-[#86868B]">{effectiveDate}</p>
          </div>

          <nav
            aria-label="Legal documents"
            className="grid grid-cols-3 w-full sm:w-fit sm:inline-flex items-center p-0.5 rounded-[10px] bg-[#F2F2F7]"
          >
            {LEGAL_TABS.map((item) => {
              const active = item.key === activeTab
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`flex items-center justify-center px-2 sm:px-3.5 h-8 rounded-[8px] text-[12px] sm:text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {item.label === 'Terms of Service' ? (
                    <>
                      <span className="sm:hidden">Terms</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </>
                  ) : item.label === 'Privacy Policy' ? (
                    <>
                      <span className="sm:hidden">Privacy</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">Data Use</span>
                      <span className="hidden sm:inline">{item.label}</span>
                    </>
                  )}
                </Link>
              )
            })}
          </nav>
        </div>

        <article className="ui-card p-5 sm:p-8 space-y-7 text-[13.5px] leading-[1.7] text-[#3A3A3C]">
          {children}
        </article>

        <footer className="pb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-[12px] text-[#86868B]">
          <span>Walfer Lab · MetricMart Sellers Club (sellers.metricmart.in)</span>
          <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
            support@metricmart.in
          </a>
        </footer>
      </main>
    </div>
  )
}

export function LegalSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-2.5">
      <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] leading-snug">
        {title}
      </h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  )
}
