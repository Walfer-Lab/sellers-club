import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import ProductsTableClient, {
  type SellerProductRow,
} from '@/components/Products/ProductsTableClient'
import { isPaidSaleStatus } from '@/lib/dashboard/analyticsData'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Products | MetricMart Sellers',
  description:
    'Search, price, publish, and track revenue across your digital product catalog.',
}

export const dynamic = 'force-dynamic'

interface ProductsPageProps {
  searchParams: Promise<{
    q?: string
    status?: string
    sort?: string
    page?: string
  }>
}

export default async function ProductsPage(props: ProductsPageProps) {
  const searchParams = await props.searchParams
  const searchQuery = (searchParams?.q || '').trim()
  const statusParam: 'all' | 'live' | 'draft' =
    searchParams?.status === 'live' || searchParams?.status === 'draft'
      ? searchParams.status
      : 'all'
  const sortParam: 'newest' | 'name_asc' | 'price_asc' | 'price_desc' =
    searchParams?.sort === 'name_asc' ||
    searchParams?.sort === 'price_asc' ||
    searchParams?.sort === 'price_desc'
      ? searchParams.sort
      : 'newest'
  const perPage = 10
  const currentPage = Math.max(1, Number(searchParams?.page) || 1)
  const from = (currentPage - 1) * perPage
  const to = from + perPage - 1

  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  let query = supabase
    .from('products')
    .select(
      'id, title, category, price, discount, is_live, image_urls, asset_url, views, created_at',
      { count: 'exact' }
    )
    .eq('seller_id', user.id)

  if (searchQuery) {
    query = query.ilike('title', `%${searchQuery}%`)
  }
  if (statusParam === 'live') {
    query = query.eq('is_live', true)
  } else if (statusParam === 'draft') {
    query = query.eq('is_live', false)
  }

  if (sortParam === 'name_asc') query = query.order('title', { ascending: true })
  else if (sortParam === 'price_asc') query = query.order('price', { ascending: true })
  else if (sortParam === 'price_desc') query = query.order('price', { ascending: false })
  else query = query.order('created_at', { ascending: false })

  const [productsRes, salesRes, allCountRes, liveCountRes, draftCountRes] =
    await Promise.all([
      query.range(from, to),
      supabase
        .from('sales')
        .select('product_id, amount_paid, status')
        .eq('seller_id', user.id),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', user.id),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', user.id)
        .eq('is_live', true),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', user.id)
        .eq('is_live', false),
    ])

  const statsByProduct = new Map<string, { salesCount: number; revenue: number }>()
  for (const sale of salesRes.data ?? []) {
    if (!sale.product_id || !isPaidSaleStatus(sale.status)) continue
    const curr = statsByProduct.get(String(sale.product_id)) ?? { salesCount: 0, revenue: 0 }
    curr.salesCount += 1
    curr.revenue += Number(sale.amount_paid ?? 0)
    statsByProduct.set(String(sale.product_id), curr)
  }

  const rows: SellerProductRow[] = (productsRes.data ?? []).map((p) => {
    const prodStats = statsByProduct.get(String(p.id)) ?? { salesCount: 0, revenue: 0 }
    return {
      id: String(p.id),
      title: String(p.title ?? 'Untitled'),
      category: p.category ?? null,
      price: Number(p.price ?? 0),
      discount: Number(p.discount ?? 0),
      is_live: Boolean(p.is_live),
      image_urls: Array.isArray(p.image_urls) ? (p.image_urls as string[]) : null,
      asset_url: p.asset_url ?? null,
      views: Number(p.views ?? 0),
      sales_count: prodStats.salesCount,
      revenue: prodStats.revenue,
      created_at: String(p.created_at),
    }
  })

  return (
    <ProductsTableClient
      products={rows}
      totalCount={productsRes.count ?? rows.length}
      currentPage={currentPage}
      perPage={perPage}
      initialQuery={searchQuery}
      initialStatus={statusParam}
      initialSort={sortParam}
      statusCounts={{
        all: allCountRes.count ?? 0,
        live: liveCountRes.count ?? 0,
        draft: draftCountRes.count ?? 0,
      }}
    />
  )
}
