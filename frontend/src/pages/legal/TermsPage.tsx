import { useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useUiStore } from '@/stores/ui.store'

export default function TermsPage() {
  const { theme, setTheme } = useUiStore()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark')
  }, [isDark, setTheme])

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors">
      {/* Header */}
      <header className="border-b border-border bg-background sticky top-0 z-10">
        <div className="mx-auto max-w-4xl px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold text-foreground hover:opacity-80 transition-opacity">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground dark:bg-[#EEEEF5] dark:text-primary">
              <svg width="18" height="18" viewBox="4 1 23 30" fill="none">
                <line x1="6" y1="3" x2="6" y2="29" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                <path d="M 6 3 C 6 3 25 3 25 13 C 25 22 6 22 6 22" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
                <line x1="6" y1="22" x2="24" y2="29" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                <polygon fill="currentColor" points="24,29 18.53,29.24 22.13,28.27 20.13,25.14"/>
              </svg>
            </div>
            Repay<span className="text-primary" style={{ fontStyle: 'italic' }}>Intel</span>
          </Link>
          <div className="flex items-center gap-4">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-muted-foreground hover:bg-accent transition-colors"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
              )}
            </button>
            <Link to="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              &larr; Back to Home
            </Link>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-4xl px-6 py-12">
        <article className="prose prose-slate dark:prose-invert max-w-none">
          <h1>Terms of Service</h1>

          <p>
            <strong>RepayIntel — Intelligent Repayments Manager</strong><br />
            <strong>Effective Date:</strong> 11 March 2026<br />
            <strong>Last Updated:</strong> 11 March 2026
          </p>

          <hr />

          <h2>1. Agreement to Terms</h2>

          <p>
            These Terms of Service ("Terms") constitute a legally binding agreement between you and RepayIntel (Pvt) Ltd
            ("RepayIntel", "we", "us", "our") governing your access to and use of the RepayIntel platform, including all
            associated websites, applications, APIs, and services (collectively, the "Service").
          </p>

          <p>
            By creating an account, accessing the platform, or clicking "I Agree", you confirm that you have read,
            understood, and agree to be bound by these Terms and our{' '}
            <Link to="/privacy-policy">Privacy Policy</Link>, which is incorporated herein by reference.
          </p>

          <p>
            If you are accepting these Terms on behalf of an organisation, you represent and warrant that you have the
            authority to bind that organisation to these Terms.
          </p>

          <p>
            <strong>If you do not agree to these Terms, do not use the Service.</strong>
          </p>

          <hr />

          <h2>2. Definitions</h2>

          <p>For the purposes of these Terms:</p>

          <ul>
            <li><strong>"Account"</strong> means the registered account created by a Workspace Owner on RepayIntel.</li>
            <li><strong>"Workspace"</strong> means an isolated tenant environment within the platform, associated with a single organisation or individual.</li>
            <li><strong>"Workspace Owner"</strong> means the individual or organisation that creates and administers a Workspace, holds the subscription, and is responsible for all activity within that Workspace.</li>
            <li><strong>"Staff Users"</strong> means individuals invited by a Workspace Owner to access the Workspace in the capacity of Loan Officer, Finance Officer, or similar role.</li>
            <li><strong>"Investor Users"</strong> means individuals granted access to the investor self-service portal to view their own loan and repayment data.</li>
            <li><strong>"User"</strong> means any individual accessing the Service in any capacity (Workspace Owner, Staff User, or Investor User).</li>
            <li><strong>"Workspace Data"</strong> means all data, content, and records entered into or generated within a Workspace, including investor profiles, loan agreements, repayment records, and documents.</li>
            <li><strong>"Subscription"</strong> means the paid plan selected by the Workspace Owner to access the features of the Service.</li>
            <li><strong>"Content"</strong> means any data, text, files, documents, or other material submitted to the Service by a User.</li>
          </ul>

          <hr />

          <h2>3. Eligibility</h2>

          <p>To use RepayIntel, you must:</p>

          <ul>
            <li>Be at least 18 years of age</li>
            <li>Be capable of entering into a legally binding agreement</li>
            <li>Not be prohibited from using the Service under applicable law</li>
            <li>Provide accurate and complete registration information</li>
          </ul>

          <p>
            RepayIntel is intended for use by legitimate businesses, organisations, and individuals that manage private
            investor-funded loan arrangements. Use of the Service for unlawful lending, financial fraud, money laundering,
            or any other illegal purpose is strictly prohibited and will result in immediate account termination and
            referral to relevant authorities.
          </p>

          <hr />

          <h2>4. Account Registration and Security</h2>

          <h3>4.1 Registration</h3>

          <p>
            To access RepayIntel as a Workspace Owner, you must create an account by providing accurate, complete, and
            current information. You agree to keep this information up to date at all times.
          </p>

          <h3>4.2 Account Security</h3>

          <p>You are responsible for:</p>

          <ul>
            <li>Maintaining the confidentiality of your login credentials</li>
            <li>All activity that occurs under your account or within your Workspace</li>
            <li>
              Immediately notifying us at{' '}
              <a href="mailto:support@repayintel.com" target="_blank" rel="noopener noreferrer">
                support@repayintel.com
              </a>{' '}
              if you suspect any unauthorised access to your account
            </li>
          </ul>

          <p>
            We strongly recommend enabling Two-Factor Authentication (2FA), which is available to Workspace Owners and
            Finance users. RepayIntel will not be liable for any loss or damage resulting from your failure to maintain
            adequate account security.
          </p>

          <h3>4.3 One Account Per Workspace</h3>

          <p>
            Each Workspace is associated with a single subscription account. You may not create multiple accounts to
            circumvent subscription limits or access controls.
          </p>

          <hr />

          <h2>5. Subscriptions and Payment</h2>

          <h3>5.1 Plans</h3>

          <p>
            RepayIntel offers tiered subscription plans (Starter, Pro, and Max) with different feature entitlements.
            Current plan details, pricing, and feature comparisons are available at{' '}
            <a href="https://repayintel.com/pricing" target="_blank" rel="noopener noreferrer">
              https://repayintel.com/pricing
            </a>
            . We reserve the right to modify plan features and pricing with reasonable notice.
          </p>

          <h3>5.2 Billing</h3>

          <p>
            Subscriptions are billed monthly (or annually, if selected) in advance. Payment is processed via our
            third-party payment processor. By providing payment information, you authorise us to charge your payment method
            for the applicable subscription fees on each billing cycle.
          </p>

          <h3>5.3 Free Starter Plan</h3>

          <p>
            The Starter Plan is provided free of charge subject to the usage limits stated on the pricing page. We reserve
            the right to modify or discontinue the Starter Plan at any time with 30 days' notice to existing Starter users.
          </p>

          <h3>5.4 Upgrades and Downgrades</h3>

          <p>
            You may upgrade or downgrade your subscription plan at any time through the Billing settings in your Workspace.
            Upgrades take effect immediately. Downgrades take effect at the start of the next billing cycle. Upon
            downgrade, features and limits of the new plan apply; existing records that exceed the lower plan's limits
            become read-only and are not deleted.
          </p>

          <h3>5.5 Cancellation</h3>

          <p>
            You may cancel your subscription at any time through your Workspace settings or by contacting{' '}
            <a href="mailto:support@repayintel.com" target="_blank" rel="noopener noreferrer">
              support@repayintel.com
            </a>
            . Upon cancellation:
          </p>

          <ul>
            <li>Your Workspace remains accessible until the end of the current paid billing period</li>
            <li>After the billing period ends, your Workspace enters a 90-day grace period during which you may export your data</li>
            <li>After the 90-day grace period, your Workspace and all associated data will be permanently deleted</li>
          </ul>

          <h3>5.6 Refunds</h3>

          <p>
            Subscription fees are non-refundable except where required by applicable law, or at our sole discretion in
            exceptional circumstances. If you believe you are entitled to a refund, contact{' '}
            <a href="mailto:billing@repayintel.com" target="_blank" rel="noopener noreferrer">
              billing@repayintel.com
            </a>{' '}
            within 14 days of the charge.
          </p>

          <h3>5.7 Taxes</h3>

          <p>
            Subscription fees are exclusive of any applicable taxes, levies, or duties. You are responsible for paying any
            such taxes applicable to your subscription in your jurisdiction.
          </p>

          <hr />

          <h2>6. Acceptable Use</h2>

          <h3>6.1 Permitted Use</h3>

          <p>
            You may use RepayIntel solely for legitimate business purposes related to managing investor-funded loan
            agreements, repayment schedules, and associated financial records within your organisation.
          </p>

          <h3>6.2 Prohibited Conduct</h3>

          <p>You agree not to use RepayIntel to:</p>

          <ul>
            <li>Engage in any unlawful activity, including illegal lending, fraud, or money laundering</li>
            <li>Upload, store, or transmit malicious code, viruses, or any software intended to damage or gain unauthorised access to systems</li>
            <li>Attempt to circumvent, disable, or interfere with the security features of the platform</li>
            <li>Access another user's Workspace, account, or data without authorisation</li>
            <li>Scrape, copy, or extract data from the platform using automated means without our prior written consent</li>
            <li>Reverse engineer, decompile, or disassemble any part of the platform</li>
            <li>Resell, sublicense, or otherwise commercialise the Service without our prior written consent</li>
            <li>Impersonate any person or entity or misrepresent your affiliation with any person or entity</li>
            <li>Use the platform in a manner that violates the privacy rights, intellectual property rights, or other rights of any third party</li>
            <li>Store investor data for purposes other than those disclosed to and consented to by investors</li>
          </ul>

          <h3>6.3 Workspace Owner Responsibilities</h3>

          <p>As a Workspace Owner, you are responsible for:</p>

          <ul>
            <li>Ensuring all Staff Users and Investor Users of your Workspace comply with these Terms</li>
            <li>Obtaining all necessary consents and authorisations from investors before entering their personal data into RepayIntel</li>
            <li>Ensuring the accuracy and lawfulness of all Workspace Data</li>
            <li>Promptly removing access for any Staff User who leaves your organisation or should no longer have access</li>
            <li>Complying with all applicable data protection, financial services, and lending laws in your jurisdiction</li>
          </ul>

          <hr />

          <h2>7. Workspace Data and Intellectual Property</h2>

          <h3>7.1 Your Data</h3>

          <p>
            You retain full ownership of all Workspace Data you submit to RepayIntel. By submitting Workspace Data, you
            grant RepayIntel a limited, non-exclusive, royalty-free licence to store, process, and transmit that data solely
            for the purpose of providing the Service to you.
          </p>

          <h3>7.2 Our Intellectual Property</h3>

          <p>
            The RepayIntel platform, including its software, design, user interface, trademarks, logos, and documentation,
            is owned by or licensed to RepayIntel (Pvt) Ltd and is protected by intellectual property laws. Nothing in
            these Terms grants you any right to use our trademarks, trade names, or branding without our prior written
            consent.
          </p>

          <h3>7.3 Feedback</h3>

          <p>
            If you provide us with feedback, suggestions, or ideas about the Service, you grant us a perpetual,
            irrevocable, royalty-free licence to use that feedback for any purpose without any obligation to compensate you.
          </p>

          <h3>7.4 Aggregated and Anonymised Data</h3>

          <p>
            We may use aggregated, anonymised, non-personally identifiable data derived from usage of the platform for the
            purposes of improving the Service, generating industry benchmarks, and producing analytics. This data will not
            identify you or your investors individually.
          </p>

          <hr />

          <h2>8. Confidentiality</h2>

          <p>
            Each party agrees to keep confidential any non-public information disclosed by the other party in connection
            with the Service that is designated as confidential or that reasonably should be understood to be confidential
            given the nature of the information. This obligation does not apply to information that:
          </p>

          <ul>
            <li>Is or becomes publicly available through no breach of this agreement</li>
            <li>Was already known to the receiving party without restriction</li>
            <li>Is independently developed by the receiving party without use of confidential information</li>
            <li>Is required to be disclosed by law or regulatory authority</li>
          </ul>

          <hr />

          <h2>9. Third-Party Services and Integrations</h2>

          <p>
            RepayIntel integrates with third-party service providers, including email delivery services, SMS gateways, and
            cloud infrastructure providers, to deliver the Service. Your use of these integrations may be subject to the
            third party's own terms and privacy policies. RepayIntel is not responsible for the practices or content of
            third-party services.
          </p>

          <hr />

          <h2>10. Availability and Uptime</h2>

          <p>
            We aim to maintain platform availability of 99.5% or higher, measured on a monthly basis, excluding scheduled
            maintenance. We will provide advance notice of scheduled maintenance that is expected to cause service
            interruption where practicable.
          </p>

          <p>
            RepayIntel does not guarantee uninterrupted or error-free operation of the Service. We reserve the right to
            modify, suspend, or discontinue any feature or aspect of the Service at any time with reasonable notice, except
            in cases of emergency or where required by law.
          </p>

          <hr />

          <h2>11. Data Security and Backups</h2>

          <p>
            We maintain industry-standard security measures as described in our Privacy Policy, including encryption, access
            controls, and automated daily backups. However, you are encouraged to maintain your own backup records of
            critical financial data. RepayIntel's backups are for disaster recovery purposes and do not constitute a
            substitute for your own record-keeping obligations.
          </p>

          <hr />

          <h2>12. Disclaimer of Warranties</h2>

          <p className="uppercase">
            THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED.
            TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, REPAYINTEL EXPRESSLY DISCLAIMS ALL WARRANTIES, INCLUDING
            BUT NOT LIMITED TO:
          </p>

          <ul>
            <li>WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT</li>
            <li>WARRANTIES THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE, OR ERROR-FREE</li>
            <li>WARRANTIES REGARDING THE ACCURACY, RELIABILITY, OR COMPLETENESS OF ANY CONTENT OR DATA</li>
          </ul>

          <p className="uppercase">
            REPAYINTEL DOES NOT PROVIDE LEGAL, FINANCIAL, ACCOUNTING, OR REGULATORY ADVICE. THE PLATFORM IS A MANAGEMENT
            TOOL ONLY. YOU REMAIN SOLELY RESPONSIBLE FOR ENSURING YOUR LOAN ARRANGEMENTS COMPLY WITH ALL APPLICABLE LAWS
            AND REGULATIONS IN YOUR JURISDICTION.
          </p>

          <hr />

          <h2>13. Limitation of Liability</h2>

          <p className="uppercase">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW:</p>

          <ul>
            <li>
              REPAYINTEL'S TOTAL AGGREGATE LIABILITY TO YOU ARISING OUT OF OR IN CONNECTION WITH THESE TERMS OR THE SERVICE
              SHALL NOT EXCEED THE TOTAL SUBSCRIPTION FEES PAID BY YOU IN THE 12 MONTHS IMMEDIATELY PRECEDING THE EVENT
              GIVING RISE TO THE CLAIM.
            </li>
            <li>
              REPAYINTEL SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES,
              INCLUDING LOSS OF PROFITS, LOSS OF DATA, LOSS OF GOODWILL, OR BUSINESS INTERRUPTION, WHETHER ARISING FROM
              CONTRACT, TORT, OR OTHERWISE, EVEN IF REPAYINTEL HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.
            </li>
          </ul>

          <p>
            Some jurisdictions do not allow the exclusion of certain warranties or limitation of liability for certain
            types of damages. In such jurisdictions, our liability will be limited to the maximum extent permitted by law.
          </p>

          <hr />

          <h2>14. Indemnification</h2>

          <p>
            You agree to indemnify, defend, and hold harmless RepayIntel (Pvt) Ltd, its officers, directors, employees,
            and agents from and against any claims, liabilities, damages, losses, and expenses (including reasonable legal
            fees) arising out of or in connection with:
          </p>

          <ul>
            <li>Your use of or access to the Service</li>
            <li>Your violation of these Terms</li>
            <li>Your violation of any third party's rights, including investors whose data you have entered into the platform</li>
            <li>Your breach of any applicable law or regulation</li>
            <li>Any Workspace Data you submit that is inaccurate, unlawful, or infringes any third-party rights</li>
          </ul>

          <hr />

          <h2>15. Termination</h2>

          <h3>15.1 By You</h3>

          <p>
            You may terminate your use of the Service at any time by cancelling your subscription and ceasing use of the
            platform. Cancellation does not relieve you of any payment obligations already incurred.
          </p>

          <h3>15.2 By Us</h3>

          <p>
            We may suspend or terminate your account and access to the Service at any time, with or without notice, if we
            reasonably believe you have:
          </p>

          <ul>
            <li>Violated these Terms or our Acceptable Use Policy</li>
            <li>Engaged in fraudulent, illegal, or harmful activity</li>
            <li>Failed to pay subscription fees when due</li>
            <li>Created risk or legal exposure for RepayIntel or our other users</li>
          </ul>

          <h3>15.3 Effect of Termination</h3>

          <p>Upon termination:</p>

          <ul>
            <li>Your right to access the Service ceases immediately</li>
            <li>Workspace Data will be retained for the applicable grace period (Section 5.5) before permanent deletion</li>
            <li>Sections of these Terms that by their nature should survive termination (including Sections 7, 12, 13, 14, and 17) will continue to apply</li>
          </ul>

          <hr />

          <h2>16. Changes to These Terms</h2>

          <p>We may update these Terms from time to time. When we make material changes, we will:</p>

          <ul>
            <li>Update the "Last Updated" date at the top of these Terms</li>
            <li>Notify Workspace Owners via email and in-app notification at least 14 days before the change takes effect</li>
          </ul>

          <p>
            Your continued use of the Service after the effective date of any update constitutes your acceptance of the
            revised Terms. If you do not agree to the updated Terms, you must stop using the Service and cancel your
            subscription before the effective date.
          </p>

          <hr />

          <h2>17. Governing Law and Dispute Resolution</h2>

          <h3>17.1 Governing Law</h3>

          <p>
            These Terms are governed by and construed in accordance with the laws of the Republic of Zimbabwe, without
            regard to its conflict of law provisions.
          </p>

          <h3>17.2 Dispute Resolution</h3>

          <p>
            In the event of any dispute arising out of or in connection with these Terms or the Service, the parties shall
            first attempt to resolve the dispute informally by contacting{' '}
            <a href="mailto:legal@repayintel.com" target="_blank" rel="noopener noreferrer">
              legal@repayintel.com
            </a>
            . If the dispute is not resolved within 30 days, it shall be submitted to the jurisdiction of the courts of
            Zimbabwe.
          </p>

          <h3>17.3 Class Action Waiver</h3>

          <p>
            To the extent permitted by applicable law, you agree to resolve disputes with RepayIntel on an individual basis
            and waive any right to bring or participate in a class action, collective action, or representative proceeding.
          </p>

          <hr />

          <h2>18. General Provisions</h2>

          <h3>18.1 Entire Agreement</h3>

          <p>
            These Terms, together with the Privacy Policy and any additional terms applicable to specific features,
            constitute the entire agreement between you and RepayIntel with respect to the Service and supersede all prior
            agreements and understandings.
          </p>

          <h3>18.2 Severability</h3>

          <p>
            If any provision of these Terms is found to be invalid, illegal, or unenforceable, the remaining provisions
            will continue in full force and effect.
          </p>

          <h3>18.3 Waiver</h3>

          <p>
            Our failure to enforce any right or provision of these Terms shall not be deemed a waiver of that right or
            provision.
          </p>

          <h3>18.4 Assignment</h3>

          <p>
            You may not assign or transfer your rights or obligations under these Terms without our prior written consent.
            We may assign our rights and obligations without restriction in connection with a merger, acquisition, or sale
            of assets.
          </p>

          <h3>18.5 Force Majeure</h3>

          <p>
            RepayIntel shall not be liable for any failure or delay in performance resulting from circumstances beyond our
            reasonable control, including acts of God, natural disasters, war, civil unrest, government action, internet
            outages, or failures of third-party service providers.
          </p>

          <h3>18.6 No Agency</h3>

          <p>
            Nothing in these Terms creates a partnership, joint venture, employment, agency, or franchise relationship
            between you and RepayIntel.
          </p>

          <hr />

          <h2>19. Contact Information</h2>

          <p>For questions about these Terms, please contact:</p>

          <p>
            <strong>RepayIntel (Pvt) Ltd</strong><br />
            Email:{' '}
            <a href="mailto:legal@repayintel.com" target="_blank" rel="noopener noreferrer">
              legal@repayintel.com
            </a><br />
            Support:{' '}
            <a href="mailto:support@repayintel.com" target="_blank" rel="noopener noreferrer">
              support@repayintel.com
            </a><br />
            Website:{' '}
            <a href="https://repayintel.com" target="_blank" rel="noopener noreferrer">
              https://repayintel.com
            </a>
          </p>

          <hr />

          <p>
            <em>
              These Terms of Service were last updated on <strong>11 March 2026</strong>. Please check this page
              periodically for updates.
            </em>
          </p>
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-4xl px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} RepayIntel (Pvt) Ltd. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/privacy-policy" className="hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link to="/" className="hover:text-foreground transition-colors">
              Home
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
