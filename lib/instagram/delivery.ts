import { createAdminClient } from '@/utils/SupabaseAdmin'
import { PRODUCT_ASSETS_BUCKET } from '@/utils/storageUpload'

const SIGNED_DOWNLOAD_TTL_SECONDS = 3600 // 1 hour

/**
 * Generates MetricMart's time-limited private download URL for a stored ZIP asset.
 * Falls back to the canonical product storefront page if asset_url is missing.
 */
export async function createProductSignedDownloadUrl(params: {
  assetUrl: string | null | undefined
  productId: string
  productTitle?: string | null
}): Promise<string> {
  const prefix = `storage://${PRODUCT_ASSETS_BUCKET}/`
  const trimmed = (params.assetUrl ?? '').trim()

  if (trimmed.startsWith(prefix)) {
    const objectPath = trimmed.slice(prefix.length)
    if (objectPath && !objectPath.includes('..') && !objectPath.includes('\0')) {
      const admin = createAdminClient()
      const fileSlug = (params.productTitle || 'metricmart-asset')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '')
        .slice(0, 50)

      const { data, error } = await admin.storage
        .from(PRODUCT_ASSETS_BUCKET)
        .createSignedUrl(objectPath, SIGNED_DOWNLOAD_TTL_SECONDS, {
          download: `${fileSlug || 'metricmart-asset'}.zip`,
        })

      if (!error && data?.signedUrl) {
        return data.signedUrl
      }
    }
  }

  return `https://metricmart.in/a/${encodeURIComponent(params.productId)}`
}
