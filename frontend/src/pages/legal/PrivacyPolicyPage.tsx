import { useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useUiStore } from '@/stores/ui.store'

export default function PrivacyPolicyPage() {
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
          <h1>Privacy Policy</h1>

          <p>
            <strong>RepayIntel — Intelligent Repayments Manager</strong><br />
            <strong>Effective Date:</strong> 11 March 2026<br />
            <strong>Last Updated:</strong> 11 March 2026
          </p>

          <hr />

          <h2>1. Introduction</h2>

          <p>
            Welcome to RepayIntel ("we", "us", "our"). RepayIntel is a cloud-based loan and repayment management platform
            operated by RepayIntel (Pvt) Ltd ("the Company"). We are committed to protecting the privacy and security of
            personal information entrusted to us by our customers, their staff, and their investors.
          </p>

          <p>
            This Privacy Policy explains what personal data we collect, why we collect it, how we use and protect it, and
            what rights you have in relation to your data. It applies to all users of the RepayIntel platform, including
            workspace owners, staff members, and investor portal users.
          </p>

          <p>
            By accessing or using RepayIntel, you agree to the collection and use of information in accordance with this
            policy.
          </p>

          <hr />

          <h2>2. Who We Are and How to Contact Us</h2>

          <p>
            <strong>Company:</strong> RepayIntel (Pvt) Ltd<br />
            <strong>Platform:</strong> RepayIntel —{' '}
            <a href="https://repayintel.com" target="_blank" rel="noopener noreferrer">
              https://repayintel.com
            </a><br />
            <strong>Data Controller:</strong> RepayIntel (Pvt) Ltd<br />
            <strong>Email:</strong>{' '}
            <a href="mailto:privacy@repayintel.com" target="_blank" rel="noopener noreferrer">
              privacy@repayintel.com
            </a><br />
            <strong>Postal Address:</strong> <em>(Registered office address)</em>
          </p>

          <p>
            If you have any questions about this Privacy Policy or how we handle your personal data, please contact us at
            the email above.
          </p>

          <hr />

          <h2>3. Information We Collect</h2>

          <p>
            We collect personal data in the following categories, depending on your role on the platform.
          </p>

          <h3>3.1 Account and Workspace Information</h3>

          <p>When a workspace owner registers and sets up their organisation on RepayIntel, we collect:</p>

          <ul>
            <li>Full name, email address, and phone number</li>
            <li>Organisation or business name</li>
            <li>Country, time zone, and preferred currency</li>
            <li>Subscription plan and billing information</li>
          </ul>

          <h3>3.2 Staff Member Information</h3>

          <p>When workspace owners invite staff, we collect:</p>

          <ul>
            <li>Full name and email address</li>
            <li>Phone number (optional)</li>
            <li>Role and permission group assignment</li>
            <li>Login activity timestamps and IP addresses</li>
          </ul>

          <h3>3.3 Investor Profile Information</h3>

          <p>
            When staff onboard investor profiles into a workspace, we collect the following data on behalf of the workspace
            owner (who acts as the data controller for their investors):
          </p>

          <ul>
            <li>Full legal name, national ID or passport number, nationality, and date of birth</li>
            <li>Physical address, email address, and phone number (with country code)</li>
            <li>Bank name, bank account number (stored encrypted at rest), and branch or routing code</li>
            <li>Tax identification number (where applicable)</li>
            <li>Preferred currency and preferred communication channel</li>
            <li>Know Your Customer (KYC) documents: identification documents, proof of address, and related compliance files</li>
          </ul>

          <h3>3.4 Next-of-Kin Information</h3>

          <p>We collect next-of-kin details for investors as a mandatory part of the onboarding process:</p>

          <ul>
            <li>Full name and relationship to investor</li>
            <li>Phone number, email address, and physical address</li>
          </ul>

          <h3>3.5 Financial and Transaction Data</h3>

          <p>In connection with loan agreements and repayment activity, we collect:</p>

          <ul>
            <li>Loan agreement terms, principal amounts, interest rates, and repayment schedules</li>
            <li>Payment amounts, dates, currencies, and payment method references</li>
            <li>Proof-of-payment document uploads (images and PDFs)</li>
            <li>Exchange rates captured at the time of transactions</li>
          </ul>

          <h3>3.6 Usage and Technical Data</h3>

          <p>When you use RepayIntel, we automatically collect:</p>

          <ul>
            <li>IP address, browser type, operating system, and device type</li>
            <li>Pages visited, actions taken, and session duration</li>
            <li>Login events (successful and failed), logouts, and session tokens</li>
            <li>Audit log entries recording all significant platform actions</li>
          </ul>

          <h3>3.7 Communications Data</h3>

          <p>
            If you contact us for support or send us correspondence, we retain records of those communications, including
            email content and attachments.
          </p>

          <hr />

          <h2>4. How We Use Your Information</h2>

          <p>We use the personal data we collect for the following purposes:</p>

          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Purpose</th>
                  <th>Legal Basis</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Providing the RepayIntel platform and its features</td>
                  <td>Performance of contract</td>
                </tr>
                <tr>
                  <td>Creating and managing your account and workspace</td>
                  <td>Performance of contract</td>
                </tr>
                <tr>
                  <td>Processing subscription payments and billing</td>
                  <td>Performance of contract</td>
                </tr>
                <tr>
                  <td>Enabling loan lifecycle management within your workspace</td>
                  <td>Performance of contract</td>
                </tr>
                <tr>
                  <td>Sending automated repayment reminders and notifications via email, SMS, and in-app</td>
                  <td>Performance of contract / Legitimate interests</td>
                </tr>
                <tr>
                  <td>Maintaining audit trails for compliance and dispute resolution</td>
                  <td>Legitimate interests / Legal obligation</td>
                </tr>
                <tr>
                  <td>Detecting and preventing fraud, abuse, and unauthorised access</td>
                  <td>Legitimate interests</td>
                </tr>
                <tr>
                  <td>Improving the platform through usage analytics</td>
                  <td>Legitimate interests</td>
                </tr>
                <tr>
                  <td>Responding to your support requests</td>
                  <td>Legitimate interests</td>
                </tr>
                <tr>
                  <td>Complying with applicable legal and regulatory requirements</td>
                  <td>Legal obligation</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p>
            We do not use your personal data for automated decision-making or profiling that produces legal or similarly
            significant effects.
          </p>

          <hr />

          <h2>5. Multi-Tenancy and Data Separation</h2>

          <p>
            RepayIntel operates as a multi-tenant platform. Each workspace (tenant) is logically isolated from all other
            workspaces. We implement strict data separation controls to ensure that:
          </p>

          <ul>
            <li>Workspace data (investor profiles, loan records, payment history, staff) is never accessible to other workspaces</li>
            <li>Database queries are scoped to the authenticated tenant at all times</li>
            <li>Role-based access controls within each workspace limit data visibility based on the user's assigned role and permission group</li>
          </ul>

          <p>
            Workspace owners are responsible for the accuracy and lawfulness of investor data entered into their workspace.
            RepayIntel acts as a data processor in relation to investor data; the workspace owner is the data controller.
          </p>

          <hr />

          <h2>6. Role-Based Access and Field-Level Privacy</h2>

          <p>RepayIntel enforces granular access controls to protect sensitive data:</p>

          <ul>
            <li><strong>Owner:</strong> Full access to all workspace data</li>
            <li><strong>Staff:</strong> Access scoped based on permission group settings configured by the Owner</li>
            <li><strong>Investor (Portal):</strong> Read-only access to their own loan details, balances, repayment history, and statements only</li>
          </ul>

          <p>
            Sensitive investor fields — including bank account numbers, national ID numbers, and KYC documents — are
            subject to additional controls and may be restricted from certain staff roles at the Owner's discretion.
          </p>

          <hr />

          <h2>7. Data Sharing and Disclosure</h2>

          <p>
            We do not sell, rent, or trade your personal data to third parties for marketing purposes. We share personal
            data only in the following circumstances:
          </p>

          <h3>7.1 Service Providers (Sub-processors)</h3>

          <p>
            We engage trusted third-party service providers to operate the platform. These providers process data on our
            behalf and are contractually bound to protect it:
          </p>

          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th>Provider Category</th>
                  <th>Purpose</th>
                  <th>Examples</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Cloud infrastructure</td>
                  <td>Hosting and data storage</td>
                  <td>AWS, Azure, DigitalOcean</td>
                </tr>
                <tr>
                  <td>Email delivery</td>
                  <td>Transactional email notifications</td>
                  <td>SendGrid, AWS SES</td>
                </tr>
                <tr>
                  <td>SMS gateway</td>
                  <td>SMS repayment reminders and alerts</td>
                  <td>Twilio, Africa's Talking</td>
                </tr>
                <tr>
                  <td>Payment processor</td>
                  <td>Subscription billing</td>
                  <td>Stripe</td>
                </tr>
                <tr>
                  <td>Database</td>
                  <td>Managed PostgreSQL hosting</td>
                  <td>Cloud provider managed service</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>7.2 Legal Requirements</h3>

          <p>
            We may disclose personal data if required to do so by law, court order, or regulatory authority, or if we
            believe in good faith that such disclosure is necessary to protect the rights, property, or safety of
            RepayIntel, our users, or others.
          </p>

          <h3>7.3 Business Transfers</h3>

          <p>
            If RepayIntel is involved in a merger, acquisition, or sale of assets, personal data may be transferred as part
            of that transaction. We will notify affected users before any such transfer takes effect.
          </p>

          <hr />

          <h2>8. International Data Transfers</h2>

          <p>
            RepayIntel serves users across multiple countries, including cross-border and diaspora investors. Your data may
            be stored and processed in countries other than your country of residence. Where we transfer personal data
            internationally, we ensure appropriate safeguards are in place, including standard contractual clauses or
            equivalent protections recognised under applicable data protection law.
          </p>

          <hr />

          <h2>9. Data Retention</h2>

          <p>
            We retain personal data for as long as is necessary for the purposes set out in this policy, unless a longer
            retention period is required by law. Specifically:
          </p>

          <ul>
            <li>
              <strong>Account data:</strong> Retained for the duration of your active subscription, plus 90 days following
              termination to allow for data export or recovery
            </li>
            <li>
              <strong>Loan and financial records:</strong> Retained for a minimum of 7 years from the date of the last
              transaction, in accordance with typical financial record-keeping obligations
            </li>
            <li>
              <strong>Audit logs:</strong> Retained for a minimum of 5 years; they are immutable and cannot be deleted by
              any user
            </li>
            <li>
              <strong>KYC documents:</strong> Retained for the period required by applicable Know Your Customer regulations
              in your jurisdiction
            </li>
            <li>
              <strong>Support correspondence:</strong> Retained for 2 years from the date of the last communication
            </li>
          </ul>

          <p>Following the applicable retention period, data is securely deleted or anonymised.</p>

          <hr />

          <h2>10. Security</h2>

          <p>
            We implement industry-standard technical and organisational security measures to protect your personal data:
          </p>

          <ul>
            <li>
              <strong>Encryption in transit:</strong> All data transmitted between your browser and our servers is encrypted
              using HTTPS/TLS 1.3
            </li>
            <li>
              <strong>Encryption at rest:</strong> Sensitive fields, including bank account numbers and national ID numbers,
              are encrypted at rest using AES-256 encryption
            </li>
            <li>
              <strong>Authentication:</strong> JWT-based authentication with short-lived access tokens (15 minutes) and
              refresh token rotation; Two-Factor Authentication (2FA) available
            </li>
            <li>
              <strong>Access controls:</strong> Role-based access enforced at both API and UI levels; principle of least
              privilege applied throughout
            </li>
            <li>
              <strong>Session management:</strong> Automatic session timeout after inactivity; active sessions visible and
              revocable by users
            </li>
            <li>
              <strong>Backups:</strong> Automated daily database backups with 30-day retention and point-in-time recovery
              capability
            </li>
            <li>
              <strong>Rate limiting:</strong> Brute-force protection applied to all authentication endpoints
            </li>
          </ul>

          <p>
            While we take all reasonable steps to protect your data, no method of transmission or storage is 100% secure.
          </p>

          <hr />

          <h2>11. Cookies and Tracking</h2>

          <p>RepayIntel uses a limited number of cookies and similar technologies to operate the platform:</p>

          <ul>
            <li>
              <strong>Strictly necessary cookies:</strong> Required for authentication, session management, and security.
              These cannot be disabled.
            </li>
            <li>
              <strong>Functional cookies:</strong> Used to remember your preferences (e.g., language, theme). You may
              disable these in your browser settings.
            </li>
            <li>
              <strong>Analytics cookies:</strong> Used to understand how the platform is used in aggregate, to improve
              functionality. These do not identify individual users.
            </li>
          </ul>

          <p>
            We do not use advertising or third-party tracking cookies. We do not display advertisements on the RepayIntel
            platform.
          </p>

          <hr />

          <h2>12. Your Rights</h2>

          <p>Depending on your jurisdiction, you may have the following rights in relation to your personal data:</p>

          <ul>
            <li><strong>Right of access:</strong> Request a copy of the personal data we hold about you</li>
            <li><strong>Right to rectification:</strong> Request correction of inaccurate or incomplete data</li>
            <li><strong>Right to erasure:</strong> Request deletion of your data, subject to our retention obligations</li>
            <li><strong>Right to restriction:</strong> Request that we restrict processing of your data in certain circumstances</li>
            <li><strong>Right to data portability:</strong> Receive your data in a structured, machine-readable format</li>
            <li><strong>Right to object:</strong> Object to processing based on legitimate interests</li>
            <li><strong>Right to withdraw consent:</strong> Where processing is based on consent, withdraw that consent at any time</li>
          </ul>

          <p>
            <strong>For workspace owners:</strong> You may exercise your rights by contacting us at{' '}
            <a href="mailto:privacy@repayintel.com" target="_blank" rel="noopener noreferrer">
              privacy@repayintel.com
            </a>
            . We will respond within 30 days.
          </p>

          <p>
            <strong>For investors using a workspace portal:</strong> Your personal data is controlled by the workspace
            owner who onboarded you. To exercise your rights in relation to that data, please contact the organisation that
            manages your loan agreement. We will assist workspace owners in fulfilling their obligations to investors upon
            request.
          </p>

          <hr />

          <h2>13. Children's Privacy</h2>

          <p>
            RepayIntel is not intended for use by individuals under the age of 18. We do not knowingly collect personal
            data from minors. If you believe a minor has provided us with personal data, please contact us at{' '}
            <a href="mailto:privacy@repayintel.com" target="_blank" rel="noopener noreferrer">
              privacy@repayintel.com
            </a>{' '}
            and we will take steps to delete that information.
          </p>

          <hr />

          <h2>14. Changes to This Policy</h2>

          <p>
            We may update this Privacy Policy from time to time to reflect changes in our practices, technology, or legal
            requirements. When we make material changes, we will:
          </p>

          <ul>
            <li>Update the "Last Updated" date at the top of this policy</li>
            <li>Notify active workspace owners via email and in-app notification at least 14 days before the change takes effect</li>
          </ul>

          <p>
            Your continued use of RepayIntel after the effective date of any update constitutes your acceptance of the
            revised policy. We encourage you to review this policy periodically.
          </p>

          <hr />

          <h2>15. Governing Law</h2>

          <p>
            This Privacy Policy is governed by and construed in accordance with the laws of the Republic of Zimbabwe, and
            where applicable, international data protection principles including those established under the GDPR for users
            in the European Economic Area.
          </p>

          <hr />

          <p>
            <em>
              For questions or concerns about this Privacy Policy, contact us at{' '}
              <strong>
                <a href="mailto:privacy@repayintel.com" target="_blank" rel="noopener noreferrer">
                  privacy@repayintel.com
                </a>
              </strong>
              .
            </em>
          </p>
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto max-w-4xl px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} RepayIntel (Pvt) Ltd. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/terms" className="hover:text-foreground transition-colors">
              Terms of Service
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
