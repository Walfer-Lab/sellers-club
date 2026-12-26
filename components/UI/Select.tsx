'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Tick02Icon, UnfoldMoreIcon } from '@hugeicons/core-free-icons'

export interface SelectOption<T extends string = string> {
  value: T
  label: string
  hint?: string
  disabled?: boolean
}

interface SelectProps<T extends string = string> {
  id?: string
  value: T
  onChange: (value: T) => void
  options: SelectOption<T>[]
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  size?: 'sm' | 'md'
  align?: 'left' | 'right'
  className?: string
  menuClassName?: string
}

/**
 * Compact macOS-style custom dropdown replacing native <select> elements.
 * Supports Escape, ArrowUp/ArrowDown, Home/End, Enter/Space, and outside-click close.
 */
export default function Select<T extends string = string>({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select…',
  ariaLabel,
  disabled = false,
  size = 'sm',
  align = 'left',
  className = '',
  menuClassName = '',
}: SelectProps<T>) {
  const listboxId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1)

  const selectedOption = options.find((opt) => opt.value === value)
  const heightClass = size === 'md' ? 'h-9' : 'h-8'

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
        return
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setHighlightedIndex((prev) => {
          const next = prev + 1
          return next >= options.length ? 0 : next
        })
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setHighlightedIndex((prev) => {
          const next = prev - 1
          return next < 0 ? Math.max(0, options.length - 1) : next
        })
        return
      }
      if (event.key === 'Home') {
        event.preventDefault()
        setHighlightedIndex(0)
        return
      }
      if (event.key === 'End') {
        event.preventDefault()
        setHighlightedIndex(Math.max(0, options.length - 1))
        return
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const option = options[highlightedIndex]
        if (option && !option.disabled) {
          event.preventDefault()
          onChange(option.value)
          setOpen(false)
          triggerRef.current?.focus()
        }
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, options, highlightedIndex, onChange])

  const handleToggle = () => {
    if (disabled) return
    if (!open) {
      const idx = options.findIndex((opt) => opt.value === value)
      setHighlightedIndex(idx >= 0 ? idx : 0)
      setOpen(true)
    } else {
      setOpen(false)
    }
  }

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={handleToggle}
        className={`w-full ${heightClass} px-3 text-[13px] font-medium text-[#1D1D1F] rounded-[8px] bg-white border transition-colors flex items-center justify-between gap-2 cursor-pointer outline-none shadow-none ${
          open
            ? 'border-[#0071E3]'
            : 'border-[#D2D2D7] hover:border-[#AEAEB2] focus:border-[#0071E3]'
        } disabled:bg-[#F5F5F7] disabled:text-[#AEAEB2] disabled:border-[#E5E5EA] disabled:cursor-not-allowed`}
      >
        <span className={`truncate ${selectedOption ? 'text-[#1D1D1F]' : 'text-[#86868B]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <HugeiconsIcon
          icon={UnfoldMoreIcon}
          size={13}
          strokeWidth={1.9}
          className="text-[#86868B] shrink-0"
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-1 min-w-full w-max max-w-[300px] max-h-64 overflow-y-auto p-1 rounded-[10px] bg-white border border-[#E5E5EA] shadow-[0_8px_24px_rgba(0,0,0,0.08),0_2px_6px_rgba(0,0,0,0.04)] z-50 ui-animate-dropdown origin-top ${menuClassName}`}
        >
          {options.length === 0 ? (
            <li className="h-7 px-2 flex items-center text-[12.5px] text-[#86868B]">
              No options
            </li>
          ) : (
            options.map((opt, idx) => {
              const isSelected = opt.value === value
              const isHighlighted = idx === highlightedIndex
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    if (opt.disabled) return
                    onChange(opt.value)
                    setOpen(false)
                    triggerRef.current?.focus()
                  }}
                  className={`min-h-7 py-1 px-2 rounded-[6px] text-[13px] flex items-center justify-between gap-2 transition-colors ${
                    opt.disabled
                      ? 'text-[#AEAEB2] cursor-not-allowed'
                      : isHighlighted
                        ? 'bg-[#F5F5F7] text-[#1D1D1F] cursor-pointer'
                        : 'text-[#1D1D1F] hover:bg-[#F5F5F7] cursor-pointer'
                  } ${isSelected ? 'font-medium' : 'font-normal'}`}
                >
                  <span className="truncate flex flex-col">
                    <span className="truncate">{opt.label}</span>
                    {opt.hint && (
                      <span className="text-[11px] text-[#6E6E73] font-normal truncate">
                        {opt.hint}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <HugeiconsIcon
                      icon={Tick02Icon}
                      size={13}
                      strokeWidth={2.2}
                      className="text-[#0071E3] shrink-0"
                    />
                  )}
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )
}
