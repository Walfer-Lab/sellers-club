import crypto from 'node:crypto'

if (typeof window !== 'undefined') {
  throw new Error('lib/crypto.ts is server-only and must not be imported in client code.')
}

const ALGORITHM = 'aes-256-gcm'
const VERSION_PREFIX = 'v1'
const KEY_LENGTH_BYTES = 32
const IV_LENGTH_BYTES = 12
const AUTH_TAG_LENGTH_BYTES = 16
const HEX_64_RE = /^[0-9a-fA-F]{64}$/

function getEncryptionKey(): Buffer {
  const rawKey = process.env.ENCRYPTION_KEY?.trim()
  if (!rawKey) {
    throw new Error('Missing server environment variable: ENCRYPTION_KEY')
  }

  let keyBuffer: Buffer
  if (HEX_64_RE.test(rawKey)) {
    keyBuffer = Buffer.from(rawKey, 'hex')
  } else {
    keyBuffer = Buffer.from(rawKey, 'base64')
  }

  if (keyBuffer.byteLength !== KEY_LENGTH_BYTES) {
    throw new Error(
      'ENCRYPTION_KEY must decode to exactly 32 bytes (64 hex chars or 44 base64 chars).'
    )
  }

  return keyBuffer
}

/**
 * Encrypts sensitive plaintext (bank account numbers, PAN, Instagram OAuth tokens)
 * using AES-256-GCM with a random 12-byte IV and 16-byte authentication tag.
 *
 * Output format: `v1:<iv_base64>:<auth_tag_base64>:<ciphertext_base64>`
 */
export function encryptSecret(plaintext: string): string {
  if (typeof plaintext !== 'string' || plaintext.length === 0) {
    throw new Error('Cannot encrypt an empty value.')
  }

  const key = getEncryptionKey()
  const iv = crypto.randomBytes(IV_LENGTH_BYTES)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  })

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ])
  const authTag = cipher.getAuthTag()

  return [
    VERSION_PREFIX,
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':')
}

/**
 * Decrypts a payload produced by `encryptSecret` and verifies its GCM auth tag.
 * Throws if the payload is malformed, uses an unknown version, or fails authentication.
 */
export function decryptSecret(payload: string): string {
  if (typeof payload !== 'string' || payload.length === 0) {
    throw new Error('Cannot decrypt an empty payload.')
  }

  const parts = payload.split(':')
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error('Invalid encrypted payload format.')
  }

  const [, ivB64, tagB64, ciphertextB64] = parts
  const key = getEncryptionKey()
  const iv = Buffer.from(ivB64, 'base64')
  const authTag = Buffer.from(tagB64, 'base64')
  const ciphertext = Buffer.from(ciphertextB64, 'base64')

  if (iv.byteLength !== IV_LENGTH_BYTES) {
    throw new Error('Invalid encrypted payload IV length.')
  }
  if (authTag.byteLength !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error('Invalid encrypted payload auth tag length.')
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  })
  decipher.setAuthTag(authTag)

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ])
  return decrypted.toString('utf8')
}

/**
 * Returns the last 4 characters of a trimmed identifier for masked display columns.
 */
export function getLast4(value: string): string {
  const cleaned = value.trim()
  if (cleaned.length < 4) {
    throw new Error('Value must be at least 4 characters to extract last 4.')
  }
  return cleaned.slice(-4)
}

/**
 * Constant-time string comparison for webhook signatures and verify tokens.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.byteLength !== bufB.byteLength) {
    return false
  }
  return crypto.timingSafeEqual(bufA, bufB)
}
