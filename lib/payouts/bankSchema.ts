import { z } from 'zod'

export const PAYOUT_TERMS_VERSION = '2026-12-26-v1'

export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
export const ACCOUNT_NUMBER_REGEX = /^[0-9]{9,18}$/

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected'
export type BankAccountType = 'savings' | 'current'

export interface MaskedPayoutAccount {
  id: string
  account_holder_name: string
  account_last4: string
  account_masked: string
  ifsc_code: string
  bank_name: string
  branch_name: string | null
  account_type: BankAccountType
  pan_last4: string
  pan_masked: string
  gstin: string | null
  verification_status: VerificationStatus
  terms_accepted_at: string
  terms_version: string
  updated_at: string
}

export function maskAccountNumber(last4: string): string {
  return `•••• ${last4}`
}

export function maskPan(last4: string): string {
  return `••••••${last4}`
}

export function formatMaskedDestination(account: {
  bank_name: string
  account_last4: string
  ifsc_code: string
}): string {
  return `${account.bank_name} •••• ${account.account_last4} (${account.ifsc_code})`
}

export const ifscCodeSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => IFSC_REGEX.test(v), {
    message: 'Enter a valid 11-character IFSC code (e.g. HDFC0001234).',
  })

export const bankAccountSchema = z
  .object({
    account_holder_name: z
      .string()
      .trim()
      .min(2, 'Account holder name must be at least 2 characters.')
      .max(120, 'Account holder name is too long.'),
    account_number: z
      .string()
      .trim()
      .transform((v) => v.replace(/\s+/g, ''))
      .refine((v) => ACCOUNT_NUMBER_REGEX.test(v), {
        message: 'Account number must contain 9 to 18 digits.',
      }),
    confirm_account_number: z
      .string()
      .trim()
      .transform((v) => v.replace(/\s+/g, ''))
      .refine((v) => ACCOUNT_NUMBER_REGEX.test(v), {
        message: 'Confirm your 9 to 18 digit account number.',
      }),
    ifsc_code: ifscCodeSchema,
    bank_name: z
      .string()
      .trim()
      .min(2, 'Bank name is required.')
      .max(120, 'Bank name is too long.'),
    branch_name: z
      .string()
      .trim()
      .max(160, 'Branch name is too long.')
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    account_type: z.enum(['savings', 'current'], {
      message: 'Select savings or current account.',
    }),
    pan_number: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => PAN_REGEX.test(v), {
        message: 'Enter a valid 10-character Indian PAN (e.g. ABCDE1234F).',
      }),
    gstin: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v.toUpperCase() : ''))
      .refine((v) => v === '' || GSTIN_REGEX.test(v), {
        message: 'Enter a valid 15-character GSTIN or leave blank.',
      })
      .transform((v) => (v.length > 0 ? v : null)),
    terms_accepted: z.literal(true, {
      message:
        'You must accept the Seller Terms, Payout Settlement Policy & Digital Copyright Declaration.',
    }),
  })
  .refine((data) => data.account_number === data.confirm_account_number, {
    path: ['confirm_account_number'],
    message: 'Account numbers do not match.',
  })

export const withdrawRequestSchema = z.object({
  amount: z.coerce
    .number()
    .finite('Enter a valid withdrawal amount.')
    .positive('Amount must be greater than zero.')
    .max(1_000_000, 'Amount exceeds single withdrawal limit.')
    .refine(
      (n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6,
      'Amount can have at most 2 decimal places.'
    ),
})

export function toMaskedPayoutAccount(row: {
  id: string
  account_holder_name: string
  account_last4: string
  ifsc_code: string
  bank_name: string
  branch_name: string | null
  account_type: string
  pan_last4: string
  gstin: string | null
  verification_status: string
  terms_accepted_at: string
  terms_version: string
  updated_at: string
}): MaskedPayoutAccount {
  const accountLast4 = String(row.account_last4)
  const panLast4 = String(row.pan_last4)

  const accountType: BankAccountType =
    row.account_type === 'current' ? 'current' : 'savings'

  const verificationStatus: VerificationStatus =
    row.verification_status === 'verified' ||
    row.verification_status === 'pending' ||
    row.verification_status === 'rejected'
      ? row.verification_status
      : 'unverified'

  return {
    id: String(row.id),
    account_holder_name: String(row.account_holder_name),
    account_last4: accountLast4,
    account_masked: maskAccountNumber(accountLast4),
    ifsc_code: String(row.ifsc_code),
    bank_name: String(row.bank_name),
    branch_name: row.branch_name ?? null,
    account_type: accountType,
    pan_last4: panLast4,
    pan_masked: maskPan(panLast4),
    gstin: row.gstin ?? null,
    verification_status: verificationStatus,
    terms_accepted_at: String(row.terms_accepted_at),
    terms_version: String(row.terms_version),
    updated_at: String(row.updated_at),
  }
}
