export type DateRangeKey = '7d' | '30d' | '90d' | 'all'
export type SalesChannel = 'web' | 'instagram'

export interface RawSaleRecord {
  id: string
  product_id: string | null
  product_title: string
  product_image_url: string | null
  product_views: number
  amount_paid: number
  payment_provider: string | null
  provider_order_id: string | null
  provider_txn_id: string | null
  provider_utr: string | null
  status: string
  coupon_code: string | null
  channel: SalesChannel
  customer_label: string
  delivery_status: string
  created_at: string
}

export interface RawIgSessionRecord {
  id: string
  automation_id: string
  product_id: string | null
  customer_igsid: string
  order_id: string | null
  status: string
  created_at: string
}

export interface RawProductSummary {
  id: string
  title: string
  category: string | null
  price: number
  discount: number
  is_live: boolean
  image_urls: string[] | null
  views: number
  created_at: string
}

export interface PeriodStats {
  grossRevenue: number
  netEarnings: number
  ordersCount: number
  aov: number
  conversionRate: number
  grossDeltaPct: number | null
  netDeltaPct: number | null
  ordersDeltaPct: number | null
  aovDeltaPct: number | null
}

export interface TrendBucket {
  day: string
  label: string
  revenue: number
  orders: number
}

export interface ChannelMetric {
  channel: SalesChannel
  label: string
  revenue: number
  orders: number
  sharePct: number
}

export interface ProductPerformanceRow {
  id: string
  title: string
  category: string | null
  image_url: string | null
  price: number
  is_live: boolean
  unitsSold: number
  revenue: number
  views: number
  conversionRate: number
}

export interface FunnelStep {
  key: string
  label: string
  count: number
  dropoffPct: number | null
}

export const PLATFORM_FEE_RATE = 0.07 // 5% commission + 2% infrastructure (matches /terms)

export function isPaidSaleStatus(status: string | null | undefined): boolean {
  const s = (status || '').toLowerCase()
  return s === 'paid' || s === 'completed' || s === 'success'
}

export function rangeDaysOf(range: DateRangeKey): number | null {
  if (range === '7d') return 7
  if (range === '30d') return 30
  if (range === '90d') return 90
  return null
}

function percentDelta(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

export function formatInr(amount: number, decimals = 2): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`
}

export function computePeriodMetrics(params: {
  sales: RawSaleRecord[]
  totalViews: number
  range: DateRangeKey
  nowMs?: number
  products?: RawProductSummary[]
}): {
  stats: PeriodStats
  currentPaidSales: RawSaleRecord[]
  trend: TrendBucket[]
  channels: ChannelMetric[]
  topProducts: ProductPerformanceRow[]
} {
  const nowMs = params.nowMs ?? Date.now()
  const days = rangeDaysOf(params.range)
  const dayMs = 24 * 60 * 60 * 1000

  const currentStartMs = days ? nowMs - days * dayMs : 0
  const prevStartMs = days ? currentStartMs - days * dayMs : 0

  const paidAll = params.sales.filter((s) => isPaidSaleStatus(s.status))
  const currentPaidSales = days
    ? paidAll.filter((s) => new Date(s.created_at).getTime() >= currentStartMs)
    : paidAll
  const previousPaidSales = days
    ? paidAll.filter((s) => {
        const ts = new Date(s.created_at).getTime()
        return ts >= prevStartMs && ts < currentStartMs
      })
    : []

  const grossRevenue = currentPaidSales.reduce((acc, s) => acc + s.amount_paid, 0)
  const netEarnings = Math.round(grossRevenue * (1 - PLATFORM_FEE_RATE) * 100) / 100
  const ordersCount = currentPaidSales.length
  const aov = ordersCount > 0 ? grossRevenue / ordersCount : 0

  const prevGross = previousPaidSales.reduce((acc, s) => acc + s.amount_paid, 0)
  const prevNet = prevGross * (1 - PLATFORM_FEE_RATE)
  const prevOrders = previousPaidSales.length
  const prevAov = prevOrders > 0 ? prevGross / prevOrders : 0

  const conversionRate =
    params.totalViews > 0
      ? Math.round((ordersCount / params.totalViews) * 1000) / 10
      : 0

  // Time-series trend buckets
  const bucketCount = days ?? 30
  const bucketMap = new Map<string, { revenue: number; orders: number }>()
  for (let i = bucketCount - 1; i >= 0; i -= 1) {
    const dt = new Date(nowMs - i * dayMs)
    const key = dt.toISOString().slice(0, 10)
    bucketMap.set(key, { revenue: 0, orders: 0 })
  }

  for (const sale of currentPaidSales) {
    const key = new Date(sale.created_at).toISOString().slice(0, 10)
    const existing = bucketMap.get(key)
    if (existing) {
      existing.revenue += sale.amount_paid
      existing.orders += 1
    } else if (!days) {
      bucketMap.set(key, { revenue: sale.amount_paid, orders: 1 })
    }
  }

  const trend: TrendBucket[] = Array.from(bucketMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, values]) => ({
      day,
      label: new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      }),
      revenue: Math.round(values.revenue * 100) / 100,
      orders: values.orders,
    }))

  // Channel breakdown
  const webSales = currentPaidSales.filter((s) => s.channel === 'web')
  const igSales = currentPaidSales.filter((s) => s.channel === 'instagram')
  const webRev = webSales.reduce((acc, s) => acc + s.amount_paid, 0)
  const igRev = igSales.reduce((acc, s) => acc + s.amount_paid, 0)
  const totalRevSafe = Math.max(grossRevenue, 0.0001)

  const channels: ChannelMetric[] = [
    {
      channel: 'web',
      label: 'MetricMart Web',
      revenue: webRev,
      orders: webSales.length,
      sharePct: grossRevenue > 0 ? Math.round((webRev / totalRevSafe) * 100) : 0,
    },
    {
      channel: 'instagram',
      label: 'Instagram DM Sales',
      revenue: igRev,
      orders: igSales.length,
      sharePct: grossRevenue > 0 ? Math.round((igRev / totalRevSafe) * 100) : 0,
    },
  ]

  // Top performing products
  const productLookup = new Map<string, RawProductSummary>()
  for (const prod of params.products ?? []) {
    productLookup.set(prod.id, prod)
  }

  const prodMap = new Map<string, ProductPerformanceRow>()
  for (const s of currentPaidSales) {
    if (!s.product_id) continue
    const catalogItem = productLookup.get(s.product_id)
    const thumb =
      catalogItem && Array.isArray(catalogItem.image_urls) && catalogItem.image_urls.length > 0
        ? catalogItem.image_urls[0]
        : null
    const curr = prodMap.get(s.product_id) ?? {
      id: s.product_id,
      title: catalogItem?.title || s.product_title,
      category: catalogItem?.category ?? null,
      image_url: thumb,
      price: catalogItem?.price ?? s.amount_paid,
      is_live: catalogItem?.is_live ?? true,
      unitsSold: 0,
      revenue: 0,
      views: catalogItem?.views ?? s.product_views,
      conversionRate: 0,
    }
    curr.unitsSold += 1
    curr.revenue += s.amount_paid
    curr.conversionRate =
      curr.views > 0 ? Math.round((curr.unitsSold / curr.views) * 1000) / 10 : 0
    prodMap.set(s.product_id, curr)
  }

  const topProducts = Array.from(prodMap.values()).sort(
    (a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold
  )

  return {
    stats: {
      grossRevenue,
      netEarnings,
      ordersCount,
      aov,
      conversionRate,
      grossDeltaPct: days ? percentDelta(grossRevenue, prevGross) : null,
      netDeltaPct: days ? percentDelta(netEarnings, prevNet) : null,
      ordersDeltaPct: days ? percentDelta(ordersCount, prevOrders) : null,
      aovDeltaPct: days ? percentDelta(aov, prevAov) : null,
    },
    currentPaidSales,
    trend,
    channels,
    topProducts,
  }
}

export function computeIgFunnel(sessions: RawIgSessionRecord[]): FunnelStep[] {
  const triggers = sessions.length
  const welcomeSent = sessions.length
  const linksSent = sessions.filter((s) =>
    ['link_sent', 'paid', 'delivered', 'window_expired'].includes(s.status)
  ).length
  const paid = sessions.filter((s) =>
    ['paid', 'delivered', 'window_expired'].includes(s.status) && Boolean(s.order_id)
  ).length

  const dropoff = (prev: number, curr: number) =>
    prev > 0 ? Math.round(((prev - curr) / prev) * 100) : null

  return [
    { key: 'triggers', label: 'Comment Triggers', count: triggers, dropoffPct: null },
    {
      key: 'welcome',
      label: 'Welcome DMs Sent',
      count: welcomeSent,
      dropoffPct: dropoff(triggers, welcomeSent),
    },
    {
      key: 'links',
      label: 'Payment Links Sent',
      count: linksSent,
      dropoffPct: dropoff(welcomeSent, linksSent),
    },
    {
      key: 'paid',
      label: 'Paid Conversions',
      count: paid,
      dropoffPct: dropoff(linksSent, paid),
    },
  ]
}
