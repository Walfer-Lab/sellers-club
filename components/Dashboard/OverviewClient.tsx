'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  Copy01Icon,
  Globe02Icon,
  InstagramIcon,
  PackageIcon,
  PlusSignIcon,
  RupeeIcon,
  ShoppingBag02Icon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons'
import InfoTip from '@/components/UI/InfoTip'
import { useToast } from '@/components/UI/MacUIProvider'
import {
  computePeriodMetrics,
  formatInr,
  isPaidSaleStatus,
  type RawIgSessionRecord,
  type RawProductSummary,
  type RawSaleRecord,
} from '@/lib/dashboard/analyticsData'
import { getStorefrontUrl } from '@/lib/seller/username'

interface OverviewClientProps {
  sellerName: string
  storeHandle: string
  sales: RawSaleRecord[]
  products: RawProductSummary[]
  totalViews: number
  activeProductsCount: number
  draftProductsCount: number
  availableBalance: number
  bankAccount: {
    bank_name: string
    account_last4: string
    verification_status: string
  } | null
  igConnectedAccount: {
    username: string
    token_expires_at: string | null
  } | null
  igSessions: RawIgSessionRecord[]
  nowMs: number
}

function DeltaLabel({ value }: { value: number | null }) {
  if (value === null) {
    return <span className="text-[12.5px] text-[#86868B]">vs previous period</span>
  }
  const positive = value >= 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[12px] font-medium tabular-nums ${
        positive ? 'text-emerald-700' : 'text-red-700'
      }`}
    >
      {positive && <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} strokeWidth={2.2} />}
      <span>
        {positive ? '+' : ''}
        {value}% vs previous
      </span>
    </span>
  )
}

function orderStatusMeta(status: string) {
  const s = status.toLowerCase()
  if (s === 'paid' || s === 'completed' || s === 'success') {
    return { className: 'ui-badge-success', dot: 'bg-emerald-500' }
  }
  if (s === 'pending' || s === 'processing') {
    return { className: 'ui-badge-warning', dot: 'bg-amber-500' }
  }
  if (s === 'failed' || s === 'refunded') {
    return { className: 'ui-badge-danger', dot: 'bg-red-500' }
  }
  return { className: 'ui-badge-neutral', dot: 'bg-slate-400' }
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatRupeeTick(val: number) {
  return `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

function MiniTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ value?: number; payload?: { label?: string; orders?: number; revenue?: number } }>
}) {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload
  const ordersCount = Number(point?.orders ?? 0)
  return (
    <div className="ui-popover px-3 py-2 text-[12px] space-y-0.5">
      <p className="font-medium text-[#1D1D1F]">{point?.label}</p>
      <div className="flex items-center justify-between gap-4 text-[#6E6E73]">
        <span>Sales</span>
        <span className="font-semibold text-[#1D1D1F] tabular-nums">
          {formatInr(Number(point?.revenue ?? payload[0]?.value ?? 0), 2)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[#6E6E73]">
        <span>Orders</span>
        <span className="font-medium text-[#1D1D1F] tabular-nums">{ordersCount}</span>
      </div>
    </div>
  )
}

export default function OverviewClient({
  sellerName,
  storeHandle,
  sales,
  products,
  totalViews,
  activeProductsCount,
  draftProductsCount,
  availableBalance,
  bankAccount,
  igConnectedAccount,
  igSessions,
  nowMs,
}: OverviewClientProps) {
  const toast = useToast()
  const [range, setRange] = useState<'7d' | '30d'>('30d')

  const { stats, trend, topProducts } = useMemo(
    () => computePeriodMetrics({ sales, products, totalViews, range, nowMs }),
    [sales, products, totalViews, range, nowMs]
  )

  const recentOrders = sales.slice(0, 6)

  const igTriggersCount = useMemo(() => {
    const days = range === '7d' ? 7 : 30
    const cutoff = nowMs - days * 24 * 60 * 60 * 1000
    return igSessions.filter((s) => new Date(s.created_at).getTime() >= cutoff).length
  }, [igSessions, range, nowMs])

  const igDaysLeft = igConnectedAccount?.token_expires_at
    ? Math.ceil(
        (new Date(igConnectedAccount.token_expires_at).getTime() - nowMs) /
          (1000 * 60 * 60 * 24)
      )
    : null

  const statusNotes: Array<{ id: string; label: string; info: string; cta: string; href: string }> = []
  if (draftProductsCount > 0) {
    statusNotes.push({
      id: 'drafts',
      label: `${draftProductsCount} unpublished ${draftProductsCount === 1 ? 'product' : 'products'}`,
      info: 'These products are saved as drafts and hidden from buyers until you turn them on.',
      cta: 'View drafts',
      href: '/dashboard/products?status=draft',
    })
  }
  if (igDaysLeft !== null && igDaysLeft <= 10) {
    statusNotes.push({
      id: 'ig-token',
      label: igDaysLeft <= 0 ? 'Instagram needs reconnecting' : `Instagram expires in ${igDaysLeft}d`,
      info: 'Reconnect your Instagram account in Channels to keep automatic replies running.',
      cta: 'Open Channels',
      href: '/dashboard/channels/instagram',
    })
  }

  const handleCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(getStorefrontUrl(storeHandle))
      toast.success('Storefront link copied.')
    } catch {
      toast.error('Unable to copy link.')
    }
  }

  const greetingName = sellerName.trim().split(' ')[0] || 'there'

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* 1. Header — stacks cleanly on mobile */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Welcome back, {greetingName}
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Monitor revenue, orders, and payouts across your storefront
          </p>
        </div>

        <div className="flex flex-col gap-2.5 w-full sm:flex-row sm:items-center sm:w-auto sm:gap-2">
          <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-0.5 rounded-[10px] bg-[#F2F2F7] border-0">
            <button
              type="button"
              onClick={() => setRange('7d')}
              className={`px-2.5 h-7 rounded-[8px] text-[12.5px] font-medium border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 cursor-pointer transition-colors whitespace-nowrap ${
                range === '7d'
                  ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              Last 7 days
            </button>
            <button
              type="button"
              onClick={() => setRange('30d')}
              className={`px-2.5 h-7 rounded-[8px] text-[12.5px] font-medium border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 cursor-pointer transition-colors whitespace-nowrap ${
                range === '30d'
                  ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              Last 30 days
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full sm:flex sm:w-auto sm:items-center sm:gap-2">
            <button
              type="button"
              onClick={handleCopyStoreLink}
              className="ui-btn-secondary w-full justify-center sm:w-auto whitespace-nowrap"
            >
              <HugeiconsIcon icon={Copy01Icon} size={14} strokeWidth={1.8} className="text-[#6E6E73] shrink-0" />
              <span>Copy Store Link</span>
            </button>

            <Link
              href="/dashboard/products/new"
              className="ui-btn-primary w-full justify-center sm:w-auto whitespace-nowrap"
            >
              <HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2.1} className="shrink-0" />
              <span>New Product</span>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. 4-Card KPI Strip — inline icons left of label, top-left → bottom-left flow */}
      <section aria-label="Overview metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={RupeeIcon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Gross Revenue</span>
          </div>
          <p className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(stats.grossRevenue, 2)}
          </p>
          <div className="mt-1.5">
            <DeltaLabel value={stats.grossDeltaPct} />
          </div>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={ShoppingBag02Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Orders</span>
          </div>
          <p className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {stats.ordersCount.toLocaleString('en-IN')}
          </p>
          <div className="mt-1.5">
            <DeltaLabel value={stats.ordersDeltaPct} />
          </div>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={Wallet01Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Available Balance</span>
          </div>
          <p className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(availableBalance, 2)}
          </p>
          <div className="mt-1.5">
            <Link
              href="/dashboard/payouts"
              className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-[#0071E3] hover:underline"
            >
              <span>Go to Payouts</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={2.1} />
            </Link>
          </div>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon
              icon={igConnectedAccount ? InstagramIcon : PackageIcon}
              size={15}
              strokeWidth={1.75}
              className="shrink-0"
            />
            <span className="truncate">
              {igConnectedAccount ? 'Instagram Chats' : 'Live Products'}
            </span>
          </div>
          <p className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {(igConnectedAccount ? igTriggersCount : activeProductsCount).toLocaleString('en-IN')}
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1.5 tabular-nums truncate">
            {igConnectedAccount
              ? `${activeProductsCount} live products`
              : `${draftProductsCount} saved as draft`}
          </p>
        </div>
      </section>

      {/* 3. Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-5 lg:space-y-6 min-w-0">
          {/* Sales Trend Chart */}
          <section className="ui-card p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                  Sales Over Time
                </h2>
                <p className="hidden sm:block text-[12.5px] text-[#6E6E73] mt-1 leading-snug">
                  Your daily sales over the {range === '7d' ? 'last 7 days' : 'last 30 days'}
                </p>
              </div>
              <Link
                href="/dashboard/analytics"
                className="text-[12.5px] font-medium text-[#0071E3] hover:underline shrink-0"
              >
                View Analytics
              </Link>
            </div>

            <div className="w-full h-52 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 6, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="overviewBlueFade" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0071E3" stopOpacity={0.12} />
                      <stop offset="100%" stopColor="#0071E3" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E5E5EA" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#6E6E73' }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tickFormatter={formatRupeeTick}
                    tick={{ fontSize: 11, fill: '#6E6E73' }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip content={<MiniTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0071E3"
                    strokeWidth={1.75}
                    fill="url(#overviewBlueFade)"
                    activeDot={{ r: 4, fill: '#0071E3', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Recent Orders */}
          <section className="space-y-3 min-w-0">
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                  Recent Orders
                </h2>
                <p className="hidden sm:block text-[12.5px] text-[#6E6E73] mt-1 leading-snug">
                  Latest purchases from your store and Instagram
                </p>
              </div>
              <Link
                href="/dashboard/orders"
                className="text-[12.5px] font-medium text-[#0071E3] hover:underline shrink-0"
              >
                View all
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="ui-card px-5 py-10 text-center">
                <p className="text-[13px] font-medium text-[#1D1D1F]">No orders yet</p>
                <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
                  Share a product link to get your first sale.
                </p>
              </div>
            ) : (
              <div className="ui-card overflow-hidden">
                {/* Desktop / Tablet Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[11.5px] font-medium text-[#6E6E73]">
                        <th className="px-4 py-2">Product</th>
                        <th className="px-3 py-2">Source</th>
                        <th className="px-3 py-2">Amount</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-4 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5EA] text-[13px] leading-snug">
                      {recentOrders.map((order) => {
                        const statusMeta = orderStatusMeta(order.status)
                        return (
                          <tr key={order.id} className="hover:bg-[#FAFAFC] transition-colors">
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-[#1D1D1F] max-w-[190px] truncate">
                                {order.product_title}
                              </p>
                              <p className="text-[11.5px] text-[#86868B] tabular-nums">
                                {formatDateTime(order.created_at)}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#6E6E73]">
                                <HugeiconsIcon
                                  icon={order.channel === 'instagram' ? InstagramIcon : Globe02Icon}
                                  size={13}
                                  strokeWidth={1.75}
                                  className="text-[#6E6E73]"
                                />
                                <span>{order.channel === 'instagram' ? 'Instagram' : 'Website'}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-[#1D1D1F] tabular-nums whitespace-nowrap">
                              {formatInr(order.amount_paid, 2)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className={`ui-badge capitalize ${statusMeta.className}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                                <span>{order.status}</span>
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              <Link
                                href={`/dashboard/orders?order=${encodeURIComponent(order.id)}`}
                                className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-[#0071E3] hover:underline"
                              >
                                <span>View more</span>
                                <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
                              </Link>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards — perfectly aligned baseline + View more */}
                <div className="sm:hidden divide-y divide-[#E5E5EA]">
                  {recentOrders.map((order) => {
                    const statusMeta = orderStatusMeta(order.status)
                    return (
                      <Link
                        key={order.id}
                        href={`/dashboard/orders?order=${encodeURIComponent(order.id)}`}
                        className="block p-3.5 space-y-1.5 hover:bg-[#FAFAFC]"
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="text-[13px] font-medium text-[#1D1D1F] truncate min-w-0">
                            {order.product_title}
                          </p>
                          <span className="text-[13px] font-semibold text-[#1D1D1F] tabular-nums shrink-0">
                            {formatInr(order.amount_paid, 2)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-[12px]">
                          <span className={`ui-badge capitalize ${statusMeta.className}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                            <span>{isPaidSaleStatus(order.status) ? 'Completed' : order.status}</span>
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[#0071E3] shrink-0">
                            <span>View more</span>
                            <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={2} />
                          </span>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-4 space-y-5 lg:space-y-6 min-w-0">
          {/* Payouts Card — calm single status with InfoTip */}
          <section className="ui-card p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
                  Payouts
                </h2>
                <p className="text-[12px] text-[#6E6E73] mt-0.5">
                  Processed within 7 business days after eligibility
                </p>
              </div>
              {bankAccount && bankAccount.verification_status !== 'verified' && (
                <InfoTip
                  text={
                    bankAccount.verification_status === 'rejected'
                      ? 'We could not verify your bank details. Update them in Payouts to receive transfers.'
                      : 'We are reviewing your bank account details. Transfers start once verified.'
                  }
                  actionLabel="Open Payouts"
                  actionHref="/dashboard/payouts"
                  ariaLabel="Bank account status info"
                />
              )}
            </div>

            <div>
              <p className="text-[11.5px] text-[#6E6E73]">Available Balance</p>
              <p className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-0.5">
                {formatInr(availableBalance, 2)}
              </p>
            </div>

            <div className="ui-card-subtle px-3 py-2 text-[12.5px] flex items-center justify-between gap-2">
              <span className="text-[#6E6E73]">Bank account</span>
              {bankAccount ? (
                <span className="font-mono text-[12px] font-medium text-[#1D1D1F]">
                  •••• {bankAccount.account_last4}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#515154]">
                  <span>Not added</span>
                  <InfoTip
                    text="Add your bank account in Payouts so we can transfer your earnings."
                    actionLabel="Add bank account"
                    actionHref="/dashboard/payouts"
                    ariaLabel="Why bank account is needed"
                  />
                </span>
              )}
            </div>

            <Link href="/dashboard/payouts" className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071E3] hover:underline">
              <span>{bankAccount ? 'Go to Payouts' : 'Add bank account'}</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
            </Link>
          </section>

          {/* Top Products Card */}
          <section className="ui-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
                Top Products
              </h2>
              <Link
                href="/dashboard/products"
                className="text-[12px] font-medium text-[#0071E3] hover:underline"
              >
                View all
              </Link>
            </div>

            {topProducts.length === 0 ? (
              <p className="text-[12.5px] text-[#6E6E73] py-2">
                No completed sales in this period
              </p>
            ) : (
              <div className="divide-y divide-[#E5E5EA]">
                {topProducts.slice(0, 5).map((p) => {
                  const hasThumb = Boolean(p.image_url && /^https?:\/\//i.test(p.image_url))
                  return (
                    <Link
                      key={p.id}
                      href={`/dashboard/products/edit/${p.id}`}
                      className="py-2.5 flex items-center gap-2.5 group"
                    >
                      <div className="w-8 h-8 rounded-[9px] bg-[#F5F5F7] overflow-hidden shrink-0 flex items-center justify-center">
                        {hasThumb ? (
                          <Image
                            src={p.image_url!}
                            alt={p.title}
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
                        <p className="text-[13px] font-medium text-[#1D1D1F] group-hover:text-[#0071E3] truncate leading-snug">
                          {p.title}
                        </p>
                        <p className="text-[11.5px] text-[#6E6E73] tabular-nums truncate">
                          {p.unitsSold} {p.unitsSold === 1 ? 'sale' : 'sales'} · {formatInr(p.price, 2)} each
                        </p>
                      </div>
                      <span className="text-[13px] font-semibold text-[#1D1D1F] tabular-nums shrink-0">
                        {formatInr(p.revenue, 2)}
                      </span>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>

          {/* Calm Account Notes (only shown when relevant, using InfoTip) */}
          {statusNotes.length > 0 && (
            <section className="ui-card p-4 sm:p-5 space-y-2">
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
                Reminders
              </h2>
              <div className="divide-y divide-[#E5E5EA]">
                {statusNotes.map((note) => (
                  <div
                    key={note.id}
                    className="py-2 flex items-center justify-between gap-2 text-[12.5px]"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#515154] min-w-0">
                      <span className="truncate">{note.label}</span>
                      <InfoTip
                        text={note.info}
                        actionLabel={note.cta}
                        actionHref={note.href}
                        ariaLabel={`About ${note.label}`}
                      />
                    </span>
                    <Link
                      href={note.href}
                      className="text-[12px] font-medium text-[#0071E3] hover:underline whitespace-nowrap shrink-0"
                    >
                      {note.cta}
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
