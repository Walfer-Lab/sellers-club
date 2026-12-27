import { randomInt } from 'node:crypto'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { normalizeUsername, RESERVED_USERNAMES } from '@/lib/seller/username'

const ALPHANUMERIC = 'abcdefghijklmnopqrstuvwxyz0123456789'
const AUTO_HANDLE_LENGTH = 11
const MAX_GENERATION_ATTEMPTS = 12

export function generateRandomUsername(): string {
  let result = ''
  for (let i = 0; i < AUTO_HANDLE_LENGTH; i += 1) {
    result += ALPHANUMERIC[randomInt(0, ALPHANUMERIC.length)]
  }
  return result
}

/**
 * Ensures the given seller has a unique 11-character lowercase alphanumeric
 * `store_handle` in `public.sellers`. Retries on collision or Postgres 23505.
 */
export async function ensureSellerStoreHandle(sellerId: string): Promise<string | null> {
  const admin = createAdminClient()

  const { data: existing, error: readError } = await admin
    .from('sellers')
    .select('store_handle')
    .eq('id', sellerId)
    .maybeSingle()

  if (readError) {
    return null
  }

  const current =
    typeof existing?.store_handle === 'string'
      ? normalizeUsername(existing.store_handle)
      : ''
  if (current) {
    return current
  }

  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt += 1) {
    const candidate = generateRandomUsername()
    if (RESERVED_USERNAMES.has(candidate)) continue

    // Case-insensitive availability check before update
    const { data: taken } = await admin
      .from('sellers')
      .select('id')
      .ilike('store_handle', candidate)
      .neq('id', sellerId)
      .limit(1)
      .maybeSingle()

    if (taken) continue

    const { error: updateError } = await admin
      .from('sellers')
      .update({ store_handle: candidate })
      .eq('id', sellerId)

    if (!updateError) {
      return candidate
    }
    // Retry on unique constraint race (23505)
    if (updateError.code !== '23505') {
      return null
    }
  }

  return null
}
