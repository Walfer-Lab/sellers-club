'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { CheckmarkCircle02Icon, Loading03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import MacModal from '@/components/UI/MacModal'
import { useToast } from '@/components/UI/MacUIProvider'
import {
  IFSC_REGEX,
  bankAccountSchema,
  type BankAccountType,
  type MaskedPayoutAccount,
} from '@/lib/payouts/bankSchema'

type Props = {
  initialAccount: MaskedPayoutAccount | null
  onSaved: (account: MaskedPayoutAccount) => void
  onClose: () => void
}

type FieldErrors = Record<string, string>

export default function AddPaymentMethod({
  initialAccount,
  onSaved,
  onClose,
}: Props) {
  const toast = useToast()

  const [accountHolderName, setAccountHolderName] = useState(
    initialAccount?.account_holder_name ?? ''
  )
  const [accountNumber, setAccountNumber] = useState('')
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('')
  const [ifscCode, setIfscCode] = useState(initialAccount?.ifsc_code ?? '')
  const [bankName, setBankName] = useState(initialAccount?.bank_name ?? '')
  const [branchName, setBranchName] = useState(initialAccount?.branch_name ?? '')
  const [accountType, setAccountType] = useState<BankAccountType>(
    initialAccount?.account_type ?? 'savings'
  )
  const [panNumber, setPanNumber] = useState('')
  const [gstin, setGstin] = useState(initialAccount?.gstin ?? '')
  const [termsAccepted, setTermsAccepted] = useState(false)

  const [ifscState, setIfscState] = useState<'idle' | 'loading' | 'found' | 'manual'>(
    initialAccount?.bank_name ? 'found' : 'idle'
  )
  const [showManualBankFields, setShowManualBankFields] = useState(false)
  const [ifscError, setIfscError] = useState('')
  const [saving, setSaving] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')

  const lastLookedUpRef = useRef(initialAccount?.ifsc_code ?? '')

  useEffect(() => {
    const code = ifscCode.trim().toUpperCase()
    if (!IFSC_REGEX.test(code) || lastLookedUpRef.current === code) {
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      lastLookedUpRef.current = code
      setIfscState('loading')
      setIfscError('')

      try {
        const res = await fetch(`/api/payouts/ifsc?code=${encodeURIComponent(code)}`, {
          signal: controller.signal,
        })
        const data = (await res.json().catch(() => ({}))) as {
          bank_name?: string
          branch_name?: string
          error?: string
        }

        if (!res.ok || !data.bank_name) {
          setIfscState('manual')
          setShowManualBankFields(true)
          setIfscError(data.error || 'Could not find this IFSC. Enter bank and branch manually.')
          return
        }

        setBankName(data.bank_name)
        setBranchName(data.branch_name ?? '')
        setIfscState('found')
        setShowManualBankFields(false)
        setIfscError('')
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setIfscState('manual')
        setShowManualBankFields(true)
        setIfscError('Lookup unavailable right now. Enter bank and branch manually.')
      }
    }, 280)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [ifscCode])

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
    if (formError) setFormError('')
  }

  const numbersMismatch =
    confirmAccountNumber.length > 0 &&
    accountNumber.length > 0 &&
    accountNumber !== confirmAccountNumber

  const numbersMatch =
    confirmAccountNumber.length >= 9 &&
    accountNumber === confirmAccountNumber

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return

    setFieldErrors({})
    setFormError('')

    const rawPayload = {
      account_holder_name: accountHolderName,
      account_number: accountNumber,
      confirm_account_number: confirmAccountNumber,
      ifsc_code: ifscCode,
      bank_name: bankName,
      branch_name: branchName,
      account_type: accountType,
      pan_number: panNumber,
      gstin,
      terms_accepted: termsAccepted,
    }

    const parsed = bankAccountSchema.safeParse(rawPayload)
    if (!parsed.success) {
      const nextErrors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        if (!nextErrors[key]) nextErrors[key] = issue.message
      }
      if (nextErrors.bank_name) {
        setShowManualBankFields(true)
      }
      setFieldErrors(nextErrors)
      setFormError(parsed.error.issues[0]?.message ?? 'Please check your bank details.')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/payouts/bank-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rawPayload),
      })

      const data = (await res.json().catch(() => ({}))) as {
        account?: MaskedPayoutAccount
        error?: string
        fieldErrors?: FieldErrors
      }

      if (!res.ok || !data.account) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors)
        setFormError(data.error || 'Could not save bank details right now.')
        toast.error(data.error || 'Failed to save bank details.')
        return
      }

      toast.success('Bank account saved.')
      onSaved(data.account)
      onClose()
    } catch {
      setFormError('Network error. Please try again.')
      toast.error('Network error.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <MacModal
      open
      onClose={() => {
        if (!saving) onClose()
      }}
      modalId="bank-payout-account-modal"
      title={initialAccount ? 'Edit Bank Details' : 'Add Bank Account'}
      subtitle="Earnings are sent straight to this bank account in 2–3 business days."
      size="lg"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="ui-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="bank-account-form"
            disabled={saving}
            className="ui-btn-primary"
          >
            {saving && <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />}
            <span>{saving ? 'Saving…' : 'Save Bank Account'}</span>
          </button>
        </>
      }
    >
      <form id="bank-account-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        {initialAccount && (
          <div className="ui-card-subtle px-3.5 py-2.5 text-[12.5px] text-[#6E6E73]">
            Current account: <span className="font-medium text-[#1D1D1F] tabular-nums">{initialAccount.account_masked}</span> · PAN{' '}
            <span className="font-medium text-[#1D1D1F]">{initialAccount.pan_masked}</span>. Re-enter full numbers to update.
          </div>
        )}

        {formError && (
          <div role="alert" className="rounded-[8px] bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
            {formError}
          </div>
        )}

        {/* Section 1: Bank Account Details */}
        <section className="space-y-3.5">
          <h3 className="text-[11px] font-semibold tracking-wide text-[#86868B] uppercase">
            Bank Account Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_172px] gap-3">
            <div className="space-y-1.5">
              <label htmlFor="bank-holder-name" className="text-[12.5px] font-medium text-[#1D1D1F]">
                Account Holder Name
              </label>
              <input
                id="bank-holder-name"
                type="text"
                autoComplete="name"
                value={accountHolderName}
                onChange={(e) => {
                  setAccountHolderName(e.target.value)
                  clearFieldError('account_holder_name')
                }}
                placeholder="Name as on bank account"
                className="ui-input h-9 px-3"
              />
              {fieldErrors.account_holder_name && (
                <p className="text-[12px] text-red-600">{fieldErrors.account_holder_name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="block text-[12.5px] font-medium text-[#1D1D1F]">Account Type</span>
              <div
                role="radiogroup"
                aria-label="Account Type"
                className="grid grid-cols-2 p-0.5 rounded-[8px] bg-[#F2F2F7] h-9"
              >
                {(['savings', 'current'] as const).map((type) => {
                  const active = accountType === type
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setAccountType(type)}
                      className={`rounded-[6px] text-[12.5px] font-medium border-0 outline-none capitalize transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {type}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="bank-account-number" className="text-[12.5px] font-medium text-[#1D1D1F]">
                Account Number
              </label>
              <input
                id="bank-account-number"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={18}
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))
                  clearFieldError('account_number')
                }}
                placeholder="9 to 18 digits"
                className="ui-input h-9 px-3 tabular-nums"
              />
              {fieldErrors.account_number && (
                <p className="text-[12px] text-red-600">{fieldErrors.account_number}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bank-confirm-account-number" className="text-[12.5px] font-medium text-[#1D1D1F]">
                Confirm Account Number
              </label>
              <input
                id="bank-confirm-account-number"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={18}
                value={confirmAccountNumber}
                onChange={(e) => {
                  setConfirmAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))
                  clearFieldError('confirm_account_number')
                }}
                placeholder="Re-enter account number"
                className="ui-input h-9 px-3 tabular-nums"
              />
              {fieldErrors.confirm_account_number ? (
                <p className="text-[12px] text-red-600">{fieldErrors.confirm_account_number}</p>
              ) : numbersMismatch ? (
                <p className="text-[12px] text-red-600">Account numbers do not match.</p>
              ) : numbersMatch ? (
                <p className="text-[12px] text-emerald-700 inline-flex items-center gap-1">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} />
                  <span>Numbers match</span>
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bank-ifsc" className="text-[12.5px] font-medium text-[#1D1D1F]">
              IFSC Code
            </label>
            <div className="relative">
              <input
                id="bank-ifsc"
                type="text"
                autoComplete="off"
                maxLength={11}
                value={ifscCode}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11)
                  setIfscCode(val)
                  if (!IFSC_REGEX.test(val)) {
                    setIfscState('idle')
                    setIfscError('')
                    setBankName('')
                    setBranchName('')
                    setShowManualBankFields(false)
                    lastLookedUpRef.current = ''
                  }
                  clearFieldError('ifsc_code')
                }}
                placeholder="HDFC0001234"
                className="ui-input h-9 pl-3 pr-9 uppercase"
              />
              {ifscState === 'loading' && (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0071E3] animate-spin"
                />
              )}
              {ifscState === 'found' && (
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600"
                />
              )}
            </div>

            {fieldErrors.ifsc_code ? (
              <p className="text-[12px] text-red-600">{fieldErrors.ifsc_code}</p>
            ) : ifscState === 'found' && bankName && !showManualBankFields ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] pt-0.5">
                <span className="text-emerald-700 font-medium">
                  {bankName}
                  {branchName ? ` · ${branchName}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setShowManualBankFields(true)}
                  className="text-[#0071E3] hover:underline font-medium border-0 bg-transparent p-0 cursor-pointer"
                >
                  Edit manually
                </button>
              </div>
            ) : ifscError ? (
              <p className="text-[12px] text-[#6E6E73]">{ifscError}</p>
            ) : null}
          </div>

          {showManualBankFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <label htmlFor="bank-name" className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Bank Name
                </label>
                <input
                  id="bank-name"
                  type="text"
                  value={bankName}
                  onChange={(e) => {
                    setBankName(e.target.value)
                    clearFieldError('bank_name')
                  }}
                  placeholder="Enter bank name"
                  className="ui-input h-9 px-3"
                />
                {fieldErrors.bank_name && (
                  <p className="text-[12px] text-red-600">{fieldErrors.bank_name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="bank-branch" className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Branch Name <span className="text-[#86868B] font-normal">(Optional)</span>
                </label>
                <input
                  id="bank-branch"
                  type="text"
                  value={branchName}
                  onChange={(e) => {
                    setBranchName(e.target.value)
                    clearFieldError('branch_name')
                  }}
                  placeholder="Enter branch name"
                  className="ui-input h-9 px-3"
                />
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Tax & Verification */}
        <section className="pt-4 border-t border-[#E5E5EA] space-y-3.5">
          <h3 className="text-[11px] font-semibold tracking-wide text-[#86868B] uppercase">
            Tax &amp; Verification
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="bank-pan" className="text-[12.5px] font-medium text-[#1D1D1F]">
                PAN Number
              </label>
              <input
                id="bank-pan"
                type="text"
                autoComplete="off"
                maxLength={10}
                value={panNumber}
                onChange={(e) => {
                  setPanNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))
                  clearFieldError('pan_number')
                }}
                placeholder="ABCDE1234F"
                className="ui-input h-9 px-3 uppercase"
              />
              {fieldErrors.pan_number && (
                <p className="text-[12px] text-red-600">{fieldErrors.pan_number}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bank-gstin" className="text-[12.5px] font-medium text-[#1D1D1F]">
                GSTIN <span className="text-[#86868B] font-normal">(Optional)</span>
              </label>
              <input
                id="bank-gstin"
                type="text"
                autoComplete="off"
                maxLength={15}
                value={gstin}
                onChange={(e) => {
                  setGstin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15))
                  clearFieldError('gstin')
                }}
                placeholder="22AAAAA0000A1Z5"
                className="ui-input h-9 px-3 uppercase"
              />
              {fieldErrors.gstin && (
                <p className="text-[12px] text-red-600">{fieldErrors.gstin}</p>
              )}
            </div>
          </div>
        </section>

        {/* Terms */}
        <div className="mt-4 pt-4 border-t border-[#E5E5EA]">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => {
                setTermsAccepted(e.target.checked)
                clearFieldError('terms_accepted')
              }}
              className="mt-0.5 h-4 w-4 accent-[#0071E3] shrink-0 cursor-pointer"
            />
            <span className="text-[12.5px] text-[#6E6E73] leading-relaxed">
              I agree to the{' '}
              <Link
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#0071E3] hover:underline"
              >
                Seller Terms, Payout Settlement Policy &amp; Digital Copyright Declaration
              </Link>{' '}
              and confirm this bank account and PAN belong to me.
            </span>
          </label>
          {fieldErrors.terms_accepted && (
            <p className="mt-1.5 text-[12px] text-red-600">{fieldErrors.terms_accepted}</p>
          )}
        </div>
      </form>
    </MacModal>
  )
}
