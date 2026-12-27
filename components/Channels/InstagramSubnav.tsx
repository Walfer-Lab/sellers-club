import Link from 'next/link'

export type IgSubnavTab = 'analytics' | 'messages' | 'comments' | 'reels'

const TABS: Array<{ key: IgSubnavTab; label: string; href: string }> = [
  { key: 'analytics', label: 'Analytics', href: '/dashboard/channels/instagram/analytics' },
  { key: 'messages', label: 'Messages', href: '/dashboard/channels/instagram/messages' },
  { key: 'comments', label: 'Comments', href: '/dashboard/channels/instagram/comments' },
  { key: 'reels', label: 'Reels', href: '/dashboard/channels/instagram/reels' },
]

export default function InstagramSubnav({ active }: { active: IgSubnavTab }) {
  return (
    <nav
      aria-label="Instagram channel views"
      className="grid grid-cols-4 w-full sm:w-fit sm:inline-flex items-center p-0.5 rounded-[10px] bg-[#F2F2F7]"
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active
        return (
          <Link
            key={tab.key}
            href={tab.href}
            className={`flex items-center justify-center px-2 sm:px-3.5 h-8 rounded-[8px] text-[12.5px] font-medium whitespace-nowrap transition-colors ${
              isActive
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-[#515154] hover:text-[#1D1D1F]'
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
