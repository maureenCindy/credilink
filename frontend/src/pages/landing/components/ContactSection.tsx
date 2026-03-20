import { useState } from 'react'
import { Send } from 'lucide-react'
import { contactApi } from '@/api/contact.api'

export default function ContactSection() {
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '' })
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setStatus('sending')
    try {
      await contactApi.submit({
        name: form.name,
        email: form.email,
        company: form.company || undefined,
        message: form.message,
      })
      setStatus('sent')
      setForm({ name: '', email: '', company: '', message: '' })
    } catch {
      setStatus('error')
      setTimeout(() => setStatus('idle'), 3000)
    }
  }

  return (
    <section id="contact">
      <div className="container">
        <div className="contact-grid">
          <div className="contact-info reveal">
            <div className="section-tag"><span className="tag tag-light">Contact Us</span></div>
            <h2 className="section-title">Let&rsquo;s talk about your <em>needs.</em></h2>
            <p className="contact-desc">Whether you need a custom plan, have questions about Enterprise features, or want to see a live demo — we&rsquo;d love to hear from you.</p>
            <div className="contact-details">
              <div className="contact-detail">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M3 6l6 4 6-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/><rect x="2" y="3.5" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.4"/></svg>
                <span>support@repayintel.com</span>
              </div>
              <div className="contact-detail">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.4"/><path d="M9 5v4.5l3 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>
                <span>We respond within 24 hours</span>
              </div>
            </div>
          </div>

          <form className="contact-form reveal reveal-delay-1" onSubmit={handleSubmit}>
            <div className="contact-form-row">
              <div className="contact-field">
                <label htmlFor="contact-name">Full name</label>
                <input id="contact-name" name="name" type="text" required placeholder="Your name" value={form.name} onChange={handleChange} />
              </div>
              <div className="contact-field">
                <label htmlFor="contact-email">Email</label>
                <input id="contact-email" name="email" type="email" required placeholder="you@company.com" value={form.email} onChange={handleChange} />
              </div>
            </div>
            <div className="contact-field">
              <label htmlFor="contact-company">Company <span className="contact-optional">(optional)</span></label>
              <input id="contact-company" name="company" type="text" placeholder="Your company name" value={form.company} onChange={handleChange} />
            </div>
            <div className="contact-field">
              <label htmlFor="contact-message">Message</label>
              <textarea id="contact-message" name="message" required rows={4} placeholder="Tell us about your requirements..." value={form.message} onChange={handleChange} />
            </div>
            <button type="submit" className="btn-contact-submit" disabled={status === 'sending' || status === 'sent'}>
              {status === 'sending' ? 'Sending...' : status === 'sent' ? 'Message Sent!' : status === 'error' ? 'Failed — try again' : <><Send className="h-4 w-4" /> Send Message</>}
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
