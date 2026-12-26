'use client'

import { useEffect, useRef, useState } from 'react'
import {
  HeadphonesIcon,
  InstagramIcon,
  Mail01Icon,
  TelegramIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

const SUPPORT_LINKS = [
  {
    label: 'Telegram',
    href: 'https://t.me/metricmart',
    icon: TelegramIcon,
    external: true,
  },
  {
    label: 'Email',
    href: 'mailto:support@metricmart.in',
    icon: Mail01Icon,
    external: false,
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/walfer.lab/',
    icon: InstagramIcon,
    external: true,
  },
] as const

export default function SupportMenu() {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={menuRef} className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
      {open && (
        <div
          role="menu"
          aria-label="Support options"
          className="absolute bottom-11 right-0 w-40 rounded-[12px] border border-[#DCDEE4] bg-[#F5F5F7]/95 p-1 backdrop-blur-xl shadow-[0_12px_28px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)]"
        >
          {SUPPORT_LINKS.map(({ label, href, icon, external }) => (
            <a
              key={label}
              role="menuitem"
              href={href}
              {...(external
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {})}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[13px] font-medium text-[#1F2937] transition-colors hover:bg-black/[0.06] hover:text-[#111827]"
            >
              <HugeiconsIcon
                icon={icon}
                size={15}
                strokeWidth={1.8}
                className="text-[#374151] shrink-0"
              />
              <span>{label}</span>
            </a>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Support options"
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4D7DD] bg-white px-3 text-[12.5px] font-medium text-[#111827] shadow-[0_2px_10px_rgba(15,23,42,0.08)] transition-colors hover:bg-[#F4F5F7] active:bg-[#ECEEF1] cursor-pointer"
      >
        <HugeiconsIcon
          icon={HeadphonesIcon}
          size={15}
          strokeWidth={1.85}
          className="text-[#111827]"
        />
        <span>Support</span>
      </button>
    </div>
  )
}
