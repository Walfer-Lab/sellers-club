import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { resolveMetaLoginBaseUrl } from '@/lib/instagram/config'
import { createClient } from '@/utils/SupabaseServer'

const STATE_COOKIE = 'mm_ig_oauth_state'

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.redirect(
      new URL('/login?next=/dashboard/channels/instagram', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000')
    )
  }

  const metaLoginUrl = resolveMetaLoginBaseUrl()
  const state = crypto.randomBytes(24).toString('hex')
  const redirectUrl = new URL(metaLoginUrl)
  redirectUrl.searchParams.set('state', state)

  const response = NextResponse.redirect(redirectUrl.toString(), {
    headers: { 'Cache-Control': 'no-store' },
  })
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  })
  return response
}
