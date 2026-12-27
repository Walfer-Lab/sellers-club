import { unstable_cache } from 'next/cache'
import { createAdminClient } from '@/utils/SupabaseAdmin'

export type IgRangeKey = '7d' | '30d' | '90d' | 'all'
export type IgMessageStep = 'all' | 'message_received' | 'payment_pending' | 'purchased'
export type IgCommentOutcomeFilter = 'all' | 'triggered' | 'keyword_mismatch' | 'no_automation'

export interface ConnectedIgSummary {
  id: string
  username: string
  profile_pic_url: string | null
  ig_user_id: string
}

export interface IgAnalyticsSummaryData {
  commentsReceived: number
  commentsTriggered: number
  totalMessaged: number
  stoppedMessageReceived: number
  stoppedPaymentPending: number
  clickedCtaTotal: number
  purchased: number
  revenue: number
}

export interface IgMessageRow {
  id: string
  customer_igsid: string
  customer_username: string | null
  comment_text: string | null
  product_title: string
  order_id: string | null
  sale_id: string | null
  amount_paid: number
  step: Exclude<IgMessageStep, 'all'>
  timestamp: string
}

export interface IgCommentRow {
  id: string
  media_id: string
  commenter_igsid: string
  commenter_username: string | null
  comment_text: string | null
  outcome: 'triggered' | 'no_automation' | 'keyword_mismatch' | 'duplicate' | 'dm_failed'
  created_at: string
}

export interface IgReelStatRow {
  id: string
  media_id: string
  media_thumbnail_url: string | null
  media_caption: string | null
  product_title: string
  is_active: boolean
  received: number
  triggered: number
  messaged: number
  pending: number
  purchased: number
  revenue: number
}

export const MESSAGES_PAGE_SIZE = 15
export const COMMENTS_PAGE_SIZE = 15
export const REELS_PAGE_SIZE = 10

const CACHE_SECONDS = 60

export function parseRange(raw: string | string[] | undefined): IgRangeKey {
  const val = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : ''
  if (val === '7d' || val === '30d' || val === '90d' || val === 'all') return val
  return '30d'
}

export function parsePage(raw: string | string[] | undefined): number {
  const val = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : ''
  const parsed = Number.parseInt(val, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
}

function cutoffIsoForRange(range: IgRangeKey): string | null {
  const days = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : null
  if (!days) return null
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

function classifyStatus(rawStatus: string): Exclude<IgMessageStep, 'all'> {
  if (rawStatus === 'paid' || rawStatus === 'delivered') return 'purchased'
  if (rawStatus === 'link_sent' || rawStatus === 'window_expired') return 'payment_pending'
  return 'message_received'
}

function statusesForStep(step: IgMessageStep): string[] | null {
  if (step === 'purchased') return ['paid', 'delivered']
  if (step === 'payment_pending') return ['link_sent', 'window_expired']
  if (step === 'message_received') return ['welcome_sent']
  return null
}

/**
 * Cached 30s lookup of the seller's active connected Instagram account.
 * Caller MUST authenticate `sellerId` before invoking.
 */
export const getCachedConnectedIg = unstable_cache(
  async (sellerId: string): Promise<ConnectedIgSummary | null> => {
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('ig_accounts')
      .select('id, ig_user_id, username, profile_pic_url')
      .eq('seller_id', sellerId)
      .eq('is_connected', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error || !data) return null
    return {
      id: String(data.id),
      ig_user_id: String(data.ig_user_id),
      username: String(data.username),
      profile_pic_url: data.profile_pic_url ?? null,
    }
  },
  ['ig-connected-account'],
  { revalidate: 30 }
)

/**
 * Cached 60s aggregate metrics for the Instagram Analytics overview page.
 * Caller MUST verify `sellerId === user.id` before invoking.
 */
export const getCachedIgSummary = unstable_cache(
  async (sellerId: string, range: IgRangeKey): Promise<IgAnalyticsSummaryData> => {
    const admin = createAdminClient()
    const cutoff = cutoffIsoForRange(range)

    let msgQuery = admin
      .from('ig_dm_sessions')
      .select('id, order_id, status, created_at')
      .eq('seller_id', sellerId)
    let recvQuery = admin
      .from('ig_comment_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
    let trigQuery = admin
      .from('ig_comment_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('outcome', 'triggered')
    let salesQuery = admin
      .from('sales')
      .select('id, provider_order_id, provider_txn_id, amount_paid, status')
      .eq('seller_id', sellerId)

    if (cutoff) {
      msgQuery = msgQuery.gte('created_at', cutoff)
      recvQuery = recvQuery.gte('created_at', cutoff)
      trigQuery = trigQuery.gte('created_at', cutoff)
      salesQuery = salesQuery.gte('created_at', cutoff)
    }

    const [msgRes, recvRes, trigRes, salesRes] = await Promise.all([
      msgQuery.limit(2000),
      recvQuery,
      trigQuery,
      salesQuery.limit(2000),
    ])

    const orderRevenue = new Map<string, number>()
    for (const s of salesRes.data ?? []) {
      const st = String(s.status ?? '').toLowerCase()
      if (st !== 'paid' && st !== 'completed' && st !== 'success') continue
      const amt = Number(s.amount_paid ?? 0)
      if (s.provider_order_id) orderRevenue.set(String(s.provider_order_id), amt)
      if (s.provider_txn_id) orderRevenue.set(String(s.provider_txn_id), amt)
      orderRevenue.set(String(s.id), amt)
    }

    let stoppedMessageReceived = 0
    let stoppedPaymentPending = 0
    let purchased = 0
    let revenue = 0

    for (const row of msgRes.data ?? []) {
      const step = classifyStatus(String(row.status ?? 'welcome_sent'))
      if (step === 'purchased') {
        purchased += 1
        if (row.order_id && orderRevenue.has(String(row.order_id))) {
          revenue += orderRevenue.get(String(row.order_id))!
        }
      } else if (step === 'payment_pending') {
        stoppedPaymentPending += 1
      } else {
        stoppedMessageReceived += 1
      }
    }

    const totalMessaged = (msgRes.data ?? []).length
    const hasComments = !recvRes.error && typeof recvRes.count === 'number'
    const commentsReceived = hasComments ? recvRes.count! : totalMessaged
    const commentsTriggered =
      !trigRes.error && typeof trigRes.count === 'number' ? trigRes.count : totalMessaged

    return {
      commentsReceived,
      commentsTriggered,
      totalMessaged,
      stoppedMessageReceived,
      stoppedPaymentPending,
      clickedCtaTotal: stoppedPaymentPending + purchased,
      purchased,
      revenue,
    }
  },
  ['ig-analytics-summary'],
  { revalidate: CACHE_SECONDS }
)

/**
 * Server-paginated, cached list of Instagram users messaged (15/page).
 */
export const getCachedIgMessagesPage = unstable_cache(
  async (
    sellerId: string,
    step: IgMessageStep,
    query: string,
    page: number
  ): Promise<{ rows: IgMessageRow[]; total: number }> => {
    const admin = createAdminClient()
    const from = (page - 1) * MESSAGES_PAGE_SIZE
    const to = from + MESSAGES_PAGE_SIZE - 1

    let req = admin
      .from('ig_dm_sessions')
      .select(
        'id, customer_igsid, customer_username, comment_text, order_id, status, created_at, cta_clicked_at, paid_at, products(title)',
        { count: 'exact' }
      )
      .eq('seller_id', sellerId)

    const statuses = statusesForStep(step)
    if (statuses) {
      req = req.in('status', statuses)
    }

    const cleanQ = query.trim().replace(/[%_,]/g, '')
    if (cleanQ) {
      req = req.or(
        `customer_username.ilike.%${cleanQ}%,comment_text.ilike.%${cleanQ}%,customer_igsid.ilike.%${cleanQ}%`
      )
    }

    const { data, count, error } = await req
      .order('created_at', { ascending: false })
      .range(from, to)

    if (error || !data) {
      return { rows: [], total: 0 }
    }

    const orderIds = data
      .map((r) => (typeof r.order_id === 'string' ? r.order_id : null))
      .filter((v): v is string => Boolean(v))

    const saleLookup = new Map<string, { saleId: string; amount: number }>()
    if (orderIds.length > 0) {
      const { data: sales } = await admin
        .from('sales')
        .select('id, provider_order_id, amount_paid, status')
        .eq('seller_id', sellerId)
        .in('provider_order_id', orderIds)

      for (const s of sales ?? []) {
        if (s.provider_order_id) {
          saleLookup.set(String(s.provider_order_id), {
            saleId: String(s.id),
            amount: Number(s.amount_paid ?? 0),
          })
        }
      }
    }

    const rows: IgMessageRow[] = data.map((row) => {
      const rel = row.products as { title?: string } | { title?: string }[] | null
      const product = Array.isArray(rel) ? rel[0] : rel
      const orderId = typeof row.order_id === 'string' ? row.order_id : null
      const sale = orderId ? saleLookup.get(orderId) : undefined

      return {
        id: String(row.id),
        customer_igsid: String(row.customer_igsid),
        customer_username:
          typeof row.customer_username === 'string' && row.customer_username.trim()
            ? row.customer_username.trim().replace(/^@+/, '')
            : null,
        comment_text:
          typeof row.comment_text === 'string' && row.comment_text.trim()
            ? row.comment_text
            : null,
        product_title: product?.title?.trim() || 'Digital Product',
        order_id: orderId,
        sale_id: sale?.saleId ?? null,
        amount_paid: sale?.amount ?? 0,
        step: classifyStatus(String(row.status ?? 'welcome_sent')),
        timestamp: String(row.paid_at ?? row.cta_clicked_at ?? row.created_at),
      }
    })

    return { rows, total: count ?? rows.length }
  },
  ['ig-messages-page'],
  { revalidate: CACHE_SECONDS }
)

/**
 * Server-paginated, cached list of Instagram comments received (15/page).
 */
export const getCachedIgCommentsPage = unstable_cache(
  async (
    sellerId: string,
    outcome: IgCommentOutcomeFilter,
    page: number
  ): Promise<{ rows: IgCommentRow[]; total: number }> => {
    const admin = createAdminClient()
    const from = (page - 1) * COMMENTS_PAGE_SIZE
    const to = from + COMMENTS_PAGE_SIZE - 1

    let req = admin
      .from('ig_comment_events')
      .select(
        'id, media_id, commenter_igsid, commenter_username, comment_text, outcome, created_at',
        { count: 'exact' }
      )
      .eq('seller_id', sellerId)

    if (outcome !== 'all') {
      req = req.eq('outcome', outcome)
    }

    const { data, count, error } = await req
      .order('created_at', { ascending: false })
      .range(from, to)

    if (error || !data) {
      return { rows: [], total: 0 }
    }

    const rows: IgCommentRow[] = data.map((row) => ({
      id: String(row.id),
      media_id: String(row.media_id),
      commenter_igsid: String(row.commenter_igsid),
      commenter_username:
        typeof row.commenter_username === 'string' && row.commenter_username.trim()
          ? row.commenter_username.trim().replace(/^@+/, '')
          : null,
      comment_text:
        typeof row.comment_text === 'string' && row.comment_text.trim()
          ? row.comment_text
          : null,
      outcome: String(row.outcome) as IgCommentRow['outcome'],
      created_at: String(row.created_at),
    }))

    return { rows, total: count ?? rows.length }
  },
  ['ig-comments-page'],
  { revalidate: CACHE_SECONDS }
)

/**
 * Server-paginated, cached per-Reel performance breakdown (10/page).
 */
export const getCachedIgReelsPage = unstable_cache(
  async (
    sellerId: string,
    page: number
  ): Promise<{ rows: IgReelStatRow[]; total: number }> => {
    const admin = createAdminClient()
    const from = (page - 1) * REELS_PAGE_SIZE
    const to = from + REELS_PAGE_SIZE - 1

    const { data: automations, count, error } = await admin
      .from('ig_automations')
      .select(
        'id, media_id, media_thumbnail_url, media_caption, is_active, products(title)',
        { count: 'exact' }
      )
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false })
      .range(from, to)

    if (error || !automations || automations.length === 0) {
      return { rows: [], total: count ?? 0 }
    }

    const autoIds = automations.map((a) => String(a.id))
    const [sessionsRes, commentsRes] = await Promise.all([
      admin
        .from('ig_dm_sessions')
        .select('automation_id, status')
        .eq('seller_id', sellerId)
        .in('automation_id', autoIds),
      admin
        .from('ig_comment_events')
        .select('automation_id, outcome')
        .eq('seller_id', sellerId)
        .in('automation_id', autoIds),
    ])

    const stats = new Map<
      string,
      { received: number; triggered: number; messaged: number; pending: number; purchased: number }
    >()
    for (const id of autoIds) {
      stats.set(id, { received: 0, triggered: 0, messaged: 0, pending: 0, purchased: 0 })
    }

    for (const s of sessionsRes.data ?? []) {
      const bucket = stats.get(String(s.automation_id))
      if (!bucket) continue
      const step = classifyStatus(String(s.status ?? 'welcome_sent'))
      if (step === 'purchased') bucket.purchased += 1
      else if (step === 'payment_pending') bucket.pending += 1
      else bucket.messaged += 1
    }

    for (const c of commentsRes.data ?? []) {
      const bucket = stats.get(String(c.automation_id))
      if (!bucket) continue
      bucket.received += 1
      if (c.outcome === 'triggered') bucket.triggered += 1
    }

    const rows: IgReelStatRow[] = automations.map((auto) => {
      const rel = auto.products as { title?: string } | { title?: string }[] | null
      const product = Array.isArray(rel) ? rel[0] : rel
      const bucket = stats.get(String(auto.id))!
      return {
        id: String(auto.id),
        media_id: String(auto.media_id),
        media_thumbnail_url:
          typeof auto.media_thumbnail_url === 'string' ? auto.media_thumbnail_url : null,
        media_caption: typeof auto.media_caption === 'string' ? auto.media_caption : null,
        product_title: product?.title?.trim() || 'Digital Product',
        is_active: Boolean(auto.is_active),
        received: bucket.received,
        triggered: bucket.triggered,
        messaged: bucket.messaged,
        pending: bucket.pending,
        purchased: bucket.purchased,
        revenue: 0,
      }
    })

    return { rows, total: count ?? rows.length }
  },
  ['ig-reels-page'],
  { revalidate: CACHE_SECONDS }
)
