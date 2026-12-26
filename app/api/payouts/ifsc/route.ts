import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/utils/SupabaseServer'
import { ifscCodeSchema } from '@/lib/payouts/bankSchema'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const rawCode = request.nextUrl.searchParams.get('code') ?? ''
    const parsed = ifscCodeSchema.safeParse(rawCode)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid IFSC code.' },
        { status: 400 }
      )
    }

    const code = parsed.data
    const response = await fetch(`https://ifsc.razorpay.com/${code}`, {
      method: 'GET',
      signal: AbortSignal.timeout(4500),
      headers: { Accept: 'application/json' },
    })

    if (response.status === 404) {
      return NextResponse.json(
        { error: 'IFSC code not found. You can enter bank and branch manually.' },
        { status: 404 }
      )
    }

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Unable to verify IFSC right now. Please enter bank details manually.' },
        { status: 502 }
      )
    }

    const payload = (await response.json()) as { BANK?: string; BRANCH?: string }
    const bankName = typeof payload.BANK === 'string' ? payload.BANK.trim() : ''
    const branchName = typeof payload.BRANCH === 'string' ? payload.BRANCH.trim() : ''

    if (!bankName) {
      return NextResponse.json(
        { error: 'IFSC lookup returned incomplete details. Enter manually.' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { bank_name: bankName, branch_name: branchName },
      { headers: { 'Cache-Control': 'private, max-age=3600' } }
    )
  } catch {
    return NextResponse.json(
      { error: 'IFSC lookup timed out. You can enter bank details manually.' },
      { status: 504 }
    )
  }
}
