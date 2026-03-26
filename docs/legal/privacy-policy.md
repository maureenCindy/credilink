# Privacy Policy

**RepayIntel — Intelligent Repayments Manager**
**Effective Date:** 11 March 2026
**Last Updated:** 11 March 2026

---

## 1. Introduction

Welcome to RepayIntel ("we", "us", "our"). RepayIntel is a cloud-based loan and repayment management platform operated by RepayIntel (Pvt) Ltd ("the Company"). We are committed to protecting the privacy and security of personal information entrusted to us by our customers, their staff, and their investors.

This Privacy Policy explains what personal data we collect, why we collect it, how we use and protect it, and what rights you have in relation to your data. It applies to all users of the RepayIntel platform, including workspace owners, staff members, and investor portal users.

By accessing or using RepayIntel, you agree to the collection and use of information in accordance with this policy.

---

## 2. Who We Are and How to Contact Us

**Company:** RepayIntel (Pvt) Ltd
**Platform:** RepayIntel — [https://repayintel.com](https://repayintel.com)
**Data Controller:** RepayIntel (Pvt) Ltd
**Email:** privacy@repayintel.com
**Postal Address:** *(Registered office address)*

If you have any questions about this Privacy Policy or how we handle your personal data, please contact us at the email above.

---

## 3. Information We Collect

We collect personal data in the following categories, depending on your role on the platform.

### 3.1 Account and Workspace Information

When a workspace owner registers and sets up their organisation on RepayIntel, we collect:

- Full name, email address, and phone number
- Organisation or business name
- Country, time zone, and preferred currency
- Password (stored as a one-way cryptographic hash — we never store your plain-text password)
- Subscription plan and billing information

### 3.2 Staff Member Information

When workspace owners invite staff (Loan Officers, Finance staff), we collect:

- Full name and email address
- Phone number (optional)
- Role and permission group assignment
- Login activity timestamps and IP addresses

### 3.3 Investor Profile Information

When staff onboard investor profiles into a workspace, we collect the following data on behalf of the workspace owner (who acts as the data controller for their investors):

- Full legal name, national ID or passport number, nationality, and date of birth
- Physical address, email address, and phone number (with country code)
- Bank name, bank account number (stored encrypted at rest), and branch or routing code
- Tax identification number (where applicable)
- Preferred currency and preferred communication channel
- Know Your Customer (KYC) documents: identification documents, proof of address, and related compliance files

### 3.4 Next-of-Kin Information

We collect next-of-kin details for investors as a mandatory part of the onboarding process:

- Full name and relationship to investor
- Phone number, email address, and physical address

### 3.5 Financial and Transaction Data

In connection with loan agreements and repayment activity, we collect:

- Loan agreement terms, principal amounts, interest rates, and repayment schedules
- Payment amounts, dates, currencies, and payment method references
- Proof-of-payment document uploads (images and PDFs)
- Exchange rates captured at the time of transactions

### 3.6 Usage and Technical Data

When you use RepayIntel, we automatically collect:

- IP address, browser type, operating system, and device type
- Pages visited, actions taken, and session duration
- Login events (successful and failed), logouts, and session tokens
- Audit log entries recording all significant platform actions

### 3.7 Communications Data

If you contact us for support or send us correspondence, we retain records of those communications, including email content and attachments.

---

## 4. How We Use Your Information

We use the personal data we collect for the following purposes:

| Purpose | Legal Basis |
|---|---|
| Providing the RepayIntel platform and its features | Performance of contract |
| Creating and managing your account and workspace | Performance of contract |
| Processing subscription payments and billing | Performance of contract |
| Enabling loan lifecycle management within your workspace | Performance of contract |
| Sending automated repayment reminders and notifications via email, SMS, and in-app | Performance of contract / Legitimate interests |
| Maintaining audit trails for compliance and dispute resolution | Legitimate interests / Legal obligation |
| Detecting and preventing fraud, abuse, and unauthorised access | Legitimate interests |
| Improving the platform through usage analytics | Legitimate interests |
| Responding to your support requests | Legitimate interests |
| Complying with applicable legal and regulatory requirements | Legal obligation |

We do not use your personal data for automated decision-making or profiling that produces legal or similarly significant effects.

---

## 5. Multi-Tenancy and Data Separation

RepayIntel operates as a multi-tenant platform. Each workspace (tenant) is logically isolated from all other workspaces. We implement strict data separation controls to ensure that:

- Workspace data (investor profiles, loan records, payment history, staff) is never accessible to other workspaces
- Database queries are scoped to the authenticated tenant at all times
- Role-based access controls within each workspace limit data visibility based on the user's assigned role and permission group

Workspace owners are responsible for the accuracy and lawfulness of investor data entered into their workspace. RepayIntel acts as a data processor in relation to investor data; the workspace owner is the data controller.

---

## 6. Role-Based Access and Field-Level Privacy

RepayIntel enforces granular access controls to protect sensitive data:

- **Owner:** Full access to all workspace data
- **Loan Officer:** Access scoped to assigned loans and investors; field-level visibility controlled by permission presets set by the Owner
- **Finance:** Access to payment and financial data; limited investor profile access
- **Investor (Portal):** Read-only access to their own loan details, balances, repayment history, and statements only

Sensitive investor fields — including bank account numbers, national ID numbers, and KYC documents — are subject to additional controls and may be restricted from certain staff roles at the Owner's discretion.

---

## 7. Data Sharing and Disclosure

We do not sell, rent, or trade your personal data to third parties for marketing purposes. We share personal data only in the following circumstances:

### 7.1 Service Providers (Sub-processors)

We engage trusted third-party service providers to operate the platform. These providers process data on our behalf and are contractually bound to protect it:

| Provider Category | Purpose | Examples |
|---|---|---|
| Cloud infrastructure | Hosting and data storage | AWS, Azure, DigitalOcean |
| Email delivery | Transactional email notifications | SendGrid, AWS SES |
| SMS gateway | SMS repayment reminders and alerts | Twilio, Africa's Talking |
| Payment processor | Subscription billing | Stripe |
| Database | Managed PostgreSQL hosting | Cloud provider managed service |

### 7.2 Legal Requirements

We may disclose personal data if required to do so by law, court order, or regulatory authority, or if we believe in good faith that such disclosure is necessary to protect the rights, property, or safety of RepayIntel, our users, or others.

### 7.3 Business Transfers

If RepayIntel is involved in a merger, acquisition, or sale of assets, personal data may be transferred as part of that transaction. We will notify affected users before any such transfer takes effect.

---

## 8. International Data Transfers

RepayIntel serves users across multiple countries, including cross-border and diaspora investors. Your data may be stored and processed in countries other than your country of residence. Where we transfer personal data internationally, we ensure appropriate safeguards are in place, including standard contractual clauses or equivalent protections recognised under applicable data protection law.

---

## 9. Data Retention

We retain personal data for as long as is necessary for the purposes set out in this policy, unless a longer retention period is required by law. Specifically:

- **Account data:** Retained for the duration of your active subscription, plus 90 days following termination to allow for data export or recovery
- **Loan and financial records:** Retained for a minimum of 7 years from the date of the last transaction, in accordance with typical financial record-keeping obligations
- **Audit logs:** Retained for a minimum of 5 years; they are immutable and cannot be deleted by any user
- **KYC documents:** Retained for the period required by applicable Know Your Customer regulations in your jurisdiction
- **Support correspondence:** Retained for 2 years from the date of the last communication

Following the applicable retention period, data is securely deleted or anonymised.

---

## 10. Security

We implement industry-standard technical and organisational security measures to protect your personal data:

- **Encryption in transit:** All data transmitted between your browser and our servers is encrypted using HTTPS/TLS 1.3
- **Encryption at rest:** Sensitive fields, including bank account numbers and national ID numbers, are encrypted at rest using AES-256 encryption
- **Password security:** All passwords are hashed using BCrypt with a cost factor of 12
- **Authentication:** JWT-based authentication with short-lived access tokens (15 minutes) and refresh token rotation; Two-Factor Authentication (2FA) available for Owner and Finance roles
- **Access controls:** Role-based access enforced at both API and UI levels; principle of least privilege applied throughout
- **Session management:** Automatic session timeout after inactivity; active sessions visible and revocable by users
- **Backups:** Automated daily database backups with 30-day retention and point-in-time recovery capability
- **Rate limiting:** Brute-force protection applied to all authentication endpoints

While we take all reasonable steps to protect your data, no method of transmission or storage is 100% secure. We encourage users to use strong, unique passwords and to enable 2FA where available.

---

## 11. Cookies and Tracking

RepayIntel uses a limited number of cookies and similar technologies to operate the platform:

- **Strictly necessary cookies:** Required for authentication, session management, and security. These cannot be disabled.
- **Functional cookies:** Used to remember your preferences (e.g., language, theme). You may disable these in your browser settings.
- **Analytics cookies:** Used to understand how the platform is used in aggregate, to improve functionality. These do not identify individual users.

We do not use advertising or third-party tracking cookies. We do not display advertisements on the RepayIntel platform.

---

## 12. Your Rights

Depending on your jurisdiction, you may have the following rights in relation to your personal data:

- **Right of access:** Request a copy of the personal data we hold about you
- **Right to rectification:** Request correction of inaccurate or incomplete data
- **Right to erasure:** Request deletion of your data, subject to our retention obligations
- **Right to restriction:** Request that we restrict processing of your data in certain circumstances
- **Right to data portability:** Receive your data in a structured, machine-readable format
- **Right to object:** Object to processing based on legitimate interests
- **Right to withdraw consent:** Where processing is based on consent, withdraw that consent at any time

**For workspace owners:** You may exercise your rights by contacting us at privacy@repayintel.com. We will respond within 30 days.

**For investors using a workspace portal:** Your personal data is controlled by the workspace owner who onboarded you. To exercise your rights in relation to that data, please contact the organisation that manages your loan agreement. We will assist workspace owners in fulfilling their obligations to investors upon request.

---

## 13. Children's Privacy

RepayIntel is not intended for use by individuals under the age of 18. We do not knowingly collect personal data from minors. If you believe a minor has provided us with personal data, please contact us at privacy@repayintel.com and we will take steps to delete that information.

---

## 14. Changes to This Policy

We may update this Privacy Policy from time to time to reflect changes in our practices, technology, or legal requirements. When we make material changes, we will:

- Update the "Last Updated" date at the top of this policy
- Notify active workspace owners via email and in-app notification at least 14 days before the change takes effect

Your continued use of RepayIntel after the effective date of any update constitutes your acceptance of the revised policy. We encourage you to review this policy periodically.

---

## 15. Governing Law

This Privacy Policy is governed by and construed in accordance with the laws of the Republic of Zimbabwe, and where applicable, international data protection principles including those established under the GDPR for users in the European Economic Area.

---

*For questions or concerns about this Privacy Policy, contact us at **privacy@repayintel.com**.*
