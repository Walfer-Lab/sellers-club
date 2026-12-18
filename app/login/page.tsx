'use client'

import Image from 'next/image'
import LoginModule from '@/modules/login/LoginModule'

export default function Page() {
  function handleSuccess() {
    window.location.assign('/dashboard')
  }

  return (
    <div className="flex min-h-screen bg-white">
      {/* Left Panel — Monochrome Studio Branding */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-neutral-950 p-12 text-white">
        <div className="font-cabinet text-4xl font-bold tracking-tight">
          metricmart
        </div>

        <div className="max-w-md space-y-6">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 flex items-center justify-center">
            <Image
              src="/illustrations/seller-studio.svg"
              alt="Monochrome seller studio preview"
              width={260}
              height={190}
              priority
              className="w-60 h-auto"
            />
          </div>
          <div>
            <h2 className="font-cabinet text-3xl font-semibold leading-tight tracking-tight">
              Manage your storefront, track analytics, and grow your sales.
            </h2>
            <p className="mt-3 font-general text-sm text-neutral-400">
              Upload digital ZIP packages, set instant pricing, and receive verified UPI payouts.
            </p>
          </div>
        </div>

        <div className="font-general text-xs text-neutral-500">
          © {new Date().getFullYear()} metricmart. All rights reserved.
        </div>
      </div>

      {/* Right Panel — OTP form */}
      <div className="flex w-full lg:w-1/2 flex-col justify-center items-center p-8 sm:p-12 lg:p-16">
        <div className="lg:hidden font-cabinet text-4xl font-bold text-neutral-950 mb-10">
          metricmart
        </div>

        <div className="w-full max-w-md">
          <LoginModule
            onSuccess={handleSuccess}
            labels={{
              emailStep: 'Welcome back',
              otpStep: 'Check your email',
              sendButton: 'Send verification code',
              verifyButton: 'Sign in',
            }}
          />

          <p className="mt-8 text-center font-general font-medium text-sm text-neutral-500 border-t border-gray-100 pt-6">
            By signing in, you agree to our{' '}
            <a href="/terms" className="font-semibold text-neutral-950 hover:underline">
              Terms
            </a>{' '}
            and{' '}
            <a href="/privacy" className="font-semibold text-neutral-950 hover:underline">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  )
}
