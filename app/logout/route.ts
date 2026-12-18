import { createClient } from '@/utils/SupabaseServer'
import { NextResponse, type NextRequest } from 'next/server'

function isSameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === request.nextUrl.host
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const supabase = await createClient()
  await supabase.auth.signOut()

  const response = NextResponse.json(
    { ok: true, redirectTo: `${request.nextUrl.origin}/login` },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  )

  // Ensure any Supabase auth cookie chunks are cleanly expired
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.set(cookie.name, '', {
        path: '/',
        maxAge: 0,
      })
    }
  }

  return response
}

export async function GET(request: NextRequest) {
  // Never sign out on GET so browser/Next.js prefetching cannot log sellers out
  return NextResponse.redirect(new URL('/dashboard', request.nextUrl.origin), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
