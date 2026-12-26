import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import ProductForm from '@/components/Products/ProductForm'
import type { PricingType, ProductEditorInitialData, ProductStatus } from '@/lib/products/schema'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Edit Product | MetricMart Sellers',
  description: 'Update your product details, pricing, preview images, and files on MetricMart.',
}

export const dynamic = 'force-dynamic'

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* (does not exist|schema cache)/i.test(error.message ?? '')
  )
}

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  let product: Record<string, unknown> | null = null
  const primaryRes = await supabase
    .from('products')
    .select(
      'id, title, description, category, pricing_type, price, suggested_price, discount_percent, discount, status, is_live, asset_url, image_urls, properties'
    )
    .eq('id', id)
    .eq('seller_id', user.id)
    .single()

  if (!primaryRes.error && primaryRes.data) {
    product = primaryRes.data as Record<string, unknown>
  } else if (isMissingColumnError(primaryRes.error)) {
    const fallbackRes = await supabase
      .from('products')
      .select(
        'id, title, description, category, price, discount, is_live, asset_url, image_urls, properties'
      )
      .eq('id', id)
      .eq('seller_id', user.id)
      .single()
    if (!fallbackRes.error && fallbackRes.data) {
      product = fallbackRes.data as Record<string, unknown>
    }
  }

  if (!product) {
    redirect('/dashboard/products')
  }

  const rawPricingType = product.pricing_type
  const pricing_type: PricingType =
    rawPricingType === 'fixed' ||
    rawPricingType === 'pay_what_you_want' ||
    rawPricingType === 'free'
      ? rawPricingType
      : Number(product.price ?? 0) === 0
        ? 'free'
        : 'fixed'

  const status: ProductStatus =
    product.status === 'published' || product.status === 'draft'
      ? product.status
      : Boolean(product.is_live)
        ? 'published'
        : 'draft'

  const initialProduct: ProductEditorInitialData = {
    id: String(product.id),
    title: String(product.title ?? ''),
    description: String(product.description ?? ''),
    category: String(product.category ?? ''),
    pricing_type,
    price: Number(product.price ?? 0),
    suggested_price:
      product.suggested_price != null ? Number(product.suggested_price) : null,
    discount_percent:
      product.discount_percent != null
        ? Number(product.discount_percent)
        : Number(product.discount ?? 0),
    discount: Number(product.discount ?? 0),
    status,
    is_live: Boolean(product.is_live),
    asset_url: typeof product.asset_url === 'string' ? product.asset_url : null,
    image_urls: (product.image_urls as string[] | string | null | undefined) ?? null,
    properties: (product.properties as Record<string, string> | null | undefined) ?? null,
  }

  return <ProductForm mode="edit" initialProduct={initialProduct} />
}
