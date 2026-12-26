import Image from 'next/image'
import Link from 'next/link'
import LoginModule from '@/modules/login/LoginModule'
import SupportMenu from '@/components/Login/SupportMenu'
import { getSafeLoginErrorMessage, sanitizeNextPath } from '@/utils/authRedirect'

type LoginPageProps = {
  searchParams: Promise<{
    next?: string | string[]
    error?: string | string[]
  }>
}

function getFirstString(value: string | string[] | undefined): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return ''
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const nextPath = sanitizeNextPath(getFirstString(params.next))
  const initialError = getSafeLoginErrorMessage(getFirstString(params.error))

  return (
    <main className="min-h-dvh w-full bg-white flex flex-col px-6 py-6 sm:px-10 sm:py-8">
      {/* Top-left brand logo */}
      <header className="flex items-center">
        <Link
          href="/"
          aria-label="Metricmart Sellers home"
          className="inline-flex items-center"
        >
          <Image
            src="/LOGO_MAIN.png"
            alt="Metricmart"
            width={1001}
            height={207}
            priority
            unoptimized
            className="h-6 sm:h-7 w-auto"
          />
        </Link>
      </header>

      {/* Centered login module */}
      <section className="flex-1 flex items-center justify-center py-8 pb-16">
        <LoginModule nextPath={nextPath} initialError={initialError} />
      </section>

      {/* Floating bottom-right macOS-style support menu */}
      <SupportMenu />
    </main>
  )
}
