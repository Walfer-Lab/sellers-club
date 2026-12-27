'use client'

import { useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Image01Icon } from '@hugeicons/core-free-icons'

export default function GuideImageSlot({
  src,
  alt,
  expectedPath,
  dimensions,
  flush = false,
  className = '',
}: {
  src: string
  alt: string
  expectedPath: string
  dimensions?: string
  flush?: boolean
  className?: string
}) {
  const [failed, setFailed] = useState(false)

  const frameClass = flush
    ? 'rounded-none border-0 border-b border-[#E5E5EA]'
    : 'rounded-[10px] border border-[#E5E5EA]'

  return (
    <div
      className={`aspect-[16/10] w-full bg-[#F5F5F7] overflow-hidden relative flex items-center justify-center ${frameClass} ${className}`}
    >
      {!failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-1.5 px-3 text-center select-none">
          <HugeiconsIcon
            icon={Image01Icon}
            size={20}
            strokeWidth={1.6}
            className="text-[#86868B]"
          />
          <span className="text-[11px] font-medium font-mono text-[#6E6E73] break-all leading-tight">
            {expectedPath}
          </span>
          {dimensions && (
            <span className="text-[10.5px] text-[#86868B] tabular-nums">
              {dimensions}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
