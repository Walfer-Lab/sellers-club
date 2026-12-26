/**
 * Public Meta Unified Login OAuth base URL for connecting creator Instagram accounts.
 * `state` is always replaced server-side with a fresh cryptographic nonce in
 * `/api/integrations/instagram/start`. Override via `NEXT_PUBLIC_META_LOGIN_URL`.
 */
export const DEFAULT_META_LOGIN_URL =
  'https://www.facebook.com/dialog/oauth?client_id=29963631829936677&config_id=2481359926003125&display=popup&override_default_response_type=true&redirect_uri=https%3A%2F%2Fsellers.metricmart.in%2Fapi%2Fintegrations%2Finstagram%2Fcallback&response_type=code&prompt=login'

export function resolveMetaLoginBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_META_LOGIN_URL?.trim()
  if (envUrl && envUrl.startsWith('https://')) {
    return envUrl
  }
  return DEFAULT_META_LOGIN_URL
}
