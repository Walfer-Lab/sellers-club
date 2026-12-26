import crypto from 'node:crypto'
import { safeEqual } from '@/lib/crypto'

if (typeof window !== 'undefined') {
  throw new Error('lib/instagram/cashfree.ts is server-only.')
}

const CASHFREE_TIMEOUT_MS = 10_000
const MAX_WEBHOOK_AGE_MS = 5 * 60 * 1000

export type CashfreeMode = 'sandbox' | 'production'

export interface CashfreeConfig {
  clientId: string
  clientSecret: string
  apiVersion: string
  mode: CashfreeMode
  baseUrl: string
}

export interface CreateCashfreePaymentLinkParams {
  sessionId: string
  amountInr: number
  productTitle: string
  productId: string
  sellerId: string
  customerIgsid: string
  customerPhone?: string | null
  notifyUrl: string
  returnUrl: string
}

export interface CashfreePaymentLinkResult {
  linkId: string
  linkUrl: string
  cfLinkId: string | null
}

export interface VerifiedCashfreeWebhook {
  eventType: string
  eventTime: string | null
  linkId: string | null
  cfLinkId: string | null
  linkStatus: string | null
  linkAmount: number | null
  linkAmountPaid: number | null
  linkCurrency: string | null
  linkNotes: Record<string, string>
  orderId: string | null
  paymentId: string | null
  paymentStatus: string | null
  paymentAmount: number | null
  paymentCurrency: string | null
  bankReference: string | null
  raw: Record<string, unknown>
}

export function getCashfreeMode(): CashfreeMode {
  const raw = (
    process.env.CASHFREE_ENVIRONMENT ||
    process.env.CASHFREE_ENV ||
    'sandbox'
  )
    .trim()
    .toLowerCase()
  if (raw === 'production' || raw === 'prod') return 'production'
  return 'sandbox'
}

export function getCashfreeConfig(): CashfreeConfig {
  // Reuse MetricMart's exact Cashfree env vars (with APP_ID / SECRET_KEY aliases)
  const clientId =
    process.env.CASHFREE_CLIENT_ID?.trim() ||
    process.env.CASHFREE_APP_ID?.trim() ||
    ''
  const clientSecret =
    process.env.CASHFREE_CLIENT_SECRET?.trim() ||
    process.env.CASHFREE_SECRET_KEY?.trim() ||
    ''
  const apiVersion = process.env.CASHFREE_API_VERSION?.trim() || '2025-01-01'
  const mode = getCashfreeMode()
  const baseUrl =
    mode === 'production'
      ? 'https://api.cashfree.com/pg'
      : 'https://sandbox.cashfree.com/pg'

  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing Cashfree credentials (CASHFREE_CLIENT_ID / CASHFREE_CLIENT_SECRET).'
    )
  }

  return { clientId, clientSecret, apiVersion, mode, baseUrl }
}

function normalizeIndianPhone(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '')
  if (digits.length >= 10) {
    return digits.slice(-10)
  }
  return ''
}

export function buildIgCashfreeLinkId(sessionId: string): string {
  const compact = sessionId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 32)
  return `mm_ig_${compact}`
}

/**
 * Creates a real Cashfree Payment Link via PG REST API (`POST /pg/links`).
 */
export async function createCashfreePaymentLink(
  params: CreateCashfreePaymentLinkParams
): Promise<CashfreePaymentLinkResult> {
  const config = getCashfreeConfig()
  const amount = Math.round(params.amountInr * 100) / 100
  if (!Number.isFinite(amount) || amount < 1) {
    throw new Error('Cashfree payment link amount must be at least ₹1.')
  }

  const linkId = buildIgCashfreeLinkId(params.sessionId)
  const expiryIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  const phone = normalizeIndianPhone(params.customerPhone)

  const body: Record<string, unknown> = {
    link_id: linkId,
    link_amount: amount,
    link_currency: 'INR',
    link_purpose: params.productTitle.trim().slice(0, 100) || 'MetricMart Digital Product',
    link_expiry_time: expiryIso,
    link_partial_payments: false,
    link_notify: {
      send_sms: false,
      send_email: false,
    },
    link_meta: {
      notify_url: params.notifyUrl,
      return_url: params.returnUrl,
    },
    link_notes: {
      ig_session_id: params.sessionId,
      customer_igsid: params.customerIgsid,
      product_id: params.productId,
      seller_id: params.sellerId,
    },
    customer_details: {
      customer_name: 'Instagram Buyer',
      ...(phone ? { customer_phone: phone } : { customer_phone: '9999999999' }),
    },
  }

  const res = await fetch(`${config.baseUrl}/links`, {
    method: 'POST',
    signal: AbortSignal.timeout(CASHFREE_TIMEOUT_MS),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'x-client-id': config.clientId,
      'x-client-secret': config.clientSecret,
      'x-api-version': config.apiVersion,
    },
    body: JSON.stringify(body),
  })

  const payload = (await res.json().catch(() => ({}))) as {
    cf_link_id?: number | string
    link_id?: string
    link_url?: string
    message?: string
  }

  if (!res.ok || !payload.link_url) {
    throw new Error(
      payload.message || `Cashfree Payment Link creation failed (${res.status}).`
    )
  }

  return {
    linkId: String(payload.link_id || linkId),
    linkUrl: String(payload.link_url),
    cfLinkId:
      payload.cf_link_id !== undefined && payload.cf_link_id !== null
        ? String(payload.cf_link_id)
        : null,
  }
}

function parseTimestampMs(rawTimestamp: string): number | null {
  const num = Number(rawTimestamp.trim())
  if (!Number.isFinite(num) || num <= 0) return null
  return num < 1e12 ? num * 1000 : num
}

function toStringRecord(input: unknown): Record<string, string> {
  if (!input || typeof input !== 'object') return {}
  const out: Record<string, string> = {}
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (val !== null && val !== undefined) {
      out[key] = String(val)
    }
  }
  return out
}

function toNumberOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isFinite(num) ? num : null
}

/**
 * Verifies Cashfree webhook authenticity using the raw UTF-8 HTTP body,
 * `x-webhook-timestamp`, and `x-webhook-signature` (Base64 HMAC-SHA256 of timestamp + rawBody).
 * Matches `d:\metricmart\lib\payments\cashfree\webhooks.ts` exactly.
 */
export function verifyCashfreeWebhookSignature(params: {
  signature: string | null
  timestamp: string | null
  rawBody: string
}): { valid: boolean; reason?: string; event?: VerifiedCashfreeWebhook } {
  const signature = params.signature?.trim() || ''
  const timestamp = params.timestamp?.trim() || ''

  if (!signature || !timestamp) {
    return { valid: false, reason: 'Missing Cashfree webhook signature headers' }
  }

  const tsMs = parseTimestampMs(timestamp)
  if (tsMs === null) {
    return { valid: false, reason: 'Malformed x-webhook-timestamp header' }
  }

  if (Math.abs(Date.now() - tsMs) > MAX_WEBHOOK_AGE_MS) {
    return { valid: false, reason: 'Webhook timestamp outside allowed window' }
  }

  const config = getCashfreeConfig()
  const expectedSig = crypto
    .createHmac('sha256', config.clientSecret)
    .update(`${timestamp}${params.rawBody}`)
    .digest('base64')

  if (!safeEqual(signature, expectedSig)) {
    return { valid: false, reason: 'Invalid Cashfree webhook signature' }
  }

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(params.rawBody) as Record<string, unknown>
  } catch {
    return { valid: false, reason: 'Malformed JSON webhook body' }
  }

  const data =
    parsed.data && typeof parsed.data === 'object'
      ? (parsed.data as Record<string, unknown>)
      : {}
  const order =
    data.order && typeof data.order === 'object'
      ? (data.order as Record<string, unknown>)
      : {}
  const payment =
    data.payment && typeof data.payment === 'object'
      ? (data.payment as Record<string, unknown>)
      : {}

  const linkNotes = toStringRecord(data.link_notes ?? order.order_tags)

  return {
    valid: true,
    event: {
      eventType: typeof parsed.type === 'string' ? parsed.type.trim().toUpperCase() : '',
      eventTime: typeof parsed.event_time === 'string' ? parsed.event_time : null,
      linkId: typeof data.link_id === 'string' ? data.link_id.trim() : null,
      cfLinkId:
        data.cf_link_id !== undefined && data.cf_link_id !== null
          ? String(data.cf_link_id).trim()
          : null,
      linkStatus:
        typeof data.link_status === 'string'
          ? data.link_status.trim().toUpperCase()
          : null,
      linkAmount: toNumberOrNull(data.link_amount),
      linkAmountPaid: toNumberOrNull(data.link_amount_paid),
      linkCurrency:
        typeof data.link_currency === 'string'
          ? data.link_currency.trim().toUpperCase()
          : null,
      linkNotes,
      orderId:
        typeof order.order_id === 'string' ? order.order_id.trim() : null,
      paymentId:
        payment.cf_payment_id !== undefined && payment.cf_payment_id !== null
          ? String(payment.cf_payment_id).trim()
          : order.transaction_id !== undefined && order.transaction_id !== null
            ? String(order.transaction_id).trim()
            : null,
      paymentStatus:
        typeof payment.payment_status === 'string'
          ? payment.payment_status.trim().toUpperCase()
          : typeof order.transaction_status === 'string'
            ? order.transaction_status.trim().toUpperCase()
            : null,
      paymentAmount: toNumberOrNull(payment.payment_amount ?? order.order_amount),
      paymentCurrency:
        typeof payment.payment_currency === 'string'
          ? payment.payment_currency.trim().toUpperCase()
          : typeof order.order_currency === 'string'
            ? order.order_currency.trim().toUpperCase()
            : null,
      bankReference:
        typeof payment.bank_reference === 'string' && payment.bank_reference.trim()
          ? payment.bank_reference.trim()
          : null,
      raw: parsed,
    },
  }
}

/**
 * Independently fetches Payment Link status from Cashfree PG (`GET /pg/links/{link_id}`).
 */
export async function fetchCashfreePaymentLink(linkId: string): Promise<{
  linkStatus: string | null
  linkAmountPaid: number | null
  linkCurrency: string | null
}> {
  const config = getCashfreeConfig()
  const res = await fetch(`${config.baseUrl}/links/${encodeURIComponent(linkId)}`, {
    method: 'GET',
    signal: AbortSignal.timeout(CASHFREE_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'x-client-id': config.clientId,
      'x-client-secret': config.clientSecret,
      'x-api-version': config.apiVersion,
    },
  })

  if (!res.ok) {
    throw new Error(`Cashfree link verification failed (${res.status}).`)
  }

  const data = (await res.json().catch(() => ({}))) as {
    link_status?: string
    link_amount_paid?: number | string
    link_currency?: string
  }

  return {
    linkStatus: typeof data.link_status === 'string' ? data.link_status.toUpperCase() : null,
    linkAmountPaid: toNumberOrNull(data.link_amount_paid),
    linkCurrency: typeof data.link_currency === 'string' ? data.link_currency.toUpperCase() : null,
  }
}
