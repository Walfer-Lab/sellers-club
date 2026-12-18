'use server'

import { createClient } from '@/utils/SupabaseServer'
import { revalidatePath } from 'next/cache'
import { CATEGORIES } from '@/utils/constants'
import { PRODUCT_ASSETS_BUCKET } from '@/utils/storageUpload'

type CreateProductInput = {
  title: string
  description: string
  category: string
  price: number
  discount: number
  assetKey: string
  imageKeys: string[]
  properties?: Record<string, string>
}

const MAX_PROPERTIES = 20
const MAX_PROPERTY_KEY_LENGTH = 60
const MAX_PROPERTY_VALUE_LENGTH = 120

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

    if (authError || !user) return { error: 'Unauthorized. Please log in.' }

    const title = input.title?.trim()
    if (!title || title.length < 3 || title.length > 120) {
      return { error: 'Title must be between 3 and 120 characters' }
    }

    const description = (input.description || '').trim().slice(0, 5000)
    if (!description) return { error: 'Description is required' }

    if (!CATEGORIES.includes(input.category)) return { error: 'Invalid category' }

    const price = Number(input.price)
    if (!Number.isFinite(price) || price < 0 || price > 100000) {
      return { error: 'Invalid price' }
    }

    const discount = Number(input.discount) || 0
    if (discount < 0 || discount > 100) return { error: 'Invalid discount' }

    const zipOk = await verifySellerZipReference(supabase, user.id, input.assetKey)
    if (!zipOk) {
      return { error: 'Please upload a valid .zip product file under 50 MB.' }
    }

    if (
      !Array.isArray(input.imageKeys) ||
      input.imageKeys.length === 0 ||
      input.imageKeys.length > 6
    ) {
      return { error: 'Upload between 1 and 6 images' }
    }

    for (const path of input.imageKeys) {
      if (!path.includes('/product-images/')) {
        return { error: 'Invalid image reference' }
      }
    }

    const rawProperties = input.properties
    const properties: Record<string, string> = {}
    if (rawProperties && typeof rawProperties === 'object') {
      const entries = Object.entries(rawProperties)
      if (entries.length > MAX_PROPERTIES) {
        return { error: `You can add up to ${MAX_PROPERTIES} properties` }
      }

      for (const [rawKey, rawValue] of entries) {
        const key = String(rawKey).trim().slice(0, MAX_PROPERTY_KEY_LENGTH)
        const value = String(rawValue).trim().slice(0, MAX_PROPERTY_VALUE_LENGTH)
        if (!key || !value) continue
        properties[key] = value
      }
    }

    const { data, error } = await supabase
      .from('products')
      .insert({
        title,
        description,
        category: input.category,
        price,
        discount,
        asset_url: input.assetKey.trim(),
        image_urls: input.imageKeys,
        properties: Object.keys(properties).length > 0 ? properties : null,
        seller_id: user.id,
        is_live: false,
      })
      .select('id')
      .single()

    if (error || !data) {
      return { error: 'Failed to create product. Please try again.' }
    }

    return { id: data.id as string }
  } catch {
    return { error: 'An unexpected server error occurred.' }
  }
}

export async function markProductLive(productId: string) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    const { error } = await supabase
      .from('products')
      .update({ is_live: true })
      .eq('id', productId)
      .eq('seller_id', user.id)

    if (error) return { error: 'Failed to publish product. Please try again.' }

    revalidatePath('/dashboard/products')
    return { success: true }
  } catch {
    return { error: 'An unexpected server error occurred.' }
  }
}

type UpdateProductInput = {
  id: string
  title: string
  description: string
  category: string
  price: number
  discount: number
  assetKey?: string
  imageKeys: string[]
  properties?: Record<string, string>
}

export async function updateProduct(input: UpdateProductInput) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) return { error: 'Unauthorized' }

    if (!input.id) return { error: 'Product ID is required' }

    const title = input.title?.trim()
    if (!title || title.length < 3 || title.length > 120) {
      return { error: 'Title must be between 3 and 120 characters' }
    }

    const description = (input.description || '').trim().slice(0, 5000)
    if (!description) return { error: 'Description is required' }

    if (!CATEGORIES.includes(input.category)) return { error: 'Invalid category' }

    const price = Number(input.price)
    if (!Number.isFinite(price) || price < 0 || price > 100000) {
      return { error: 'Invalid price' }
    }

    const discount = Number(input.discount) || 0
    if (discount < 0 || discount > 100) return { error: 'Invalid discount' }

    if (
      !Array.isArray(input.imageKeys) ||
      input.imageKeys.length === 0 ||
      input.imageKeys.length > 6
    ) {
      return { error: 'Upload between 1 and 6 images' }
    }

    for (const path of input.imageKeys) {
      if (!path.includes('/product-images/')) {
        return { error: 'Invalid image reference' }
      }
    }

    let nextAssetUrl: string | undefined
    if (input.assetKey) {
      const zipOk = await verifySellerZipReference(supabase, user.id, input.assetKey)
      if (!zipOk) {
        return { error: 'Please upload a valid .zip product file under 50 MB.' }
      }
      nextAssetUrl = input.assetKey.trim()
    }

    const properties: Record<string, string> = {}
    if (input.properties && typeof input.properties === 'object') {
      const entries = Object.entries(input.properties)
      if (entries.length > MAX_PROPERTIES) {
        return { error: `You can add up to ${MAX_PROPERTIES} properties` }
      }
      for (const [rawKey, rawValue] of entries) {
        const key = String(rawKey).trim().slice(0, MAX_PROPERTY_KEY_LENGTH)
        const value = String(rawValue).trim().slice(0, MAX_PROPERTY_VALUE_LENGTH)
        if (key && value) properties[key] = value
      }
    }

    const { error } = await supabase
      .from('products')
      .update({
        title,
        description,
        category: input.category,
        price,
        discount,
        image_urls: input.imageKeys,
        properties: Object.keys(properties).length > 0 ? properties : null,
        ...(nextAssetUrl ? { asset_url: nextAssetUrl } : {}),
      })
      .eq('id', input.id)
      .eq('seller_id', user.id)

    if (error) return { error: 'Failed to update product. Please try again.' }

    revalidatePath('/dashboard/products')
    revalidatePath(`/dashboard/products/edit/${input.id}`)

    return { success: true }
  } catch {
    return { error: 'An unexpected server error occurred.' }
  }
}

export async function toggleProductLive(productId: string, isLive: boolean) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    const { error } = await supabase
      .from('products')
      .update({ is_live: isLive })
      .eq('id', productId)
      .eq('seller_id', user.id)

    if (error) return { error: 'Failed to update product status.' }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/products')
    return { success: true }
  } catch {
    return { error: 'An unexpected server error occurred.' }
  }
}

export async function deleteSellerProduct(productId: string) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('seller_id', user.id)

    if (error) return { error: 'Failed to delete product.' }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/products')
    return { success: true }
  } catch {
    return { error: 'An unexpected server error occurred.' }
  }
}
