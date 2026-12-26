import { NextResponse } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { decryptSecret } from '@/lib/crypto'
import { fetchSellerReels } from '@/lib/instagram/graph'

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

    const admin = createAdminClient()
    const { data: igAccount, error } = await admin
      .from('ig_accounts')
      .select('ig_user_id, access_token_encrypted, is_connected')
      .eq('seller_id', user.id)
      .eq('is_connected', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error || !igAccount || !igAccount.is_connected) {
      return NextResponse.json(
        { error: 'Connect your Instagram account first.' },
        { status: 400 }
      )
    }

    const accessToken = decryptSecret(igAccount.access_token_encrypted)
    const reels = await fetchSellerReels(igAccount.ig_user_id, accessToken)

    return NextResponse.json(
      { reels },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to load Reels from Instagram right now.' },
      { status: 502 }
    )
  }
}
