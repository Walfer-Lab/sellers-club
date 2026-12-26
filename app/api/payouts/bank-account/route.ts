import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import { encryptSecret, getLast4 } from '@/lib/crypto'
import {
  PAYOUT_TERMS_VERSION,
  bankAccountSchema,
  toMaskedPayoutAccount,
} from '@/lib/payouts/bankSchema'

const SAFE_SELECT_COLUMNS =
  'id, account_holder_name, account_last4, ifsc_code, bank_name, branch_name, account_type, pan_last4, gstin, verification_status, terms_accepted_at, terms_version, updated_at'

function getRequestIp(request: NextRequest): string | null {
  const forwarded = request.headers.get('x-forwarded-for')
  const first = forwarded?.split(',')[0]?.trim()
  const realIp = request.headers.get('x-real-ip')?.trim()
  const ip = first || realIp || ''
  return ip ? ip.slice(0, 64) : null
}

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    // Explicit column allowlist guarantees full encrypted numbers/PAN never leave Postgres
    const { data, error } = await supabase
      .from('seller_payout_accounts')
      .select(SAFE_SELECT_COLUMNS)
      .eq('seller_id', user.id)
      .maybeSingle()

    if (error) {
      return NextResponse.json(
        { error: 'Unable to load payout account right now.' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { account: data ? toMaskedPayoutAccount(data) : null },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to load payout account right now.' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    let rawBody: unknown
    try {
      rawBody = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }

    const parsed = bankAccountSchema.safeParse(rawBody)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message
        }
      }
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? 'Please check your bank details.',
          fieldErrors,
        },
        { status: 400 }
      )
    }

    const input = parsed.data
    const accountNumberEncrypted = encryptSecret(input.account_number)
    const panEncrypted = encryptSecret(input.pan_number)
    const accountLast4 = getLast4(input.account_number)
    const panLast4 = getLast4(input.pan_number)
    const acceptedIp = getRequestIp(request)
    const termsAcceptedAt = new Date().toISOString()

    // Writes go exclusively through service_role so sellers cannot bypass encryption
    // or self-set verification_status / razorpay_fund_account_id.
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('seller_payout_accounts')
      .upsert(
        {
          seller_id: user.id,
          account_holder_name: input.account_holder_name,
          account_number_encrypted: accountNumberEncrypted,
          account_last4: accountLast4,
          ifsc_code: input.ifsc_code,
          bank_name: input.bank_name,
          branch_name: input.branch_name,
          account_type: input.account_type,
          pan_encrypted: panEncrypted,
          pan_last4: panLast4,
          gstin: input.gstin,
          verification_status: 'pending',
          terms_accepted_at: termsAcceptedAt,
          terms_version: PAYOUT_TERMS_VERSION,
          accepted_ip: acceptedIp,
        },
        { onConflict: 'seller_id' }
      )
      .select(SAFE_SELECT_COLUMNS)
      .single()

    if (error || !data) {
      return NextResponse.json(
        { error: 'Unable to save bank payout account right now.' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { account: toMaskedPayoutAccount(data) },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to save bank payout account right now.' },
      { status: 500 }
    )
  }
}
