import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  RawIgSessionRecord,
  RawProductSummary,
  RawSaleRecord,
} from '@/lib/dashboard/analyticsData'

export interface LoadedSellerDataset {
  products: RawProductSummary[]
  sales: RawSaleRecord[]
  igSessions: RawIgSessionRecord[]
  totalViews: number
  igConnectedAccount: {
    id: string
    username: string
    token_expires_at: string | null
  } | null
  bankAccount: {
    bank_name: string
    account_last4: string
    ifsc_code: string
    verification_status: string
  } | null
  wallet: {
    available: number
    totalWithdrawn: number
  }
  pendingSettlement: number
  nowMs: number
}

export async function loadSellerCommerceDataset(
  supabase: SupabaseClient,
  sellerId: string
): Promise<LoadedSellerDataset> {
  const [
    productsRes,
    salesRes,
    walletRes,
    withdrawalsRes,
    bankRes,
    igAccountRes,
    igSessionsRes,
  ] = await Promise.all([
    supabase
      .from('products')
      .select('id, title, category, price, discount, is_live, image_urls, views, created_at')
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false }),
    supabase
      .from('sales')
      .select(
        'id, product_id, amount_paid, payment_provider, provider_order_id, provider_txn_id, provider_utr, status, coupon_code, created_at, products(title, views)'
      )
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('wallets')
      .select('available_to_withdraw, total_withdrawn')
      .eq('seller_id', sellerId)
      .maybeSingle(),
    supabase
      .from('withdrawal_requests')
      .select('amount, status')
      .eq('seller_id', sellerId)
      .in('status', ['pending', 'processing']),
    supabase
      .from('seller_payout_accounts')
      .select('bank_name, account_last4, ifsc_code, verification_status')
      .eq('seller_id', sellerId)
      .maybeSingle(),
    supabase
      .from('ig_accounts')
      .select('id, username, token_expires_at')
      .eq('seller_id', sellerId)
      .eq('is_connected', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('ig_dm_sessions')
      .select('id, automation_id, product_id, customer_igsid, order_id, status, created_at')
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false })
      .limit(1000),
  ])

  const products: RawProductSummary[] = (productsRes.data ?? []).map((p) => ({
    id: String(p.id),
    title: String(p.title ?? 'Untitled'),
    category: p.category ?? null,
    price: Number(p.price ?? 0),
    discount: Number(p.discount ?? 0),
    is_live: Boolean(p.is_live),
    image_urls: Array.isArray(p.image_urls) ? (p.image_urls as string[]) : null,
    views: Number(p.views ?? 0),
    created_at: String(p.created_at),
  }))

  const igSessions: RawIgSessionRecord[] = !igSessionsRes.error
    ? (igSessionsRes.data ?? []).map((s) => ({
        id: String(s.id),
        automation_id: String(s.automation_id),
        product_id: s.product_id ?? null,
        customer_igsid: String(s.customer_igsid ?? ''),
        order_id: s.order_id ?? null,
        status: String(s.status ?? 'welcome_sent'),
        created_at: String(s.created_at),
      }))
    : []

  const productThumbLookup = new Map<string, string | null>()
  for (const prod of products) {
    const first =
      Array.isArray(prod.image_urls) && prod.image_urls.length > 0
        ? prod.image_urls[0]
        : null
    productThumbLookup.set(prod.id, first)
  }

  // Map order references from ig_dm_sessions to accurately tag Web vs Instagram orders
  const igOrderLookup = new Map<string, RawIgSessionRecord>()
  for (const s of igSessions) {
    if (s.order_id) {
      igOrderLookup.set(s.order_id, s)
    }
  }

  const sales: RawSaleRecord[] = (salesRes.data ?? []).map((row) => {
    const prodRel = row.products as
      | { title?: string; views?: number }
      | { title?: string; views?: number }[]
      | null
    const prod = Array.isArray(prodRel) ? prodRel[0] : prodRel

    const candidates = [row.provider_order_id, row.provider_txn_id, row.id].filter(
      (v): v is string => Boolean(v)
    )
    const matchedSession = candidates
      .map((key) => igOrderLookup.get(key))
      .find((s): s is RawIgSessionRecord => Boolean(s))

    const status = String(row.status ?? 'completed')
    const isIg = Boolean(matchedSession)
    const deliveryStatus = isIg
      ? matchedSession!.status === 'delivered'
        ? 'Sent in Instagram DM'
        : matchedSession!.status === 'window_expired'
          ? 'Link sent via website'
          : 'Sending in chat'
      : status.toLowerCase() === 'completed' || status.toLowerCase() === 'paid'
        ? 'Sent automatically'
        : 'Waiting for payment'

    return {
      id: String(row.id),
      product_id: row.product_id ?? null,
      product_title: prod?.title?.trim() || 'Digital Product',
      product_image_url: row.product_id
        ? (productThumbLookup.get(String(row.product_id)) ?? null)
        : null,
      product_views: Number(prod?.views ?? 0),
      amount_paid: Number(row.amount_paid ?? 0),
      payment_provider: row.payment_provider ?? null,
      provider_order_id: row.provider_order_id ?? null,
      provider_txn_id: row.provider_txn_id ?? null,
      provider_utr: row.provider_utr ?? null,
      status,
      coupon_code: row.coupon_code ?? null,
      channel: isIg ? 'instagram' : 'web',
      customer_label: isIg
        ? `Instagram · ${matchedSession!.customer_igsid.slice(-6)}`
        : 'Online buyer',
      delivery_status: deliveryStatus,
      created_at: String(row.created_at),
    }
  })

  const totalViews = products.reduce((sum, p) => sum + p.views, 0)
  const pendingSettlement = (withdrawalsRes.data ?? []).reduce(
    (sum, w) => sum + Number(w.amount ?? 0),
    0
  )

  return {
    products,
    sales,
    igSessions,
    totalViews,
    igConnectedAccount:
      !igAccountRes.error && igAccountRes.data
        ? {
            id: String(igAccountRes.data.id),
            username: String(igAccountRes.data.username),
            token_expires_at: igAccountRes.data.token_expires_at ?? null,
          }
        : null,
    bankAccount:
      !bankRes.error && bankRes.data
        ? {
            bank_name: String(bankRes.data.bank_name),
            account_last4: String(bankRes.data.account_last4),
            ifsc_code: String(bankRes.data.ifsc_code),
            verification_status: String(bankRes.data.verification_status),
          }
        : null,
    wallet: {
      available: Number(walletRes.data?.available_to_withdraw ?? 0),
      totalWithdrawn: Number(walletRes.data?.total_withdrawn ?? 0),
    },
    pendingSettlement,
    nowMs: Date.now(),
  }
}
