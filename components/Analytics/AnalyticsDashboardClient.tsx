'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  AnalyticsUpIcon,
  ArrowUpRight01Icon,
  PackageIcon,
  RupeeIcon,
  ShoppingBag02Icon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons'
import {
  computeIgFunnel,
  computePeriodMetrics,
  formatInr,
  type DateRangeKey,
  type RawIgSessionRecord,
  type RawProductSummary,
  type RawSaleRecord,
} from '@/lib/dashboard/analyticsData'

const RANGE_OPTIONS: Array<{ key: DateRangeKey; label: string }> = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: 'all', label: 'All Time' },
]

const FUNNEL_LABELS: Record<string, string> = {
  triggers: 'Comments received',
  welcome: 'Replies sent',
  links: 'Payment links shared',
  paid: 'Paid orders',
}

function DeltaLabel({ value }: { value: number | null }) {
  if (value === null) return <span className="text-[12px] text-[#86868B]">vs previous</span>
  const positive = value >= 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[12px] font-medium tabular-nums ${
        positive ? 'text-emerald-700' : 'text-red-700'
      }`}
    >
      {positive && <HugeiconsIcon icon={ArrowUpRight01Icon} size={11} strokeWidth={2.2} />}
      <span>
        {positive ? '+' : ''}
        {value}%
      </span>
    </span>
  )
}

function formatRupeeTick(val: number) {
  return `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

function CustomTooltip({
  active,
  payload,
  metric,
}: {
  active?: boolean
  payload?: Array<{ value?: number; payload?: { label?: string; revenue?: number; orders?: number } }>
  metric: 'revenue' | 'orders'
}) {
  if (!active || !payload?.length) return null
  const pt = payload[0]?.payload
  return (
    <div className="ui-popover px-3 py-2 text-[12px] space-y-0.5">
      <p className="font-medium text-[#1D1D1F]">{pt?.label}</p>
      <div className="flex items-center justify-between gap-4 text-[#6E6E73]">
        <span>{metric === 'revenue' ? 'Sales' : 'Orders'}</span>
        <span className="font-semibold text-[#1D1D1F] tabular-nums">
          {metric === 'revenue'
            ? formatInr(Number(pt?.revenue ?? payload[0]?.value ?? 0), 2)
            : `${Number(pt?.orders ?? payload[0]?.value ?? 0)} orders`}
        </span>
      </div>
    </div>
  )
}

export default function AnalyticsDashboardClient({
  sales,
  products,
  totalViews,
  igSessions,
  igConnected,
  nowMs,
}: {
  sales: RawSaleRecord[]
  products: RawProductSummary[]
  totalViews: number
  igSessions: RawIgSessionRecord[]
  igConnected: boolean
  nowMs: number
}) {
  const [range, setRange] = useState<DateRangeKey>('30d')
  const [chartMetric, setChartMetric] = useState<'revenue' | 'orders'>('revenue')
  const [chartType, setChartType] = useState<'area' | 'bar'>('area')

  const { stats, trend, channels, topProducts } = useMemo(
    () => computePeriodMetrics({ sales, products, totalViews, range, nowMs }),
    [sales, products, totalViews, range, nowMs]
  )

  const filteredSessions = useMemo(() => {
    if (range === 'all') return igSessions
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90
    const cutoff = nowMs - days * 24 * 60 * 60 * 1000
    return igSessions.filter((s) => new Date(s.created_at).getTime() >= cutoff)
  }, [igSessions, range, nowMs])

  const igFunnel = useMemo(() => computeIgFunnel(filteredSessions), [filteredSessions])

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Analytics
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Track revenue, conversion rates, and channel performance
          </p>
        </div>

        <div className="grid grid-cols-4 w-full sm:w-auto sm:inline-flex items-center p-0.5 rounded-[10px] bg-[#F2F2F7]">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRange(opt.key)}
              className={`px-2 sm:px-2.5 h-7 rounded-[8px] text-[12.5px] font-medium border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 transition-colors cursor-pointer whitespace-nowrap ${
                range === opt.key
                  ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </header>

      {/* 1. KPI Summary Row — inline icons left of label */}
      <section aria-label="Key numbers" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={RupeeIcon} size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Gross Revenue</span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(stats.grossRevenue, 2)}
          </p>
          <div className="mt-1.5"><DeltaLabel value={stats.grossDeltaPct} /></div>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={Wallet01Icon} size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Net Earnings</span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(stats.netEarnings, 2)}
          </p>
          <p className="text-[12px] text-[#86868B] mt-1.5">After 7% fee</p>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={ShoppingBag02Icon} size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Orders</span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {stats.ordersCount.toLocaleString('en-IN')}
          </p>
          <div className="mt-1.5"><DeltaLabel value={stats.ordersDeltaPct} /></div>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={AnalyticsUpIcon} size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Average Order Value</span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(stats.aov, 2)}
          </p>
          <div className="mt-1.5"><DeltaLabel value={stats.aovDeltaPct} /></div>
        </div>

        <div className="ui-card p-4 col-span-2 md:col-span-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={PackageIcon} size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Conversion Rate</span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {stats.conversionRate}%
          </p>
          <p className="text-[12px] text-[#86868B] mt-1.5 tabular-nums">
            {totalViews.toLocaleString('en-IN')} product views
          </p>
        </div>
      </section>

      {/* 2. Trend Chart */}
      <section className="ui-card p-4 sm:p-5 space-y-3.5 min-w-0">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              {chartMetric === 'revenue' ? 'Sales Over Time' : 'Orders Over Time'}
            </h2>
            <p className="hidden sm:block text-[12.5px] text-[#6E6E73] mt-1 leading-snug">
              Daily performance across the selected period
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto sm:items-center">
            <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-0.5 rounded-[10px] bg-[#F2F2F7]">
              <button
                type="button"
                onClick={() => setChartMetric('revenue')}
                className={`px-2.5 h-6 rounded-[8px] text-[12px] font-medium border-0 outline-none cursor-pointer whitespace-nowrap ${
                  chartMetric === 'revenue' ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-[#6E6E73]'
                }`}
              >
                Sales
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('orders')}
                className={`px-2.5 h-6 rounded-[8px] text-[12px] font-medium border-0 outline-none cursor-pointer whitespace-nowrap ${
                  chartMetric === 'orders' ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-[#6E6E73]'
                }`}
              >
                Orders
              </button>
            </div>

            <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-0.5 rounded-[10px] bg-[#F2F2F7]">
              <button
                type="button"
                onClick={() => setChartType('area')}
                className={`px-2.5 h-6 rounded-[8px] text-[12px] font-medium border-0 outline-none cursor-pointer whitespace-nowrap ${
                  chartType === 'area' ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-[#6E6E73]'
                }`}
              >
                Line
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`px-2.5 h-6 rounded-[8px] text-[12px] font-medium border-0 outline-none cursor-pointer whitespace-nowrap ${
                  chartType === 'bar' ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-[#6E6E73]'
                }`}
              >
                Bars
              </button>
            </div>
          </div>
        </div>

        <div className="w-full h-64 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={trend} margin={{ top: 8, right: 6, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="mmBlueArea" x1="0" y1="0" x2="0" y2="1">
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
                  tickFormatter={chartMetric === 'revenue' ? formatRupeeTick : undefined}
                  tick={{ fontSize: 11, fill: '#6E6E73' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<CustomTooltip metric={chartMetric} />} />
                <Area
                  type="monotone"
                  dataKey={chartMetric}
                  stroke="#0071E3"
                  strokeWidth={1.75}
                  fill="url(#mmBlueArea)"
                  activeDot={{ r: 4, fill: '#0071E3', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            ) : (
              <BarChart data={trend} margin={{ top: 8, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="#E5E5EA" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#6E6E73' }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tickFormatter={chartMetric === 'revenue' ? formatRupeeTick : undefined}
                  tick={{ fontSize: 11, fill: '#6E6E73' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<CustomTooltip metric={chartMetric} />} cursor={{ fill: '#F5F5F7' }} />
                <Bar dataKey={chartMetric} fill="#0071E3" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* 3. Where Sales Came From & 4. Instagram Chat Flow */}
      <div className={`grid grid-cols-1 ${igConnected ? 'lg:grid-cols-2' : ''} gap-4 lg:gap-5`}>
        <section className="ui-card p-4 sm:p-5 space-y-3.5 min-w-0">
          <div>
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
              Revenue by Channel
            </h2>
            <p className="hidden sm:block text-[12.5px] text-[#6E6E73] mt-1 leading-snug">
              Compare storefront and Instagram DM sales
            </p>
          </div>

          <div className="space-y-3.5">
            {channels.map((ch) => (
              <div key={ch.channel} className="space-y-1.5">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 text-[13px]">
                  <span className="font-medium text-[#1D1D1F]">
                    {ch.channel === 'web' ? 'Online Store' : 'Instagram Chat'}
                  </span>
                  <span className="text-[#6E6E73] tabular-nums text-[12.5px]">
                    <strong className="text-[#1D1D1F] font-semibold">
                      {formatInr(ch.revenue, 2)}
                    </strong>{' '}
                    · {ch.orders} {ch.orders === 1 ? 'order' : 'orders'} · {ch.sharePct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#F2F2F7] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      ch.channel === 'web' ? 'bg-[#1D1D1F]' : 'bg-[#0071E3]'
                    }`}
                    style={{ width: `${ch.sharePct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {igConnected && (
          <section className="ui-card p-4 sm:p-5 space-y-3.5 min-w-0">
            <div>
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                Instagram Conversion Funnel
              </h2>
              <p className="hidden sm:block text-[12.5px] text-[#6E6E73] mt-1 leading-snug">
                Progression from reel comment to completed order
              </p>
            </div>

            <div className="divide-y divide-[#E5E5EA]">
              {igFunnel.map((step) => (
                <div key={step.key} className="py-2 flex items-center justify-between text-[13px]">
                  <span className="text-[#1D1D1F] font-medium">
                    {FUNNEL_LABELS[step.key] ?? step.label}
                  </span>
                  <div className="flex items-center gap-3 tabular-nums">
                    {step.dropoffPct !== null && step.dropoffPct > 0 && (
                      <span className="text-[11.5px] text-[#86868B]">
                        {step.dropoffPct}% left
                      </span>
                    )}
                    <span className="font-semibold text-[#1D1D1F] min-w-[32px] text-right">
                      {step.count.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* 5. Top Products */}
      <section className="space-y-3 min-w-0">
        <div>
          <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
            Top-Performing Products
          </h2>
          <p className="hidden sm:block text-[12.5px] text-[#6E6E73] mt-1 leading-snug">
            Products ranked by revenue in the selected period
          </p>
        </div>

        {topProducts.length === 0 ? (
          <div className="ui-card px-5 py-10 text-center">
            <p className="text-[13px] font-medium text-[#1D1D1F]">No sales in this range</p>
            <p className="text-[12.5px] text-[#6E6E73] mt-0.5">
              Try a longer range or share your product links to start selling.
            </p>
          </div>
        ) : (
          <div className="ui-card overflow-hidden">
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[11.5px] font-medium text-[#6E6E73]">
                    <th className="px-4 py-2">Product</th>
                    <th className="px-3 py-2">Sales</th>
                    <th className="px-3 py-2">Total</th>
                    <th className="px-3 py-2">Buy Rate</th>
                    <th className="px-4 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5EA] text-[13px] leading-snug">
                  {topProducts.slice(0, 10).map((prod) => {
                    const hasThumb = Boolean(prod.image_url && /^https?:\/\//i.test(prod.image_url))
                    return (
                      <tr key={prod.id} className="hover:bg-[#FAFAFC] transition-colors">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-[9px] bg-[#F5F5F7] overflow-hidden shrink-0 flex items-center justify-center">
                              {hasThumb ? (
                                <Image
                                  src={prod.image_url!}
                                  alt={prod.title}
                                  width={32}
                                  height={32}
                                  unoptimized
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <HugeiconsIcon icon={PackageIcon} size={14} className="text-[#6E6E73]" />
                              )}
                            </div>
                            <span className="font-medium text-[#1D1D1F] max-w-[260px] truncate">
                              {prod.title}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[#1D1D1F] tabular-nums">
                          {prod.unitsSold.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[#1D1D1F] tabular-nums">
                          {formatInr(prod.revenue, 2)}
                        </td>
                        <td className="px-3 py-2.5 text-[#6E6E73] tabular-nums">
                          {prod.conversionRate}%
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Link
                            href={`/dashboard/products/edit/${prod.id}`}
                            className="text-[12.5px] font-medium text-[#0071E3] hover:underline"
                          >
                            Edit
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="sm:hidden divide-y divide-[#E5E5EA]">
              {topProducts.slice(0, 10).map((prod) => (
                <Link
                  key={prod.id}
                  href={`/dashboard/products/edit/${prod.id}`}
                  className="p-3.5 flex items-baseline justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#1D1D1F] truncate">{prod.title}</p>
                    <p className="text-[12px] text-[#6E6E73] tabular-nums">
                      {prod.unitsSold} {prod.unitsSold === 1 ? 'sale' : 'sales'} · {formatInr(prod.price, 2)} each
                    </p>
                  </div>
                  <span className="text-[13px] font-semibold text-[#1D1D1F] tabular-nums shrink-0">
                    {formatInr(prod.revenue, 2)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
