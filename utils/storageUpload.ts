import type { SupabaseClient } from '@supabase/supabase-js'

export const PRODUCT_ASSETS_BUCKET = 'product-assets'
export const PRODUCT_IMAGES_BUCKET = 'product-images'

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_ZIP_BYTES = 50 * 1024 * 1024 // Strictly < 50 MB

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const ALLOWED_ZIP_MIMES = new Set([
  'application/zip',
  'application/x-zip-compressed',
  'multipart/x-zip',
  'application/octet-stream',
])

export function slugifyFileName(input: string, fallback = 'file'): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')
      .slice(0, 60) || fallback
  )
}

export async function validateZipFile(file: File): Promise<string | null> {
  if (!file || file.size <= 0) {
    return 'Selected file is empty.'
  }

  if (file.size >= MAX_ZIP_BYTES) {
    return 'File must be smaller than 50 MB.'
  }

  const lowerName = file.name.toLowerCase()
  const mime = (file.type || '').toLowerCase().split(';')[0].trim()

  if (!lowerName.endsWith('.zip') || (mime && !ALLOWED_ZIP_MIMES.has(mime))) {
    return 'Only .zip files are accepted.'
  }

  try {
    const header = new Uint8Array(await file.slice(0, 4).arrayBuffer())
    const isZipHeader =
      header.byteLength >= 4 &&
      header[0] === 0x50 &&
      header[1] === 0x4b &&
      ((header[2] === 0x03 && header[3] === 0x04) ||
        (header[2] === 0x05 && header[3] === 0x06) ||
        (header[2] === 0x07 && header[3] === 0x08))

    if (!isZipHeader) {
      return 'Invalid ZIP archive. Please upload a valid .zip file.'
    }
  } catch {
    return 'Unable to read the selected file.'
  }

  return null
}

export async function uploadProductImageToSupabase(
  supabase: SupabaseClient,
  file: File,
  title: string,
  userId: string
): Promise<string> {
  const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/)
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg'
  const storagePath = `${userId}/${slugifyFileName(title, 'image')}-${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    })

  if (error) {
    throw new Error('Unable to upload image. Please try again.')
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(storagePath)

  return data.publicUrl
}

export async function uploadProductZipToSupabase(
  supabase: SupabaseClient,
  file: File,
  title: string,
  userId: string
): Promise<{ path: string; reference: string }> {
  const storagePath = `${userId}/${slugifyFileName(title, 'asset')}-${crypto.randomUUID()}.zip`

  const { data, error } = await supabase.storage
    .from(PRODUCT_ASSETS_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: 'application/zip',
    })

  if (error || !data?.path) {
    throw new Error('Unable to upload ZIP file. Please try again.')
  }

  return {
    path: data.path,
    reference: `storage://${PRODUCT_ASSETS_BUCKET}/${data.path}`,
  }
}

export function extractAssetDisplayName(assetUrl: string | null | undefined): {
  fileName: string
  isSupabaseZip: boolean
} {
  if (!assetUrl) {
    return { fileName: 'No file linked', isSupabaseZip: false }
  }
  const normalized = assetUrl.trim()
  const parts = normalized.split('/')
  const rawName = parts[parts.length - 1] || 'product.zip'
  const isSupabaseZip =
    normalized.startsWith(`storage://${PRODUCT_ASSETS_BUCKET}/`) &&
    rawName.toLowerCase().endsWith('.zip')

  return { fileName: rawName, isSupabaseZip }
}
