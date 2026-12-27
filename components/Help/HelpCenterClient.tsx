'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowRight01Icon,
  ChevronDownIcon,
  Search01Icon,
} from '@hugeicons/core-free-icons'

interface FaqItem {
  id: string
  category: string
  question: string
  answer: string
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'fees',
    category: 'Fees & Payouts',
    question: 'What fee is deducted per sale?',
    answer:
      'MetricMart deducts 7% per completed sale: a 2% payment processing fee plus a 5% commission. Applicable GST on fees and statutory taxes (such as TDS or GST TCS) apply in addition.',
  },
  {
    id: 'payout-time',
    category: 'Fees & Payouts',
    question: 'When can I withdraw my earnings?',
    answer:
      'A completed sale becomes eligible for payout 7 days after purchase. Once you submit a valid withdrawal request, we transfer funds to your saved bank account within 7 business days.',
  },
  {
    id: 'bank-security',
    category: 'Fees & Payouts',
    question: 'How is my bank account and PAN stored?',
    answer:
      'Account numbers and PAN details are encrypted server-side with AES-256-GCM before storage. The dashboard displays only masked last-4 digits and never sends raw bank numbers to the browser.',
  },
  {
    id: 'file-format',
    category: 'Products & Delivery',
    question: 'What file types and sizes can I upload?',
    answer:
      'Upload your digital product as a single ZIP archive under 50 MB. Files are kept in private storage and delivered through short-lived signed download links only after verified payment (or immediately for free products).',
  },
  {
    id: 'pricing-modes',
    category: 'Products & Delivery',
    question: 'Which pricing options are supported?',
    answer:
      'You can publish any product as Fixed Price (with an optional discount percentage), Pay What You Want (with minimum and suggested amounts), or Free. Save work in progress as a Draft before publishing.',
  },
  {
    id: 'ig-setup',
    category: 'Instagram Sales',
    question: 'Why does Instagram send a welcome button before the payment link?',
    answer:
      'Meta restricts automated follow-up DMs until the commenter interacts with your message. The first reply sends a welcome DM with a button; tapping it opens the 24-hour messaging window so we can send the Cashfree payment link or free download.',
  },
  {
    id: 'ig-permissions',
    category: 'Instagram Sales',
    question: 'My Reel comments are not triggering DMs — what should I check?',
    answer:
      'Confirm your Instagram account is switched to a public Creator or Business account, reconnect in Channels if the token expired, and keep Settings → Messages → Connected Tools → Allow Access to Messages turned on inside the Instagram app.',
  },
  {
    id: 'ig-disconnect',
    category: 'Instagram Sales',
    question: 'Can I disconnect Instagram without losing orders?',
    answer:
      'Yes. Disconnecting stops future comment automations immediately while preserving all past orders, balances, and payout history.',
  },
  {
    id: 'refunds',
    category: 'Orders & Disputes',
    question: 'How do buyer refunds and copyright complaints work?',
    answer:
      'Delivered digital sales are final except for non-delivery, defective or misdescribed files, duplicate or unauthorized payments, or infringement reported within 7 days. Copyright notices go to support@metricmart.in and are acknowledged within 24 hours.',
  },
]

export default function HelpCenterClient() {
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return FAQ_ITEMS
    return FAQ_ITEMS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    )
  }, [query])

  const categories = useMemo(() => {
    const grouped = new Map<string, FaqItem[]>()
    for (const item of filtered) {
      const list = grouped.get(item.category) ?? []
      list.push(item)
      grouped.set(item.category, list)
    }
    return Array.from(grouped.entries())
  }, [filtered])

  return (
    <div className="space-y-6 w-full min-w-0">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Help Center
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Answers on fees, payouts, uploads, and Instagram comment sales
          </p>
        </div>

        <Link
          href="/dashboard/support"
          className="ui-btn-primary w-full justify-center sm:w-auto shrink-0"
        >
          <span>Contact Support</span>
        </Link>
      </header>

      <div className="relative w-full max-w-md">
        <HugeiconsIcon
          icon={Search01Icon}
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search payouts, fees, ZIP uploads, Instagram..."
          aria-label="Search help center"
          className="ui-input h-9 w-full pl-9 pr-3 text-[13px]"
        />
      </div>

      {categories.length === 0 ? (
        <div className="ui-card px-5 py-12 text-center space-y-1">
          <p className="text-[13.5px] font-medium text-[#1D1D1F]">No matching articles</p>
          <p className="text-[12.5px] text-[#6E6E73]">
            Try another keyword or reach out directly through Support
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {categories.map(([category, items]) => (
            <section key={category} className="space-y-3">
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                {category}
              </h2>
              <div className="ui-card divide-y divide-[#E5E5EA] overflow-hidden">
                {items.map((item) => {
                  const isOpen = openId === item.id
                  return (
                    <div key={item.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(isOpen ? null : item.id)}
                        aria-expanded={isOpen}
                        className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left border-0 bg-transparent hover:bg-[#FAFAFC] transition-colors cursor-pointer"
                      >
                        <span className="text-[13.5px] font-medium text-[#1D1D1F]">
                          {item.question}
                        </span>
                        <HugeiconsIcon
                          icon={ChevronDownIcon}
                          size={15}
                          className={`text-[#86868B] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180 text-[#0071E3]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-4 sm:px-5 pb-4 text-[13px] text-[#515154] leading-relaxed">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Legal Documents */}
      <section className="space-y-3">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
          Policies &amp; Legal
        </h2>
        <div className="ui-card divide-y divide-[#E5E5EA] overflow-hidden">
          {[
            { label: 'Terms of Service', href: '/terms' },
            { label: 'Privacy Policy', href: '/privacy' },
            { label: 'Data Use Policy', href: '/data-use' },
          ].map((doc) => (
            <Link
              key={doc.href}
              href={doc.href}
              className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-[13.5px] font-medium text-[#1D1D1F] hover:bg-[#FAFAFC] hover:text-[#0071E3] transition-colors"
            >
              <span>{doc.label}</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} className="text-[#86868B]" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
