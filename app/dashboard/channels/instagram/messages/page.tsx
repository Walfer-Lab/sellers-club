import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight01Icon } from '@hugeicons/core-free-icons'
import InstagramSubnav from '@/components/Channels/InstagramSubnav'
import MessagesFilterBar from '@/components/Channels/MessagesFilterBar'
import Pagination from '@/components/UI/Pagination'
import {
  getCachedConnectedIg,
  getCachedIgMessagesPage,
  MESSAGES_PAGE_SIZE,
  parsePage,
  type IgMessageStep,
} from '@/lib/instagram/analyticsServer'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Instagram Messages | MetricMart Sellers',
  description: 'Paginated list of Instagram users messaged and the step each reached.',
}

export const dynamic = 'force-dynamic'

function parseStep(raw: string | string[] | undefined): IgMessageStep {
  const v = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : ''
  if (v === 'message_received' || v === 'payment_pending' || v === 'purchased') return v
  return 'all'
}

function stepMeta(step: Exclude<IgMessageStep, 'all'>) {
  if (step === 'purchased') {
    return { label: 'Purchased', badge: 'ui-badge-success', dot: 'bg-[#16A34A]' }
  }
  if (step === 'payment_pending') {
    return { label: 'Payment pending', badge: 'ui-badge-warning', dot: 'bg-[#D97706]' }
  }
  return { label: 'Message received', badge: 'ui-badge-neutral', dot: 'bg-[#0071E3]' }
}

function formatHandle(username: string | null, igsid: string): string {
  if (username) return `@${username}`
  const suffix = igsid.length > 4 ? igsid.slice(-4) : igsid
  return `User ••${suffix}`
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default async function InstagramMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{
    step?: string | string[]
    q?: string | string[]
    page?: string | string[]
  }>
}) {
  const { user } = await getCachedSellerContext()
  if (!user) redirect('/login')

  const connectedIg = await getCachedConnectedIg(user.id)
  if (!connectedIg) redirect('/dashboard/channels/instagram')

  const params = await searchParams
  const step = parseStep(params.step)
  const query = typeof params.q === 'string' ? params.q : ''
  const page = parsePage(params.page)

  const { rows, total } = await getCachedIgMessagesPage(user.id, step, query, page)

  const buildHref = (targetPage: number) => {
    const qs = new URLSearchParams()
    if (step !== 'all') qs.set('step', step)
    if (query.trim()) qs.set('q', query.trim())
    if (targetPage > 1) qs.set('page', String(targetPage))
    const str = qs.toString()
    return `/dashboard/channels/instagram/messages${str ? `?${str}` : ''}`
  }

  return (
    <div className="space-y-7 w-full min-w-0">
      <header className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Messages
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] leading-snug">
            Messaged Instagram users and their current funnel stage
          </p>
        </div>

        <InstagramSubnav active="messages" />
      </header>

      <MessagesFilterBar initialStep={step} initialQuery={query} />

      {rows.length === 0 ? (
        <div className="ui-card px-6 py-16 text-center space-y-1.5">
          <p className="text-[14px] font-medium text-[#1D1D1F]">
            {total === 0 && !query && step === 'all' ? 'No messages sent yet' : 'No matching users'}
          </p>
          <p className="text-[12.5px] text-[#6E6E73]">
            {total === 0 && !query && step === 'all'
              ? 'Once comments trigger a DM, usernames appear here'
              : 'Try another username or step filter'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="ui-card overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[11.5px] font-medium text-[#6E6E73]">
                    <th className="px-5 py-3">Username</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Comment</th>
                    <th className="px-4 py-3">Step</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-5 py-3 text-right">Order</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5EA] text-[13px]">
                  {rows.map((item) => {
                    const meta = stepMeta(item.step)
                    return (
                      <tr key={item.id} className="hover:bg-[#FAFAFC] transition-colors">
                        <td className="px-5 py-3.5 font-medium text-[#1D1D1F] whitespace-nowrap">
                          {formatHandle(item.customer_username, item.customer_igsid)}
                        </td>
                        <td className="px-4 py-3.5 text-[#515154] max-w-[200px] truncate">
                          {item.product_title}
                        </td>
                        <td className="px-4 py-3.5 text-[#6E6E73] max-w-[200px] truncate">
                          {item.comment_text || '—'}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className={`ui-badge ${meta.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            <span>{meta.label}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[12px] text-[#86868B] tabular-nums whitespace-nowrap">
                          {formatDateTime(item.timestamp)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {item.step === 'purchased' ? (
                            <Link
                              href={
                                item.sale_id
                                  ? `/dashboard/orders?order=${encodeURIComponent(item.sale_id)}`
                                  : '/dashboard/orders'
                              }
                              className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-[#0071E3] hover:underline tabular-nums"
                            >
                              <span>₹{item.amount_paid.toLocaleString('en-IN')}</span>
                              <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
                            </Link>
                          ) : (
                            <span className="text-[#AEAEB2]">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[#E5E5EA]">
              {rows.map((item) => {
                const meta = stepMeta(item.step)
                return (
                  <div key={item.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[13.5px] font-semibold text-[#1D1D1F] truncate">
                          {formatHandle(item.customer_username, item.customer_igsid)}
                        </p>
                        <p className="text-[12.5px] text-[#6E6E73] truncate">{item.product_title}</p>
                      </div>
                      <span className={`ui-badge shrink-0 ${meta.badge}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        <span>{meta.label}</span>
                      </span>
                    </div>
                    {item.comment_text && (
                      <p className="text-[12px] text-[#6E6E73] bg-[#F5F5F7] rounded-[8px] px-2.5 py-1.5 line-clamp-2">
                        &ldquo;{item.comment_text}&rdquo;
                      </p>
                    )}
                    <div className="flex items-center justify-between text-[12px] text-[#86868B] tabular-nums">
                      <span>{formatDateTime(item.timestamp)}</span>
                      {item.step === 'purchased' && (
                        <Link
                          href={
                            item.sale_id
                              ? `/dashboard/orders?order=${encodeURIComponent(item.sale_id)}`
                              : '/dashboard/orders'
                          }
                          className="font-medium text-[#0071E3] hover:underline"
                        >
                          ₹{item.amount_paid.toLocaleString('en-IN')} →
                        </Link>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <Pagination
            page={page}
            pageSize={MESSAGES_PAGE_SIZE}
            total={total}
            buildHref={buildHref}
          />
        </div>
      )}
    </div>
  )
}
