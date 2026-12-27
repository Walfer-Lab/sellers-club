import { revalidatePath } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { validateUsername } from '@/lib/seller/username'

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === request.nextUrl.host
  } catch {
    return false
  }
}

export async function PATCH(request: NextRequest) {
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

    const body = (await request.json().catch(() => null)) as {
      full_name?: unknown
      store_handle?: unknown
      bio?: unknown
    } | null

    if (!body) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }

    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''
    if (fullName.length < 2 || fullName.length > 100) {
      return NextResponse.json(
        { error: 'Store name must be between 2 and 100 characters.' },
        { status: 400 }
      )
    }

    const bio = typeof body.bio === 'string' ? body.bio.trim().slice(0, 160) : ''

    const rawHandle = typeof body.store_handle === 'string' ? body.store_handle : ''
    const validated = validateUsername(rawHandle)
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 })
    }

    const normalizedHandle = validated.value
    const admin = createAdminClient()

    // Explicit case-insensitive uniqueness check against all other accounts
    const { data: conflict } = await admin
      .from('sellers')
      .select('id')
      .ilike('store_handle', normalizedHandle)
      .neq('id', user.id)
      .limit(1)
      .maybeSingle()

    if (conflict) {
      return NextResponse.json(
        { error: 'This username is already taken. Please choose another.' },
        { status: 409 }
      )
    }

    const { error: updateError } = await admin
      .from('sellers')
      .update({
        full_name: fullName,
        store_handle: normalizedHandle,
        bio: bio || null,
      })
      .eq('id', user.id)

    if (updateError) {
      if (updateError.code === '23505') {
        return NextResponse.json(
          { error: 'This username is already taken. Please choose another.' },
          { status: 409 }
        )
      }
      return NextResponse.json(
        { error: 'Unable to save store profile right now.' },
        { status: 500 }
      )
    }

    revalidatePath('/dashboard', 'layout')

    return NextResponse.json(
      {
        full_name: fullName,
        store_handle: normalizedHandle,
        bio,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to save store profile right now.' },
      { status: 500 }
    )
  }
}
