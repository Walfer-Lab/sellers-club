import { cache } from 'react'
import { createClient } from '@/utils/SupabaseServer'
import { ensureSellerStoreHandle } from '@/lib/seller/usernameServer'

export interface SellerProfile {
  id: string
  full_name: string
  email: string
  phone_no: string
  store_handle: string
  bio: string
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* (does not exist|schema cache)/i.test(error.message ?? '')
  )
}

/**
 * Deduplicates `auth.getUser()` and `sellers` profile lookup per server render
 * so layout and nested dashboard pages share one roundtrip.
 */
export const getCachedSellerContext = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { supabase, user: null, profile: null }
  }

  let seller: Record<string, unknown> | null = null
  const primary = await supabase
    .from('sellers')
    .select('id, full_name, email, phone_no, store_handle, bio')
    .eq('id', user.id)
    .maybeSingle()

  if (!primary.error && primary.data) {
    seller = primary.data as Record<string, unknown>
  } else if (isMissingColumnError(primary.error)) {
    const fallback = await supabase
      .from('sellers')
      .select('id, full_name, email, phone_no')
      .eq('id', user.id)
      .maybeSingle()
    if (!fallback.error && fallback.data) {
      seller = fallback.data as Record<string, unknown>
    }
  }

  const meta = (user.user_metadata ?? {}) as {
    store_handle?: unknown
    store_bio?: unknown
  }

  let storeHandle =
    typeof seller?.store_handle === 'string'
      ? seller.store_handle.trim().toLowerCase()
      : typeof meta.store_handle === 'string'
        ? meta.store_handle.trim().toLowerCase()
        : ''

  // Auto-provision a unique 11-character storefront handle for any creator missing one
  if (!storeHandle) {
    const generated = await ensureSellerStoreHandle(user.id).catch(() => null)
    if (generated) {
      storeHandle = generated
    }
  }

  const profile: SellerProfile = {
    id: user.id,
    full_name: typeof seller?.full_name === 'string' ? seller.full_name.trim() : '',
    email:
      (typeof seller?.email === 'string' && seller.email.trim()) ||
      user.email ||
      '',
    phone_no: typeof seller?.phone_no === 'string' ? seller.phone_no.trim() : '',
    store_handle: storeHandle,
    bio:
      typeof seller?.bio === 'string'
        ? seller.bio.trim()
        : typeof meta.store_bio === 'string'
          ? meta.store_bio.trim()
          : '',
  }

  return { supabase, user, profile }
})
