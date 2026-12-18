import Link from 'next/link'

export const metadata = {
  title: 'Privacy Policy | Sellers Club',
}

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#F7F7F8] px-4 py-12 font-general">
      <div className="max-w-2xl mx-auto bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <h1 className="font-cabinet text-2xl font-bold tracking-tight text-neutral-950">
            Privacy Policy
          </h1>
          <Link
            href="/login"
            className="text-xs font-semibold px-3.5 py-1.5 rounded-full border border-gray-200 hover:bg-neutral-50 text-neutral-800"
          >
            Back
          </Link>
        </div>
        <p className="text-sm text-neutral-600 leading-relaxed">
          We store only the account, storefront, and UPI payout details needed to operate your seller account and disburse completed earnings.
        </p>
        <p className="text-sm text-neutral-600 leading-relaxed">
          Uploaded digital ZIP archives are kept in a private storage bucket and shared only with verified buyers after server-side payment confirmation.
        </p>
      </div>
    </main>
  )
}
