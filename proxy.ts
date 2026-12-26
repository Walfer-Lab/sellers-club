import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { sanitizeNextPath } from '@/utils/authRedirect'

function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  return { url, key }
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Never run auth refresh or redirects on webhooks, logout, or auth callback routes
  if (
    pathname === '/api/webhooks' ||
    pathname.startsWith('/api/webhooks/') ||
    pathname === '/logout' ||
    pathname.startsWith('/auth/callback')
  ) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })
  const { url, key } = getSupabasePublicConfig()

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options)
        })
      },
    },
  })

  // Refresh session tokens cleanly and propagate updated cookies to both request & response
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // 1. Protect /dashboard routes from unauthenticated users
  if (!user && pathname.startsWith('/dashboard')) {
    const redirectUrl = request.nextUrl.clone()
    const nextPath = sanitizeNextPath(`${pathname}${request.nextUrl.search}`)
    redirectUrl.pathname = '/login'
    redirectUrl.search = ''
    if (nextPath !== '/dashboard') {
      redirectUrl.searchParams.set('next', nextPath)
    }

    const redirectResponse = NextResponse.redirect(redirectUrl)
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie)
    })
    return redirectResponse
  }

  // 2. Redirect logged-in users away from /login
  if (user && pathname === '/login') {
    const nextPath = sanitizeNextPath(request.nextUrl.searchParams.get('next'))
    const redirectResponse = NextResponse.redirect(new URL(nextPath, request.url))
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie)
    })
    return redirectResponse
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!api/webhooks(?:/|$)|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
