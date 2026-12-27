'use client'

import { useEffect, useState, useTransition } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Copy01Icon,
  Delete02Icon,
  File02Icon,
  LinkSquare02Icon,
  Loading03Icon,
  PencilEdit02Icon,
  PlusSignIcon,
  Search01Icon,
} from '@hugeicons/core-free-icons'
import { deleteSellerProduct, toggleProductLive } from '@/app/actions/Products'
import MacModal from '@/components/UI/MacModal'
import Select, { type SelectOption } from '@/components/UI/Select'
import { useToast } from '@/components/UI/MacUIProvider'
import { formatInr } from '@/lib/dashboard/analyticsData'
import { getProductUrl } from '@/lib/seller/username'
import {
  trackSellerButtonClick,
  trackSellerProductPublished,
} from '@/lib/analytics'

export interface SellerProductRow {
  id: string
  title: string
  category: string | null
  price: number
  discount: number
  is_live: boolean
  image_urls: string[] | null
  asset_url: string | null
  views: number
  sales_count: number
  revenue: number
  created_at: string
}

type SortKey = 'newest' | 'name_asc' | 'price_asc' | 'price_desc'

interface ProductsTableClientProps {
  products: SellerProductRow[]
  totalCount: number
  currentPage: number
  perPage: number
  initialQuery: string
  initialStatus: 'all' | 'live' | 'draft'
  initialSort: SortKey
  statusCounts: {
    all: number
    live: number
    draft: number
  }
}

const TABS: Array<{ key: 'all' | 'live' | 'draft'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'draft', label: 'Draft' },
]

const SORT_OPTIONS: SelectOption<SortKey>[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
]

export default function ProductsTableClient({
  products,
  totalCount,
  currentPage,
  perPage,
  initialQuery,
  initialStatus,
  initialSort,
  statusCounts,
}: ProductsTableClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const toast = useToast()

  const [searchValue, setSearchValue] = useState(initialQuery)
  const [prevQuery, setPrevQuery] = useState(initialQuery)
  const [deleteTarget, setDeleteTarget] = useState<SellerProductRow | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [isNavigating, startTransition] = useTransition()

  if (initialQuery !== prevQuery) {
    setPrevQuery(initialQuery)
    setSearchValue(initialQuery)
  }

  useEffect(() => {
    if (searchValue === initialQuery) return
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (searchValue.trim()) params.set('q', searchValue.trim())
      else params.delete('q')
      params.delete('page')
      const qs = params.toString()
      startTransition(() => {
        router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
      })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchValue, initialQuery, pathname, router, searchParams])

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null || v === '') params.delete(k)
      else params.set(k, v)
    })
    const qs = params.toString()
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    })
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / perPage))

  const handleToggleLive = async (product: SellerProductRow) => {
    setBusyId(product.id)
    const nextLive = !product.is_live
    const res = await toggleProductLive(product.id, nextLive)
    if (res?.error) {
      toast.error(res.error)
    } else {
      trackSellerProductPublished({
        productId: product.id,
        isLive: nextLive,
        category: product.category,
      })
      toast.success(nextLive ? 'Product is now live.' : 'Moved to draft.')
    }
    setBusyId(null)
    router.refresh()
  }

  const handleCopyCheckoutLink = async (productId: string) => {
    const url = getProductUrl(productId)
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Product link copied.')
    } catch {
      toast.error('Unable to copy link.')
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    const res = await deleteSellerProduct(deleteTarget.id)
    setBusyId(null)
    if (res?.error) {
      toast.error(res.error)
      return
    }
    toast.success('Product deleted.')
    setDeleteTarget(null)
    router.refresh()
  }

  return (
    <div className="space-y-6 w-full min-w-0">
      <header className="flex items-start justify-between gap-3 sm:items-center">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Products
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Manage catalog listings, pricing, and checkout links
          </p>
        </div>

        <Link
          href="/dashboard/products/new"
          onClick={() =>
            trackSellerButtonClick({
              label: 'add_product_cta',
              location: 'seller_products_header',
            })
          }
          className="ui-btn-primary shrink-0 whitespace-nowrap"
        >
          <HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2.1} className="shrink-0" />
          <span>New Product</span>
        </Link>
      </header>

      {/* Status Tabs + Search & Sort */}
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-3 w-full sm:w-fit sm:inline-flex items-center p-0.5 rounded-[10px] bg-[#F2F2F7] shrink-0">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                updateParams({
                  status: tab.key === 'all' ? null : tab.key,
                  page: null,
                })
              }
              className={`flex items-center justify-center px-2.5 h-7 rounded-[8px] text-[12.5px] font-medium border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 cursor-pointer transition-colors whitespace-nowrap ${
                initialStatus === tab.key
                  ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {tab.label}{' '}
              <span className="text-[11px] text-[#86868B] tabular-nums ml-0.5">
                {statusCounts[tab.key]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:flex-none md:w-64 min-w-0">
            <HugeiconsIcon
              icon={isNavigating ? Loading03Icon : Search01Icon}
              size={14}
              className={`absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none ${
                isNavigating ? 'animate-spin' : ''
              }`}
            />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="ui-input h-8 w-full pl-8 pr-3 text-[13px]"
            />
          </div>

          <Select<SortKey>
            ariaLabel="Sort products"
            value={initialSort}
            onChange={(nextSort) =>
              updateParams({
                sort: nextSort === 'newest' ? null : nextSort,
                page: null,
              })
            }
            options={SORT_OPTIONS}
            size="sm"
            align="right"
            className="w-32 sm:w-36 shrink-0"
          />
        </div>
      </div>

      {/* Product Table / Mobile Cards */}
      {products.length === 0 ? (
        <div className="ui-card px-5 py-14 text-center space-y-1">
          <p className="text-[13.5px] font-medium text-[#1D1D1F]">
            {initialQuery || initialStatus !== 'all' ? 'No matching products' : 'No products yet'}
          </p>
          <p className="text-[12.5px] text-[#6E6E73] max-w-sm mx-auto">
            {initialQuery || initialStatus !== 'all'
              ? 'Try another search term or switch tabs.'
              : 'Upload your first .zip product file to start selling.'}
          </p>
        </div>
      ) : (
        <div className="ui-card overflow-hidden">
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[11.5px] font-medium text-[#6E6E73]">
                  <th className="px-4 py-2">Product</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Sales</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Visibility</th>
                  <th className="px-4 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5EA] text-[13px] leading-snug">
                {products.map((product) => {
                  const thumb =
                    Array.isArray(product.image_urls) && product.image_urls.length > 0
                      ? product.image_urls[0]
                      : null

                  return (
                    <tr
                      key={product.id}
                      className={`hover:bg-[#FAFAFC] transition-colors ${
                        busyId === product.id ? 'opacity-50 pointer-events-none' : ''
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/dashboard/products/edit/${product.id}`}
                          className="flex items-center gap-3 group min-w-0"
                        >
                          <div className="w-9 h-9 rounded-[10px] bg-[#F5F5F7] overflow-hidden shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <Image
                                src={thumb}
                                alt={product.title}
                                width={36}
                                height={36}
                                unoptimized
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <HugeiconsIcon icon={File02Icon} size={15} className="text-[#6E6E73]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#1D1D1F] group-hover:text-[#0071E3] truncate max-w-[260px]">
                              {product.title}
                            </p>
                            <p className="text-[11.5px] text-[#6E6E73] truncate">
                              {product.category || 'Digital Product'}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#1D1D1F] tabular-nums whitespace-nowrap">
                        {formatInr(product.price, 2)}
                      </td>
                      <td className="px-3 py-2.5 text-[#1D1D1F] tabular-nums whitespace-nowrap">
                        {product.sales_count.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#1D1D1F] tabular-nums whitespace-nowrap">
                        {formatInr(product.revenue, 2)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={product.is_live}
                            aria-label={`Toggle ${product.title} visibility`}
                            onClick={() => handleToggleLive(product)}
                            className={`relative inline-flex h-4.5 w-8 items-center rounded-full border-0 transition-colors cursor-pointer shrink-0 ${
                              product.is_live ? 'bg-[#0071E3]' : 'bg-[#D2D2D7]'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                                product.is_live ? 'translate-x-[16px]' : 'translate-x-[2px]'
                              }`}
                            />
                          </button>
                          <span className="text-[12px] font-medium text-[#515154]">
                            {product.is_live ? 'Live' : 'Draft'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleCopyCheckoutLink(product.id)}
                            title="Copy buying link"
                            aria-label={`Copy buying link for ${product.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[#6E6E73] hover:bg-[#F2F2F7] hover:text-[#1D1D1F] border-0 transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon icon={Copy01Icon} size={14} strokeWidth={1.75} />
                          </button>
                          <Link
                            href={`/dashboard/products/edit/${product.id}`}
                            title="Edit product"
                            aria-label={`Edit ${product.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[#6E6E73] hover:bg-[#F2F2F7] hover:text-[#1D1D1F] transition-colors"
                          >
                            <HugeiconsIcon icon={PencilEdit02Icon} size={14} strokeWidth={1.75} />
                          </Link>
                          <a
                            href={getProductUrl(product.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open product page"
                            aria-label={`Preview ${product.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[#6E6E73] hover:bg-[#F2F2F7] hover:text-[#1D1D1F] transition-colors"
                          >
                            <HugeiconsIcon icon={LinkSquare02Icon} size={14} strokeWidth={1.75} />
                          </a>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            title="Delete product"
                            aria-label={`Delete ${product.title}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[#6E6E73] hover:bg-[#F2F2F7] hover:text-[#D70015] border-0 transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile / Tablet Stacked Cards */}
          <div className="lg:hidden divide-y divide-[#E5E5EA]">
            {products.map((product) => {
              const thumb =
                Array.isArray(product.image_urls) && product.image_urls.length > 0
                  ? product.image_urls[0]
                  : null

              return (
                <div
                  key={product.id}
                  className={`p-3.5 space-y-3 ${
                    busyId === product.id ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-[8px] bg-[#F5F5F7] overflow-hidden shrink-0 flex items-center justify-center">
                      {thumb ? (
                        <Image
                          src={thumb}
                          alt={product.title}
                          width={40}
                          height={40}
                          unoptimized
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HugeiconsIcon icon={File02Icon} size={16} className="text-[#6E6E73]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[13px] font-medium text-[#1D1D1F] truncate min-w-0">
                          {product.title}
                        </p>
                        <span className="text-[13px] font-semibold text-[#1D1D1F] tabular-nums shrink-0">
                          {formatInr(product.price, 2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[12px] text-[#6E6E73]">
                        <span className="truncate">
                          {product.sales_count} {product.sales_count === 1 ? 'sale' : 'sales'} · {formatInr(product.revenue, 2)} total
                        </span>
                        <span className="inline-flex items-center gap-1.5 shrink-0">
                          <span className="text-[11.5px] font-medium text-[#515154]">
                            {product.is_live ? 'Live' : 'Draft'}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={product.is_live}
                            aria-label={`Toggle ${product.title}`}
                            onClick={() => handleToggleLive(product)}
                            className={`relative inline-flex h-4.5 w-8 items-center rounded-full border-0 transition-colors cursor-pointer ${
                              product.is_live ? 'bg-[#0071E3]' : 'bg-[#D2D2D7]'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                                product.is_live ? 'translate-x-[16px]' : 'translate-x-[2px]'
                              }`}
                            />
                          </button>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCheckoutLink(product.id)}
                      className="ui-btn-secondary flex-1"
                    >
                      <HugeiconsIcon icon={Copy01Icon} size={13} className="text-[#6E6E73]" />
                      <span>Copy link</span>
                    </button>
                    <Link
                      href={`/dashboard/products/edit/${product.id}`}
                      className="ui-btn-secondary flex-1"
                    >
                      <HugeiconsIcon icon={PencilEdit02Icon} size={13} className="text-[#6E6E73]" />
                      <span>Edit</span>
                    </Link>
                    <a
                      href={getProductUrl(product.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ui-btn-secondary px-2.5"
                      aria-label={`Open ${product.title}`}
                    >
                      <HugeiconsIcon icon={LinkSquare02Icon} size={13} className="text-[#6E6E73]" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      className="ui-btn-danger px-2.5"
                      aria-label={`Delete ${product.title}`}
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={13} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[12.5px] text-[#6E6E73]">
          <span className="tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => updateParams({ page: String(currentPage - 1) })}
              className="ui-btn-secondary"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={13} />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => updateParams({ page: String(currentPage + 1) })}
              className="ui-btn-secondary"
            >
              <span>Next</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
            </button>
          </div>
        </div>
      )}

      <MacModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        modalId="delete-product-confirm"
        title="Delete product?"
        subtitle={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed from your store.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setDeleteTarget(null)} className="ui-btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(deleteTarget && busyId === deleteTarget.id)}
              onClick={handleConfirmDelete}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-[10px] bg-[#D70015] text-white text-[13px] font-medium border-0 outline-none hover:bg-[#B80012] disabled:bg-[#F2F2F7] disabled:text-[#AEAEB2] cursor-pointer"
            >
              <HugeiconsIcon icon={Delete02Icon} size={13} />
              <span>Delete</span>
            </button>
          </>
        }
      >
        <p className="text-[13px] text-[#6E6E73]">
          Past customer orders for this product will stay in your order history.
        </p>
      </MacModal>
    </div>
  )
}
