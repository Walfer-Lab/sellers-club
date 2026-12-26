'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { HugeiconsIcon } from '@hugeicons/react'
import { InformationCircleIcon } from '@hugeicons/core-free-icons'

interface InfoTipProps {
  text: string
  actionLabel?: string
  actionHref?: string
  align?: 'left' | 'right'
  ariaLabel?: string
}

/**
 * Calm macOS hover/click info icon popover.
 * Keeps missing/pending/limit details out of the main layout until inspected.
 */
export default function InfoTip({
  text,
  actionLabel,
  actionHref,
  align = 'right',
  ariaLabel = 'More information',
}: InfoTipProps) {
  const popoverId = useId()
  const ref = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!ref.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <span
      ref={ref}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-describedby={open ? popoverId : undefined}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((prev) => !prev)
        }}
        className="inline-flex items-center justify-center text-[#86868B] hover:text-[#1D1D1F] transition-colors border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 rounded-full cursor-pointer"
      >
        <HugeiconsIcon icon={InformationCircleIcon} size={14} strokeWidth={1.8} />
      </button>

      {open && (
        <span
          id={popoverId}
          role="tooltip"
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } top-full mt-1.5 w-60 max-w-[calc(100vw-2rem)] p-2.5 rounded-[10px] bg-white border border-[#E5E5EA] shadow-[0_8px_24px_rgba(0,0,0,0.08),0_2px_6px_rgba(0,0,0,0.04)] text-[12px] font-normal text-[#515154] leading-relaxed z-50 ui-animate-dropdown text-left whitespace-normal`}
        >
          <span className="block">{text}</span>
          {actionLabel && actionHref && (
            <Link
              href={actionHref}
              onClick={() => setOpen(false)}
              className="mt-1.5 inline-block text-[12px] font-medium text-[#0071E3] hover:underline"
            >
              {actionLabel}
            </Link>
          )}
        </span>
      )}
    </span>
  )
}
