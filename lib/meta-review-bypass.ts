// TEMP: META_REVIEW_BYPASS — safe to delete after Meta App Review

import { safeEqual } from '@/lib/crypto'

if (typeof window !== 'undefined') {
  throw new Error('lib/meta-review-bypass.ts is server-only.')
}

function getBypassConfig(): { email: string; otp: string } | null {
  if (process.env.ALLOW_META_REVIEW_BYPASS !== 'true') {
    return null
  }
  const email = process.env.META_REVIEW_EMAIL?.trim().toLowerCase() ?? ''
  const otp = process.env.META_REVIEW_OTP?.trim() ?? ''
  if (!email || !otp) {
    return null
  }
  return { email, otp }
}

/**
 * Returns true strictly when the server bypass flag is enabled and the trimmed,
 * lowercased email matches `process.env.META_REVIEW_EMAIL`.
 */
export function isMetaReviewEmail(email: string): boolean {
  const cfg = getBypassConfig()
  if (!cfg || typeof email !== 'string') return false
  const normalized = email.trim().toLowerCase()
  if (!normalized) return false
  return safeEqual(normalized, cfg.email)
}

/**
 * Returns true strictly when the server bypass flag is enabled and both email
 * and OTP match `process.env.META_REVIEW_EMAIL` and `process.env.META_REVIEW_OTP`.
 */
export function isMetaReviewOtpMatch(email: string, otp: string): boolean {
  const cfg = getBypassConfig()
  if (!cfg || typeof email !== 'string' || typeof otp !== 'string') return false
  const normalizedEmail = email.trim().toLowerCase()
  const normalizedOtp = otp.trim()
  if (!normalizedEmail || !normalizedOtp) return false
  return safeEqual(normalizedEmail, cfg.email) && safeEqual(normalizedOtp, cfg.otp)
}
