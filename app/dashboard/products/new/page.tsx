import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import ProductForm from '@/components/Products/ProductForm'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Add Product | MetricMart Sellers',
  description: 'Set up your product details, pricing, and files on MetricMart.',
}

export default async function NewProductPage() {
  const { user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  return <ProductForm mode="create" />
}
