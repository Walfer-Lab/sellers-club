import type { Metadata } from 'next'
import Link from 'next/link'
import LegalShell, { LegalSection } from '@/components/Legal/LegalShell'

export const metadata: Metadata = {
  title: 'Data Use Policy | MetricMart Sellers',
  description:
    'How Sellers Club by MetricMart processes platform, payment, and Instagram API data strictly to run seller automations and fulfillment.',
}

export default function DataUsePage() {
  return (
    <LegalShell
      activeTab="data-use"
      title="Data Use Policy"
      subtitle="How we use operational, payment, and Instagram data inside Sellers Club"
      effectiveDate="Effective 27 December 2026"
    >
      <p>
        This Data Use Policy explains the specific purposes for which Sellers Club by MetricMart
        (Walfer Lab, Jaipur, India) processes seller, buyer, and connected Instagram data. Read
        it alongside our{' '}
        <Link href="/terms" className="text-[#0071E3] hover:underline font-medium">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="text-[#0071E3] hover:underline font-medium">
          Privacy Policy
        </Link>
        .
      </p>

      <LegalSection title="1. Core operational purposes">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Authenticate sellers and protect dashboard sessions against unauthorized access.</li>
          <li>Host product listings, preview images, and private downloadable ZIP packages.</li>
          <li>Create payment links, verify payment webhooks, and unlock purchased files.</li>
          <li>Calculate balances, verify payout destinations, and send bank transfers.</li>
          <li>Prevent fraud, self-purchasing, duplicate payouts, and policy abuse.</li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Instagram and Meta Platform Data">
        <p>
          If you choose to connect an Instagram Professional account, we access only the permissions
          you authorize during Meta Login (such as reading assigned accounts, reading Reels media,
          receiving comment webhooks, and sending direct messages). We use this data solely to:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Let you pick a Reel and configure comment trigger rules.</li>
          <li>
            Send your welcome message and CTA button when someone leaves a matching comment.
          </li>
          <li>
            Deliver a Cashfree payment link or free download link inside Meta&rsquo;s 24-hour
            messaging window after the buyer taps your button or replies.
          </li>
          <li>
            Display your own channel analytics (comments received, triggered replies, usernames
            messaged, pending payments, and completed purchases) inside your seller dashboard.
          </li>
        </ul>
        <p>
          We never sell Meta Platform Data, never use it for unrelated ad targeting, and never share
          one seller&rsquo;s Instagram data with another seller. MetricMart is not affiliated with,
          sponsored, or endorsed by Instagram or Meta.
        </p>
      </LegalSection>

      <LegalSection title="3. Payment and tax records">
        <p>
          Cashfree payment references, order amounts, platform fee breakdowns (2% processing + 5%
          commission), payout account references, and terms acceptance timestamps are used strictly
          for reconciliation, buyer support, dispute defense, tax compliance, and audit logs.
        </p>
      </LegalSection>

      <LegalSection title="4. Disconnecting and requesting deletion">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            You can disconnect your Instagram account at any time from{' '}
            <Link
              href="/dashboard/channels/instagram"
              className="text-[#0071E3] hover:underline font-medium"
            >
              Channels
            </Link>{' '}
            to immediately disable active automations and revoke token usage.
          </li>
          <li>
            You can also revoke MetricMart&rsquo;s access directly inside your Meta/Instagram
            Business Integrations settings.
          </li>
          <li>
            To request deletion of stored account or Instagram interaction data, email{' '}
            <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
              support@metricmart.in
            </a>{' '}
            from your registered email address. Verified requests are processed within 7 days unless
            retention is required by law or an open payment dispute.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Contact">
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
      </LegalSection>
    </LegalShell>
  )
}
