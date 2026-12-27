import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Comment01Icon,
  FlashIcon,
} from '@hugeicons/core-free-icons'
import InstagramSubnav from '@/components/Channels/InstagramSubnav'
import {
  getCachedConnectedIg,
  getCachedIgSummary,
  parseRange,
  type IgRangeKey,
} from '@/lib/instagram/analyticsServer'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Instagram Analytics | MetricMart Sellers',
  description: 'Summary of Instagram comments, triggers, pending payments, and purchases.',
}

export const dynamic = 'force-dynamic'

const RANGE_OPTIONS: Array<{ key: IgRangeKey; label: string }> = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: 'all', label: 'All Time' },
]

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

export default async function InstagramAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string | string[] }>
}) {
  const { user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const connectedIg = await getCachedConnectedIg(user.id)
  if (!connectedIg) {
    redirect('/dashboard/channels/instagram')
  }

  const params = await searchParams
  const range = parseRange(params.range)
  const summary = await getCachedIgSummary(user.id, range)

  const stopDenom = Math.max(summary.totalMessaged, 1)
  const numColor = (n: number, accent?: string) =>
    n > 0 ? accent ?? 'text-[#1D1D1F]' : 'text-[#3A3A3C]'

  return (
    <div className="space-y-8 w-full min-w-0">
      {/* Header + Subnav */}
      <header className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1 min-w-0">
            <div className="flex items-baseline gap-2 min-w-0">
              <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
                Instagram Analytics
              </h1>
              <span className="hidden sm:inline text-[13px] font-medium text-[#6E6E73] truncate">
                @{connectedIg.username}
              </span>
            </div>
            <p className="hidden sm:block text-[13px] text-[#6E6E73] leading-snug">
              Comment automation performance and conversion drop-off
            </p>
          </div>

          <nav
            aria-label="Date range"
            className="grid grid-cols-4 w-full sm:w-auto sm:inline-flex items-center p-0.5 rounded-[10px] bg-[#F2F2F7] shrink-0"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = opt.key === range
              return (
                <Link
                  key={opt.key}
                  href={`/dashboard/channels/instagram/analytics?range=${opt.key}`}
                  className={`flex items-center justify-center px-2.5 h-7 rounded-[8px] text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#515154] hover:text-[#1D1D1F]'
                  }`}
                >
                  {opt.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <InstagramSubnav active="analytics" />
      </header>

      {/* 4 Airy KPI Cards */}
      <section aria-label="Channel totals" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ui-card p-5 space-y-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#515154]">
            <HugeiconsIcon icon={Comment01Icon} size={14} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
            <span className="truncate">Comments</span>
          </div>
          <p className={`text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none ${numColor(summary.commentsReceived)}`}>
            {summary.commentsReceived.toLocaleString('en-IN')}
          </p>
          <p className="text-[12px] text-[#86868B]">Total received</p>
        </div>

        <div className="ui-card p-5 space-y-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#515154]">
            <HugeiconsIcon icon={FlashIcon} size={14} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
            <span className="truncate">Triggered</span>
          </div>
          <p className={`text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none ${numColor(summary.commentsTriggered)}`}>
            {summary.commentsTriggered.toLocaleString('en-IN')}
          </p>
          <p className="text-[12px] text-[#86868B] tabular-nums">
            {summary.commentsReceived > 0
              ? `${Math.round((summary.commentsTriggered / summary.commentsReceived) * 100)}% matched`
              : 'No comments yet'}
          </p>
        </div>

        <div className="ui-card p-5 space-y-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#515154]">
            <HugeiconsIcon icon={Clock01Icon} size={14} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
            <span className="truncate">Payment Pending</span>
          </div>
          <p className={`text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none ${numColor(summary.stoppedPaymentPending, 'text-[#D97706]')}`}>
            {summary.stoppedPaymentPending.toLocaleString('en-IN')}
          </p>
          <p className="text-[12px] text-[#86868B]">Awaiting checkout completion</p>
        </div>

        <div className="ui-card p-5 space-y-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#515154]">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
            <span className="truncate">Purchased</span>
          </div>
          <p className={`text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none ${numColor(summary.purchased, 'text-[#16A34A]')}`}>
            {summary.purchased.toLocaleString('en-IN')}
          </p>
          <p className="text-[12px] text-[#86868B] tabular-nums">
            {summary.revenue > 0 ? `${formatInr(summary.revenue)} earned` : 'No sales yet'}
          </p>
        </div>
      </section>

      {/* Single Unified Drop-off Card */}
      <section className="ui-card p-5 sm:p-6 space-y-6">
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
            Funnel Drop-off
          </h2>
          <p className="text-[13px] text-[#6E6E73]">
            Stage distribution for {summary.totalMessaged.toLocaleString('en-IN')} messaged users
          </p>
        </div>

        <div className="space-y-5">
          {[
            {
              key: 'msg',
              label: 'Message received',
              sub: 'Welcome message delivered; CTA not yet selected',
              count: summary.stoppedMessageReceived,
              bar: 'bg-[#0071E3]',
            },
            {
              key: 'pending',
              label: 'Payment pending',
              sub: 'Checkout link sent; payment pending',
              count: summary.stoppedPaymentPending,
              bar: 'bg-[#D97706]',
            },
            {
              key: 'paid',
              label: 'Purchased',
              sub: 'Order completed or free asset delivered',
              count: summary.purchased,
              bar: 'bg-[#16A34A]',
            },
          ].map((row) => {
            const pct =
              summary.totalMessaged > 0
                ? Math.round((row.count / stopDenom) * 100)
                : 0
            return (
              <div key={row.key} className="space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <span className="text-[13.5px] font-medium text-[#1D1D1F]">
                      {row.label}
                    </span>
                    <span className="hidden sm:inline text-[12.5px] text-[#6E6E73] ml-2">
                      {row.sub}
                    </span>
                  </div>
                  <span className={`text-[13.5px] font-semibold tabular-nums shrink-0 ${numColor(row.count)}`}>
                    {row.count}
                    <span className="text-[12px] font-normal text-[#86868B] ml-1.5">{pct}%</span>
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#F2F2F7] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Clean Page Links (instead of cramming all tables onto one page) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: 'Messages',
            desc: 'Messaged recipients and their current funnel stage',
            href: '/dashboard/channels/instagram/messages',
          },
          {
            title: 'Comments',
            desc: 'Incoming comments, matched triggers, and skipped entries',
            href: '/dashboard/channels/instagram/comments',
          },
          {
            title: 'Reels',
            desc: 'Per-Reel engagement, checkout links, and conversions',
            href: '/dashboard/channels/instagram/reels',
          },
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="ui-card p-5 flex items-center justify-between gap-4 hover:border-[#0071E3] transition-colors group"
          >
            <div className="space-y-1 min-w-0">
              <h3 className="text-[14px] font-semibold text-[#1D1D1F] group-hover:text-[#0071E3]">
                {card.title}
              </h3>
              <p className="text-[12.5px] text-[#6E6E73] leading-snug">
                {card.desc}
              </p>
            </div>
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={15}
              strokeWidth={2}
              className="text-[#6E6E73] group-hover:text-[#0071E3] shrink-0"
            />
          </Link>
        ))}
      </section>
    </div>
  )
}
