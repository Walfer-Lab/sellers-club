import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { decryptSecret } from '@/lib/crypto'
import {
  fetchCashfreePaymentLink,
  verifyCashfreeWebhookSignature,
} from '@/lib/instagram/cashfree'
import { createProductSignedDownloadUrl } from '@/lib/instagram/delivery'
import { sendInstagramDirectMessage } from '@/lib/instagram/graph'

const MAX_WEBHOOK_BYTES = 1_000_000

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* (does not exist|schema cache)/i.test(error.message ?? '')
  )
}

export async function POST(req: Request) {
  const contentType = (req.headers.get('content-type') || '').toLowerCase()
  if (!contentType.includes('application/json')) {
    return NextResponse.json({ error: 'Unsupported Content-Type' }, { status: 415 })
  }

  // Read exact raw UTF-8 body BEFORE parsing JSON (Cashfree signature spec)
  let rawBody: string
  try {
    const buffer = await req.arrayBuffer()
    if (buffer.byteLength === 0) {
      return NextResponse.json({ error: 'Empty payload' }, { status: 400 })
    }
    if (buffer.byteLength > MAX_WEBHOOK_BYTES) {
      return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
    }
    rawBody = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return NextResponse.json({ error: 'Invalid request encoding' }, { status: 400 })
  }

  const signature = req.headers.get('x-webhook-signature')
  const timestamp = req.headers.get('x-webhook-timestamp')

  let verification
  try {
    verification = verifyCashfreeWebhookSignature({
      signature,
      timestamp,
      rawBody,
    })
  } catch {
    return NextResponse.json({ error: 'Webhook configuration error' }, { status: 500 })
  }

  if (!verification.valid || !verification.event) {
    return NextResponse.json(
      { error: verification.reason || 'Invalid webhook signature' },
      { status: 401 }
    )
  }

  const event = verification.event
  const isPaidLinkEvent =
    event.eventType === 'PAYMENT_LINK_EVENT' && event.linkStatus === 'PAID'
  const isPaymentSuccessEvent =
    event.eventType === 'PAYMENT_SUCCESS_WEBHOOK' &&
    event.paymentStatus === 'SUCCESS'

  if (!isPaidLinkEvent && !isPaymentSuccessEvent) {
    return NextResponse.json({ received: true, ignored: true }, { status: 200 })
  }

  const igSessionId = event.linkNotes.ig_session_id?.trim() || null
  const cashfreeLinkId = event.linkId

  if (!igSessionId && !cashfreeLinkId) {
    return NextResponse.json({ received: true, ignored: true }, { status: 200 })
  }

  try {
    const admin = createAdminClient()

    let sessionQuery = admin
      .from('ig_dm_sessions')
      .select(
        'id, seller_id, ig_account_id, customer_igsid, product_id, window_expires_at, cashfree_link_id, status'
      )

    if (igSessionId) {
      sessionQuery = sessionQuery.eq('id', igSessionId)
    } else {
      sessionQuery = sessionQuery.eq('cashfree_link_id', cashfreeLinkId!)
    }

    const { data: session } = await sessionQuery.maybeSingle()
    if (!session) {
      return NextResponse.json({ received: true, ignored: true }, { status: 200 })
    }

    // Idempotency guard: never deliver twice
    if (session.status === 'delivered') {
      return NextResponse.json({ received: true, duplicate: true }, { status: 200 })
    }

    // Server-side reconciliation with Cashfree when link_id is known
    const verifyLinkId = cashfreeLinkId || session.cashfree_link_id
    if (verifyLinkId) {
      const linkInfo = await fetchCashfreePaymentLink(verifyLinkId)
      if (linkInfo.linkStatus !== 'PAID') {
        return NextResponse.json(
          { received: true, status: 'awaiting_paid_confirmation' },
          { status: 200 }
        )
      }
      if (linkInfo.linkCurrency && linkInfo.linkCurrency !== 'INR') {
        return NextResponse.json({ error: 'Unsupported currency' }, { status: 422 })
      }
    }

    const providerOrderId =
      event.orderId || verifyLinkId || `cf_ig_${String(session.id)}`
    const paidAmount =
      event.linkAmountPaid ??
      event.paymentAmount ??
      event.linkAmount ??
      0

    // Record completed Order in Supabase (`sales`), guarding against partial unique index
    if (session.product_id) {
      const { data: existingSale } = await admin
        .from('sales')
        .select('id')
        .eq('provider_order_id', providerOrderId)
        .maybeSingle()

      if (!existingSale) {
        const baseSale = {
          product_id: session.product_id,
          seller_id: session.seller_id,
          amount_paid: paidAmount,
          payment_provider: 'cashfree',
          provider_order_id: providerOrderId,
          provider_txn_id: event.paymentId,
          provider_utr: event.bankReference,
          status: 'completed',
        }

        const saleRes = await admin
          .from('sales')
          .insert({ ...baseSale, channel: 'instagram' })

        if (saleRes.error && isMissingColumnError(saleRes.error)) {
          await admin.from('sales').insert(baseSale)
        }
      }
    }

    // Mark session paid immediately
    const paidRes = await admin
      .from('ig_dm_sessions')
      .update({
        status: 'paid',
        order_id: providerOrderId,
        paid_at: new Date().toISOString(),
      })
      .eq('id', session.id)

    if (paidRes.error && isMissingColumnError(paidRes.error)) {
      await admin
        .from('ig_dm_sessions')
        .update({
          status: 'paid',
          order_id: providerOrderId,
        })
        .eq('id', session.id)
    }

    // Verify 24-hour Meta messaging window
    const windowOpen = new Date(session.window_expires_at).getTime() > Date.now()
    if (!windowOpen) {
      await admin
        .from('ig_dm_sessions')
        .update({ status: 'window_expired' })
        .eq('id', session.id)

      return NextResponse.json(
        { received: true, status: 'window_expired_fallback' },
        { status: 200 }
      )
    }

    const [igAccountRes, productRes] = await Promise.all([
      admin
        .from('ig_accounts')
        .select('ig_user_id, access_token_encrypted, is_connected')
        .eq('id', session.ig_account_id)
        .maybeSingle(),
      session.product_id
        ? admin
            .from('products')
            .select('id, title, asset_url')
            .eq('id', session.product_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ])

    const igAccount = igAccountRes.data
    const product = productRes.data

    if (!igAccount || !igAccount.is_connected || !product) {
      return NextResponse.json(
        { received: true, status: 'paid_pending_fallback' },
        { status: 200 }
      )
    }

    const signedUrl = await createProductSignedDownloadUrl({
      assetUrl: product.asset_url,
      productId: String(product.id),
      productTitle: product.title,
    })

    const accessToken = decryptSecret(igAccount.access_token_encrypted)

    await sendInstagramDirectMessage({
      igUserId: igAccount.ig_user_id,
      accessToken,
      recipientIgsid: session.customer_igsid,
      text: `Payment confirmed! Here is your download link for ${product.title} (expires in 1 hour).`,
      linkButton: {
        label: 'Download File',
        url: signedUrl,
      },
    })

    const finalizeRes = await admin
      .from('ig_dm_sessions')
      .update({
        status: 'delivered',
        order_id: providerOrderId,
        signed_download_url: signedUrl,
      })
      .eq('id', session.id)

    if (finalizeRes.error && isMissingColumnError(finalizeRes.error)) {
      await admin
        .from('ig_dm_sessions')
        .update({
          status: 'delivered',
          order_id: providerOrderId,
        })
        .eq('id', session.id)
    }

    return NextResponse.json({ received: true, status: 'delivered' }, { status: 200 })
  } catch {
    // Return 500 so Cashfree retries transient delivery failures safely
    return NextResponse.json({ error: 'Delivery retry required' }, { status: 500 })
  }
}
