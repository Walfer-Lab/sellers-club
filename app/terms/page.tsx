import type { Metadata } from 'next'
import Link from 'next/link'
import LegalShell, { LegalSection } from '@/components/Legal/LegalShell'

export const metadata: Metadata = {
  title: 'Terms of Service | MetricMart Sellers',
  description:
    'Terms of Service for Sellers Club by MetricMart (sellers.metricmart.in), operated by Walfer Lab.',
}

export default function TermsPage() {
  return (
    <LegalShell
      activeTab="terms"
      title="Terms of Service"
      subtitle="Sellers Club by MetricMart (sellers.metricmart.in)"
      effectiveDate="Effective 27 December 2026"
    >
      <p>
        These Terms are a binding electronic contract between you and Walfer Lab, a proprietorship, Jaipur, India (&ldquo;MetricMart&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;).
        By creating an account, listing, selling or buying, you accept them, the{' '}
        <Link href="/privacy" className="text-[#0071E3] hover:underline font-medium">
          Privacy Policy
        </Link>{' '}
        and the{' '}
        <Link href="/data-use" className="text-[#0071E3] hover:underline font-medium">
          Data Use Policy
        </Link>
        . If you do not accept them, do not use the service.
      </p>

      <LegalSection title="1. Our role">
        <p>
          MetricMart provides technology that lets sellers list digital products, sell them through
          MetricMart discovery, and deliver messages to their Instagram audience. The seller, not
          MetricMart, creates, owns and supplies each product. We are an intermediary and do not
          pre-screen, verify or endorse listings. We do not guarantee sales, traffic, ranking or
          income.
        </p>
      </LegalSection>

      <LegalSection title="2. Eligibility and accounts">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>You must be at least 18 and legally able to contract.</li>
          <li>
            You must give true, current identity, contact, tax and bank details, and verification
            documents when asked.
          </li>
          <li>
            You are responsible for all activity on your account and must report unauthorised
            access immediately.
          </li>
          <li>We may refuse, suspend or close any account, subject to applicable law.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Your content and warranties">
        <p>
          You keep ownership of your content. You grant us a worldwide, royalty-free, sublicensable
          licence to host, copy, resize, display, promote and deliver it for operating and marketing
          the service. You warrant that:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>you own it or hold every right needed to sell it;</li>
          <li>it infringes no copyright, trademark, privacy, publicity or other right;</li>
          <li>it is lawful, accurately described, free of malware and delivers what it promises.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Prohibited items and conduct">
        <p>
          You may not sell or do any of the following: pirated, leaked or resold content without
          rights; sexual content involving minors or non-consensual imagery (reported to
          authorities); obscene content; stolen data, credentials or hacking tools; gambling,
          lottery or investment-return schemes; counterfeit or deceptive offers; fake reviews,
          self-purchases or money laundering; spam, harassment or unsolicited messaging; anything
          that breaks Indian law or Meta&rsquo;s or a payment provider&rsquo;s rules.
        </p>
      </LegalSection>

      <LegalSection title="5. Instagram integration">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            You authorise us to read the interactions needed for your automations and to send
            messages and product links on your behalf.
          </li>
          <li>
            You are the sender of those messages and are responsible for their content, triggers
            and recipients.
          </li>
          <li>
            You must follow Instagram&rsquo;s and Meta&rsquo;s terms, including messaging windows
            and anti-spam rules.
          </li>
          <li>
            Meta may limit, block or change access at any time. We are not liable for restrictions,
            lost reach, failed messages or account action taken by Meta.
          </li>
          <li>You may disconnect Instagram at any time.</li>
        </ul>
        <p className="text-[#6E6E73]">
          MetricMart is not affiliated with, sponsored or endorsed by Instagram or Meta.
        </p>
      </LegalSection>

      <LegalSection title="6. Fees">
        <div className="overflow-x-auto rounded-[12px] border border-[#E5E5EA]">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F5F5F7] border-b border-[#E5E5EA] text-[12px] font-medium text-[#6E6E73]">
                <th className="px-4 py-2.5">Charge per sale</th>
                <th className="px-4 py-2.5 text-right">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5EA]">
              <tr>
                <td className="px-4 py-2.5">Payment processing fee</td>
                <td className="px-4 py-2.5 text-right tabular-nums">2% of the sale price</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">Commission</td>
                <td className="px-4 py-2.5 text-right tabular-nums">5% of the sale price</td>
              </tr>
              <tr className="bg-[#FAFAFC] font-semibold text-[#1D1D1F]">
                <td className="px-4 py-2.5">Total deducted</td>
                <td className="px-4 py-2.5 text-right tabular-nums">7% of the sale price</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Applicable GST on our fees, and any tax we must deduct or collect by law (including TDS
          and GST TCS), are deducted in addition. Fees are not returned on refunds or chargebacks
          caused by you, where law permits. We may change fees with 15 days&rsquo; notice; changes
          apply to later sales only. You are responsible for your own taxes and invoices.
        </p>
      </LegalSection>

      <LegalSection title="7. Payouts">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Sale proceeds, less fees, taxes, refunds and other sums due, are credited to your
            balance.
          </li>
          <li>
            A sale becomes eligible for payout 7 days after it is made. We process a valid payout
            request within 7 business days.
          </li>
          <li>
            We pay only to the bank account on record. We are not liable for loss caused by wrong
            details you gave.
          </li>
          <li>Balances earn no interest.</li>
          <li>We may require identity, ownership or sales verification before any payout.</li>
        </ul>
      </LegalSection>

      <LegalSection title="8. Refunds and chargebacks">
        <p>
          Sales of delivered digital products are final, except for non-delivery, a defective or
          materially misdescribed product, duplicate or unauthorised payment, infringement, or where
          law requires a refund. Buyers must report a problem within 7 days of purchase, without
          limiting any statutory right. You bear refunds, chargebacks, bank penalties and related
          costs arising from your sales, even after payout.
        </p>
      </LegalSection>

      <LegalSection title="9. Holds, freezing and forfeiture">
        <p>
          <strong className="font-semibold text-[#1D1D1F]">
            We may immediately, and without prior notice, pause sales, remove listings, suspend your
            account and freeze all or part of your balance
          </strong>{' '}
          if we reasonably suspect fraud, infringement, deception, unusual chargebacks,
          self-purchasing, laundering, a breach of these Terms, or if a bank, payment provider,
          court or authority requires it.
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            We will tell you the reason unless law or an investigation prevents it. You have 7 days
            to respond with evidence.
          </li>
          <li>
            A freeze may continue while the matter is investigated, ordinarily up to 180 days, and
            longer while a dispute, legal proceeding or official direction is pending.
          </li>
          <li>
            Where fraud or serious breach is established on the material available to us, we may{' '}
            <strong className="font-semibold text-[#1D1D1F]">
              permanently block your account and permanently withhold the affected funds
            </strong>
            , to the extent permitted by law. These funds are applied to buyer refunds, chargebacks,
            penalties, our losses and costs, or dealt with as an authority or court directs.
          </li>
          <li>
            We may set off any amount you owe us against any balance, and may recover any shortfall
            from you.
          </li>
          <li>
            We may report suspected offences to police, cyber-crime authorities, banks and Meta, and
            share relevant records.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="10. Copyright and content complaints">
        <p>
          We do not currently screen uploads for copyright. Email{' '}
          <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
            support@metricmart.in
          </a>{' '}
          with: your name and contact details; the original work and proof of your rights; the exact
          link complained of; and a signed statement that the information is true. We remove or
          disable verified infringing content within 2 to 5 business days, and sooner where law
          requires. We acknowledge complaints within 24 hours. Court and government orders, intimate
          or impersonating imagery and other urgent categories are handled within the shorter legal
          time limits. Repeat infringers lose their accounts. False complaints may make the
          complainant liable for resulting loss.
        </p>
      </LegalSection>

      <LegalSection title="11. Buyers">
        <p>
          A purchase gives you a personal, non-transferable licence to use the product, unless the
          seller states wider rights. You may not copy, share or resell it. The seller is
          responsible for the product. Contact{' '}
          <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
            support@metricmart.in
          </a>{' '}
          about payment or delivery problems.
        </p>
      </LegalSection>

      <LegalSection title="12. Disclaimers and limitation of liability">
        <p>
          The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. To the fullest
          extent permitted by law, we exclude all implied warranties and are not liable for indirect
          or consequential loss, lost profit, revenue, data or goodwill, third-party service
          failures, or acts of sellers or buyers. Our total liability to you for all claims is
          limited to the commission we retained from your sales in the 6 months before the claim
          arose, or, for a buyer, the price paid. Nothing here excludes liability or consumer rights
          that cannot lawfully be excluded. This limit does not cancel undisputed seller proceeds
          that we owe you.
        </p>
      </LegalSection>

      <LegalSection title="13. Indemnity">
        <p>
          You will indemnify and hold harmless MetricMart, Walfer Lab, its proprietor and personnel
          against all claims, losses, penalties and reasonable legal costs arising from your
          content, products, messages, taxes, breach of these Terms or violation of any law or
          third-party right.
        </p>
      </LegalSection>

      <LegalSection title="14. Termination">
        <p>
          You may close your account at any time. Eligible balances are paid after pending refund
          and chargeback periods and any hold under section 9. Obligations that by nature continue,
          including sections 3, 8, 9, 12, 13 and 15, survive closure.
        </p>
      </LegalSection>

      <LegalSection title="15. Disputes and law">
        <p>
          First send your complaint to{' '}
          <a href="mailto:support@metricmart.in" className="text-[#0071E3] hover:underline font-medium">
            support@metricmart.in
          </a>{' '}
          and allow 30 days to resolve it. Unresolved disputes go to arbitration under the
          Arbitration and Conciliation Act, 1996, before a sole arbitrator appointed by agreement, or
          failing that as that Act provides. The seat is Jaipur and the language English. Indian law
          applies. Courts at Jaipur have exclusive jurisdiction. Either party may seek urgent
          interim relief. Consumers keep any right to approach a consumer commission.
        </p>
      </LegalSection>

      <LegalSection title="16. General">
        <p>
          We may update these Terms and will give notice of material changes. If any part is
          unenforceable, the rest stays in force. Failure to enforce a right is not a waiver. You
          may not assign this contract without our consent; we may assign it with the business. We
          are not liable for events beyond our reasonable control. Records of our systems are
          evidence of transactions unless shown to be wrong.
        </p>
      </LegalSection>

      <LegalSection title="17. Grievance Officer">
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
