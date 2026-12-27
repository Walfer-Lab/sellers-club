import type { Metadata } from 'next'
import Link from 'next/link'
import LegalShell, { LegalSection } from '@/components/Legal/LegalShell'

export const metadata: Metadata = {
  title: 'Privacy Policy | MetricMart Sellers',
  description:
    'How Sellers Club by MetricMart (Walfer Lab) collects, protects, and handles seller and buyer information.',
}

export default function PrivacyPage() {
  return (
    <LegalShell
      activeTab="privacy"
      title="Privacy Policy"
      subtitle="How we collect, protect, and store your information on Sellers Club"
      effectiveDate="Effective 27 December 2026"
    >
      <p>
        This Privacy Policy explains how Walfer Lab, a proprietorship,
        Jaipur, India (&ldquo;MetricMart&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;), collects, uses,
        stores, and protects personal information on Sellers Club (sellers.metricmart.in). It should
        be read together with our{' '}
        <Link href="/terms" className="text-[#0071E3] hover:underline font-medium">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/data-use" className="text-[#0071E3] hover:underline font-medium">
          Data Use Policy
        </Link>
        .
      </p>

      <LegalSection title="1. Information we collect">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="font-semibold text-[#1D1D1F]">Account details:</strong> email address,
            name, authentication identifier, and optional profile photo from Google sign-in or email
            OTP login.
          </li>
          <li>
            <strong className="font-semibold text-[#1D1D1F]">Store profile &amp; contact:</strong>{' '}
            display name, store handle, short bio, and phone number you choose to provide.
          </li>
          <li>
            <strong className="font-semibold text-[#1D1D1F]">Payout &amp; tax details:</strong>{' '}
            account holder name, bank account number, IFSC code, bank/branch name, account type, PAN,
            optional GSTIN, and the timestamp, version, and IP address of your payout terms
            acceptance.
          </li>
          <li>
            <strong className="font-semibold text-[#1D1D1F]">Products &amp; orders:</strong> titles,
            descriptions, pricing, preview images, uploaded ZIP files, order references, payment
            statuses, and payout requests.
          </li>
          <li>
            <strong className="font-semibold text-[#1D1D1F]">Instagram integration data:</strong>{' '}
            connected Instagram Professional account ID, username, profile picture URL, access token,
            selected Reel metadata, comment event data (commenter ID, username when supplied by Meta,
            comment text, timestamp), and automated DM delivery states.
          </li>
          <li>
            <strong className="font-semibold text-[#1D1D1F]">Analytics &amp; technical data:</strong>{' '}
            privacy-friendly usage metrics (such as page views and funnel events via Google Analytics
            4 when consented), browser/device type, and security logs.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. How we protect sensitive data">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Bank account numbers, PAN values, and Instagram access tokens are encrypted server-side
            using AES-256-GCM before being stored.
          </li>
          <li>
            The dashboard displays only masked values (for example, the last 4 digits of your bank
            account and PAN) and never sends decryption keys or full secrets to the browser.
          </li>
          <li>
            Uploaded digital product ZIP files are stored in a private bucket and delivered only
            through short-lived signed download links after server-side payment verification (or for
            free listings).
          </li>
          <li>
            Database access uses row-level security so each authenticated seller can access only
            their own records.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Third-party service providers">
        <p>We share only the minimum data needed with trusted infrastructure providers:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Supabase (database, authentication, and private/public file storage).</li>
          <li>Cashfree Payments (payment links, checkout processing, and webhooks).</li>
          <li>Meta / Instagram Graph API (only if you choose to connect Instagram).</li>
          <li>Hosting and analytics providers (such as Vercel and Google Analytics 4).</li>
        </ul>
        <p>We do not sell your personal information to advertisers or data brokers.</p>
      </LegalSection>

      <LegalSection title="4. Cookies and consent">
        <p>
          Essential session cookies keep you signed in securely across dashboard pages. Optional
          analytics cookies load only with consent using Google Consent Mode v2. You can clear or
          block cookies in your browser settings at any time, though blocking session cookies will
          prevent login.
        </p>
      </LegalSection>

      <LegalSection title="5. Retention and account closure">
        <p>
          We retain account, product, and transaction records while your account is active and as
          needed to meet tax, accounting, dispute, fraud-prevention, and legal obligations in India.
          You can disconnect Instagram at any time or request account closure and deletion of
          eligible personal data by emailing{' '}
          <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
            support@metricmart.in
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="6. Your rights and Grievance Officer">
        <p>
          You may request access to, correction of, or deletion of your personal data (subject to
          statutory retention rules) by contacting our Grievance Officer:
        </p>
        <div className="ui-card-subtle p-4 space-y-1 text-[13px] text-[#1D1D1F]">
          <p className="font-semibold">Mitsuo Auki, Grievance Officer, Walfer Lab</p>
          <p className="text-[#515154]">Address: RJ, India</p>
          <p>
            Email:{' '}
            <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
              support@metricmart.in
            </a>
          </p>
        </div>
        <p>
          Complaints are acknowledged within 24 hours and resolved within 7 days, or sooner where
          law requires.
        </p>
      </LegalSection>
    </LegalShell>
  )
}
