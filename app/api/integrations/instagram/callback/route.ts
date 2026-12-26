import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { encryptSecret, safeEqual } from '@/lib/crypto'
import {
  exchangeCodeForShortToken,
  exchangeForLongLivedToken,
  fetchConnectedIgAccount,
  subscribeAccountWebhooks,
} from '@/lib/instagram/graph'

const STATE_COOKIE = 'mm_ig_oauth_state'

function redirectToChannel(origin: string, query: string): NextResponse {
  const response = NextResponse.redirect(
    new URL(`/dashboard/channels/instagram${query}`, origin),
    {
      headers: {
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    }
  )
  response.cookies.set(STATE_COOKIE, '', { path: '/', maxAge: 0 })
  return response
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')?.trim()
  const state = searchParams.get('state')?.trim()
  const providerError = searchParams.get('error')

  if (providerError) {
    return redirectToChannel(origin, '?error=cancelled')
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.redirect(
      new URL('/login?next=/dashboard/channels/instagram', origin),
      { headers: { 'Cache-Control': 'no-store' } }
    )
  }

  // Validate CSRF state cookie if initiated via /api/integrations/instagram/start
  const expectedState = request.cookies.get(STATE_COOKIE)?.value ?? ''
  if (expectedState && (!state || !safeEqual(state, expectedState))) {
    return redirectToChannel(origin, '?error=invalid_state')
  }

  if (!code) {
    return redirectToChannel(origin, '?error=missing_code')
  }

  const callbackUri =
    process.env.META_REDIRECT_URI?.trim() ||
    `${origin}/api/integrations/instagram/callback`

  try {
    // 1. Exchange code -> short-lived token
    const shortToken = await exchangeCodeForShortToken(code, callbackUri)

    // 2. Upgrade -> 60-day long-lived token via graph.facebook.com/v21.0
    const { accessToken, expiresAt } = await exchangeForLongLivedToken(shortToken)

    // 3. Fetch connected Instagram Professional account ID, username, and avatar
    const igProfile = await fetchConnectedIgAccount(accessToken)

    // 4. Encrypt token server-side (AES-256-GCM) and upsert into ig_accounts
    const accessTokenEncrypted = encryptSecret(accessToken)
    const admin = createAdminClient()

    const { error: upsertError } = await admin.from('ig_accounts').upsert(
      {
        seller_id: user.id,
        ig_user_id: igProfile.igUserId,
        username: igProfile.username,
        profile_pic_url: igProfile.profilePicUrl,
        access_token_encrypted: accessTokenEncrypted,
        token_expires_at: expiresAt,
        is_connected: true,
      },
      { onConflict: 'ig_user_id' }
    )

    if (upsertError) {
      return redirectToChannel(origin, '?error=save_failed')
    }

    // 5. Subscribe account to Instagram webhooks
    await subscribeAccountWebhooks(igProfile.igUserId, accessToken).catch(() => {
      // Account is saved; webhook subscription can be retried if Meta denies fields temporarily
    })

    return redirectToChannel(origin, '?connected=true')
  } catch {
    return redirectToChannel(origin, '?error=oauth_failed')
  }
}
