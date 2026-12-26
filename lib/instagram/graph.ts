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

export class NoInstagramAccountError extends Error {
  readonly code = 'no_instagram_account'
  constructor(
    message = 'No Instagram Professional account was shared during Meta login.'
  ) {
    super(message)
    this.name = 'NoInstagramAccountError'
  }
}

interface IgEdgeNode {
  id?: string
  username?: string
  profile_picture_url?: string
}

interface AssignedAccountsResponse {
  data?: IgEdgeNode[]
  paging?: { next?: string }
}

const MAX_ASSIGNED_PAGES = 5

export async function exchangeForLongLivedToken(
  shortLivedToken: string
): Promise<{ accessToken: string; expiresAt: string | null }> {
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

  const expiresAt =
    typeof data.expires_in === 'number' && data.expires_in > 0
      ? new Date(Date.now() + data.expires_in * 1000).toISOString()
      : null

  return {
    accessToken: data.access_token,
    expiresAt,
  }
}

async function fetchAssignedIgAccountsEdge(
  accessToken: string,
  includeProfilePicture: boolean
): Promise<IgEdgeNode[]> {
  const fields = includeProfilePicture ? 'id,username,profile_picture_url' : 'id,username'
  const firstUrl = new URL(`${GRAPH_BASE}/me/assigned_instagram_accounts`)
  firstUrl.searchParams.set('fields', fields)
  firstUrl.searchParams.set('limit', '25')
  firstUrl.searchParams.set('access_token', accessToken)

  const collected: IgEdgeNode[] = []
  let nextUrl: string | null = firstUrl.toString()
  let pagesFetched = 0

  while (nextUrl && pagesFetched < MAX_ASSIGNED_PAGES) {
    pagesFetched += 1
    const pageData: AssignedAccountsResponse = await graphRequest<AssignedAccountsResponse>(
      nextUrl,
      {},
      includeProfilePicture
        ? 'fetch_assigned_ig_accounts'
        : 'fetch_assigned_ig_accounts_minimal'
    )

    if (Array.isArray(pageData.data) && pageData.data.length > 0) {
      collected.push(...pageData.data)
      // Stop once we have at least one account with an ID
      if (collected.some((item) => Boolean(item.id))) {
        break
      }
    }

    const candidateNext = pageData.paging?.next
    nextUrl =
      typeof candidateNext === 'string' && candidateNext.startsWith('https://graph.facebook.com/')
        ? candidateNext
        : null
  }

  return collected
}

async function fetchIgProfileDetails(
  igUserId: string,
  accessToken: string,
  fallbackUsername?: string
): Promise<IgProfileInfo | null> {
  // Try full fields first, treating profile_picture_url as optional
  try {
    const fullUrl = new URL(`${GRAPH_BASE}/${encodeURIComponent(igUserId)}`)
    fullUrl.searchParams.set('fields', 'id,username,profile_picture_url')
    fullUrl.searchParams.set('access_token', accessToken)

    const node = await graphRequest<IgEdgeNode>(
      fullUrl.toString(),
      {},
      'fetch_ig_profile_details'
    )

    const username = node.username?.trim() || fallbackUsername?.trim() || ''
    if (node.id && username) {
      return {
        igUserId: String(node.id),
        username,
        profilePicUrl: node.profile_picture_url ?? null,
      }
    }
  } catch {
    // Retry without profile_picture_url below
  }

  if (fallbackUsername?.trim()) {
    return {
      igUserId: String(igUserId),
      username: fallbackUsername.trim(),
      profilePicUrl: null,
    }
  }

  try {
    const minUrl = new URL(`${GRAPH_BASE}/${encodeURIComponent(igUserId)}`)
    minUrl.searchParams.set('fields', 'id,username')
    minUrl.searchParams.set('access_token', accessToken)
    const node = await graphRequest<IgEdgeNode>(
      minUrl.toString(),
      {},
      'fetch_ig_profile_minimal'
    )
    if (node.id && node.username?.trim()) {
      return {
        igUserId: String(node.id),
        username: node.username.trim(),
        profilePicUrl: null,
      }
    }
  } catch {
    // Handled by caller
  }

  return null
}

export async function fetchConnectedIgAccount(
  accessToken: string
): Promise<IgProfileInfo> {
  // 1. Primary lookup — Meta Unified Login (/me/assigned_instagram_accounts)
  let assignedNodes: IgEdgeNode[] = []
  let assignedSucceeded = false

  try {
    assignedNodes = await fetchAssignedIgAccountsEdge(accessToken, true)
    assignedSucceeded = true
  } catch {
    // Retry without profile_picture_url in case Meta rejects that field on the edge
    try {
      assignedNodes = await fetchAssignedIgAccountsEdge(accessToken, false)
      assignedSucceeded = true
    } catch {
      assignedSucceeded = false
    }
  }

  const assignedMatch = assignedNodes.find((item) => Boolean(item.id))
  if (assignedMatch?.id) {
    const hasFullDetails =
      Boolean(assignedMatch.username?.trim()) &&
      assignedMatch.profile_picture_url !== undefined

    if (hasFullDetails) {
      return {
        igUserId: String(assignedMatch.id),
        username: assignedMatch.username!.trim(),
        profilePicUrl: assignedMatch.profile_picture_url ?? null,
      }
    }

    const hydrated = await fetchIgProfileDetails(
      String(assignedMatch.id),
      accessToken,
      assignedMatch.username
    )
    if (hydrated) {
      return hydrated
    }
  }

  // 2. Secondary fallback — Classic Page-linked Instagram account (/me/accounts)
  try {
    const pagesUrl = new URL(`${GRAPH_BASE}/me/accounts`)
    pagesUrl.searchParams.set(
      'fields',
      'id,name,access_token,instagram_business_account{id,username,profile_picture_url}'
    )
    pagesUrl.searchParams.set('access_token', accessToken)

    const pagesData = await graphRequest<{
      data?: Array<{
        id?: string
        name?: string
        access_token?: string
        instagram_business_account?: IgEdgeNode
      }>
    }>(pagesUrl.toString(), {}, 'fetch_pages_ig_account')

    const pageIg = pagesData.data?.find(
      (page) => Boolean(page.instagram_business_account?.id)
    )?.instagram_business_account

    if (pageIg?.id && pageIg.username?.trim()) {
      return {
        igUserId: String(pageIg.id),
        username: pageIg.username.trim(),
        profilePicUrl: pageIg.profile_picture_url ?? null,
      }
    }

    if (pageIg?.id) {
      const hydrated = await fetchIgProfileDetails(
        String(pageIg.id),
        accessToken,
        pageIg.username
      )
      if (hydrated) return hydrated
    }

    console.error('[Instagram OAuth] No Instagram account found', {
      assignedEdgeSucceeded: assignedSucceeded,
      assignedCount: assignedNodes.length,
      pagesCount: pagesData.data?.length ?? 0,
    })
  } catch (err) {
    console.error('[Instagram OAuth] Classic /me/accounts fallback failed', {
      assignedEdgeSucceeded: assignedSucceeded,
      assignedCount: assignedNodes.length,
      message: err instanceof Error ? err.message : 'Unknown error',
    })
  }

  throw new NoInstagramAccountError()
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
