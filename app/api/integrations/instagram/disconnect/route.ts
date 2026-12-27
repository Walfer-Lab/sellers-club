import { revalidatePath } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === request.nextUrl.host
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
  }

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
    const { error } = await admin
      .from('ig_accounts')
      .update({
        is_connected: false,
        access_token_encrypted: 'disconnected',
      })
      .eq('seller_id', user.id)

    if (error) {
      return NextResponse.json(
        { error: 'Unable to disconnect Instagram right now.' },
        { status: 500 }
      )
    }

    revalidatePath('/dashboard', 'layout')

    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to disconnect Instagram right now.' },
      { status: 500 }
    )
  }
}
