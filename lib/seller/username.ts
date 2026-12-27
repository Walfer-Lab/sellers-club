export const RESERVED_USERNAMES = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'analytics',
  'about',
  'cart',
  'channels',
  'checkout',
  'contact',
  'dashboard',
  'data-use',
  'discover',
  'help',
  'login',
  'logout',
  'metricmart',
  'orders',
  'payments',
  'payouts',
  'privacy',
  'products',
  'profile',
  'sellers',
  'settings',
  'shop',
  'signup',
  'store',
  'support',
  'terms',
  'webhooks',
  'www',
  'a',
])

const USERNAME_FORMAT_REGEX = /^[a-z0-9][a-z0-9_-]{2,31}$/

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '')
}

export function validateUsername(
  raw: string
): { ok: true; value: string } | { ok: false; error: string } {
  const normalized = normalizeUsername(raw)

  if (!normalized) {
    return { ok: false, error: 'Username is required.' }
  }
  if (/\s/.test(normalized)) {
    return { ok: false, error: 'Username cannot contain spaces.' }
  }
  if (normalized.length < 3 || normalized.length > 32) {
    return { ok: false, error: 'Username must be between 3 and 32 characters.' }
  }
  if (!USERNAME_FORMAT_REGEX.test(normalized)) {
    return {
      ok: false,
      error: 'Use only lowercase letters, numbers, hyphens, or underscores.',
    }
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return {
      ok: false,
      error: 'This username is reserved. Please choose another.',
    }
  }

  return { ok: true, value: normalized }
}

export function getStorefrontBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_STOREFRONT_URL?.trim() || 'https://metricmart.in'
  return raw.replace(/\/+$/, '')
}

export function getStorefrontUrl(handle: string | null | undefined): string {
  const base = getStorefrontBaseUrl()
  const clean = normalizeUsername(handle ?? '')
  return clean ? `${base}/@${clean}` : base
}

export function getProductUrl(productId: string): string {
  return `${getStorefrontBaseUrl()}/a/${encodeURIComponent(productId)}`
}
