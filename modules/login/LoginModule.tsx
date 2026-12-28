'use client'

import { useState, useRef, useCallback, useMemo, useEffect } from 'react'
import Link from 'next/link'
import {
  AlertCircleIcon,
  ArrowLeft02Icon,
  Loading03Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { createClient } from '@/utils/SupabaseClient'
import { sanitizeNextPath } from '@/utils/authRedirect'
import { trackSellerLogin } from '@/lib/analytics'

const OTP_LENGTH = 6
const RESEND_COOLDOWN_SEC = 60
const MAX_VERIFY_ATTEMPTS = 5
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function mapSendError(error: { status?: number }): string {
  if (error.status === 429) return 'Too many requests. Please wait a minute and try again.'
  if (error.status === 422 || error.status === 400) {
    return 'Please enter a valid email address.'
  }
  if (error.status != null && error.status >= 500) {
    return 'Our email service is temporarily unavailable. Please try again shortly.'
  }
  return 'Could not send a verification code. Please try again.'
}

function mapVerifyError(error: { status?: number }): string {
  if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.'
  if (error.status === 403 || error.status === 401) {
    return 'That code is incorrect or has expired. Please try again.'
  }
  return 'Invalid verification code. Please check and try again.'
}

export interface LoginModuleProps {
  nextPath?: string
  initialError?: string
}

export default function LoginModule({
  nextPath = '/dashboard',
  initialError = '',
}: LoginModuleProps) {
  const supabase = useMemo(() => createClient(), [])
  const safeNextPath = useMemo(() => sanitizeNextPath(nextPath), [nextPath])

  const [step, setStep] = useState<'email' | 'otp'>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState<string[]>(() => Array(OTP_LENGTH).fill(''))
  const [loadingAction, setLoadingAction] = useState<'otp' | 'verify' | 'google' | null>(null)
  const [errorMsg, setErrorMsg] = useState(initialError)
  const [cooldown, setCooldown] = useState(0)
  const [verifyAttempts, setVerifyAttempts] = useState(0)

  const inputRefs = useRef<(HTMLInputElement | null)[]>([])
  const busyRef = useRef(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const isBusy = loadingAction !== null

  const handleSendOtp = useCallback(async () => {
    const addr = email.trim().toLowerCase()
    setErrorMsg('')

    if (!EMAIL_REGEX.test(addr) || addr.length > 254) {
      setErrorMsg('Please enter a valid email address.')
      return
    }
    if (cooldown > 0 || busyRef.current) return

    busyRef.current = true
    setLoadingAction('otp')
    try {
      // TEMP: META_REVIEW_BYPASS — safe to delete after Meta App Review
      const bypassRes = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: addr }),
      }).catch(() => null)
      if (bypassRes?.ok) {
        const bypassData = (await bypassRes.json().catch(() => null)) as {
          handled?: boolean
        } | null
        if (bypassData?.handled === true) {
          setEmail(addr)
          setOtp(Array(OTP_LENGTH).fill(''))
          setVerifyAttempts(0)
          setStep('otp')
          setCooldown(RESEND_COOLDOWN_SEC)
          window.setTimeout(() => inputRefs.current[0]?.focus(), 50)
          return
        }
      }

      const { error } = await supabase.auth.signInWithOtp({
        email: addr,
        options: {
          shouldCreateUser: true,
        },
      })
      if (error) {
        setErrorMsg(mapSendError(error))
        return
      }
      setEmail(addr)
      setOtp(Array(OTP_LENGTH).fill(''))
      setVerifyAttempts(0)
      setStep('otp')
      setCooldown(RESEND_COOLDOWN_SEC)
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50)
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.')
    } finally {
      busyRef.current = false
      setLoadingAction(null)
    }
  }, [email, cooldown, supabase])

  const handleGoogleLogin = useCallback(async () => {
    if (busyRef.current) return
    setErrorMsg('')
    busyRef.current = true
    setLoadingAction('google')

    try {
      const callbackUrl = new URL('/auth/callback', window.location.origin)
      if (safeNextPath !== '/dashboard') {
        callbackUrl.searchParams.set('next', safeNextPath)
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            prompt: 'select_account',
          },
        },
      })

      if (error) {
        setErrorMsg('Google sign-in could not be started. Please try again.')
        busyRef.current = false
        setLoadingAction(null)
      }
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.')
      busyRef.current = false
      setLoadingAction(null)
    }
  }, [safeNextPath, supabase])

  const handleVerifyOtp = useCallback(async () => {
    const code = otp.join('')
    setErrorMsg('')

    if (code.length < OTP_LENGTH) {
      setErrorMsg(`Please enter the complete ${OTP_LENGTH}-digit code.`)
      return
    }
    if (verifyAttempts >= MAX_VERIFY_ATTEMPTS) {
      setErrorMsg('Too many incorrect attempts. Please request a new code.')
      return
    }
    if (busyRef.current) return

    busyRef.current = true
    setLoadingAction('verify')
    try {
      // TEMP: META_REVIEW_BYPASS — safe to delete after Meta App Review
      const bypassRes = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: code,
        }),
      }).catch(() => null)
      if (bypassRes) {
        const bypassData = (await bypassRes.json().catch(() => null)) as {
          ok?: boolean
          handled?: boolean
          error?: string
        } | null
        if (bypassData?.handled === true) {
          if (bypassRes.ok && bypassData.ok === true) {
            trackSellerLogin('email_otp')
            window.location.assign(safeNextPath)
            return
          }
          setVerifyAttempts((prev) => prev + 1)
          setErrorMsg(
            bypassData.error ||
              'That code is incorrect or has expired. Please try again.'
          )
          setOtp(Array(OTP_LENGTH).fill(''))
          inputRefs.current[0]?.focus()
          return
        }
      }

      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code,
        type: 'email',
      })
      if (error) {
        setVerifyAttempts((prev) => prev + 1)
        setErrorMsg(mapVerifyError(error))
        setOtp(Array(OTP_LENGTH).fill(''))
        inputRefs.current[0]?.focus()
        return
      }

      trackSellerLogin('email_otp')
      window.location.assign(safeNextPath)
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.')
    } finally {
      busyRef.current = false
      setLoadingAction(null)
    }
  }, [otp, verifyAttempts, email, safeNextPath, supabase])

  const handleOtpChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
      const value = e.target.value.replace(/\D/g, '')
      if (errorMsg) setErrorMsg('')

      if (!value) {
        const next = [...otp]
        next[index] = ''
        setOtp(next)
        return
      }

      if (value.length > 1) {
        const digits = value.slice(0, OTP_LENGTH).split('')
        const next = Array(OTP_LENGTH).fill('')
        digits.forEach((d, i) => {
          next[i] = d
        })
        setOtp(next)
        inputRefs.current[Math.min(digits.length, OTP_LENGTH) - 1]?.focus()
        return
      }

      const next = [...otp]
      next[index] = value
      setOtp(next)
      if (index < OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus()
      }
    },
    [otp, errorMsg]
  )

  const handleOtpKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
      if (e.key === 'Backspace' && !otp[index] && index > 0) {
        e.preventDefault()
        const next = [...otp]
        next[index - 1] = ''
        setOtp(next)
        inputRefs.current[index - 1]?.focus()
        return
      }
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault()
        inputRefs.current[index - 1]?.focus()
        return
      }
      if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
        e.preventDefault()
        inputRefs.current[index + 1]?.focus()
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        void handleVerifyOtp()
      }
    },
    [otp, handleVerifyOtp]
  )

  const handleOtpPaste = useCallback((e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH)
    if (!pasted) return
    e.preventDefault()
    setErrorMsg('')
    const next = Array(OTP_LENGTH).fill('')
    pasted.split('').forEach((d, i) => {
      next[i] = d
    })
    setOtp(next)
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH) - 1]?.focus()
  }, [])

  const isOtpComplete = otp.join('').length === OTP_LENGTH

  return (
    <div className="w-full max-w-[330px] mx-auto">
      {/* Stacked minimalist heading */}
      <div className="mb-5">
        <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] leading-[1.28] text-[#111827]">
          {step === 'email' ? (
            <>
              Welcome to Metricmart.
              <span className="block whitespace-nowrap text-[#8C939D]">
                Sell digital assets effortlessly.
              </span>
            </>
          ) : (
            <>
              Check your email.
              <span className="block whitespace-nowrap text-[#8C939D]">
                Enter your 6-digit login code.
              </span>
            </>
          )}
        </h1>
        {step === 'otp' && (
          <p className="mt-2 text-[12.5px] font-medium text-[#6B7280] break-all">
            Sent to <span className="font-semibold text-[#111827]">{email}</span>
          </p>
        )}
      </div>

      {/* Safe mapped error feedback */}
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-[10px] border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2"
        >
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={15}
            strokeWidth={2}
            className="text-[#E11D48] shrink-0 mt-0.5"
          />
          <p className="text-[12.5px] font-medium text-[#9F1239] leading-snug">
            {errorMsg}
          </p>
        </div>
      )}

      {step === 'email' ? (
        <div className="space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSendOtp()
            }}
            noValidate
            className="space-y-2.5"
          >
            <div>
              <label htmlFor="login-email" className="sr-only">
                Email address
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                required
                placeholder="hello@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (errorMsg) setErrorMsg('')
                }}
                disabled={isBusy}
                className="w-full h-[38px] rounded-[9px] border border-[#D7DCE2] bg-white px-3 text-[13.5px] font-medium text-[#111827] placeholder:text-[#9CA3AF] caret-[#2F9BFF] outline-none transition-colors focus:border-[#2F9BFF] disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="flex h-[38px] w-full items-center justify-center gap-2 rounded-[9px] bg-[#2F9BFF] px-3.5 py-2 text-[13.5px] font-semibold text-white shadow-[0_1px_2px_rgba(47,155,255,0.26)] transition-colors hover:bg-[#1E8CF5] active:bg-[#157FE6] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {loadingAction === 'otp' && (
                <HugeiconsIcon icon={Loading03Icon} size={15} className="animate-spin" />
              )}
              <span>{loadingAction === 'otp' ? 'Sending code…' : 'Continue'}</span>
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 py-0.5" aria-hidden="true">
            <span className="h-px flex-1 bg-[#ECEEF1]" />
            <span className="text-[11px] font-medium text-[#8C939D]">or</span>
            <span className="h-px flex-1 bg-[#ECEEF1]" />
          </div>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={() => void handleGoogleLogin()}
            disabled={isBusy}
            className="flex h-[38px] w-full items-center justify-center gap-2 rounded-[9px] border border-[#DCE0E5] bg-white px-3.5 py-2 text-[13.5px] font-medium text-[#1F2937] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-[#F8FAFC] hover:border-[#C8CDD4] active:bg-[#F1F5F9] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {loadingAction === 'google' ? (
              <HugeiconsIcon icon={Loading03Icon} size={15} className="animate-spin text-[#4B5563]" />
            ) : (
              <GoogleLogo />
            )}
            <span>
              {loadingAction === 'google' ? 'Redirecting…' : 'Continue with Google'}
            </span>
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleVerifyOtp()
          }}
          className="space-y-3.5"
        >
          <div
            className="grid grid-cols-6 gap-2"
            onPaste={handleOtpPaste}
            role="group"
            aria-label="6-digit verification code"
          >
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el
                }}
                id={`otp-digit-${index}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                value={digit}
                onChange={(e) => handleOtpChange(e, index)}
                onKeyDown={(e) => handleOtpKeyDown(e, index)}
                onFocus={(e) => e.currentTarget.select()}
                maxLength={OTP_LENGTH}
                disabled={isBusy}
                className={`h-11 w-full rounded-[9px] border text-center text-[16px] font-semibold tabular-nums text-[#111827] caret-[#2F9BFF] outline-none transition-colors focus:border-[#2F9BFF] disabled:opacity-60 ${
                  digit ? 'border-[#9CA3AF] bg-white' : 'border-[#D7DCE2] bg-[#FAFAFB]'
                }`}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={isBusy || !isOtpComplete || verifyAttempts >= MAX_VERIFY_ATTEMPTS}
            className="flex h-[38px] w-full items-center justify-center gap-2 rounded-[9px] bg-[#2F9BFF] px-3.5 py-2 text-[13.5px] font-semibold text-white shadow-[0_1px_2px_rgba(47,155,255,0.26)] transition-colors hover:bg-[#1E8CF5] active:bg-[#157FE6] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
          >
            {loadingAction === 'verify' && (
              <HugeiconsIcon icon={Loading03Icon} size={15} className="animate-spin" />
            )}
            <span>{loadingAction === 'verify' ? 'Verifying…' : 'Verify & sign in'}</span>
          </button>

          <div className="flex items-center justify-between pt-1 text-[12.5px]">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setStep('email')
                setErrorMsg('')
                setOtp(Array(OTP_LENGTH).fill(''))
                setCooldown(0)
                setVerifyAttempts(0)
              }}
              className="inline-flex items-center gap-1 font-medium text-[#6B7280] transition-colors hover:text-[#111827] disabled:opacity-50 cursor-pointer"
            >
              <HugeiconsIcon icon={ArrowLeft02Icon} size={14} strokeWidth={1.9} />
              <span>Change email</span>
            </button>

            <button
              type="button"
              disabled={cooldown > 0 || isBusy}
              onClick={() => void handleSendOtp()}
              className="font-semibold text-[#111827] hover:underline disabled:text-[#9CA3AF] disabled:no-underline disabled:cursor-not-allowed cursor-pointer"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}

      {/* Terms notice */}
      <p className="mt-5 text-center text-[11px] leading-[1.6] text-[#7E8590]">
        By continuing, you consent to our{' '}
        <Link
          href="/terms"
          className="font-medium text-[#111827] hover:underline underline-offset-2"
        >
          Terms of Service
        </Link>
        ,{' '}
        <Link
          href="/privacy"
          className="font-medium text-[#111827] hover:underline underline-offset-2"
        >
          Privacy Policy
        </Link>
        , and{' '}
        <Link
          href="/data-use"
          className="font-medium text-[#111827] hover:underline underline-offset-2"
        >
          Data Use Policy
        </Link>
        .
      </p>
    </div>
  )
}

function GoogleLogo() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  )
}
