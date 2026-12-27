import crypto from 'node:crypto'
import { after, NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { decryptSecret, safeEqual } from '@/lib/crypto'
import { createCashfreePaymentLink } from '@/lib/instagram/cashfree'
import { createProductSignedDownloadUrl } from '@/lib/instagram/delivery'
import {
  replyToPublicComment,
  sendInstagramDirectMessage,
  sendPrivateCommentReply,
} from '@/lib/instagram/graph'

const MAX_WEBHOOK_BYTES = 1_000_000 // 1 MB
const WINDOW_MS = 24 * 60 * 60 * 1000

interface MetaWebhookBody {
  entry?: Array<{
    id?: string
    changes?: Array<{
      field?: string
      value?: {
        id?: string
        text?: string
        media?: { id?: string }
        from?: { id?: string; username?: string }
      }
    }>
    messaging?: Array<{
      sender?: { id?: string }
      recipient?: { id?: string }
      postback?: { payload?: string; title?: string }
      message?: {
        is_echo?: boolean
        text?: string
        quick_reply?: { payload?: string }
      }
    }>
  }>
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* (does not exist|schema cache)/i.test(error.message ?? '')
  )
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.META_APP_SECRET?.trim()
  if (!appSecret || !signatureHeader) {
    return false
  }
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex')

  return safeEqual(signatureHeader.trim(), expected)
}

function matchesAutomation(
  commentText: string,
  automation: { trigger_mode?: string | null; trigger_keywords?: unknown }
): boolean {
  if (automation.trigger_mode === 'any_comment') return true
  const keywords = Array.isArray(automation.trigger_keywords)
    ? automation.trigger_keywords
    : []
  const normalized = commentText.toLowerCase()
  return keywords.some((kw) => {
    const clean = String(kw ?? '').trim().toLowerCase()
    return clean.length > 0 && normalized.includes(clean)
  })
}

async function recordFreeOrder(params: {
  admin: ReturnType<typeof createAdminClient>
  productId: string
  sellerId: string
  orderId: string
}) {
  const baseRow = {
    product_id: params.productId,
    seller_id: params.sellerId,
    amount_paid: 0,
    payment_provider: 'free',
    provider_order_id: params.orderId,
    status: 'completed',
  }

  const res = await params.admin
    .from('sales')
    .insert({ ...baseRow, channel: 'instagram' })

  if (res.error && isMissingColumnError(res.error)) {
    await params.admin.from('sales').insert(baseRow)
  }
}

async function logCommentEvent(params: {
  admin: ReturnType<typeof createAdminClient>
  sellerId: string
  igAccountId: string
  automationId: string | null
  mediaId: string
  commentId: string
  commenterIgsid: string
  commenterUsername: string | null
  commentText: string
  outcome: 'triggered' | 'no_automation' | 'keyword_mismatch' | 'duplicate' | 'dm_failed'
}) {
  try {
    await params.admin.from('ig_comment_events').insert({
      seller_id: params.sellerId,
      ig_account_id: params.igAccountId,
      automation_id: params.automationId,
      media_id: params.mediaId,
      comment_id: params.commentId,
      commenter_igsid: params.commenterIgsid,
      commenter_username: params.commenterUsername,
      comment_text: params.commentText.slice(0, 500),
      outcome: params.outcome,
    })
  } catch {
    // Non-fatal if migration hasn't been applied yet or comment_id already exists
  }
}

async function handleCommentEvent(params: {
  igUserId: string
  commentId: string
  mediaId: string
  commentText: string
  commenterIgsid: string
  commenterUsername: string | null
}) {
  const admin = createAdminClient()

  // Ignore comments posted by the creator's own Instagram account
  if (params.commenterIgsid === params.igUserId) {
    console.info('[IG Webhook]', {
      event: 'ig_comment_outcome',
      outcome: 'skipped_self_comment',
      mediaId: params.mediaId,
      commentId: params.commentId,
    })
    return
  }

  const { data: igAccount } = await admin
    .from('ig_accounts')
    .select('id, seller_id, ig_user_id, access_token_encrypted, is_connected')
    .eq('ig_user_id', params.igUserId)
    .eq('is_connected', true)
    .maybeSingle()

  if (!igAccount) {
    console.info('[IG Webhook]', {
      event: 'ig_comment_outcome',
      outcome: 'skipped_no_connected_account',
      igUserId: params.igUserId,
      mediaId: params.mediaId,
      commentId: params.commentId,
    })
    return
  }

  let automations: Array<Record<string, unknown>> = []
  const autoRes = await admin
    .from('ig_automations')
    .select(
      'id, trigger_mode, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, trigger_count'
    )
    .eq('ig_account_id', igAccount.id)
    .eq('media_id', params.mediaId)
    .eq('is_active', true)

  if (!autoRes.error) {
    automations = (autoRes.data ?? []) as Array<Record<string, unknown>>
  } else if (isMissingColumnError(autoRes.error)) {
    const fallback = await admin
      .from('ig_automations')
      .select(
        'id, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, trigger_count'
      )
      .eq('ig_account_id', igAccount.id)
      .eq('media_id', params.mediaId)
      .eq('is_active', true)
    automations = (fallback.data ?? []) as Array<Record<string, unknown>>
  }

  if (automations.length === 0) {
    await logCommentEvent({
      admin,
      sellerId: String(igAccount.seller_id),
      igAccountId: String(igAccount.id),
      automationId: null,
      mediaId: params.mediaId,
      commentId: params.commentId,
      commenterIgsid: params.commenterIgsid,
      commenterUsername: params.commenterUsername,
      commentText: params.commentText,
      outcome: 'no_automation',
    })
    console.info('[IG Webhook]', {
      event: 'ig_comment_outcome',
      outcome: 'skipped_no_automation',
      mediaId: params.mediaId,
      commentId: params.commentId,
    })
    return
  }

  const matched = automations.find((auto) =>
    matchesAutomation(params.commentText, {
      trigger_mode: typeof auto.trigger_mode === 'string' ? auto.trigger_mode : 'keywords',
      trigger_keywords: auto.trigger_keywords,
    })
  )
  if (!matched) {
    await logCommentEvent({
      admin,
      sellerId: String(igAccount.seller_id),
      igAccountId: String(igAccount.id),
      automationId: null,
      mediaId: params.mediaId,
      commentId: params.commentId,
      commenterIgsid: params.commenterIgsid,
      commenterUsername: params.commenterUsername,
      commentText: params.commentText,
      outcome: 'keyword_mismatch',
    })
    console.info('[IG Webhook]', {
      event: 'ig_comment_outcome',
      outcome: 'skipped_keyword_mismatch',
      mediaId: params.mediaId,
      commentId: params.commentId,
      automationCount: automations.length,
    })
    return
  }

  // Deduplicate strictly via unique comment_id constraint
  const baseSessionInsert = {
    seller_id: igAccount.seller_id,
    ig_account_id: igAccount.id,
    automation_id: String(matched.id),
    customer_igsid: params.commenterIgsid,
    comment_id: params.commentId,
    product_id: String(matched.product_id),
    window_expires_at: new Date(Date.now() + WINDOW_MS).toISOString(),
    status: 'welcome_sent',
  }

  let insertRes = await admin
    .from('ig_dm_sessions')
    .insert({
      ...baseSessionInsert,
      customer_username: params.commenterUsername,
      comment_text: params.commentText.slice(0, 500),
      media_id: params.mediaId,
    })
    .select('id')
    .single()

  if (insertRes.error && isMissingColumnError(insertRes.error)) {
    insertRes = await admin
      .from('ig_dm_sessions')
      .insert(baseSessionInsert)
      .select('id')
      .single()
  }

  const session = insertRes.data
  const insertError = insertRes.error

  if (insertError || !session) {
    await logCommentEvent({
      admin,
      sellerId: String(igAccount.seller_id),
      igAccountId: String(igAccount.id),
      automationId: String(matched.id),
      mediaId: params.mediaId,
      commentId: params.commentId,
      commenterIgsid: params.commenterIgsid,
      commenterUsername: params.commenterUsername,
      commentText: params.commentText,
      outcome: 'duplicate',
    })
    console.info('[IG Webhook]', {
      event: 'ig_comment_outcome',
      outcome: 'skipped_duplicate_comment',
      mediaId: params.mediaId,
      commentId: params.commentId,
      code: insertError?.code ?? null,
    })
    return
  }

  const accessToken = decryptSecret(igAccount.access_token_encrypted)

  await admin
    .from('ig_automations')
    .update({ trigger_count: Number(matched.trigger_count ?? 0) + 1 })
    .eq('id', String(matched.id))

  // Step 1: Send 1 Private Reply linked to the comment with the CTA button.
  // Tapping the button opens Meta's 24-hour messaging window for sending Cashfree link or download.
  try {
    await sendPrivateCommentReply({
      igUserId: igAccount.ig_user_id,
      accessToken,
      commentId: params.commentId,
      welcomeMessage: String(matched.welcome_message ?? ''),
      ctaButtonLabel:
        typeof matched.cta_button_label === 'string' && matched.cta_button_label.trim()
          ? matched.cta_button_label
          : 'Get Link',
      sessionId: String(session.id),
    })

    await logCommentEvent({
      admin,
      sellerId: String(igAccount.seller_id),
      igAccountId: String(igAccount.id),
      automationId: String(matched.id),
      mediaId: params.mediaId,
      commentId: params.commentId,
      commenterIgsid: params.commenterIgsid,
      commenterUsername: params.commenterUsername,
      commentText: params.commentText,
      outcome: 'triggered',
    })

    console.info('[IG Webhook]', {
      event: 'ig_comment_outcome',
      outcome: 'matched_and_dm_sent',
      mediaId: params.mediaId,
      commentId: params.commentId,
      automationId: String(matched.id),
      sessionId: String(session.id),
    })
  } catch (err) {
    await logCommentEvent({
      admin,
      sellerId: String(igAccount.seller_id),
      igAccountId: String(igAccount.id),
      automationId: String(matched.id),
      mediaId: params.mediaId,
      commentId: params.commentId,
      commenterIgsid: params.commenterIgsid,
      commenterUsername: params.commenterUsername,
      commentText: params.commentText,
      outcome: 'dm_failed',
    })
    console.error('[IG Webhook]', {
      event: 'ig_comment_outcome',
      outcome: 'dm_send_failed',
      mediaId: params.mediaId,
      commentId: params.commentId,
      automationId: String(matched.id),
      sessionId: String(session.id),
      message: err instanceof Error ? err.message : 'Unknown error',
    })
    return
  }

  const variants = Array.isArray(matched.public_reply_variants)
    ? matched.public_reply_variants.filter(
        (v): v is string => typeof v === 'string' && v.trim().length > 0
      )
    : []
  if (variants.length > 0) {
    const chosen = variants[Math.floor(Math.random() * variants.length)]
    await replyToPublicComment({
      accessToken,
      commentId: params.commentId,
      message: chosen,
    }).catch(() => {
      // Non-fatal: private reply already succeeded
    })
  }
}

async function handleMessagingInteraction(params: {
  igUserId: string
  customerIgsid: string
  payload: string | null
}) {
  if (!params.customerIgsid || params.customerIgsid === params.igUserId) return
  const admin = createAdminClient()

  const { data: igAccount } = await admin
    .from('ig_accounts')
    .select('id, seller_id, ig_user_id, access_token_encrypted, is_connected')
    .eq('ig_user_id', params.igUserId)
    .eq('is_connected', true)
    .maybeSingle()

  if (!igAccount) return

  let sessionId: string | null = null
  if (params.payload?.startsWith('GET_LINK:')) {
    sessionId = params.payload.slice('GET_LINK:'.length).trim() || null
  }

  let sessionQuery = admin
    .from('ig_dm_sessions')
    .select('id, seller_id, product_id, status')
    .eq('ig_account_id', igAccount.id)

  if (sessionId) {
    sessionQuery = sessionQuery.eq('id', sessionId)
  } else {
    sessionQuery = sessionQuery
      .eq('customer_igsid', params.customerIgsid)
      .eq('status', 'welcome_sent')
      .order('created_at', { ascending: false })
      .limit(1)
  }

  const { data: session } = await sessionQuery.maybeSingle()
  if (!session || !session.product_id) return
  if (session.status !== 'welcome_sent') return

  let product: Record<string, unknown> | null = null
  const prodRes = await admin
    .from('products')
    .select('id, title, pricing_type, price, discount_percent, discount, asset_url')
    .eq('id', session.product_id)
    .eq('seller_id', session.seller_id)
    .maybeSingle()

  if (!prodRes.error && prodRes.data) {
    product = prodRes.data as Record<string, unknown>
  } else if (isMissingColumnError(prodRes.error)) {
    const fallback = await admin
      .from('products')
      .select('id, title, price, discount, asset_url')
      .eq('id', session.product_id)
      .eq('seller_id', session.seller_id)
      .maybeSingle()
    if (!fallback.error && fallback.data) {
      product = fallback.data as Record<string, unknown>
    }
  }

  if (!product) return

  const windowExpiresAt = new Date(Date.now() + WINDOW_MS).toISOString()
  const basePrice = Number(product.price ?? 0)
  const pricingType =
    product.pricing_type === 'free' ||
    product.pricing_type === 'pay_what_you_want' ||
    product.pricing_type === 'fixed'
      ? product.pricing_type
      : basePrice <= 0
        ? 'free'
        : 'fixed'

  const rawDiscount =
    product.discount_percent != null
      ? Number(product.discount_percent)
      : Number(product.discount ?? 0)
  const discountPct =
    pricingType === 'fixed' ? Math.min(99, Math.max(0, rawDiscount)) : 0
  const payableAmount =
    pricingType === 'free'
      ? 0
      : Number((basePrice * (1 - discountPct / 100)).toFixed(2))

  const accessToken = decryptSecret(igAccount.access_token_encrypted)
  const productTitle = String(product.title || 'Digital Product')

  // FREE PRODUCT: Skip Cashfree and deliver the signed download link immediately
  if (pricingType === 'free' || payableAmount <= 0) {
    const downloadUrl = await createProductSignedDownloadUrl({
      assetUrl: typeof product.asset_url === 'string' ? product.asset_url : null,
      productId: String(product.id),
      productTitle,
    })

    const freeOrderId = `mm_ig_free_${String(session.id).replace(/-/g, '').slice(0, 24)}`
    await recordFreeOrder({
      admin,
      productId: String(product.id),
      sellerId: String(session.seller_id),
      orderId: freeOrderId,
    }).catch(() => {
      // Non-fatal: still deliver the free link to the buyer
    })

    await sendInstagramDirectMessage({
      igUserId: igAccount.ig_user_id,
      accessToken,
      recipientIgsid: params.customerIgsid,
      text: `Here is your free download for ${productTitle}! This link expires in 1 hour.`,
      linkButton: {
        label: 'Download File',
        url: downloadUrl,
      },
    })

    const nowIso = new Date().toISOString()
    const updateRes = await admin
      .from('ig_dm_sessions')
      .update({
        customer_igsid: params.customerIgsid,
        window_expires_at: windowExpiresAt,
        signed_download_url: downloadUrl,
        order_id: freeOrderId,
        cta_clicked_at: nowIso,
        paid_at: nowIso,
        status: 'delivered',
      })
      .eq('id', session.id)

    if (updateRes.error && isMissingColumnError(updateRes.error)) {
      await admin
        .from('ig_dm_sessions')
        .update({
          customer_igsid: params.customerIgsid,
          window_expires_at: windowExpiresAt,
          order_id: freeOrderId,
          status: 'delivered',
        })
        .eq('id', session.id)
    }
    return
  }

  // PAID PRODUCT: Create real Cashfree Payment Link
  const appBase = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://sellers.metricmart.in'
  ).replace(/\/+$/, '')
  const storefrontBase = (
    process.env.NEXT_PUBLIC_STOREFRONT_URL?.trim() || 'https://metricmart.in'
  ).replace(/\/+$/, '')

  const cfLink = await createCashfreePaymentLink({
    sessionId: String(session.id),
    amountInr: payableAmount,
    productTitle,
    productId: String(product.id),
    sellerId: String(session.seller_id),
    customerIgsid: params.customerIgsid,
    notifyUrl: `${appBase}/api/webhooks/cashfree`,
    returnUrl: `${storefrontBase}/a/${encodeURIComponent(String(product.id))}`,
  })

  const updateRes = await admin
    .from('ig_dm_sessions')
    .update({
      customer_igsid: params.customerIgsid,
      window_expires_at: windowExpiresAt,
      cashfree_link_id: cfLink.linkId,
      cashfree_link_url: cfLink.linkUrl,
      cta_clicked_at: new Date().toISOString(),
      status: 'link_sent',
    })
    .eq('id', session.id)

  if (updateRes.error && isMissingColumnError(updateRes.error)) {
    await admin
      .from('ig_dm_sessions')
      .update({
        customer_igsid: params.customerIgsid,
        window_expires_at: windowExpiresAt,
        status: 'link_sent',
      })
      .eq('id', session.id)
  }

  await sendInstagramDirectMessage({
    igUserId: igAccount.ig_user_id,
    accessToken,
    recipientIgsid: params.customerIgsid,
    text: `Here's your secure payment link for ${productTitle} (₹${payableAmount.toLocaleString('en-IN')}). Once paid, I'll send your download link right here!`,
    linkButton: {
      label: 'Pay Now',
      url: cfLink.linkUrl,
    },
  })
}

async function processWebhookPayload(body: MetaWebhookBody) {
  for (const entry of body.entry ?? []) {
    const igUserId = String(entry.id ?? '').trim()
    if (!igUserId) continue

    // Step 1: Comments
    for (const change of entry.changes ?? []) {
      if (change.field !== 'comments') continue
      const val = change.value
      if (!val?.id || !val.media?.id || !val.text || !val.from?.id) continue

      await handleCommentEvent({
        igUserId,
        commentId: String(val.id),
        mediaId: String(val.media.id),
        commentText: String(val.text),
        commenterIgsid: String(val.from.id),
        commenterUsername:
          typeof val.from.username === 'string' && val.from.username.trim()
            ? val.from.username.trim().replace(/^@+/, '')
            : null,
      }).catch(() => {
        // Isolate per-event failures
      })
    }

    // Step 2: Quick Reply / Postback / Text reply
    for (const event of entry.messaging ?? []) {
      if (event.message?.is_echo) continue
      const senderId = String(event.sender?.id ?? '').trim()
      if (!senderId) continue

      const payload =
        event.postback?.payload ??
        event.message?.quick_reply?.payload ??
        null

      if (!payload && !event.message?.text) continue

      await handleMessagingInteraction({
        igUserId,
        customerIgsid: senderId,
        payload,
      }).catch(() => {
        // Isolate per-event failures
      })
    }
  }
}

// 1. Meta Webhook Verification Handshake (GET)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const mode = searchParams.get('hub.mode')
  const token = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge') ?? ''
  const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim()

  if (
    mode === 'subscribe' &&
    Boolean(expectedToken) &&
    Boolean(token) &&
    safeEqual(token!, expectedToken!)
  ) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    })
  }

  return new NextResponse('Forbidden', { status: 403 })
}

// 2. Receive Real-Time Instagram Events (POST)
export async function POST(req: NextRequest) {
  const signature = req.headers.get('x-hub-signature-256')
  const rawBody = await req.text()

  console.info('[IG Webhook]', {
    event: 'ig_webhook_received',
    hasSignature: Boolean(signature),
    bodyLength: rawBody.length,
  })

  if (rawBody.length > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
  }

  if (!verifyMetaSignature(rawBody, signature)) {
    console.error('[IG Webhook]', {
      event: 'ig_webhook_signature_failed',
      hasSignature: Boolean(signature),
      hasSecret: Boolean(process.env.META_APP_SECRET?.trim()),
      bodyLength: rawBody.length,
    })
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let body: MetaWebhookBody
  try {
    body = JSON.parse(rawBody) as MetaWebhookBody
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 })
  }

  // Acknowledge 200 OK fast; process Graph API & Cashfree calls after response
  after(async () => {
    await processWebhookPayload(body)
  })

  return NextResponse.json({ received: true }, { status: 200 })
}
