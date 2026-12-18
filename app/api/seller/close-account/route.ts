import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'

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

    // Deactivate all live listings while preserving historical orders and payout audit records
    const { error: unlistError } = await supabase
      .from('products')
      .update({ is_live: false })
      .eq('seller_id', user.id)

    if (unlistError) {
      return NextResponse.json(
        { error: 'Unable to close account right now.' },
        { status: 500 }
      )
    }

    await supabase.auth.signOut()
    const response = NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'no-store' } }
    )
    for (const cookie of request.cookies.getAll()) {
      if (cookie.name.startsWith('sb-')) {
        response.cookies.set(cookie.name, '', { path: '/', maxAge: 0 })
      }
    }
    return response
  } catch {
    return NextResponse.json(
      { error: 'Unable to close account right now.' },
      { status: 500 }
    )
  }
}
