'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMacUI } from '@/components/UI/MacUIProvider'

interface MacModalProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  size?: 'sm' | 'md' | 'lg'
  footer?: React.ReactNode
  children: React.ReactNode
  modalId?: string
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-xl',
}

/**
 * Clean solid white modal on desktop (>= 640px) and swipe-dismissible
 * bottom sheet on mobile (< 640px). Zero glassmorphism.
 */
export default function MacModal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  footer,
  children,
  modalId,
}: MacModalProps) {
  const generatedId = useId()
  const resolvedId = modalId ?? generatedId
  const { activeModalId, openModal, closeModal } = useMacUI()

  const touchStartYRef = useRef<number | null>(null)
  const [dragOffsetY, setDragOffsetY] = useState(0)

  useEffect(() => {
    if (open) {
      openModal(resolvedId)
      return () => closeModal(resolvedId)
    }
  }, [open, resolvedId, openModal, closeModal])

  useEffect(() => {
    if (!open || activeModalId !== resolvedId) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, activeModalId, resolvedId, onClose])

  if (!open || (activeModalId !== null && activeModalId !== resolvedId)) {
    return null
  }

  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartYRef.current = event.touches[0]?.clientY ?? null
  }

  const handleTouchMove = (event: React.TouchEvent) => {
    if (touchStartYRef.current === null) return
    const currentY = event.touches[0]?.clientY ?? touchStartYRef.current
    const delta = currentY - touchStartYRef.current
    if (delta > 0) {
      setDragOffsetY(Math.min(delta, 220))
    }
  }

  const handleTouchEnd = () => {
    if (dragOffsetY > 80) {
      onClose()
    }
    setDragOffsetY(0)
    touchStartYRef.current = null
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-black/35 ui-animate-fade"
        onClick={onClose}
      />

      <div
        style={
          dragOffsetY > 0
            ? { transform: `translateY(${dragOffsetY}px)`, transition: 'none' }
            : undefined
        }
        className={`relative z-[71] w-full ${SIZE_CLASSES[size]} bg-white border border-[#E5E5EA] shadow-[0_12px_36px_rgba(0,0,0,0.12)] rounded-t-2xl sm:rounded-xl max-h-[90dvh] flex flex-col overflow-hidden ui-animate-sheet sm:ui-animate-modal`}
      >
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="sm:hidden flex items-center justify-center pt-3 pb-1 touch-none"
        >
          <span className="h-1 w-10 rounded-full bg-[#D2D2D7]" />
        </div>

        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="flex items-start justify-between gap-4 px-6 pt-3 sm:pt-5 pb-4 border-b border-[#E5E5EA]"
        >
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#1D1D1F] leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[13px] text-[#6E6E73] mt-0.5 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 sm:h-8 sm:w-8 -mr-1.5 -mt-1 sm:mr-0 sm:mt-0 items-center justify-center rounded-md text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F] transition-colors cursor-pointer shrink-0"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={1.9} />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto scrollbar-none flex-1 min-h-0">
          {children}
        </div>

        {footer && (
          <div className="px-6 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-[#E5E5EA] bg-[#F5F5F7] flex flex-wrap items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
