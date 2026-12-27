import Link from 'next/link'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons'

export default function Pagination({
  page,
  pageSize,
  total,
  buildHref,
}: {
  page: number
  pageSize: number
  total: number
  buildHref: (targetPage: number) => string
}) {
  if (total <= pageSize) return null

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const start = (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2 text-[12.5px] text-[#515154]">
      <span className="tabular-nums">
        Showing <span className="text-[#1D1D1F] font-medium">{start}–{end}</span> of{' '}
        <span className="text-[#1D1D1F] font-medium">{total.toLocaleString('en-IN')}</span>
      </span>

      <div className="flex items-center justify-between sm:justify-end gap-2">
        {page > 1 ? (
          <Link href={buildHref(page - 1)} className="ui-btn-secondary h-8 px-3 text-[12.5px]">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} />
            <span>Previous</span>
          </Link>
        ) : (
          <span className="ui-btn-secondary h-8 px-3 text-[12.5px] opacity-40 pointer-events-none">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} />
            <span>Previous</span>
          </span>
        )}

        <span className="px-2 tabular-nums text-[12.5px] text-[#6E6E73]">
          Page {page} of {totalPages}
        </span>

        {page < totalPages ? (
          <Link href={buildHref(page + 1)} className="ui-btn-secondary h-8 px-3 text-[12.5px]">
            <span>Next</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
          </Link>
        ) : (
          <span className="ui-btn-secondary h-8 px-3 text-[12.5px] opacity-40 pointer-events-none">
            <span>Next</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
          </span>
        )}
      </div>
    </div>
  )
}
