'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/SupabaseServer'
import {
  productFormSchema,
  type PricingType,
  type ProductStatus,
} from '@/lib/products/schema'
import { PRODUCT_ASSETS_BUCKET } from '@/utils/storageUpload'

type BaseProductPayload = {
  title: string
  description: string
  category: string
  pricing_type: PricingType
  price: number
  suggested_price?: number | null
  discount_percent?: number
  status: ProductStatus
  imageKeys: string[]
  properties?: Record<string, string>
}

export type CreateProductInput = BaseProductPayload & {
  assetKey: string
}

export type UpdateProductInput = BaseProductPayload & {
  id: string
  assetKey?: string
}

const MAX_PROPERTIES = 20
const MAX_PROPERTY_KEY_LENGTH = 60
const MAX_PROPERTY_VALUE_LENGTH = 120

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* (does not exist|schema cache)/i.test(error.message ?? '')
  )
}

function sanitizeProperties(raw: Record<string, string> | undefined): {
  value: Record<string, string> | null
  error?: string
} {
  if (!raw || typeof raw !== 'object') return { value: null }
  const entries = Object.entries(raw)
  if (entries.length > MAX_PROPERTIES) {
    return { value: null, error: `You can add up to ${MAX_PROPERTIES} details.` }
  }
  const clean: Record<string, string> = {}
  for (const [rawKey, rawValue] of entries) {
    const key = String(rawKey).trim().slice(0, MAX_PROPERTY_KEY_LENGTH)
    const value = String(rawValue).trim().slice(0, MAX_PROPERTY_VALUE_LENGTH)
    if (key && value) clean[key] = value
  }
  return { value: Object.keys(clean).length > 0 ? clean : null }
}

function validateImages(imageKeys: unknown): string | null {
  if (!Array.isArray(imageKeys) || imageKeys.length === 0 || imageKeys.length > 6) {
    return 'Upload between 1 and 6 preview images.'
  }
  for (const path of imageKeys) {
    if (typeof path !== 'string' || !path.includes('/product-images/')) {
      return 'Invalid image reference.'
    }
  }
  return null
}

async function verifySellerZipReference(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  assetRef: string
): Promise<boolean> {
  const prefix = `storage://${PRODUCT_ASSETS_BUCKET}/${userId}/`
  const trimmed = (assetRef || '').trim()

  if (
    !trimmed.startsWith(prefix) ||
    trimmed.includes('..') ||
    trimmed.includes('\0') ||
    !trimmed.toLowerCase().endsWith('.zip')
  ) {
    return false
  }

  const objectPath = trimmed.slice(`storage://${PRODUCT_ASSETS_BUCKET}/`.length)
  const { data: exists, error } = await supabase.storage
    .from(PRODUCT_ASSETS_BUCKET)
    .exists(objectPath)

  return !error && Boolean(exists)
}

export async function createProduct(input: CreateProductInput) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) return { error: 'Please sign in again.' }

    const parsed = productFormSchema.safeParse({
      title: input.title,
      description: input.description,
      category: input.category,
      pricing_type: input.pricing_type ?? 'fixed',
      price: input.price,
      suggested_price: input.suggested_price,
      discount_percent: input.discount_percent ?? 0,
      status: input.status ?? 'draft',
    })

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Check your product details.' }
    }

    const zipOk = await verifySellerZipReference(supabase, user.id, input.assetKey)
    if (!zipOk) {
      return { error: 'Upload a valid .zip file under 50 MB.' }
    }

    const imageError = validateImages(input.imageKeys)
    if (imageError) return { error: imageError }

    const { value: properties, error: propError } = sanitizeProperties(input.properties)
    if (propError) return { error: propError }

    const fields = parsed.data
    const isLive = fields.status === 'published'

    const baseRow = {
      title: fields.title,
      description: fields.description,
      category: fields.category,
      price: fields.price,
      discount: fields.discount_percent,
      asset_url: input.assetKey.trim(),
      image_urls: input.imageKeys,
      properties,
      seller_id: user.id,
      is_live: isLive,
    }

    let { data, error } = await supabase
      .from('products')
      .insert({
        ...baseRow,
        pricing_type: fields.pricing_type,
        suggested_price: fields.suggested_price,
        discount_percent: fields.discount_percent,
        status: fields.status,
      })
      .select('id')
      .single()

    let schemaWarning: string | undefined
    if (isMissingColumnError(error)) {
      schemaWarning = 'Saved with standard pricing. Apply the pricing migration to store advanced pricing options.'
      const fallback = await supabase
        .from('products')
        .insert(baseRow)
        .select('id')
        .single()
      data = fallback.data
      error = fallback.error
    }

    if (error || !data) {
      return { error: 'Could not save this product. Please try again.' }
    }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/products')
    return { id: data.id as string, warning: schemaWarning }
  } catch {
    return { error: 'Something went wrong while saving.' }
  }
}

export async function markProductLive(productId: string) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { error: 'Please sign in again.' }

    let { error } = await supabase
      .from('products')
      .update({ is_live: true, status: 'published' })
      .eq('id', productId)
      .eq('seller_id', user.id)

    if (isMissingColumnError(error)) {
      const fallback = await supabase
        .from('products')
        .update({ is_live: true })
        .eq('id', productId)
        .eq('seller_id', user.id)
      error = fallback.error
    }

    if (error) return { error: 'Could not publish this product. Please try again.' }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/products')
    return { success: true }
  } catch {
    return { error: 'Something went wrong while publishing.' }
  }
}

export async function updateProduct(input: UpdateProductInput) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) return { error: 'Please sign in again.' }

    if (!input.id) return { error: 'Product ID is required.' }

    const parsed = productFormSchema.safeParse({
      title: input.title,
      description: input.description,
      category: input.category,
      pricing_type: input.pricing_type ?? 'fixed',
      price: input.price,
      suggested_price: input.suggested_price,
      discount_percent: input.discount_percent ?? 0,
      status: input.status ?? 'published',
    })

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Check your product details.' }
    }

    const imageError = validateImages(input.imageKeys)
    if (imageError) return { error: imageError }

    let nextAssetUrl: string | undefined
    if (input.assetKey) {
      const zipOk = await verifySellerZipReference(supabase, user.id, input.assetKey)
      if (!zipOk) {
        return { error: 'Upload a valid .zip file under 50 MB.' }
      }
      nextAssetUrl = input.assetKey.trim()
    }

    const { value: properties, error: propError } = sanitizeProperties(input.properties)
    if (propError) return { error: propError }

    const fields = parsed.data
    const isLive = fields.status === 'published'

    const baseUpdate = {
      title: fields.title,
      description: fields.description,
      category: fields.category,
      price: fields.price,
      discount: fields.discount_percent,
      image_urls: input.imageKeys,
      properties,
      is_live: isLive,
      ...(nextAssetUrl ? { asset_url: nextAssetUrl } : {}),
    }

    let { error } = await supabase
      .from('products')
      .update({
        ...baseUpdate,
        pricing_type: fields.pricing_type,
        suggested_price: fields.suggested_price,
        discount_percent: fields.discount_percent,
        status: fields.status,
      })
      .eq('id', input.id)
      .eq('seller_id', user.id)

    let schemaWarning: string | undefined
    if (isMissingColumnError(error)) {
      schemaWarning = 'Saved with standard pricing. Apply the pricing migration to store advanced pricing options.'
      const fallback = await supabase
        .from('products')
        .update(baseUpdate)
        .eq('id', input.id)
        .eq('seller_id', user.id)
      error = fallback.error
    }

    if (error) return { error: 'Could not update this product. Please try again.' }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/products')
    revalidatePath(`/dashboard/products/edit/${input.id}`)

    return { success: true, warning: schemaWarning }
  } catch {
    return { error: 'Something went wrong while updating.' }
  }
}

export async function toggleProductLive(productId: string, isLive: boolean) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { error: 'Please sign in again.' }

    let { error } = await supabase
      .from('products')
      .update({ is_live: isLive, status: isLive ? 'published' : 'draft' })
      .eq('id', productId)
      .eq('seller_id', user.id)

    if (isMissingColumnError(error)) {
      const fallback = await supabase
        .from('products')
        .update({ is_live: isLive })
        .eq('id', productId)
        .eq('seller_id', user.id)
      error = fallback.error
    }

    if (error) return { error: 'Could not update product status.' }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/products')
    return { success: true }
  } catch {
    return { error: 'Something went wrong while updating.' }
  }
}

export async function deleteSellerProduct(productId: string) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { error: 'Please sign in again.' }

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('seller_id', user.id)

    if (error) return { error: 'Could not delete product.' }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/products')
    return { success: true }
  } catch {
    return { error: 'Something went wrong while deleting.' }
  }
}
