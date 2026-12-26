import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import InstagramChannelClient, {
  type ConnectedIgAccount,
  type SellerProductOption,
} from '@/components/Channels/InstagramChannelClient'
import { resolveMetaLoginBaseUrl } from '@/lib/instagram/config'
import type { SellerAutomationItem, TriggerMode } from '@/lib/instagram/validation'
import { getCachedSellerContext } from '@/utils/sellerServer'

export const metadata: Metadata = {
  title: 'Channels | MetricMart Sellers',
  description:
    'Connect your Instagram account to turn Reel comments into instant Cashfree checkout links and automatic downloads.',
}

export const dynamic = 'force-dynamic'

const ERROR_MESSAGES: Record<string, string> = {
  cancelled: 'Instagram connection was canceled.',
  config_missing: 'Instagram login URL is not configured yet.',
  invalid_state: 'Security check failed. Please try connecting again.',
  missing_code: 'Instagram did not return an authorization code. Please try again.',
  no_instagram_account:
    'No Instagram Professional account was shared during login. Make sure your account is switched to Creator or Business and select it in Meta’s popup.',
  save_failed: 'Could not save your connected Instagram account.',
  oauth_failed: 'Could not connect Instagram. Check your Meta app settings and try again.',
}

type PageProps = {
  searchParams: Promise<{
    connected?: string | string[]
    error?: string | string[]
  }>
}

function firstParam(val: string | string[] | undefined): string {
  if (typeof val === 'string') return val
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0]
  return ''
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* (does not exist|schema cache)/i.test(error.message ?? '')
  )
}

function firstImageUrl(imageUrls: unknown): string | null {
  if (Array.isArray(imageUrls) && typeof imageUrls[0] === 'string') {
    return imageUrls[0]
  }
  return null
}

export default async function InstagramChannelPage({ searchParams }: PageProps) {
  const params = await searchParams
  const { supabase, user } = await getCachedSellerContext()
  if (!user) {
    redirect('/login')
  }

  const connectedParam = firstParam(params.connected) === 'true'
  const errorKey = firstParam(params.error)
  const initialBannerError = errorKey ? ERROR_MESSAGES[errorKey] ?? '' : ''

  const [igRes, productsRes, automationsRes, sessionsRes, salesRes] = await Promise.all([
    supabase
      .from('ig_accounts')
      .select('id, ig_user_id, username, profile_pic_url, token_expires_at, is_connected')
      .eq('seller_id', user.id)
      .eq('is_connected', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('products')
      .select('id, title, price, is_live, image_urls')
      .eq('seller_id', user.id)
      .eq('is_live', true)
      .order('created_at', { ascending: false }),
    supabase
      .from('ig_automations')
      .select(
        'id, ig_account_id, media_id, media_thumbnail_url, media_caption, trigger_mode, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, is_active, trigger_count, created_at, products(title, price, image_urls)'
      )
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('ig_dm_sessions')
      .select('automation_id, order_id, status')
      .eq('seller_id', user.id),
    supabase
      .from('sales')
      .select('id, provider_order_id, provider_txn_id, amount_paid, status')
      .eq('seller_id', user.id),
  ])

  let autoRows: Record<string, unknown>[] = []
  if (!automationsRes.error) {
    autoRows = (automationsRes.data ?? []) as Record<string, unknown>[]
  } else if (isMissingColumnError(automationsRes.error)) {
    const fallback = await supabase
      .from('ig_automations')
      .select(
        'id, ig_account_id, media_id, media_thumbnail_url, media_caption, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, is_active, trigger_count, created_at, products(title, price, image_urls)'
      )
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false })
    if (!fallback.error) {
      autoRows = (fallback.data ?? []) as Record<string, unknown>[]
    }
  }

  const connectedAccount: ConnectedIgAccount | null =
    !igRes.error && igRes.data
      ? {
          id: String(igRes.data.id),
          ig_user_id: String(igRes.data.ig_user_id),
          username: String(igRes.data.username),
          profile_pic_url: igRes.data.profile_pic_url ?? null,
          token_expires_at: igRes.data.token_expires_at ?? null,
          is_connected: Boolean(igRes.data.is_connected),
        }
      : null

  const products: SellerProductOption[] = (!productsRes.error ? productsRes.data ?? [] : []).map(
    (p) => ({
      id: String(p.id),
      title: String(p.title ?? 'Untitled'),
      price: Number(p.price ?? 0),
      is_live: Boolean(p.is_live),
      image_url: firstImageUrl(p.image_urls),
    })
  )

  const orderRevenueMap = new Map<string, number>()
  for (const s of salesRes.data ?? []) {
    const status = String(s.status ?? '').toLowerCase()
    if (status !== 'paid' && status !== 'completed' && status !== 'success') continue
    const amt = Number(s.amount_paid ?? 0)
    if (s.provider_order_id) orderRevenueMap.set(String(s.provider_order_id), amt)
    if (s.provider_txn_id) orderRevenueMap.set(String(s.provider_txn_id), amt)
    orderRevenueMap.set(String(s.id), amt)
  }

  const statsMap = new Map<string, { links: number; paid: number; revenue: number }>()
  if (!sessionsRes.error) {
    for (const row of sessionsRes.data ?? []) {
      const key = String(row.automation_id)
      const curr = statsMap.get(key) ?? { links: 0, paid: 0, revenue: 0 }
      if (
        row.status === 'link_sent' ||
        row.status === 'paid' ||
        row.status === 'delivered' ||
        row.status === 'window_expired'
      ) {
        curr.links += 1
      }
      if (row.status === 'paid' || row.status === 'delivered') {
        curr.paid += 1
        if (row.order_id && orderRevenueMap.has(String(row.order_id))) {
          curr.revenue += orderRevenueMap.get(String(row.order_id))!
        }
      }
      statsMap.set(key, curr)
    }
  }

  const automations: SellerAutomationItem[] = autoRows.map((row) => {
    const rel = row.products as
      | { title?: string; price?: number; image_urls?: unknown }
      | { title?: string; price?: number; image_urls?: unknown }[]
      | null
    const product = Array.isArray(rel) ? rel[0] : rel
    const stat = statsMap.get(String(row.id)) ?? { links: 0, paid: 0, revenue: 0 }
    const triggerMode: TriggerMode =
      row.trigger_mode === 'any_comment' ? 'any_comment' : 'keywords'

    return {
      id: String(row.id),
      ig_account_id: String(row.ig_account_id),
      media_id: String(row.media_id),
      media_thumbnail_url:
        typeof row.media_thumbnail_url === 'string' ? row.media_thumbnail_url : null,
      media_caption:
        typeof row.media_caption === 'string' ? row.media_caption : null,
      trigger_mode: triggerMode,
      trigger_keywords: Array.isArray(row.trigger_keywords)
        ? (row.trigger_keywords as string[])
        : [],
      product_id: String(row.product_id),
      product_title: product?.title?.trim() || 'Digital Product',
      product_price: Number(product?.price ?? 0),
      product_image_url: firstImageUrl(product?.image_urls),
      welcome_message: String(row.welcome_message),
      cta_button_label: String(row.cta_button_label),
      public_reply_variants: Array.isArray(row.public_reply_variants)
        ? (row.public_reply_variants as string[])
        : [],
      is_active: Boolean(row.is_active),
      trigger_count: Number(row.trigger_count ?? 0),
      links_sent_count: stat.links,
      paid_conversions_count: stat.paid,
      revenue: stat.revenue,
      created_at: String(row.created_at),
    }
  })

  return (
    <InstagramChannelClient
      initialAccount={connectedAccount}
      initialAutomations={automations}
      products={products}
      metaLoginConfigured={Boolean(resolveMetaLoginBaseUrl())}
      justConnected={connectedParam}
      initialError={initialBannerError}
    />
  )
}
