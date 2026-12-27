import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import InstagramSubnav from '@/components/Channels/InstagramSubnav'
import Pagination from '@/components/UI/Pagination'
import {
  COMMENTS_PAGE_SIZE,
  getCachedConnectedIg,
  getCachedIgCommentsPage,
  parsePage,
  type IgCommentOutcomeFilter,
} from '@/lib/instagram/analyticsServer'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Instagram Comments | MetricMart Sellers',
  description: 'Paginated log of Instagram comments received, triggered, and skipped.',
}

export const dynamic = 'force-dynamic'

const OUTCOME_TABS: Array<{ key: IgCommentOutcomeFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'triggered', label: 'Triggered' },
  { key: 'keyword_mismatch', label: 'No Match' },
  { key: 'no_automation', label: 'No Rule' },
]

function parseOutcome(raw: string | string[] | undefined): IgCommentOutcomeFilter {
  const v = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : ''
  if (v === 'triggered' || v === 'keyword_mismatch' || v === 'no_automation') return v
  return 'all'
}

function outcomeBadge(outcome: string) {
  if (outcome === 'triggered') return { label: 'Triggered', className: 'ui-badge-success' }
  if (outcome === 'keyword_mismatch') return { label: 'No keyword match', className: 'ui-badge-neutral' }
  if (outcome === 'no_automation') return { label: 'No active rule', className: 'ui-badge-neutral' }
  if (outcome === 'dm_failed') return { label: 'Send failed', className: 'ui-badge-danger' }
  return { label: 'Duplicate', className: 'ui-badge-neutral' }
}

function formatHandle(username: string | null, igsid: string): string {
  if (username) return `@${username}`
  const suffix = igsid.length > 4 ? igsid.slice(-4) : igsid
  return `User ••${suffix}`
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default async function InstagramCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ outcome?: string | string[]; page?: string | string[] }>
}) {
  const { user } = await getCachedSellerContext()
  if (!user) redirect('/login')

  const connectedIg = await getCachedConnectedIg(user.id)
  if (!connectedIg) redirect('/dashboard/channels/instagram')

  const params = await searchParams
  const outcome = parseOutcome(params.outcome)
  const page = parsePage(params.page)

  const { rows, total } = await getCachedIgCommentsPage(user.id, outcome, page)

  const buildHref = (targetPage: number) => {
    const qs = new URLSearchParams()
    if (outcome !== 'all') qs.set('outcome', outcome)
    if (targetPage > 1) qs.set('page', String(targetPage))
    const str = qs.toString()
    return `/dashboard/channels/instagram/comments${str ? `?${str}` : ''}`
  }

  return (
    <div className="space-y-7 w-full min-w-0">
      <header className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Comments
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] leading-snug">
            Incoming Reel comments and automation match status
          </p>
        </div>

        <InstagramSubnav active="comments" />
      </header>

      <nav
        aria-label="Filter comments"
        className="grid grid-cols-4 w-full sm:w-fit sm:inline-flex items-center p-0.5 rounded-[10px] bg-[#F2F2F7]"
      >
        {OUTCOME_TABS.map((tab) => {
          const active = tab.key === outcome
          return (
            <Link
              key={tab.key}
              href={`/dashboard/channels/instagram/comments${tab.key === 'all' ? '' : `?outcome=${tab.key}`}`}
              className={`flex items-center justify-center px-2 sm:px-3.5 h-7 rounded-[8px] text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#515154] hover:text-[#1D1D1F]'
              }`}
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>

      {rows.length === 0 ? (
        <div className="ui-card px-6 py-16 text-center space-y-1.5">
          <p className="text-[14px] font-medium text-[#1D1D1F]">No comments recorded yet</p>
          <p className="text-[12.5px] text-[#6E6E73]">
            New comments on your Reels appear here automatically
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="ui-card divide-y divide-[#E5E5EA] overflow-hidden">
            {rows.map((c) => {
              const badge = outcomeBadge(c.outcome)
              return (
                <div
                  key={c.id}
                  className="px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-[13.5px] font-medium text-[#1D1D1F] truncate">
                      {formatHandle(c.commenter_username, c.commenter_igsid)}
                    </p>
                    <p className="text-[13px] text-[#515154] leading-snug">
                      {c.comment_text || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`ui-badge ${badge.className}`}>{badge.label}</span>
                    <span className="text-[12px] text-[#86868B] tabular-nums">
                      {formatDateTime(c.created_at)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <Pagination
            page={page}
            pageSize={COMMENTS_PAGE_SIZE}
            total={total}
            buildHref={buildHref}
          />
        </div>
      )}
    </div>
  )
}
