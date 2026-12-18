import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import ProductsTableClient, {
  type SellerProductRow,
} from '@/components/Products/ProductsTableClient'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Products | Sellers Club',
  description:
    'Manage all your digital products, update pricing, and toggle product live status on Sellers Club.',
}

export const dynamic = 'force-dynamic'

interface ProductsPageProps {
  searchParams: Promise<{
    q?: string
    status?: string
    sort?: string
    page?: string
    perPage?: string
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
  const perPage = [6, 10, 20].includes(Number(searchParams?.perPage))
    ? Number(searchParams?.perPage)
    : 8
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

  if (sortParam === 'name_asc') {
    query = query.order('title', { ascending: true })
  } else if (sortParam === 'price_asc') {
    query = query.order('price', { ascending: true })
  } else if (sortParam === 'price_desc') {
    query = query.order('price', { ascending: false })
  } else {
    query = query.order('created_at', { ascending: false })
  }

  const { data: products, count } = await query.range(from, to)

  const rows: SellerProductRow[] = (products ?? []).map((p) => ({
    id: String(p.id),
    title: String(p.title ?? 'Untitled'),
    category: p.category ?? null,
    price: Number(p.price ?? 0),
    discount: Number(p.discount ?? 0),
    is_live: Boolean(p.is_live),
    image_urls: Array.isArray(p.image_urls) ? (p.image_urls as string[]) : null,
    asset_url: p.asset_url ?? null,
    views: Number(p.views ?? 0),
    created_at: String(p.created_at),
  }))

  return (
    <ProductsTableClient
      products={rows}
      totalCount={count ?? rows.length}
      currentPage={currentPage}
      perPage={perPage}
      initialQuery={searchQuery}
      initialStatus={statusParam}
      initialSort={sortParam}
    />
  )
}
