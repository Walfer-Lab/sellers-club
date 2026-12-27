'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import { Search01Icon } from '@hugeicons/core-free-icons'
import Select, { type SelectOption } from '@/components/UI/Select'
import type { IgMessageStep } from '@/lib/instagram/analyticsServer'

const STEP_OPTIONS: SelectOption<IgMessageStep>[] = [
  { value: 'all', label: 'All steps' },
  { value: 'message_received', label: 'Message received' },
  { value: 'payment_pending', label: 'Payment pending' },
  { value: 'purchased', label: 'Purchased' },
]

export default function MessagesFilterBar({
  initialStep,
  initialQuery,
}: {
  initialStep: IgMessageStep
  initialQuery: string
}) {
  const router = useRouter()
  const [query, setQuery] = useState(initialQuery)

  const navigate = (nextStep: IgMessageStep, nextQuery: string) => {
    const params = new URLSearchParams()
    if (nextStep !== 'all') params.set('step', nextStep)
    if (nextQuery.trim()) params.set('q', nextQuery.trim())
    const qs = params.toString()
    router.push(`/dashboard/channels/instagram/messages${qs ? `?${qs}` : ''}`)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        navigate(initialStep, query)
      }}
      className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="relative w-full sm:w-72">
        <HugeiconsIcon
          icon={Search01Icon}
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#86868B] pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search username or comment..."
          aria-label="Search messaged users"
          className="ui-input h-9 w-full pl-9 pr-3 text-[13px]"
        />
      </div>

      <Select<IgMessageStep>
        ariaLabel="Filter by step"
        value={initialStep}
        onChange={(nextStep) => navigate(nextStep, query)}
        options={STEP_OPTIONS}
        size="sm"
        align="right"
        className="w-full sm:w-44 shrink-0"
      />
    </form>
  )
}
