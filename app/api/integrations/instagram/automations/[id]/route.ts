import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import {
  automationUpdateSchema,
  type SellerAutomationItem,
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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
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

    const parsed = automationUpdateSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' },
        { status: 400 }
      )
    }

    if (parsed.data.product_id) {
      const { data: prod } = await supabase
        .from('products')
        .select('id')
        .eq('id', parsed.data.product_id)
        .eq('seller_id', user.id)
        .maybeSingle()
      if (!prod) {
        return NextResponse.json(
          { error: 'Selected product was not found in your catalog.' },
          { status: 400 }
        )
      }
    }

    const updates: Record<string, unknown> = { ...parsed.data }
    if (parsed.data.trigger_mode === 'any_comment') {
      updates.trigger_keywords = []
    } else if (parsed.data.trigger_keywords) {
      updates.trigger_keywords = Array.from(
        new Set(
          parsed.data.trigger_keywords.map((k) => k.trim().toLowerCase()).filter(Boolean)
        )
      )
    }

    let updatedRow: Record<string, unknown> | null = null
    const updateRes = await supabase
      .from('ig_automations')
      .update(updates)
      .eq('id', id)
      .eq('seller_id', user.id)
      .select(
        'id, ig_account_id, media_id, media_thumbnail_url, media_caption, trigger_mode, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, is_active, trigger_count, created_at, products(title, price, image_urls)'
      )
      .single()

    if (!updateRes.error && updateRes.data) {
      updatedRow = updateRes.data as Record<string, unknown>
    } else if (isMissingColumnError(updateRes.error)) {
      const fallbackUpdates = { ...updates }
      delete fallbackUpdates.trigger_mode
      const fallback = await supabase
        .from('ig_automations')
        .update(fallbackUpdates)
        .eq('id', id)
        .eq('seller_id', user.id)
        .select(
          'id, ig_account_id, media_id, media_thumbnail_url, media_caption, trigger_keywords, product_id, welcome_message, cta_button_label, public_reply_variants, is_active, trigger_count, created_at, products(title, price, image_urls)'
        )
        .single()
      if (!fallback.error && fallback.data) {
        updatedRow = fallback.data as Record<string, unknown>
      }
    }

    if (!updatedRow) {
      return NextResponse.json(
        { error: 'Unable to update automation.' },
        { status: 404 }
      )
    }

    const rel = updatedRow.products as
      | { title?: string; price?: number; image_urls?: unknown }
      | { title?: string; price?: number; image_urls?: unknown }[]
      | null
    const product = Array.isArray(rel) ? rel[0] : rel

    const automation: Partial<SellerAutomationItem> = {
      id: String(updatedRow.id),
      ig_account_id: String(updatedRow.ig_account_id),
      media_id: String(updatedRow.media_id),
      media_thumbnail_url:
        typeof updatedRow.media_thumbnail_url === 'string'
          ? updatedRow.media_thumbnail_url
          : null,
      media_caption:
        typeof updatedRow.media_caption === 'string'
          ? updatedRow.media_caption
          : null,
      trigger_mode:
        updatedRow.trigger_mode === 'any_comment'
          ? 'any_comment'
          : parsed.data.trigger_mode ?? 'keywords',
      trigger_keywords: Array.isArray(updatedRow.trigger_keywords)
        ? (updatedRow.trigger_keywords as string[])
        : [],
      product_id: String(updatedRow.product_id),
      product_title: product?.title?.trim() || 'Digital Product',
      product_price: Number(product?.price ?? 0),
      product_image_url: firstImageUrl(product?.image_urls),
      welcome_message: String(updatedRow.welcome_message),
      cta_button_label: String(updatedRow.cta_button_label),
      public_reply_variants: Array.isArray(updatedRow.public_reply_variants)
        ? (updatedRow.public_reply_variants as string[])
        : [],
      is_active: Boolean(updatedRow.is_active),
      trigger_count: Number(updatedRow.trigger_count ?? 0),
      created_at: String(updatedRow.created_at),
    }

    return NextResponse.json({
      ok: true,
      id: automation.id,
      is_active: automation.is_active,
      automation,
    })
  } catch {
    return NextResponse.json(
      { error: 'Unable to update automation.' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const { error } = await supabase
      .from('ig_automations')
      .delete()
      .eq('id', id)
      .eq('seller_id', user.id)

    if (error) {
      return NextResponse.json(
        { error: 'Unable to delete automation.' },
        { status: 500 }
      )
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { error: 'Unable to delete automation.' },
      { status: 500 }
    )
  }
}
