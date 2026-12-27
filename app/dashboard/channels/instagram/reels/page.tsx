import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { InstagramIcon } from '@hugeicons/core-free-icons'
import InstagramSubnav from '@/components/Channels/InstagramSubnav'
import Pagination from '@/components/UI/Pagination'
import {
  getCachedConnectedIg,
  getCachedIgReelsPage,
  parsePage,
  REELS_PAGE_SIZE,
} from '@/lib/instagram/analyticsServer'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Instagram Reels | MetricMart Sellers',
  description: 'Paginated performance breakdown for each automated Instagram Reel.',
}

export const dynamic = 'force-dynamic'

function countTone(n: number, activeTone?: string) {
  return n > 0 ? activeTone ?? 'text-[#1D1D1F]' : 'text-[#515154]'
}

export default async function InstagramReelsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  const { user } = await getCachedSellerContext()
  if (!user) redirect('/login')

  const connectedIg = await getCachedConnectedIg(user.id)
  if (!connectedIg) redirect('/dashboard/channels/instagram')

  const params = await searchParams
  const page = parsePage(params.page)
  const { rows, total } = await getCachedIgReelsPage(user.id, page)

  return (
    <div className="space-y-7 w-full min-w-0">
      <header className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            Reels
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] leading-snug">
            Comments, pending links, and completed purchases per Reel
          </p>
        </div>

        <InstagramSubnav active="reels" />
      </header>

      {rows.length === 0 ? (
        <div className="ui-card px-6 py-16 text-center space-y-1.5">
          <p className="text-[14px] font-medium text-[#1D1D1F]">No Reels automated yet</p>
          <p className="text-[12.5px] text-[#6E6E73]">
            Add an automation on the Channels page to start tracking Reels
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="ui-card divide-y divide-[#E5E5EA] overflow-hidden">
            {rows.map((row) => (
              <div
                key={row.id}
                className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-14 rounded-[10px] bg-[#ECECF1] overflow-hidden shrink-0 flex items-center justify-center">
                    {row.media_thumbnail_url ? (
                      <Image
                        src={row.media_thumbnail_url}
                        alt={row.media_caption || 'Instagram Reel'}
                        width={44}
                        height={56}
                        unoptimized
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <HugeiconsIcon icon={InstagramIcon} size={16} className="text-[#86868B]" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="text-[13.5px] font-medium text-[#1D1D1F] truncate">
                        {row.product_title}
                      </p>
                      {!row.is_active && (
                        <span className="ui-badge ui-badge-neutral shrink-0">Paused</span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-[#6E6E73] truncate max-w-md">
                      {row.media_caption || `Reel ${row.media_id.slice(-6)}`}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-3 w-full sm:w-auto sm:flex sm:items-center sm:gap-6 text-[13px] tabular-nums shrink-0">
                  <div>
                    <span className="block text-[11px] text-[#6E6E73]">Comments</span>
                    <span className={`font-semibold ${countTone(row.received)}`}>{row.received}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#6E6E73]">Triggered</span>
                    <span className={`font-semibold ${countTone(row.triggered)}`}>{row.triggered}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#6E6E73]">Messaged</span>
                    <span className={`font-semibold ${countTone(row.messaged)}`}>{row.messaged}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#6E6E73]">Pending</span>
                    <span className={`font-semibold ${countTone(row.pending, 'text-[#D97706]')}`}>
                      {row.pending}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#6E6E73]">Bought</span>
                    <span className={`font-semibold ${countTone(row.purchased, 'text-[#16A34A]')}`}>
                      {row.purchased}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={page}
            pageSize={REELS_PAGE_SIZE}
            total={total}
            buildHref={(targetPage) =>
              `/dashboard/channels/instagram/reels${targetPage > 1 ? `?page=${targetPage}` : ''}`
            }
          />
        </div>
      )}
    </div>
  )
}
