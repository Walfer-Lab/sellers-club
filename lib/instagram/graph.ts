if (typeof window !== 'undefined') {
  throw new Error('lib/instagram/graph.ts is server-only.')
}

const GRAPH_BASE = 'https://graph.facebook.com/v21.0'
const GRAPH_TIMEOUT_MS = 8000

export interface IgProfileInfo {
  igUserId: string
  username: string
  profilePicUrl: string | null
}

export interface IgMediaReel {
  id: string
  caption: string
  thumbnailUrl: string | null
  permalink: string | null
  mediaType: string
  timestamp: string | null
}

interface GraphErrorPayload {
  error?: {
    message?: string
    type?: string
    code?: number
    error_subcode?: number
  }
}

async function graphRequest<T>(
  url: string,
  init: RequestInit = {},
  contextLabel = 'graph_request'
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      ...(init.headers ?? {}),
    },
  })

  const payload = (await res.json().catch(() => ({}))) as T & GraphErrorPayload
  if (!res.ok) {
    const errObj = payload?.error
    const errMsg = errObj?.message || `Meta Graph API error (${res.status})`
    // Safe structured logging — never prints secrets, access tokens, or OAuth codes
    console.error('[Instagram Graph API] Request failed', {
      step: contextLabel,
      status: res.status,
      code: errObj?.code ?? null,
      subcode: errObj?.error_subcode ?? null,
      type: errObj?.type ?? null,
      message: errMsg,
    })
    throw new Error(errMsg)
  }
  return payload
}

function getMetaCredentials() {
  const appId = process.env.META_APP_ID?.trim()
  const appSecret = process.env.META_APP_SECRET?.trim()
  if (!appId || !appSecret) {
    throw new Error('Missing META_APP_ID or META_APP_SECRET environment variables.')
  }
  return { appId, appSecret }
}

export async function exchangeCodeForShortToken(
  code: string,
  redirectUri: string
): Promise<string> {
  const { appId, appSecret } = getMetaCredentials()
  const url = new URL(`${GRAPH_BASE}/oauth/access_token`)
  url.searchParams.set('client_id', appId)
  url.searchParams.set('client_secret', appSecret)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('code', code)

  const data = await graphRequest<{ access_token?: string }>(
    url.toString(),
    {},
    'exchange_code_for_short_token'
  )
  if (!data.access_token) {
    throw new Error('Meta did not return an access token.')
  }
  return data.access_token
}

export async function exchangeForLongLivedToken(
  shortLivedToken: string
): Promise<{ accessToken: string; expiresAt: string }> {
  const { appId, appSecret } = getMetaCredentials()
  const url = new URL(`${GRAPH_BASE}/oauth/access_token`)
  url.searchParams.set('grant_type', 'fb_exchange_token')
  url.searchParams.set('client_id', appId)
  url.searchParams.set('client_secret', appSecret)
  url.searchParams.set('fb_exchange_token', shortLivedToken)

  const data = await graphRequest<{
    access_token?: string
    expires_in?: number
  }>(url.toString(), {}, 'exchange_long_lived_token')

  if (!data.access_token) {
    throw new Error('Failed to upgrade to a 60-day long-lived token.')
  }

  const expiresInSec =
    typeof data.expires_in === 'number' && data.expires_in > 0
      ? data.expires_in
      : 60 * 24 * 60 * 60

  return {
    accessToken: data.access_token,
    expiresAt: new Date(Date.now() + expiresInSec * 1000).toISOString(),
  }
}

export async function fetchConnectedIgAccount(
  accessToken: string
): Promise<IgProfileInfo> {
  // Meta Unified Login via Facebook Pages -> linked Instagram Professional account
  const pagesUrl = new URL(`${GRAPH_BASE}/me/accounts`)
  pagesUrl.searchParams.set(
    'fields',
    'instagram_business_account{id,username,profile_picture_url}'
  )
  pagesUrl.searchParams.set('access_token', accessToken)

  try {
    const pagesData = await graphRequest<{
      data?: Array<{
        instagram_business_account?: {
          id?: string
          username?: string
          profile_picture_url?: string
        }
      }>
    }>(pagesUrl.toString(), {}, 'fetch_pages_ig_account')

    const igAccount = pagesData.data?.find(
      (page) => page.instagram_business_account?.id
    )?.instagram_business_account

    if (igAccount?.id && igAccount?.username) {
      return {
        igUserId: String(igAccount.id),
        username: String(igAccount.username),
        profilePicUrl: igAccount.profile_picture_url ?? null,
      }
    }
  } catch {
    // Fall through to direct /me lookup if token is scoped directly to Instagram
  }

  const meUrl = new URL(`${GRAPH_BASE}/me`)
  meUrl.searchParams.set('fields', 'id,username,profile_picture_url')
  meUrl.searchParams.set('access_token', accessToken)

  const me = await graphRequest<{
    id?: string
    username?: string
    profile_picture_url?: string
  }>(meUrl.toString(), {}, 'fetch_me_ig_account')

  if (!me.id || !me.username) {
    throw new Error(
      'No Instagram Professional account found. Ensure your account is Public Professional and linked.'
    )
  }

  return {
    igUserId: String(me.id),
    username: String(me.username),
    profilePicUrl: me.profile_picture_url ?? null,
  }
}

export async function subscribeAccountWebhooks(
  igUserId: string,
  accessToken: string
): Promise<void> {
  const url = new URL(`${GRAPH_BASE}/${encodeURIComponent(igUserId)}/subscribed_apps`)
  url.searchParams.set('subscribed_fields', 'comments,messages,messaging_postbacks')
  url.searchParams.set('access_token', accessToken)

  await graphRequest<{ success?: boolean }>(
    url.toString(),
    { method: 'POST' },
    'subscribe_account_webhooks'
  )
}

export async function fetchSellerReels(
  igUserId: string,
  accessToken: string,
  limit = 24
): Promise<IgMediaReel[]> {
  const url = new URL(`${GRAPH_BASE}/${encodeURIComponent(igUserId)}/media`)
  url.searchParams.set(
    'fields',
    'id,caption,media_type,media_product_type,thumbnail_url,media_url,permalink,timestamp'
  )
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('access_token', accessToken)

  const res = await graphRequest<{
    data?: Array<{
      id: string
      caption?: string
      media_type?: string
      media_product_type?: string
      thumbnail_url?: string
      media_url?: string
      permalink?: string
      timestamp?: string
    }>
  }>(url.toString())

  const items = res.data ?? []
  const reels = items.filter(
    (item) => item.media_product_type === 'REELS' || item.media_type === 'VIDEO'
  )
  const source = reels.length > 0 ? reels : items

  return source.map((item) => ({
    id: String(item.id),
    caption: (item.caption ?? '').trim().slice(0, 220),
    thumbnailUrl: item.thumbnail_url ?? item.media_url ?? null,
    permalink: item.permalink ?? null,
    mediaType: item.media_product_type || item.media_type || 'MEDIA',
    timestamp: item.timestamp ?? null,
  }))
}

/**
 * Step 1 of Meta's 24-hour window flow:
 * Sends 1 Private Reply linked to a comment with a Postback/Quick Reply CTA.
 * Does NOT include the payment link yet—the buyer taps the CTA to open the 24h window.
 */
export async function sendPrivateCommentReply(params: {
  igUserId: string
  accessToken: string
  commentId: string
  welcomeMessage: string
  ctaButtonLabel: string
  sessionId: string
}): Promise<void> {
  const url = new URL(`${GRAPH_BASE}/${encodeURIComponent(params.igUserId)}/messages`)
  url.searchParams.set('access_token', params.accessToken)

  const safeLabel = params.ctaButtonLabel.trim().slice(0, 20) || 'Get Link'
  const safeWelcome = params.welcomeMessage.trim().slice(0, 600)

  await graphRequest(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { comment_id: params.commentId },
      message: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'button',
            text: safeWelcome,
            buttons: [
              {
                type: 'postback',
                title: safeLabel,
                payload: `GET_LINK:${params.sessionId}`,
              },
            ],
          },
        },
      },
    }),
  })
}

/**
 * Step 2 / Post-payment delivery inside the open 24-hour messaging window.
 */
export async function sendInstagramDirectMessage(params: {
  igUserId: string
  accessToken: string
  recipientIgsid: string
  text: string
  linkButton?: { label: string; url: string }
}): Promise<void> {
  const url = new URL(`${GRAPH_BASE}/${encodeURIComponent(params.igUserId)}/messages`)
  url.searchParams.set('access_token', params.accessToken)

  const messagePayload = params.linkButton
    ? {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'button',
            text: params.text.trim().slice(0, 600),
            buttons: [
              {
                type: 'web_url',
                url: params.linkButton.url,
                title: params.linkButton.label.trim().slice(0, 20) || 'Open Link',
              },
            ],
          },
        },
      }
    : {
        text: params.text.trim().slice(0, 1000),
      }

  await graphRequest(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { id: params.recipientIgsid },
      message: messagePayload,
    }),
  })
}

export async function replyToPublicComment(params: {
  accessToken: string
  commentId: string
  message: string
}): Promise<void> {
  const url = new URL(
    `${GRAPH_BASE}/${encodeURIComponent(params.commentId)}/replies`
  )
  url.searchParams.set('access_token', params.accessToken)

  await graphRequest(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message.trim().slice(0, 300),
    }),
  })
}
