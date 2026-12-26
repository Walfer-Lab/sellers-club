import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import {
  automationCreateSchema,
  type SellerAutomationItem,
  type TriggerMode,
} from '@/lib/instagram/validation'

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

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const [igRes, automationsRes, sessionsRes, salesRes] = await Promise.all([
      supabase
        .from('ig_accounts')
        .select('id, ig_user_id, username, profile_pic_url, token_expires_at, is_connected')
        .eq('seller_id', user.id)
        .eq('is_connected', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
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

    let rows: Record<string, unknown>[] = []
    if (!automationsRes.error) {
      rows = (automationsRes.data ?? []) as Record<string, unknown>[]
    } else if (isMissingColumnError(automationsRes.error)) {
      const fallback = await supabase
        .from('ig_automations')
        .select(
          'id, ig_account_id, media_id, media_thumbnail_url, media_caption, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, is_active, trigger_count, created_at, products(title, price, image_urls)'
        )
        .eq('seller_id', user.id)
        .order('created_at', { ascending: false })
      if (fallback.error) {
        return NextResponse.json(
          { error: 'Unable to load automations right now.' },
          { status: 500 }
        )
      }
      rows = (fallback.data ?? []) as Record<string, unknown>[]
    } else {
      return NextResponse.json(
        { error: 'Unable to load automations right now.' },
        { status: 500 }
      )
    }

    const orderRevenueMap = new Map<string, number>()
    for (const s of salesRes.data ?? []) {
      const st = String(s.status ?? '').toLowerCase()
      if (st !== 'paid' && st !== 'completed' && st !== 'success') continue
      const amt = Number(s.amount_paid ?? 0)
      if (s.provider_order_id) orderRevenueMap.set(String(s.provider_order_id), amt)
      if (s.provider_txn_id) orderRevenueMap.set(String(s.provider_txn_id), amt)
      orderRevenueMap.set(String(s.id), amt)
    }

    const statsMap = new Map<string, { links: number; paid: number; revenue: number }>()
    for (const s of sessionsRes.data ?? []) {
      const id = String(s.automation_id)
      const curr = statsMap.get(id) ?? { links: 0, paid: 0, revenue: 0 }
      if (
        s.status === 'link_sent' ||
        s.status === 'paid' ||
        s.status === 'delivered' ||
        s.status === 'window_expired'
      ) {
        curr.links += 1
      }
      if (s.status === 'paid' || s.status === 'delivered') {
        curr.paid += 1
        if (s.order_id && orderRevenueMap.has(String(s.order_id))) {
          curr.revenue += orderRevenueMap.get(String(s.order_id))!
        }
      }
      statsMap.set(id, curr)
    }

    const automations: SellerAutomationItem[] = rows.map((row) => {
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
        media_thumbnail_url: typeof row.media_thumbnail_url === 'string' ? row.media_thumbnail_url : null,
        media_caption: typeof row.media_caption === 'string' ? row.media_caption : null,
        trigger_mode: triggerMode,
        trigger_keywords: Array.isArray(row.trigger_keywords) ? (row.trigger_keywords as string[]) : [],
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

    const account =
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

    return NextResponse.json(
      { account, automations },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to load automations right now.' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    let rawBody: unknown
    try {
      rawBody = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }

    const parsed = automationCreateSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid automation configuration.' },
        { status: 400 }
      )
    }

    const [igRes, productRes] = await Promise.all([
      supabase
        .from('ig_accounts')
        .select('id')
        .eq('seller_id', user.id)
        .eq('is_connected', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('products')
        .select('id, title, price, image_urls')
        .eq('id', parsed.data.product_id)
        .eq('seller_id', user.id)
        .maybeSingle(),
    ])

    if (igRes.error || !igRes.data) {
      return NextResponse.json(
        { error: 'Connect your Instagram account before creating automations.' },
        { status: 400 }
      )
    }

    if (productRes.error || !productRes.data) {
      return NextResponse.json(
        { error: 'Selected product was not found in your catalog.' },
        { status: 400 }
      )
    }

    const normalizedKeywords =
      parsed.data.trigger_mode === 'any_comment'
        ? []
        : Array.from(
            new Set(
              parsed.data.trigger_keywords
                .map((k) => k.trim().toLowerCase())
                .filter(Boolean)
            )
          )

    const baseInsert = {
      seller_id: user.id,
      ig_account_id: igRes.data.id,
      media_id: parsed.data.media_id,
      media_thumbnail_url: parsed.data.media_thumbnail_url,
      media_caption: parsed.data.media_caption,
      trigger_keywords: normalizedKeywords,
      product_id: parsed.data.product_id,
      welcome_message: parsed.data.welcome_message,
      cta_button_label: parsed.data.cta_button_label,
      public_reply_variants: parsed.data.public_reply_variants,
      is_active: parsed.data.is_active,
    }

    let createdRow: Record<string, unknown> | null = null
    const insertRes = await supabase
      .from('ig_automations')
      .insert({ ...baseInsert, trigger_mode: parsed.data.trigger_mode })
      .select(
        'id, ig_account_id, media_id, media_thumbnail_url, media_caption, trigger_mode, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, is_active, trigger_count, created_at'
      )
      .single()

    if (!insertRes.error && insertRes.data) {
      createdRow = insertRes.data as Record<string, unknown>
    } else if (isMissingColumnError(insertRes.error)) {
      const fallback = await supabase
        .from('ig_automations')
        .insert(baseInsert)
        .select(
          'id, ig_account_id, media_id, media_thumbnail_url, media_caption, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, is_active, trigger_count, created_at'
        )
        .single()
      if (!fallback.error && fallback.data) {
        createdRow = fallback.data as Record<string, unknown>
      }
    }

    if (!createdRow) {
      return NextResponse.json(
        { error: 'Unable to create automation right now.' },
        { status: 500 }
      )
    }

    const automation: SellerAutomationItem = {
      id: String(createdRow.id),
      ig_account_id: String(createdRow.ig_account_id),
      media_id: String(createdRow.media_id),
      media_thumbnail_url:
        typeof createdRow.media_thumbnail_url === 'string'
          ? createdRow.media_thumbnail_url
          : null,
      media_caption:
        typeof createdRow.media_caption === 'string'
          ? createdRow.media_caption
          : null,
      trigger_mode:
        createdRow.trigger_mode === 'any_comment'
          ? 'any_comment'
          : parsed.data.trigger_mode,
      trigger_keywords: Array.isArray(createdRow.trigger_keywords)
        ? (createdRow.trigger_keywords as string[])
        : normalizedKeywords,
      product_id: String(createdRow.product_id),
      product_title: String(productRes.data.title ?? 'Digital Product'),
      product_price: Number(productRes.data.price ?? 0),
      product_image_url: firstImageUrl(productRes.data.image_urls),
      welcome_message: String(createdRow.welcome_message),
      cta_button_label: String(createdRow.cta_button_label),
      public_reply_variants: Array.isArray(createdRow.public_reply_variants)
        ? (createdRow.public_reply_variants as string[])
        : [],
      is_active: Boolean(createdRow.is_active),
      trigger_count: Number(createdRow.trigger_count ?? 0),
      links_sent_count: 0,
      paid_conversions_count: 0,
      revenue: 0,
      created_at: String(createdRow.created_at),
    }

    return NextResponse.json(
      { automation },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to create automation right now.' },
      { status: 500 }
    )
  }
}
