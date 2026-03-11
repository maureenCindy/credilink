interface PricingSectionProps {
  scrollTo: (id: string) => void
}

export default function PricingSection({ scrollTo }: PricingSectionProps) {
  return (
    <section id="pricing">
      <div className="container">
        <div className="pricing-header reveal">
          <div className="section-tag"><span className="tag tag-light">Pricing</span></div>
          <h2 className="section-title">Simple, transparent pricing</h2>
          <p className="section-sub">Start free on any plan. All plans include a 14-day free trial — no credit card required.</p>
        </div>
        <div className="pricing-grid">
          {/* Starter */}
          <div className="pricing-card reveal reveal-delay-1">
            <div className="pricing-name">Starter</div>
            <div className="pricing-price">Free<small> forever</small></div>
            <p className="pricing-desc">For individuals just getting started managing a small number of private investors.</p>
            <div className="pricing-divider" />
            <ul className="pricing-features">
              <li className="pricing-feat">2 investors</li>
              <li className="pricing-feat">2 active loans</li>
              <li className="pricing-feat">1 staff account</li>
              <li className="pricing-feat">Basic dashboard</li>
              <li className="pricing-feat">Loan agreement workflow</li>
              <li className="pricing-feat muted">Reports &amp; export</li>
              <li className="pricing-feat muted">Multi-currency</li>
              <li className="pricing-feat muted">Audit logs</li>
            </ul>
            <button className="btn-pricing btn-pricing-outline" onClick={() => scrollTo('auth-section')}>Start Free</button>
          </div>

          {/* Pro */}
          <div className="pricing-card featured reveal reveal-delay-2">
            <div className="pricing-popular">Most Popular</div>
            <div className="pricing-name">Pro</div>
            <div className="pricing-price"><sup>$</sup>29<small>/month</small></div>
            <p className="pricing-desc">For growing portfolios that need automation, team collaboration, and reporting.</p>
            <div className="pricing-divider" />
            <ul className="pricing-features">
              <li className="pricing-feat">5 investors</li>
              <li className="pricing-feat">10 active loans</li>
              <li className="pricing-feat">4 staff accounts</li>
              <li className="pricing-feat">Full owner dashboard</li>
              <li className="pricing-feat">Loan agreement workflow</li>
              <li className="pricing-feat">CSV export</li>
              <li className="pricing-feat">Multi-currency</li>
              <li className="pricing-feat muted">Audit logs</li>
            </ul>
            <button className="btn-pricing btn-pricing-solid" onClick={() => scrollTo('auth-section')}>Start Free Trial</button>
          </div>

          {/* Max */}
          <div className="pricing-card reveal reveal-delay-3">
            <div className="pricing-name">Max</div>
            <div className="pricing-price"><sup>$</sup>79<small>/month</small></div>
            <p className="pricing-desc">For established operations that need unlimited scale, full auditability, and investor self-service.</p>
            <div className="pricing-divider" />
            <ul className="pricing-features">
              <li className="pricing-feat">Unlimited investors</li>
              <li className="pricing-feat">Unlimited loans</li>
              <li className="pricing-feat">Unlimited staff</li>
              <li className="pricing-feat">Advanced analytics</li>
              <li className="pricing-feat">CSV + PDF export</li>
              <li className="pricing-feat">Multi-currency</li>
              <li className="pricing-feat">Full audit logs</li>
              <li className="pricing-feat">Field-level permissions</li>
            </ul>
            <button className="btn-pricing btn-pricing-outline" onClick={() => scrollTo('auth-section')}>Start Free Trial</button>
          </div>
        </div>
      </div>
    </section>
  )
}
