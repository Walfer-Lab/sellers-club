import crypto from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import {
  resolveAppBaseUrl,
  resolveInstagramRedirectUri,
  resolveMetaLoginBaseUrl,
} from '@/lib/instagram/config'
import { createClient } from '@/utils/SupabaseServer'

const STATE_COOKIE = 'mm_ig_oauth_state'

export async function GET(request: NextRequest) {
  const appBase = resolveAppBaseUrl(request.nextUrl.origin)
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.redirect(
      new URL('/login?next=/dashboard/channels/instagram', appBase)
    )
  }

  const metaLoginUrl = resolveMetaLoginBaseUrl()
  const redirectUri = resolveInstagramRedirectUri(request.nextUrl.origin)
  const state = crypto.randomBytes(24).toString('hex')

  const redirectUrl = new URL(metaLoginUrl)
  // Guarantee /start and /callback always send the exact same redirect_uri
  redirectUrl.searchParams.set('redirect_uri', redirectUri)
  redirectUrl.searchParams.set('state', state)

  // Always enforce the real Meta App ID if META_APP_ID is configured
  const explicitAppId = process.env.META_APP_ID?.trim()
  if (explicitAppId) {
    redirectUrl.searchParams.set('client_id', explicitAppId)
  }
  const explicitConfigId = process.env.META_CONFIG_ID?.trim()
  if (explicitConfigId) {
    redirectUrl.searchParams.set('config_id', explicitConfigId)
  }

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
