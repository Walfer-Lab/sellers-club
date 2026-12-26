import { createClient } from '@supabase/supabase-js'

if (typeof window !== 'undefined') {
  throw new Error('utils/SupabaseAdmin.ts is server-only and must not be imported in client code.')
}

/**
 * Privileged server-only Supabase client using SUPABASE_SECRET_KEY.
 * Use strictly in Route Handlers / Server Actions for encrypted writes,
 * webhook processing, and RLS-restricted administrative operations.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim()

  if (!url || !secretKey) {
    throw new Error('Missing server Supabase configuration (URL or SUPABASE_SECRET_KEY).')
  }

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
