import { cache } from 'react'
import { createClient } from '@/utils/SupabaseServer'

export interface SellerProfile {
  id: string
  full_name: string
  email: string
  phone_no: string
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

  const { data: seller } = await supabase
    .from('sellers')
    .select('id, full_name, email, phone_no')
    .eq('id', user.id)
    .maybeSingle()

  const profile: SellerProfile = {
    id: user.id,
    full_name: seller?.full_name?.trim() || '',
    email: seller?.email?.trim() || user.email || '',
    phone_no: seller?.phone_no?.trim() || '',
  }

  return { supabase, user, profile }
})
