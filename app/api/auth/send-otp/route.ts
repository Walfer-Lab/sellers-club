// TEMP: META_REVIEW_BYPASS — safe to delete after Meta App Review

import { NextResponse, type NextRequest } from 'next/server'
import { isMetaReviewEmail } from '@/lib/meta-review-bypass'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === request.nextUrl.host
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
  }

  try {
    const body = (await request.json().catch(() => null)) as { email?: unknown } | null
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''

    if (!EMAIL_REGEX.test(email) || email.length > 254) {
      return NextResponse.json(
        { ok: false, handled: false, error: 'Please enter a valid email address.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    // TEMP: META_REVIEW_BYPASS — safe to delete after Meta App Review
    // Skip email delivery strictly for the configured Meta App Review account
    if (isMetaReviewEmail(email)) {
      return NextResponse.json(
        { ok: true, handled: true },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    }

    // Normal users proceed through the existing Supabase Auth OTP flow untouched
    return NextResponse.json(
      { ok: true, handled: false },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { ok: false, handled: false },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
