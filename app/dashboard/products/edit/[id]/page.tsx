import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft02Icon } from '@hugeicons/core-free-icons'
import EditProductForm from '@/components/Products/EditProductForm'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Edit Product | Sellers Club',
  description:
    'Update your product details, pricing, discount, ZIP file, and images on Sellers Club.',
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

  const { data: product, error } = await supabase
    .from('products')
    .select(
      'id, title, description, category, price, discount, asset_url, image_urls, properties'
    )
    .eq('id', id)
    .eq('seller_id', user.id)
    .single()

  if (error || !product) {
    redirect('/dashboard/products')
  }

  return (
    <main className="max-w-3xl px-4 sm:px-7 py-6 space-y-6 font-general">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/products"
          aria-label="Back to products"
          className="w-9 h-9 rounded-full border border-gray-200 bg-white hover:bg-neutral-100 flex items-center justify-center text-neutral-700 transition-colors shrink-0"
        >
          <HugeiconsIcon icon={ArrowLeft02Icon} size={17} />
        </Link>
        <div>
          <h1 className="font-cabinet text-2xl font-bold tracking-tight text-neutral-950">
            Edit Product
          </h1>
          <p className="text-xs font-medium text-neutral-500">
            Update details, preview images, or replace your .zip archive.
          </p>
        </div>
      </div>

      <EditProductForm product={product} />
    </main>
  )
}
