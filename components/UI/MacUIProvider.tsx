'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  AlertCircleIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'

export type ToastTone = 'success' | 'error' | 'info'

interface ToastItem {
  id: string
  message: string
  tone: ToastTone
}

interface MacUIContextValue {
  activeModalId: string | null
  openModal: (id: string) => void
  closeModal: (id?: string) => void
  toast: {
    show: (message: string, tone?: ToastTone) => void
    success: (message: string) => void
    error: (message: string) => void
    info: (message: string) => void
  }
}

const TOAST_DURATION_MS = 3500
const MacUIContext = createContext<MacUIContextValue | null>(null)

const TOAST_STYLES: Record<ToastTone, { icon: typeof CheckmarkCircle02Icon; iconClass: string }> = {
  success: { icon: CheckmarkCircle02Icon, iconClass: 'text-[#1B6B33]' },
  error: { icon: AlertCircleIcon, iconClass: 'text-[#B42318]' },
  info: { icon: InformationCircleIcon, iconClass: 'text-[#0071E3]' },
}

export function MacUIProvider({ children }: { children: React.ReactNode }) {
  const [activeModalId, setActiveModalId] = useState<string | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<string, number>>(new Map())

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId))
      timers.clear()
    }
  }, [])

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

      setToasts((prev) => [...prev.slice(-2), { id, message, tone }])

      const timer = window.setTimeout(() => {
        dismissToast(id)
      }, TOAST_DURATION_MS)
      timersRef.current.set(id, timer)
    },
    [dismissToast]
  )

  const openModal = useCallback((id: string) => {
    setActiveModalId(id)
  }, [])

  const closeModal = useCallback((id?: string) => {
    setActiveModalId((current) => (!id || current === id ? null : current))
  }, [])

  const value = useMemo<MacUIContextValue>(
    () => ({
      activeModalId,
      openModal,
      closeModal,
      toast: {
        show: showToast,
        success: (msg: string) => showToast(msg, 'success'),
        error: (msg: string) => showToast(msg, 'error'),
        info: (msg: string) => showToast(msg, 'info'),
      },
    }),
    [activeModalId, openModal, closeModal, showToast]
  )

  return (
    <MacUIContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-[90] flex flex-col items-center sm:items-end gap-2 w-[calc(100%-2rem)] sm:w-auto max-w-sm"
      >
        {toasts.map((item) => {
          const meta = TOAST_STYLES[item.tone]
          return (
            <div
              key={item.id}
              role="status"
              className="pointer-events-auto ui-popover ui-animate-modal inline-flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-[13px] font-medium text-[#1D1D1F] max-w-full"
            >
              <HugeiconsIcon
                icon={meta.icon}
                size={16}
                strokeWidth={2}
                className={`${meta.iconClass} shrink-0`}
              />
              <span className="truncate leading-snug">{item.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Dismiss notification"
                className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F] transition-colors cursor-pointer shrink-0"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={2} />
              </button>
            </div>
          )
        })}
      </div>
    </MacUIContext.Provider>
  )
}

export function useMacUI() {
  const ctx = useContext(MacUIContext)
  if (!ctx) {
    throw new Error('useMacUI must be used inside <MacUIProvider>.')
  }
  return ctx
}

export function useToast() {
  return useMacUI().toast
}
