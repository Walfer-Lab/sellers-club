'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Globe02Icon,
  InstagramIcon,
  PackageIcon,
  RupeeIcon,
  Search01Icon,
  ShoppingBag02Icon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import Select, { type SelectOption } from '@/components/UI/Select'
import { useToast } from '@/components/UI/MacUIProvider'
import {
  formatInr,
  isPaidSaleStatus,
  type RawSaleRecord,
} from '@/lib/dashboard/analyticsData'

type StatusFilter = 'all' | 'paid' | 'pending' | 'refunded'
type ChannelFilter = 'all' | 'web' | 'instagram'

const STATUS_OPTIONS: SelectOption<StatusFilter>[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'paid', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
  { value: 'refunded', label: 'Refunded' },
]

const CHANNEL_OPTIONS: SelectOption<ChannelFilter>[] = [
  { value: 'all', label: 'All sources' },
  { value: 'web', label: 'Website' },
  { value: 'instagram', label: 'Instagram DM' },
]

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).replace(',', ' at')

function truncateOrderId(raw: string) {
  if (raw.length <= 14) return raw
  return `${raw.slice(0, 6)}…${raw.slice(-5)}`
}

function formatProviderName(raw: string | null) {
  if (!raw) return '—'
  const lower = raw.trim().toLowerCase()
  if (lower === 'cashfree') return 'Cashfree'
  if (lower === 'razorpay') return 'Razorpay'
  if (lower === 'zapupi') return 'ZapUPI'
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

function orderStatusMeta(status: string) {
  const s = status.toLowerCase()
  if (s === 'paid' || s === 'completed' || s === 'success') {
    return { label: 'Completed', className: 'ui-badge-success', dot: 'bg-emerald-500' }
  }
  if (s === 'pending' || s === 'processing') {
    return { label: 'Pending', className: 'ui-badge-warning', dot: 'bg-amber-500' }
  }
  if (s === 'refunded') {
    return { label: 'Refunded', className: 'ui-badge-danger', dot: 'bg-red-500' }
  }
  if (s === 'failed') {
    return { label: 'Failed', className: 'ui-badge-danger', dot: 'bg-red-500' }
  }
  return { label: status, className: 'ui-badge-neutral', dot: 'bg-slate-400' }
}

function normalizeStatusFilter(status: string): 'paid' | 'pending' | 'refunded' {
  const s = status.toLowerCase()
  if (s === 'paid' || s === 'completed' || s === 'success') return 'paid'
  if (s === 'refunded' || s === 'failed') return 'refunded'
  return 'pending'
}

export default function OrdersClient({
  orders,
  initialOrderId = null,
}: {
  orders: RawSaleRecord[]
  initialOrderId?: string | null
}) {
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all')
  const [selectedOrder, setSelectedOrder] = useState<RawSaleRecord | null>(() => {
    if (!initialOrderId) return null
    return (
      orders.find(
        (o) => o.id === initialOrderId || o.provider_order_id === initialOrderId
      ) ?? null
    )
  })

  useEffect(() => {
    if (!selectedOrder) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedOrder(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedOrder])

  const summary = useMemo(() => {
    const completed = orders.filter((o) => isPaidSaleStatus(o.status))
    const gross = completed.reduce((acc, o) => acc + o.amount_paid, 0)
    const webCount = orders.filter((o) => o.channel === 'web').length
    const igCount = orders.filter((o) => o.channel === 'instagram').length
    return {
      total: orders.length,
      completed: completed.length,
      gross,
      webCount,
      igCount,
    }
  }, [orders])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter((order) => {
      if (statusFilter !== 'all' && normalizeStatusFilter(order.status) !== statusFilter) {
        return false
      }
      if (channelFilter !== 'all' && order.channel !== channelFilter) {
        return false
      }
      if (!q) return true
      return (
        order.id.toLowerCase().includes(q) ||
        (order.provider_order_id ?? '').toLowerCase().includes(q) ||
        order.product_title.toLowerCase().includes(q) ||
        order.customer_label.toLowerCase().includes(q)
      )
    })
  }, [orders, query, statusFilter, channelFilter])

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copied.`)
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}.`)
    }
  }

  const handleCopyOrderSummary = (order: RawSaleRecord) => {
    const orderId = order.provider_order_id || order.id
    const text = [
      `Order ID: ${orderId}`,
      `Product: ${order.product_title}`,
      `Amount: ${formatInr(order.amount_paid, 2)}`,
      `Status: ${orderStatusMeta(order.status).label}`,
      `Bought via: ${order.channel === 'instagram' ? 'Instagram DM' : 'Website'}`,
      `Provider: ${formatProviderName(order.payment_provider)}`,
      order.provider_txn_id ? `Payment ID: ${order.provider_txn_id}` : '',
      order.provider_utr ? `Bank Reference: ${order.provider_utr}` : '',
      `Date: ${formatDateTime(order.created_at)}`,
    ]
      .filter(Boolean)
      .join('\n')
    void handleCopy(text, 'Order summary')
  }

  const selectedMeta = selectedOrder ? orderStatusMeta(selectedOrder.status) : null
  const selectedThumb =
    selectedOrder?.product_image_url && /^https?:\/\//i.test(selectedOrder.product_image_url)
      ? selectedOrder.product_image_url
      : null

  return (
    <div className="space-y-6 w-full min-w-0">
      <header className="min-w-0">
        <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
          Orders
        </h1>
        <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
          See customer orders, where they came from, and payment receipts
        </p>
      </header>

      {/* Compact 4-Metric Summary Strip — inline icons */}
      <section aria-label="Order summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={ShoppingBag02Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Total Orders</span>
          </div>
          <p className="text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {summary.total.toLocaleString('en-IN')}
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1">All recorded purchases</p>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Completed</span>
          </div>
          <p className="text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {summary.completed.toLocaleString('en-IN')}
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1">Paid and delivered</p>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={RupeeIcon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Total Sales</span>
          </div>
          <p className="text-[24px] font-semibold tracking-[-0.025em] text-[#1D1D1F] tabular-nums mt-1.5 leading-none">
            {formatInr(summary.gross, 2)}
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1">From completed orders</p>
        </div>

        <div className="ui-card p-4 min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73]">
            <HugeiconsIcon icon={Globe02Icon} size={15} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">Sources</span>
          </div>
          <p className="text-[18px] font-semibold tracking-[-0.02em] text-[#1D1D1F] tabular-nums mt-2 leading-none truncate">
            {summary.webCount} Web · {summary.igCount} IG
          </p>
          <p className="text-[12.5px] text-[#86868B] mt-1.5">Website &amp; Instagram DM</p>
        </div>
      </section>

      {/* Search & Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs min-w-0">
          <HugeiconsIcon
            icon={Search01Icon}
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order ID or product..."
            aria-label="Search orders"
            className="ui-input h-8 w-full pl-8 pr-3 text-[13px]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto sm:items-center sm:ml-auto">
          <Select<StatusFilter>
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_OPTIONS}
            size="sm"
            align="right"
            className="w-full sm:w-36"
          />

          <Select<ChannelFilter>
            ariaLabel="Filter by source"
            value={channelFilter}
            onChange={setChannelFilter}
            options={CHANNEL_OPTIONS}
            size="sm"
            align="right"
            className="w-full sm:w-36"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="ui-card px-5 py-14 text-center space-y-1">
          <p className="text-[13.5px] font-medium text-[#1D1D1F]">
            {orders.length === 0 ? 'No orders yet' : 'No matching orders'}
          </p>
          <p className="text-[12.5px] text-[#6E6E73] max-w-sm mx-auto">
            {orders.length === 0
              ? 'Share a product link to get your first sale.'
              : 'Try another search term or filter.'}
          </p>
        </div>
      ) : (
        <div className="ui-card overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[11.5px] font-medium text-[#6E6E73]">
                  <th className="px-4 py-2">Order ID</th>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-4 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5EA] text-[13px] leading-snug">
                {filtered.map((order) => {
                  const fullId = order.provider_order_id || order.id
                  const meta = orderStatusMeta(order.status)
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className="hover:bg-[#FAFAFC] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span title={fullId} className="font-mono text-[12px] text-[#515154]">
                            {truncateOrderId(fullId)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              void handleCopy(fullId, 'Order ID')
                            }}
                            title="Copy order ID"
                            aria-label={`Copy order ID ${fullId}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#86868B] hover:bg-[#F2F2F7] hover:text-[#1D1D1F] border-0 transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon icon={Copy01Icon} size={12} strokeWidth={1.8} />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#1D1D1F] max-w-[200px] truncate">
                        {order.product_title}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#6E6E73]">
                          <HugeiconsIcon
                            icon={order.channel === 'instagram' ? InstagramIcon : Globe02Icon}
                            size={13}
                            strokeWidth={1.75}
                          />
                          <span>{order.channel === 'instagram' ? 'Instagram' : 'Website'}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#1D1D1F] tabular-nums whitespace-nowrap">
                        {formatInr(order.amount_paid, 2)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className={`ui-badge ${meta.className}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          <span>{meta.label}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-[#6E6E73] whitespace-nowrap tabular-nums">
                        {formatDateTime(order.created_at)}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedOrder(order)
                          }}
                          className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-[#0071E3] hover:underline border-0 bg-transparent p-0 cursor-pointer"
                        >
                          <span>View more</span>
                          <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards with explicit View more */}
          <div className="md:hidden divide-y divide-[#E5E5EA]">
            {filtered.map((order) => {
              const meta = orderStatusMeta(order.status)
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="w-full text-left p-3.5 space-y-2 hover:bg-[#FAFAFC] border-0 bg-white cursor-pointer"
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
                    <span className={`ui-badge ${meta.className}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                      <span>{meta.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[#0071E3] shrink-0">
                      <span>View more</span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={2} />
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Rebuilt Order Details Drawer — 3 Clear Visual Sections */}
      {selectedOrder && selectedMeta && (
        <div
          className="fixed inset-0 z-[75] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Order details"
        >
          <div
            className="fixed inset-0 bg-black/30 ui-animate-fade"
            onClick={() => setSelectedOrder(null)}
          />
          <aside className="relative z-[76] w-full max-w-md h-full bg-white border-l border-[#E5E5EA] shadow-[-8px_0_32px_rgba(0,0,0,0.08)] flex flex-col">
            {/* Close bar */}
            <div className="px-5 pt-4 pb-3 flex items-center justify-between">
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#6E6E73]">
                Order Details
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[#6E6E73] hover:bg-[#F2F2F7] hover:text-[#1D1D1F] border-0 cursor-pointer shrink-0"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={15} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-4">
              {/* Top Hero Summary */}
              <div className="pb-4 border-b border-[#E5E5EA] space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[28px] font-semibold tracking-[-0.03em] text-[#1D1D1F] tabular-nums leading-none">
                    {formatInr(selectedOrder.amount_paid, 2)}
                  </span>
                  <span className={`ui-badge ${selectedMeta.className}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedMeta.dot}`} />
                    <span>{selectedMeta.label}</span>
                  </span>
                </div>
                <p className="text-[13px] text-[#6E6E73] tabular-nums">
                  {formatDateTime(selectedOrder.created_at)}
                </p>
                <div className="inline-flex items-center gap-1.5 max-w-full pt-0.5">
                  <span className="text-[12px] font-mono text-[#86868B] break-all">
                    {selectedOrder.provider_order_id || selectedOrder.id}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        selectedOrder.provider_order_id || selectedOrder.id,
                        'Order ID'
                      )
                    }
                    title="Copy order ID"
                    aria-label="Copy order ID"
                    className="inline-flex h-5 w-5 items-center justify-center rounded text-[#86868B] hover:bg-[#F2F2F7] hover:text-[#1D1D1F] border-0 shrink-0 cursor-pointer"
                  >
                    <HugeiconsIcon icon={Copy01Icon} size={11} />
                  </button>
                </div>
              </div>

              {/* Section 1 — Product & Delivery */}
              <div className="space-y-2">
                <h3 className="text-[12px] font-semibold text-[#6E6E73]">
                  Product &amp; Delivery
                </h3>
                <div className="ui-card p-3.5 space-y-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-[8px] bg-[#F5F5F7] overflow-hidden shrink-0 flex items-center justify-center">
                      {selectedThumb ? (
                        <Image
                          src={selectedThumb}
                          alt={selectedOrder.product_title}
                          width={40}
                          height={40}
                          unoptimized
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HugeiconsIcon icon={PackageIcon} size={16} className="text-[#6E6E73]" />
                      )}
                    </div>
                    <p className="text-[13.5px] font-semibold text-[#1D1D1F] leading-snug line-clamp-2 min-w-0">
                      {selectedOrder.product_title}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#E5E5EA] grid grid-cols-2 gap-3 text-[12.5px]">
                    <div>
                      <p className="text-[#86868B]">Bought via</p>
                      <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-[#1D1D1F]">
                        <HugeiconsIcon
                          icon={selectedOrder.channel === 'instagram' ? InstagramIcon : Globe02Icon}
                          size={13}
                          className="text-[#6E6E73]"
                        />
                        <span>
                          {selectedOrder.channel === 'instagram' ? 'Instagram DM' : 'Website'}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[#86868B]">Delivery</p>
                      <p className="mt-0.5 font-medium text-[#1D1D1F]">
                        {selectedOrder.delivery_status}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2 — Customer */}
              <div className="space-y-2">
                <h3 className="text-[12px] font-semibold text-[#6E6E73]">Customer</h3>
                <div className="ui-card p-3.5 flex items-center gap-2.5">
                  <HugeiconsIcon icon={UserIcon} size={15} strokeWidth={1.75} className="text-[#6E6E73] shrink-0" />
                  <p className="text-[13px] font-medium text-[#1D1D1F] truncate">
                    {selectedOrder.customer_label}
                  </p>
                </div>
              </div>

              {/* Section 3 — Payment Receipt (subtle secondary group) */}
              <div className="space-y-2">
                <h3 className="text-[12px] font-semibold text-[#6E6E73]">Payment Receipt</h3>
                <dl className="ui-card-subtle p-3.5 space-y-2.5 text-[12.5px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#6E6E73]">Provider</dt>
                    <dd className="font-medium text-[#1D1D1F]">
                      {formatProviderName(selectedOrder.payment_provider)}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[#6E6E73] shrink-0">Payment ID</dt>
                    <dd className="inline-flex items-center gap-1 min-w-0 justify-end">
                      <span className="font-mono text-[12px] text-[#1D1D1F] break-all text-right">
                        {selectedOrder.provider_txn_id || '—'}
                      </span>
                      {selectedOrder.provider_txn_id && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(selectedOrder.provider_txn_id!, 'Payment ID')
                          }
                          title="Copy Payment ID"
                          aria-label="Copy Payment ID"
                          className="inline-flex h-5 w-5 items-center justify-center rounded text-[#6E6E73] hover:bg-[#E5E5EA] hover:text-[#1D1D1F] border-0 shrink-0 cursor-pointer"
                        >
                          <HugeiconsIcon icon={Copy01Icon} size={11} />
                        </button>
                      )}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[#6E6E73] shrink-0">Bank Reference</dt>
                    <dd className="inline-flex items-center gap-1 min-w-0 justify-end">
                      <span className="font-mono text-[12px] text-[#1D1D1F] break-all text-right">
                        {selectedOrder.provider_utr || '—'}
                      </span>
                      {selectedOrder.provider_utr && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(selectedOrder.provider_utr!, 'Bank reference')
                          }
                          title="Copy bank reference"
                          aria-label="Copy bank reference"
                          className="inline-flex h-5 w-5 items-center justify-center rounded text-[#6E6E73] hover:bg-[#E5E5EA] hover:text-[#1D1D1F] border-0 shrink-0 cursor-pointer"
                        >
                          <HugeiconsIcon icon={Copy01Icon} size={11} />
                        </button>
                      )}
                    </dd>
                  </div>

                  {selectedOrder.coupon_code && selectedOrder.coupon_code.trim() !== '' && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[#6E6E73]">Coupon</dt>
                      <dd className="font-mono text-[12px] font-medium text-[#1D1D1F]">
                        {selectedOrder.coupon_code}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#E5E5EA] bg-[#F5F5F7] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleCopyOrderSummary(selectedOrder)}
                className="ui-btn-secondary"
              >
                <HugeiconsIcon icon={Copy01Icon} size={13} className="text-[#6E6E73]" />
                <span>Copy summary</span>
              </button>
              {selectedOrder.product_id && (
                <Link
                  href={`/dashboard/products/edit/${selectedOrder.product_id}`}
                  className="ui-btn-primary"
                >
                  <HugeiconsIcon icon={PackageIcon} size={13} />
                  <span>View product</span>
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
