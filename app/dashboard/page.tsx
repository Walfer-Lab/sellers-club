import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Analytics01Icon,
  ArrowRight01Icon,
  BankIcon,
  FlashIcon,
  MoneyBag02Icon,
  MoneyReceive01Icon,
  PackageIcon,
  PlusSignIcon,
  ShoppingCart02Icon,
  ViewIcon,
} from '@hugeicons/core-free-icons'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Dashboard | Sellers Club',
  description:
    'Your Sellers Club seller dashboard — overview of products, earnings, and wallet.',
}

export const dynamic = 'force-dynamic'

const fmtCurrency = (n: number) =>
  n >= 1_000_000
    ? `₹${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
      ? `₹${(n / 1_000).toFixed(1)}K`
      : `₹${n}`

const fmtNum = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(1)}K`
      : `${n}`

function HeroStat({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon: typeof MoneyBag02Icon
}) {
  return (
    <div className="flex flex-col gap-3 p-5 rounded-2xl border bg-[#FAFAFA] border-gray-200/80 text-neutral-950">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-general font-semibold uppercase tracking-wider text-neutral-500">
          {label}
        </p>
        <HugeiconsIcon
          icon={icon}
          size={18}
          strokeWidth={1.7}
          className="text-neutral-500"
        />
      </div>
      <p className="font-cabinet text-2xl sm:text-3xl font-bold tracking-tight">
        {value}
      </p>
    </div>
  )
}

export default async function DashboardPage() {
  const { supabase, user, profile } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  // Run all independent reads concurrently
  const [
    metricsRes,
    walletRes,
    recentProductsRes,
    liveCountRes,
    recentWithdrawalsRes,
  ] = await Promise.all([
    supabase
      .from('seller_metrics')
      .select('total_views, total_products, total_sales_count, earnings_last_30_days')
      .eq('seller_id', user.id)
      .maybeSingle(),
    supabase
      .from('wallets')
      .select('available_to_withdraw, total_withdrawn')
      .eq('seller_id', user.id)
      .maybeSingle(),
    supabase
      .from('products')
      .select('id, title, price, is_live, image_urls, created_at')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', user.id)
      .eq('is_live', true),
    supabase
      .from('withdrawal_requests')
      .select('id, amount, status, created_at')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false })
      .limit(3),
  ])

  const metrics = metricsRes.data
  const wallet = walletRes.data
  const recentProducts = recentProductsRes.data ?? []
  const liveCount = liveCountRes.count ?? 0
  const recentWithdrawals = recentWithdrawalsRes.data ?? []

  const balance = Number(wallet?.available_to_withdraw ?? 0)
  const totalWithdrawn = Number(wallet?.total_withdrawn ?? 0)

  const STATUS_COLOR: Record<string, string> = {
    completed: 'text-emerald-600',
    pending: 'text-amber-600',
    processing: 'text-neutral-700',
    rejected: 'text-red-500',
  }

  return (
    <main className="px-4 sm:px-7 py-6 space-y-6 font-general">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-cabinet text-2xl sm:text-[26px] font-bold tracking-tight text-neutral-950">
            {profile?.full_name ? `Welcome back, ${profile.full_name}` : 'Dashboard'}
          </h1>
          <p className="text-xs sm:text-sm font-medium text-neutral-500 mt-0.5">
            Overview of your products, views, and payouts.
          </p>
        </div>

        <Link
          href="/dashboard/products/new"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-neutral-950 text-white text-xs sm:text-[13px] font-semibold hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
        >
          <HugeiconsIcon icon={PlusSignIcon} size={15} strokeWidth={2.2} />
          <span>Add Product</span>
        </Link>
      </div>

      {/* Hero Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <HeroStat
          label="Last 30 days"
          value={fmtCurrency(Number(metrics?.earnings_last_30_days ?? 0))}
          icon={MoneyBag02Icon}
        />
        <HeroStat
          label="Total Sales"
          value={fmtNum(Number(metrics?.total_sales_count ?? 0))}
          icon={ShoppingCart02Icon}
        />
        <HeroStat
          label="Total Views"
          value={fmtNum(Number(metrics?.total_views ?? 0))}
          icon={ViewIcon}
        />
        <HeroStat
          label="Wallet Balance"
          value={fmtCurrency(balance)}
          icon={BankIcon}
        />
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Products */}
        <div className="lg:col-span-2 rounded-2xl border border-gray-200/80 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-cabinet text-base font-bold tracking-tight text-neutral-950">
              Recent Products
            </h2>
            <Link
              href="/dashboard/products"
              className="text-xs font-semibold text-neutral-500 hover:text-neutral-950 transition-colors inline-flex items-center gap-1"
            >
              <span>View all</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
            </Link>
          </div>

          {recentProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 gap-3 text-center">
              <Image
                src="/illustrations/empty-products.svg"
                alt="No products yet"
                width={180}
                height={128}
                className="w-40 h-auto"
              />
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  No products yet
                </p>
                <p className="text-xs text-neutral-500 font-medium mt-0.5">
                  Upload a .zip bundle under 50 MB to publish your first product.
                </p>
              </div>
              <Link
                href="/dashboard/products/new"
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold bg-neutral-950 text-white px-4 py-2 rounded-full hover:bg-neutral-800 transition-colors"
              >
                <HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2.2} />
                <span>Add Product</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {recentProducts.map((product) => {
                const thumb =
                  Array.isArray(product.image_urls) && product.image_urls.length > 0
                    ? product.image_urls[0]
                    : null

                return (
                  <Link
                    key={product.id}
                    href={`/dashboard/products/edit/${product.id}`}
                    className="flex items-center gap-3 py-3 hover:bg-neutral-50/80 rounded-xl px-2 -mx-2 transition-colors group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-neutral-100 border border-gray-200/80 shrink-0 overflow-hidden flex items-center justify-center">
                      {thumb ? (
                        <Image
                          src={thumb}
                          alt={product.title || 'Product'}
                          width={40}
                          height={40}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HugeiconsIcon
                          icon={PackageIcon}
                          size={17}
                          className="text-neutral-400"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-neutral-900 truncate">
                        {product.title}
                      </p>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 mt-0.5 rounded-full text-[10px] font-semibold ${
                          product.is_live
                            ? 'bg-[#ECFDF3] text-[#15803D]'
                            : 'bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {product.is_live ? 'Published' : 'Hidden'}
                      </span>
                    </div>

                    <p className="text-[13px] font-semibold text-neutral-900 shrink-0">
                      ₹{Number(product.price).toLocaleString('en-IN')}
                    </p>

                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      size={15}
                      className="text-neutral-300 group-hover:text-neutral-700 transition-colors shrink-0"
                    />
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* Wallet & Quick Actions */}
        <div className="flex flex-col gap-4">
          <div className="bg-[#FAFAFA] border border-gray-200/80 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  Wallet
                </p>
                <p className="text-xs text-neutral-400 font-medium mt-2">
                  Available
                </p>
                <p className="font-cabinet text-3xl font-bold tracking-tight text-neutral-950 mt-0.5">
                  {fmtCurrency(balance)}
                </p>
              </div>
              <div className="w-20 h-16 rounded-xl bg-white border border-gray-200/70 flex items-center justify-center p-1.5 shrink-0">
                <Image
                  src="/illustrations/withdraw-funds.svg"
                  alt="Wallet payout illustration"
                  width={160}
                  height={120}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-gray-200/80 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-neutral-500 font-medium">
                  Total withdrawn
                </p>
                <p className="text-sm font-semibold text-neutral-900">
                  {fmtCurrency(totalWithdrawn)}
                </p>
              </div>
              <Link
                href="/dashboard/payments"
                className="inline-flex items-center gap-1.5 text-xs font-semibold bg-neutral-950 text-white hover:bg-neutral-800 px-4 py-2 rounded-full transition-colors"
              >
                <HugeiconsIcon icon={MoneyReceive01Icon} size={14} />
                <span>Withdraw</span>
              </Link>
            </div>

            {recentWithdrawals.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-gray-200/80">
                {recentWithdrawals.map((w) => (
                  <div key={w.id} className="flex items-center justify-between">
                    <p className="text-xs text-neutral-500 font-medium">
                      {new Date(w.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </p>
                    <p className="text-xs font-semibold text-neutral-900">
                      ₹{Number(w.amount).toLocaleString('en-IN')}
                    </p>
                    <span
                      className={`text-[11px] font-semibold capitalize ${
                        STATUS_COLOR[w.status] ?? 'text-neutral-500'
                      }`}
                    >
                      {w.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { href: '/dashboard/products', icon: PackageIcon, label: 'Products' },
              {
                href: '/dashboard/analytics',
                icon: Analytics01Icon,
                label: 'Analytics',
              },
              {
                href: '/dashboard/payments',
                icon: MoneyBag02Icon,
                label: 'Finances',
              },
              {
                href: '/dashboard/products/new',
                icon: PlusSignIcon,
                label: 'Add Product',
              },
            ].map(({ href, icon, label }) => (
              <Link
                key={label}
                href={href}
                className="flex flex-col items-center justify-center gap-2 py-4 rounded-2xl border border-gray-200/80 bg-[#FAFAFA] hover:bg-neutral-100 transition-colors text-center"
              >
                <HugeiconsIcon
                  icon={icon}
                  size={19}
                  strokeWidth={1.7}
                  className="text-neutral-800"
                />
                <span className="text-xs font-semibold text-neutral-800">
                  {label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {[
          {
            label: 'Total Products',
            value: fmtNum(Number(metrics?.total_products ?? 0)),
            icon: PackageIcon,
          },
          {
            label: 'Published Products',
            value: fmtNum(liveCount),
            icon: FlashIcon,
          },
          {
            label: 'Total Views',
            value: fmtNum(Number(metrics?.total_views ?? 0)),
            icon: ViewIcon,
          },
        ].map(({ label, value, icon }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-2xl border border-gray-200/80 bg-[#FAFAFA] p-4"
          >
            <div className="w-10 h-10 rounded-xl bg-white border border-gray-200/80 flex items-center justify-center shrink-0">
              <HugeiconsIcon
                icon={icon}
                size={18}
                strokeWidth={1.7}
                className="text-neutral-800"
              />
            </div>
            <div>
              <p className="text-xs text-neutral-500 font-medium">{label}</p>
              <p className="font-cabinet text-lg font-bold text-neutral-950">
                {value}
              </p>
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}
