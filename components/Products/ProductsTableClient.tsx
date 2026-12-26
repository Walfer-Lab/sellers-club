'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Delete02Icon,
  File02Icon,
  FileEditIcon,
  FilterHorizontalIcon,
  Loading03Icon,
  MoreHorizontalIcon,
  PlusSignIcon,
  Search01Icon,
  Share05Icon,
  Sorting01Icon,
  ViewIcon,
} from '@hugeicons/core-free-icons'
import { deleteSellerProduct, toggleProductLive } from '@/app/actions/Products'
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
  created_at: string
}

interface ProductsTableClientProps {
  products: SellerProductRow[]
  totalCount: number
  currentPage: number
  perPage: number
  initialQuery: string
  initialStatus: 'all' | 'live' | 'draft'
  initialSort: 'newest' | 'name_asc' | 'price_asc' | 'price_desc'
}

const STATUS_LABELS: Record<'all' | 'live' | 'draft', string> = {
  all: 'Show All Products',
  live: 'Published Only',
  draft: 'Hidden Only',
}

const SORT_LABELS: Record<'newest' | 'name_asc' | 'price_asc' | 'price_desc', string> = {
  newest: 'Sort by newest',
  name_asc: 'Sort by name A-Z',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
}

export default function ProductsTableClient({
  products,
  totalCount,
  currentPage,
  perPage,
  initialQuery,
  initialStatus,
  initialSort,
}: ProductsTableClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [searchValue, setSearchValue] = useState(initialQuery)
  const [prevQuery, setPrevQuery] = useState(initialQuery)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [statusMenuOpen, setStatusMenuOpen] = useState(false)
  const [sortMenuOpen, setSortMenuOpen] = useState(false)
  const [perPageMenuOpen, setPerPageMenuOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<SellerProductRow | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [isNavigating, startTransition] = useTransition()

  const toolbarRef = useRef<HTMLDivElement>(null)
  const paginationRef = useRef<HTMLDivElement>(null)

  if (initialQuery !== prevQuery) {
    setPrevQuery(initialQuery)
    setSearchValue(initialQuery)
  }

  useEffect(() => {
    if (searchValue === initialQuery) return
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (searchValue.trim()) {
        params.set('q', searchValue.trim())
      } else {
        params.delete('q')
      }
      params.delete('page')
      const qs = params.toString()
      startTransition(() => {
        router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
      })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchValue, initialQuery, pathname, router, searchParams])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (toolbarRef.current && !toolbarRef.current.contains(target)) {
        setStatusMenuOpen(false)
        setSortMenuOpen(false)
      }
      if (paginationRef.current && !paginationRef.current.contains(target)) {
        setPerPageMenuOpen(false)
      }
      if (!(target as HTMLElement)?.closest?.('[data-row-menu]')) {
        setOpenMenuId(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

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
  const allVisibleSelected =
    products.length > 0 && products.every((p) => selectedIds.includes(p.id))

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds([])
    } else {
      setSelectedIds(products.map((p) => p.id))
    }
  }

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleToggleLive = async (product: SellerProductRow) => {
    setBusyId(product.id)
    setOpenMenuId(null)
    const nextLive = !product.is_live
    const res = await toggleProductLive(product.id, nextLive)
    if (!res?.error) {
      trackSellerProductPublished({
        productId: product.id,
        isLive: nextLive,
        category: product.category,
      })
    }
    setBusyId(null)
    router.refresh()
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    await deleteSellerProduct(deleteTarget.id)
    setBusyId(null)
    setDeleteTarget(null)
    router.refresh()
  }

  const pageNumbers = (() => {
    const pages: number[] = []
    const start = Math.max(1, currentPage - 2)
    const end = Math.min(totalPages, start + 4)
    for (let i = Math.max(1, end - 4); i <= end; i += 1) {
      pages.push(i)
    }
    return pages
  })()

  return (
    <div className="px-4 sm:px-7 py-6 flex flex-col gap-5 font-general min-h-[calc(100vh-2rem)]">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-cabinet text-2xl sm:text-[26px] font-bold tracking-tight text-neutral-950">
          Products
        </h1>
        <Link
          href="/dashboard/products/new"
          onClick={() =>
            trackSellerButtonClick({
              label: 'add_product_cta',
              location: 'seller_products_header',
            })
          }
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-neutral-950 text-white text-xs sm:text-[13px] font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
        >
          <HugeiconsIcon icon={PlusSignIcon} size={15} strokeWidth={2.2} />
          <span>Add Product</span>
        </Link>
      </div>

      {/* Filter & Search Toolbar */}
      <div
        ref={toolbarRef}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="relative flex-1 max-w-md">
          <HugeiconsIcon
            icon={isNavigating ? Loading03Icon : Search01Icon}
            size={16}
            className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none ${
              isNavigating ? 'animate-spin text-neutral-700' : ''
            }`}
          />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search products"
            aria-label="Search products"
            className="w-full pl-9 pr-4 py-2 rounded-full border border-gray-200 bg-white text-[13px] font-medium text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-neutral-400 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Status Filter Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSortMenuOpen(false)
                setStatusMenuOpen((o) => !o)
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-gray-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <HugeiconsIcon icon={FilterHorizontalIcon} size={14} />
              <span>{STATUS_LABELS[initialStatus]}</span>
            </button>

            {statusMenuOpen && (
              <div className="absolute right-0 top-11 w-44 rounded-2xl bg-white border border-gray-200 shadow-lg p-1.5 z-30 flex flex-col gap-0.5">
                {(['all', 'live', 'draft'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => {
                      setStatusMenuOpen(false)
                      updateParams({
                        status: statusKey === 'all' ? null : statusKey,
                        page: null,
                      })
                    }}
                    className={`text-left px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      initialStatus === statusKey
                        ? 'bg-neutral-100 text-neutral-950 font-semibold'
                        : 'text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    {STATUS_LABELS[statusKey]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sort Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setStatusMenuOpen(false)
                setSortMenuOpen((o) => !o)
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-gray-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <HugeiconsIcon icon={Sorting01Icon} size={14} />
              <span>{SORT_LABELS[initialSort]}</span>
            </button>

            {sortMenuOpen && (
              <div className="absolute right-0 top-11 w-48 rounded-2xl bg-white border border-gray-200 shadow-lg p-1.5 z-30 flex flex-col gap-0.5">
                {(['newest', 'name_asc', 'price_asc', 'price_desc'] as const).map(
                  (sortKey) => (
                    <button
                      key={sortKey}
                      type="button"
                      onClick={() => {
                        setSortMenuOpen(false)
                        updateParams({
                          sort: sortKey === 'newest' ? null : sortKey,
                          page: null,
                        })
                      }}
                      className={`text-left px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                        initialSort === sortKey
                          ? 'bg-neutral-100 text-neutral-950 font-semibold'
                          : 'text-neutral-600 hover:bg-neutral-50'
                      }`}
                    >
                      {SORT_LABELS[sortKey]}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Products Table Card or Monochrome B&W Empty State */}
      {products.length === 0 ? (
        <div className="flex-1 rounded-2xl border border-gray-200/80 bg-[#FAFAFA] py-16 px-4 flex flex-col items-center justify-center text-center gap-4">
          <Image
            src="/illustrations/empty-products.svg"
            alt="No products yet"
            width={200}
            height={140}
            className="w-44 h-auto"
          />
          <div>
            <h2 className="font-cabinet text-lg font-bold tracking-tight text-neutral-950">
              {initialQuery || initialStatus !== 'all'
                ? 'No matching products'
                : 'No products uploaded yet'}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-neutral-500 mt-1 max-w-xs mx-auto">
              {initialQuery || initialStatus !== 'all'
                ? 'Try clearing your search term or status filter.'
                : 'Upload your first .zip bundle (under 50 MB) to start selling on Metricmart.'}
            </p>
          </div>
          {initialQuery || initialStatus !== 'all' ? (
            <button
              type="button"
              onClick={() => updateParams({ q: null, status: null, page: null })}
              className="px-4 py-2 rounded-full border border-gray-300 bg-white text-xs font-semibold text-neutral-900 hover:bg-neutral-50 cursor-pointer"
            >
              Reset filters
            </button>
          ) : (
            <Link
              href="/dashboard/products/new"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
            >
              <HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2.2} />
              <span>Add Product</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200/80 bg-white overflow-visible">
          <div className="overflow-x-auto sm:overflow-visible scrollbar-none">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-gray-200/80 text-[12px] font-semibold text-neutral-500">
                  <th className="w-11 py-3.5 pl-4 pr-2 rounded-tl-2xl">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      aria-label="Select all visible products"
                      className="w-4 h-4 rounded border-gray-300 accent-neutral-950 cursor-pointer"
                    />
                  </th>
                  <th className="py-3.5 px-3">Product</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3">Price</th>
                  <th className="py-3.5 px-3">File &amp; Views</th>
                  <th className="w-14 py-3.5 pr-4 pl-2 text-right rounded-tr-2xl" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {products.map((product, rowIdx) => {
                  const thumb =
                    Array.isArray(product.image_urls) && product.image_urls.length > 0
                      ? product.image_urls[0]
                      : null
                  const isZipLinked = Boolean(
                    product.asset_url &&
                      product.asset_url.startsWith('storage://product-assets/')
                  )
                  const openUpward = products.length > 2 && rowIdx >= products.length - 2

                  return (
                    <tr
                      key={product.id}
                      className={`hover:bg-neutral-50/80 transition-colors ${
                        busyId === product.id ? 'opacity-50 pointer-events-none' : ''
                      }`}
                    >
                      <td className="py-3.5 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(product.id)}
                          onChange={() => toggleOne(product.id)}
                          aria-label={`Select ${product.title}`}
                          className="w-4 h-4 rounded border-gray-300 accent-neutral-950 cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-3">
                        <Link
                          href={`/dashboard/products/edit/${product.id}`}
                          className="flex items-center gap-3 group min-w-0"
                        >
                          <div className="w-10 h-10 rounded-xl bg-neutral-100 border border-gray-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <Image
                                src={thumb}
                                alt={product.title}
                                width={40}
                                height={40}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <HugeiconsIcon
                                icon={File02Icon}
                                size={17}
                                className="text-neutral-400"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-neutral-900 group-hover:underline truncate max-w-[240px]">
                              {product.title}
                            </p>
                            {product.category && (
                              <p className="text-[11px] font-medium text-neutral-400 truncate">
                                {product.category}
                              </p>
                            )}
                          </div>
                        </Link>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            product.is_live
                              ? 'bg-[#ECFDF3] text-[#15803D]'
                              : 'bg-neutral-100 text-neutral-600'
                          }`}
                        >
                          {product.is_live ? 'Published' : 'Hidden'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="text-[13px] font-semibold text-neutral-900">
                          ₹{Number(product.price).toLocaleString('en-IN')}
                        </span>
                        {product.discount > 0 && (
                          <span className="ml-1.5 text-[11px] font-medium text-neutral-400">
                            -{product.discount}%
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-[12px] font-medium text-neutral-600">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] ${
                              isZipLinked
                                ? 'bg-white border-gray-200 text-neutral-800'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            {isZipLinked ? 'ZIP stored' : 'Needs ZIP'}
                          </span>
                          <span className="text-neutral-300">·</span>
                          <span className="inline-flex items-center gap-1 text-neutral-500">
                            <HugeiconsIcon icon={ViewIcon} size={13} />
                            {Number(product.views || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 pl-2 text-right relative" data-row-menu>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId((prev) =>
                              prev === product.id ? null : product.id
                            )
                          }
                          aria-label={`Actions for ${product.title}`}
                          className="w-8 h-8 rounded-full border border-gray-200 bg-white hover:bg-neutral-100 inline-flex items-center justify-center text-neutral-600 cursor-pointer transition-colors"
                        >
                          <HugeiconsIcon
                            icon={busyId === product.id ? Loading03Icon : MoreHorizontalIcon}
                            size={16}
                            className={busyId === product.id ? 'animate-spin' : ''}
                          />
                        </button>

                        {openMenuId === product.id && (
                          <div
                            className={`absolute right-4 w-44 rounded-2xl bg-white border border-gray-200 shadow-xl p-1.5 z-40 flex flex-col gap-0.5 text-left text-xs font-medium ${
                              openUpward ? 'bottom-12' : 'top-12'
                            }`}
                          >
                            <Link
                              href={`/dashboard/products/edit/${product.id}`}
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2 px-3 py-2 rounded-xl text-neutral-700 hover:bg-neutral-100"
                            >
                              <HugeiconsIcon icon={FileEditIcon} size={15} />
                              <span>Edit Product</span>
                            </Link>
                            <a
                              href={`https://metricmart.in/a/${product.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setOpenMenuId(null)}
                              className="flex items-center gap-2 px-3 py-2 rounded-xl text-neutral-700 hover:bg-neutral-100"
                            >
                              <HugeiconsIcon icon={Share05Icon} size={15} />
                              <span>View on Store</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleToggleLive(product)}
                              className="flex items-center gap-2 px-3 py-2 rounded-xl text-neutral-700 hover:bg-neutral-100 cursor-pointer text-left"
                            >
                              <HugeiconsIcon icon={ViewIcon} size={15} />
                              <span>
                                {product.is_live ? 'Hide Product' : 'Publish Product'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                setDeleteTarget(product)
                              }}
                              className="flex items-center gap-2 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 cursor-pointer text-left"
                            >
                              <HugeiconsIcon icon={Delete02Icon} size={15} />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Footer (Matching Reference UI) */}
      {totalCount > 0 && (
        <div
          ref={paginationRef}
          className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-neutral-500"
        >
          <span>
            Page {currentPage} of {totalPages}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => updateParams({ page: String(currentPage - 1) })}
              aria-label="Previous page"
              className="w-8 h-8 rounded-full border border-gray-200 bg-white hover:bg-neutral-100 disabled:opacity-40 inline-flex items-center justify-center text-neutral-700 cursor-pointer disabled:cursor-default"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
            </button>

            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() =>
                  updateParams({ page: num === 1 ? null : String(num) })
                }
                className={`w-8 h-8 rounded-full text-xs font-semibold inline-flex items-center justify-center cursor-pointer transition-colors ${
                  num === currentPage
                    ? 'bg-neutral-950 text-white'
                    : 'border border-gray-200 bg-white text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => updateParams({ page: String(currentPage + 1) })}
              aria-label="Next page"
              className="w-8 h-8 rounded-full border border-gray-200 bg-white hover:bg-neutral-100 disabled:opacity-40 inline-flex items-center justify-center text-neutral-700 cursor-pointer disabled:cursor-default"
            >
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setPerPageMenuOpen((o) => !o)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 cursor-pointer"
            >
              <span>{perPage} Data per row</span>
              <HugeiconsIcon icon={ArrowDown01Icon} size={13} />
            </button>

            {perPageMenuOpen && (
              <div className="absolute right-0 bottom-10 w-36 rounded-2xl bg-white border border-gray-200 shadow-lg p-1.5 z-30 flex flex-col gap-0.5">
                {[6, 10, 20].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setPerPageMenuOpen(false)
                      updateParams({ perPage: String(size), page: null })
                    }}
                    className={`text-left px-3 py-1.5 rounded-xl text-xs cursor-pointer ${
                      perPage === size
                        ? 'bg-neutral-100 font-semibold text-neutral-950'
                        : 'text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    {size} per page
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-gray-200 p-5 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-cabinet text-lg font-bold text-neutral-950">
                Delete product?
              </h3>
              <p className="text-xs font-medium text-neutral-500 mt-1">
                &ldquo;{deleteTarget.title}&rdquo; will be removed from your catalog.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-full border border-gray-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {busyId === deleteTarget.id && (
                  <HugeiconsIcon icon={Loading03Icon} size={13} className="animate-spin" />
                )}
                <span>{busyId === deleteTarget.id ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
