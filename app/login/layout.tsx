import type { Metadata } from 'next'
import { Inter } from 'next/font/google'

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Login | Metricmart Sellers',
  description:
    'Sign in to your Metricmart Sellers account to sell digital assets effortlessly.',
}

export default function LoginLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <div className={`${inter.variable} font-[family-name:var(--font-inter)] antialiased`}>
      {children}
    </div>
  )
}
