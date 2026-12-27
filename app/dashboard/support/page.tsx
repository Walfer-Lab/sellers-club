import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowRight01Icon,
  InstagramIcon,
  Mail01Icon,
  TelegramIcon,
} from '@hugeicons/core-free-icons'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Support | MetricMart Sellers',
  description: 'Contact MetricMart Sellers support via email, Telegram, or Instagram.',
}

export const dynamic = 'force-dynamic'

const CHANNELS = [
  {
    title: 'Email Support',
    detail: 'support@metricmart.in',
    helper: 'Best for payouts, account holds, refunds, and formal requests',
    href: 'mailto:support@metricmart.in',
    icon: Mail01Icon,
    external: false,
  },
  {
    title: 'Telegram',
    detail: '@metricmart',
    helper: 'Quick questions about product listings and seller setup',
    href: 'https://t.me/metricmart',
    icon: TelegramIcon,
    external: true,
  },
  {
    title: 'Instagram',
    detail: '@walfer.lab',
    helper: 'Updates and direct messages for creators',
    href: 'https://www.instagram.com/walfer.lab/',
    icon: InstagramIcon,
    external: true,
  },
] as const

export default async function SupportPage() {
  const { user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  return (
    <div className="space-y-6 w-full min-w-0">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Support
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Reach our team for payout questions, technical help, or complaints
          </p>
        </div>

        <Link
          href="/dashboard/help"
          className="ui-btn-secondary w-full justify-center sm:w-auto shrink-0"
        >
          <span>Browse Help Center</span>
        </Link>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {CHANNELS.map((ch) => (
          <a
            key={ch.title}
            href={ch.href}
            {...(ch.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="ui-card p-5 flex flex-col justify-between gap-4 hover:border-[#0071E3] transition-colors group"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#1D1D1F] group-hover:text-[#0071E3]">
                  <HugeiconsIcon
                    icon={ch.icon}
                    size={16}
                    strokeWidth={1.85}
                    className="text-[#6E6E73] group-hover:text-[#0071E3]"
                  />
                  <span>{ch.title}</span>
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={14}
                  strokeWidth={2}
                  className="text-[#86868B] group-hover:text-[#0071E3]"
                />
              </div>
              <p className="text-[13px] font-medium text-[#1D1D1F]">{ch.detail}</p>
              <p className="text-[12.5px] text-[#6E6E73] leading-relaxed">{ch.helper}</p>
            </div>
          </a>
        ))}
      </section>

      <section className="ui-card p-5 space-y-2.5">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
          Grievance Officer
        </h2>
        <div className="text-[13px] text-[#515154] space-y-1 leading-relaxed">
          <p className="font-medium text-[#1D1D1F]">Mitsuo Auki, Walfer Lab</p>
          <p>
            Email:{' '}
            <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
              support@metricmart.in
            </a>
          </p>
          <p className="text-[12.5px] text-[#6E6E73]">
            Complaints are acknowledged within 24 hours and resolved within 7 days
          </p>
        </div>
      </section>
    </div>
  )
}
