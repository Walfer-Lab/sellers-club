import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft02Icon } from '@hugeicons/core-free-icons'
import CreateProductForm from '@/components/Products/CreateProductForm'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Add Product | Sellers Club',
  description:
    'Create and list a new digital ZIP product on Sellers Club.',
}

export default async function NewProductPage() {
  const { user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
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
            Add Product
          </h1>
          <p className="text-xs font-medium text-neutral-500">
            Upload preview images and a .zip archive under 50 MB.
          </p>
        </div>
      </div>

      <CreateProductForm />
    </main>
  )
}
