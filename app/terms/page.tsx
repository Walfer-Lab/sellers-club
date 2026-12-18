import Link from 'next/link'

export const metadata = {
  title: 'Terms | Sellers Club',
}

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#F7F7F8] px-4 py-12 font-general">
      <div className="max-w-2xl mx-auto bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <h1 className="font-cabinet text-2xl font-bold tracking-tight text-neutral-950">
            Seller Terms
          </h1>
          <Link
            href="/login"
            className="text-xs font-semibold px-3.5 py-1.5 rounded-full border border-gray-200 hover:bg-neutral-50 text-neutral-800"
          >
            Back
          </Link>
        </div>
        <p className="text-sm text-neutral-600 leading-relaxed">
          By listing digital products on Sellers Club, you confirm you own or hold valid distribution rights for all uploaded ZIP packages and preview images.
        </p>
        <p className="text-sm text-neutral-600 leading-relaxed">
          Completed buyer purchases are fulfilled electronically via private downloads, and platform commissions (5% sales commission + 2% infrastructure fee) apply per completed sale.
        </p>
      </div>
    </main>
  )
}
