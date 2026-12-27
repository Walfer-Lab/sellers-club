import { createServerClient } from '@supabase/ssr'
import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { sanitizeNextPath } from '@/utils/authRedirect'
import { ensureSellerStoreHandle } from '@/lib/seller/usernameServer'

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  'email',
  'magiclink',
  'signup',
  'recovery',
  'invite',
  'email_change',
])

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
}

function buildLoginErrorUrl(origin: string, code: string, nextPath: string): string {
  const loginUrl = new URL('/login', origin)
  loginUrl.searchParams.set('error', code)
  if (nextPath !== '/dashboard') {
    loginUrl.searchParams.set('next', nextPath)
  }
  return loginUrl.toString()
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const rawType = searchParams.get('type') as EmailOtpType | null
  const providerError = searchParams.get('error')
  const nextPath = sanitizeNextPath(searchParams.get('next'))

  if (providerError) {
    const errorKey =
      providerError === 'access_denied' ? 'access_denied' : 'oauth_failed'
    return NextResponse.redirect(buildLoginErrorUrl(origin, errorKey, nextPath), {
      headers: SECURITY_HEADERS,
    })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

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

  let redirectTarget = buildLoginErrorUrl(origin, 'invalid_request', nextPath)

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && data?.user?.id) {
      await ensureSellerStoreHandle(data.user.id).catch(() => null)
    }
    redirectTarget = error
      ? buildLoginErrorUrl(origin, 'oauth_failed', nextPath)
      : `${origin}${nextPath}`
  } else if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType)) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: rawType,
    })
    if (!error && data?.user?.id) {
      await ensureSellerStoreHandle(data.user.id).catch(() => null)
    }
    redirectTarget = error
      ? buildLoginErrorUrl(origin, 'invalid_request', nextPath)
      : `${origin}${nextPath}`
  }

  const finalResponse = NextResponse.redirect(redirectTarget, {
    headers: SECURITY_HEADERS,
  })
  pendingCookies.forEach(({ name, value, options }) => {
    finalResponse.cookies.set(name, value, options)
  })
  return finalResponse
}
