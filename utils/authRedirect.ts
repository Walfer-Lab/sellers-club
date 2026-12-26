const DEFAULT_REDIRECT = '/dashboard'

const BLOCKED_NEXT_PREFIXES = ['/login', '/logout', '/auth/callback']

/**
 * Allows only same-origin relative paths and blocks protocol-relative URLs,
 * backslashes, control characters, and auth route redirect loops.
 */
export function sanitizeNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) return DEFAULT_REDIRECT
  const trimmed = rawNext.trim()

  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return DEFAULT_REDIRECT
  }
  if (trimmed.includes('\\') || /[\x00-\x1f\x7f]/.test(trimmed)) {
    return DEFAULT_REDIRECT
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost')
    if (parsed.origin !== 'http://localhost') {
      return DEFAULT_REDIRECT
    }
    const normalizedPath = `${parsed.pathname}${parsed.search}${parsed.hash}`
    if (
      BLOCKED_NEXT_PREFIXES.some(
        (prefix) =>
          parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`)
      )
    ) {
      return DEFAULT_REDIRECT
    }
    return normalizedPath
  } catch {
    return DEFAULT_REDIRECT
  }
}

export const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  oauth_failed: 'Google sign-in could not be completed. Please try again.',
  access_denied: 'Sign-in was canceled. Please try again when you are ready.',
  invalid_request: 'That sign-in link is invalid or expired. Please request a new one.',
  session_expired: 'Your session expired. Please sign in again.',
}

export function getSafeLoginErrorMessage(rawCode: string | null | undefined): string {
  if (!rawCode) return ''
  return LOGIN_ERROR_MESSAGES[rawCode] ?? ''
}
