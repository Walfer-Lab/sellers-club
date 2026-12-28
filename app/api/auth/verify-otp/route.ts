// TEMP: META_REVIEW_BYPASS — safe to delete after Meta App Review

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isMetaReviewEmail, isMetaReviewOtpMatch } from '@/lib/meta-review-bypass'
import { ensureSellerStoreHandle } from '@/lib/seller/usernameServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'

const NO_STORE = { 'Cache-Control': 'no-store' }

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === request.nextUrl.host
  } catch {
    return false
  }
}

function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  return { url, key }
}

async function generateMagicLinkForReviewUser(email: string) {
  const admin = createAdminClient()

  let linkRes = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  })

  if (linkRes.error || !linkRes.data?.user?.id || !linkRes.data?.properties?.hashed_token) {
    // Ensure the review account exists and is confirmed, then retry link generation
    await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name: 'Meta Reviewer' },
    })

    linkRes = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    })
  }

  return { admin, linkRes }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403, headers: NO_STORE })
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown
      otp?: unknown
    } | null
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const otp = typeof body?.otp === 'string' ? body.otp.trim() : ''

    // TEMP: META_REVIEW_BYPASS — safe to delete after Meta App Review
    // Normal users proceed through the existing Supabase Auth OTP flow untouched
    if (!isMetaReviewEmail(email)) {
      return NextResponse.json({ ok: false, handled: false }, { headers: NO_STORE })
    }

    if (!isMetaReviewOtpMatch(email, otp)) {
      return NextResponse.json(
        {
          ok: false,
          handled: true,
          error: 'That code is incorrect or has expired. Please try again.',
        },
        { status: 401, headers: NO_STORE }
      )
    }

    const { admin, linkRes } = await generateMagicLinkForReviewUser(email)
    const authUserId = linkRes.data?.user?.id
    const hashedToken = linkRes.data?.properties?.hashed_token

    if (linkRes.error || !authUserId || !hashedToken) {
      return NextResponse.json(
        {
          ok: false,
          handled: true,
          error: 'Unable to start review session right now. Please try again.',
        },
        { status: 500, headers: NO_STORE }
      )
    }

    // Ensure seller profile row and unique 11-character storefront handle exist
    await admin
      .from('sellers')
      .upsert(
        {
          id: authUserId,
          email,
          full_name: 'Meta Reviewer',
        },
        { onConflict: 'id', ignoreDuplicates: true }
      )

    await ensureSellerStoreHandle(authUserId).catch(() => null)

    // Verify the magiclink token server-side so real @supabase/ssr session cookies are attached
    const { url, key } = getSupabasePublicConfig()
    const pendingCookies: Array<{
      name: string
      value: string
      options?: Parameters<NextResponse['cookies']['set']>[2]
    }> = []

    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            pendingCookies.push({ name, value, options })
          })
        },
      },
    })

    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: hashedToken,
      type: 'magiclink',
    })

    if (verifyError) {
      return NextResponse.json(
        {
          ok: false,
          handled: true,
          error: 'Unable to verify review session right now. Please try again.',
        },
        { status: 500, headers: NO_STORE }
      )
    }

    const response = NextResponse.json(
      { ok: true, handled: true },
      { headers: NO_STORE }
    )
    pendingCookies.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options)
    })
    return response
  } catch {
    return NextResponse.json(
      { ok: false, handled: false },
      { headers: NO_STORE }
    )
  }
}
