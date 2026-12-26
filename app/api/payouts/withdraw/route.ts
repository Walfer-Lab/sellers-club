import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { createAdminClient } from '@/utils/SupabaseAdmin'
import {
  formatMaskedDestination,
  withdrawRequestSchema,
} from '@/lib/payouts/bankSchema'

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

    const parsed = withdrawRequestSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid withdrawal amount.' },
        { status: 400 }
      )
    }

    const amount = parsed.data.amount
    const admin = createAdminClient()

    const [accountRes, walletRes] = await Promise.all([
      admin
        .from('seller_payout_accounts')
        .select('bank_name, account_last4, ifsc_code, verification_status')
        .eq('seller_id', user.id)
        .maybeSingle(),
      admin
        .from('wallets')
        .select('available_to_withdraw')
        .eq('seller_id', user.id)
        .maybeSingle(),
    ])

    if (accountRes.error || !accountRes.data) {
      return NextResponse.json(
        { error: 'Please add your bank account before requesting a withdrawal.' },
        { status: 400 }
      )
    }

    if (accountRes.data.verification_status === 'rejected') {
      return NextResponse.json(
        { error: 'Your bank account verification was rejected. Please update your details.' },
        { status: 400 }
      )
    }

    const availableBalance = Number(walletRes.data?.available_to_withdraw ?? 0)
    if (amount > availableBalance) {
      return NextResponse.json(
        { error: 'Withdrawal amount exceeds your available balance.' },
        { status: 400 }
      )
    }

    const maskedDestination = formatMaskedDestination(accountRes.data)

    // Store the masked bank destination inside the existing withdrawal_requests column
    // so the live process_withdrawal_lifecycle() trigger stays 100% compatible without
    // destructive schema changes.
    const { data: created, error: insertError } = await admin
      .from('withdrawal_requests')
      .insert({
        seller_id: user.id,
        amount,
        vpa: maskedDestination,
      })
      .select('id, amount, status, created_at')
      .single()

    if (insertError || !created) {
      return NextResponse.json(
        { error: 'Unable to submit withdrawal request right now.' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        withdrawal: {
          id: String(created.id),
          destination: maskedDestination,
          amount: Number(created.amount),
          status: String(created.status ?? 'pending'),
          created_at: String(created.created_at),
        },
      },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to submit withdrawal request right now.' },
      { status: 500 }
    )
  }
}
