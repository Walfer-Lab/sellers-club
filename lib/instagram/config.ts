/**
 * Public Meta Unified Login OAuth base URL & canonical redirect URI helpers.
 * Both `/api/integrations/instagram/start` and `/api/integrations/instagram/callback`
 * call `resolveInstagramRedirectUri()` so Meta always sees the exact same `redirect_uri`.
 */
export const DEFAULT_META_APP_ID = '29963631829936677'
export const DEFAULT_META_CONFIG_ID = '2481359926003125'
export const PRODUCTION_IG_REDIRECT_URI =
  'https://sellers.metricmart.in/api/integrations/instagram/callback'

export const DEFAULT_META_LOGIN_URL =
  `https://www.facebook.com/dialog/oauth?client_id=${DEFAULT_META_APP_ID}&config_id=${DEFAULT_META_CONFIG_ID}&display=popup&override_default_response_type=true&redirect_uri=${encodeURIComponent(PRODUCTION_IG_REDIRECT_URI)}&response_type=code&prompt=login`

function stripTrailingSlashes(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

export function resolveAppBaseUrl(fallbackOrigin = 'https://sellers.metricmart.in'): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return stripTrailingSlashes(envUrl)
  }
  return stripTrailingSlashes(fallbackOrigin)
}

export function resolveInstagramRedirectUri(fallbackOrigin?: string): string {
  const explicit = process.env.META_REDIRECT_URI?.trim()
  if (explicit && /^https?:\/\//i.test(explicit)) {
    return stripTrailingSlashes(explicit)
  }
  if (process.env.NODE_ENV === 'production') {
    return PRODUCTION_IG_REDIRECT_URI
  }
  return `${resolveAppBaseUrl(fallbackOrigin)}/api/integrations/instagram/callback`
}

export function resolveMetaLoginBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_META_LOGIN_URL?.trim()
  if (envUrl && envUrl.startsWith('https://')) {
    return envUrl
  }
  const appId = process.env.META_APP_ID?.trim() || DEFAULT_META_APP_ID
  const configId = process.env.META_CONFIG_ID?.trim() || DEFAULT_META_CONFIG_ID
  const url = new URL('https://www.facebook.com/dialog/oauth')
  url.searchParams.set('client_id', appId)
  url.searchParams.set('config_id', configId)
  url.searchParams.set('display', 'popup')
  url.searchParams.set('override_default_response_type', 'true')
  url.searchParams.set('redirect_uri', PRODUCTION_IG_REDIRECT_URI)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('prompt', 'login')
  return url.toString()
}
