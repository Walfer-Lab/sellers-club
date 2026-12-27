import { revalidatePath } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { encryptSecret, safeEqual } from '@/lib/crypto'
import { resolveInstagramRedirectUri } from '@/lib/instagram/config'
import {
  NoInstagramAccountError,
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
  response.cookies.set(STATE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return response
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')?.trim()
  const state = searchParams.get('state')?.trim()
  const providerError = searchParams.get('error')
  const providerErrorDesc = searchParams.get('error_description')

  if (providerError) {
    console.error('[Instagram OAuth] Provider returned error', {
      error: providerError,
      description: providerErrorDesc ?? null,
    })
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

  const expectedState = request.cookies.get(STATE_COOKIE)?.value ?? ''
  if (expectedState && (!state || !safeEqual(state, expectedState))) {
    console.error('[Instagram OAuth] State validation mismatch', {
      hasCookie: Boolean(expectedState),
      hasStateParam: Boolean(state),
    })
    return redirectToChannel(origin, '?error=invalid_state')
  }

  if (!code) {
    console.error('[Instagram OAuth] Missing authorization code in callback')
    return redirectToChannel(origin, '?error=missing_code')
  }

  const callbackUri = resolveInstagramRedirectUri(origin)
  let step = 'exchange_code_for_short_token'

  try {
    // 1. Exchange code -> access token (exact same redirect_uri used in /start)
    const initialToken = await exchangeCodeForShortToken(code, callbackUri)

    // 2. Safely attempt upgrade -> 60-day long-lived token.
    // Unified Login may already return a non-expiring Business Integration System User token;
    // keep the valid step-1 token if Meta declines fb_exchange_token.
    step = 'exchange_long_lived_token'
    let accessToken = initialToken
    let expiresAt: string | null = null
    try {
      const upgraded = await exchangeForLongLivedToken(initialToken)
      accessToken = upgraded.accessToken
      expiresAt = upgraded.expiresAt
    } catch (exchangeErr) {
      console.warn(
        '[Instagram OAuth] Proceeding with initial token (long-lived exchange skipped)',
        {
          message: exchangeErr instanceof Error ? exchangeErr.message : 'Unknown error',
        }
      )
    }

    // 3. Fetch connected Instagram account via /me/assigned_instagram_accounts (or /me/accounts fallback)
    step = 'fetch_connected_ig_account'
    const igProfile = await fetchConnectedIgAccount(accessToken)

    // 4. Encrypt token server-side (AES-256-GCM) and upsert into ig_accounts
    step = 'encrypt_and_save_ig_account'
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
      console.error('[Instagram OAuth] Failed to save ig_accounts row', {
        code: upsertError.code ?? null,
        message: upsertError.message,
      })
      return redirectToChannel(origin, '?error=save_failed')
    }

    // 5. Subscribe account to Instagram webhooks (non-fatal if Meta temporarily denies)
    step = 'subscribe_account_webhooks'
    try {
      await subscribeAccountWebhooks(igProfile.igUserId, accessToken)
      console.info('[Instagram OAuth]', {
        event: 'ig_webhook_subscription_succeeded',
        igUserId: igProfile.igUserId,
        subscribedFields: 'comments,messages,messaging_postbacks',
      })
    } catch (err) {
      console.error('[Instagram OAuth]', {
        event: 'ig_webhook_subscription_failed',
        igUserId: igProfile.igUserId,
        subscribedFields: 'comments,messages,messaging_postbacks',
        message: err instanceof Error ? err.message : 'Unknown error',
      })
    }

    revalidatePath('/dashboard', 'layout')
    return redirectToChannel(origin, '?connected=true')
  } catch (err) {
    if (err instanceof NoInstagramAccountError) {
      console.error('[Instagram OAuth] No Instagram account shared during login', {
        step,
        redirectUri: callbackUri,
      })
      return redirectToChannel(origin, '?error=no_instagram_account')
    }
    console.error('[Instagram OAuth] Callback failed', {
      step,
      redirectUri: callbackUri,
      message: err instanceof Error ? err.message : 'Unknown error',
    })
    return redirectToChannel(origin, '?error=oauth_failed')
  }
}
