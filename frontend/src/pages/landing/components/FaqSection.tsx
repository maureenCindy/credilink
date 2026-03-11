import { useState } from 'react'

const FAQ_DATA = [
  ['Do I need accounting knowledge?', 'No. RepayIntel is designed for operational loan tracking, not accounting. If you can manage a spreadsheet, you can use RepayIntel. The platform handles all interest calculations automatically.'],
  ['Can I use my own loan agreement templates?', 'Yes. Upload your own DOCX or PDF templates with merge field tokens. RepayIntel automatically fills in investor details, loan terms, and dates when generating each agreement.'],
  ['How does the signing process work?', 'RepayIntel generates a populated agreement PDF and can automatically email it to your investor and witness. Once all parties have signed, you or your staff upload the scanned document to activate the loan.'],
  ['Can I control what my staff can see?', 'Yes — in detail. You can create staff groups with specific permissions and control which investor fields and loan details each group can view, down to individual fields on the Max plan.'],
  ['How are repayments tracked?', 'Each scheduled repayment automatically generates a task. Staff claim the task, process the payment, upload proof, and you verify — all within the platform. The schedule updates in real time.'],
  ['What currencies are supported?', 'USD, ZAR, GBP, EUR, ZWG, and more. Exchange rates are captured at each transaction point so your reporting is always accurate.'],
  ['Can I export my data?', 'Yes. Pro and Max plans support CSV and PDF exports for repayment schedules, portfolio reports, and investor statements.'],
  ['Is my data private from my staff?', 'Absolutely. Field-level permissions let you control exactly which investor and loan fields each staff group can see. Sensitive fields like bank account numbers and national IDs can be hidden from all staff.'],
]

interface FaqSectionProps {
  scrollTo: (id: string) => void
}

export default function FaqSection({ scrollTo }: FaqSectionProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <section id="faq">
      <div className="container">
        <div className="faq-inner">
          <div className="faq-sidebar reveal">
            <div className="section-tag" style={{ marginBottom: 16 }}><span className="tag tag-light">FAQ</span></div>
            <h2>Common questions</h2>
            <p style={{ marginTop: 12 }}>Can't find your answer? <a href="#auth-section" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }} onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>Get in touch</a> and we'll respond within 24 hours.</p>
          </div>
          <div className="faq-list reveal reveal-delay-2">
            {FAQ_DATA.map(([q, a], i) => (
              <div key={i} className={`faq-item ${openFaq === i ? 'open' : ''}`} onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                <div className="faq-question">
                  <h4>{q}</h4>
                  <div className="faq-toggle">+</div>
                </div>
                <div className="faq-answer">{a}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
