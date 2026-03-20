interface PricingSectionProps {
  scrollTo: (id: string) => void
}

export default function PricingSection({ scrollTo }: PricingSectionProps) {
  return (
    <section id="pricing">
      <div className="container">
        <div className="pricing-header reveal">
          <h2 className="section-title">Start free and scale as you — <em>grow.</em></h2>
        </div>
        <div className="pricing-grid">
          {/* Starter */}
          <div className="pricing-card reveal reveal-delay-1">
            <div className="pricing-name">Starter</div>
            <div className="pricing-price-row">
              <span className="pricing-amount">$0</span>
              <span className="pricing-meta">Free forever · Up to 1 loan</span>
            </div>
            <p className="pricing-desc">For individuals just getting started managing a small number of private investors.</p>
            <ul className="pricing-features">
              <li className="pricing-feat">1 investor</li>
              <li className="pricing-feat">1 active loan</li>
              <li className="pricing-feat">1 staff account</li>
              <li className="pricing-feat">Repayments tracking</li>
              <li className="pricing-feat">Email notifications</li>
              <li className="pricing-feat">In-app notifications</li>
              <li className="pricing-feat">Loan preview calculator</li>
            </ul>
            <button className="btn-pricing btn-pricing-outline" onClick={() => scrollTo('auth-section')}>Get Started Free</button>
          </div>

          {/* Pro */}
          <div className="pricing-card featured reveal reveal-delay-2">
            <div className="pricing-popular">Most Popular</div>
            <div className="pricing-name">Pro</div>
            <div className="pricing-price-row">
              <span className="pricing-amount"><sup>$</sup>49</span>
              <span className="pricing-meta">per month · 3 active loans</span>
            </div>
            <p className="pricing-desc">For growing portfolios that need automation, team collaboration, and reporting.</p>
            <ul className="pricing-features">
              <li className="pricing-feat">3 investors</li>
              <li className="pricing-feat">3 active loans</li>
              <li className="pricing-feat">2 staff accounts</li>
              <li className="pricing-feat">Everything in Starter</li>
              <li className="pricing-feat">Analytics</li>
              <li className="pricing-feat">Audit trail</li>
              <li className="pricing-feat">Reporting</li>
            </ul>
            <button className="btn-pricing btn-pricing-solid" onClick={() => scrollTo('auth-section')}>Get Started</button>
          </div>

          {/* Max */}
          <div className="pricing-card reveal reveal-delay-3">
            <div className="pricing-name">Enterprise</div>
            <div className="pricing-price-row">
              <span className="pricing-amount">Custom</span>
            </div>
            <p className="pricing-desc">For established operations that need unlimited scale, full auditability, and priority support.</p>
            <ul className="pricing-features">
              <li className="pricing-feat">Unlimited investors</li>
              <li className="pricing-feat">Unlimited loans</li>
              <li className="pricing-feat">Unlimited staff</li>
              <li className="pricing-feat">Everything in Pro</li>
              <li className="pricing-feat">SMS notifications</li>
              <li className="pricing-feat">WhatsApp notifications</li>
              <li className="pricing-feat">Priority support</li>
              <li className="pricing-feat">Custom branding</li>
            </ul>
            <button className="btn-pricing btn-pricing-outline-primary" onClick={() => scrollTo('contact')}>Talk to Sales</button>
          </div>
        </div>
      </div>
    </section>
  )
}
