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
              <li className="pricing-feat">1 investor</li>
              <li className="pricing-feat">1 active loan</li>
              <li className="pricing-feat">Single user</li>
              <li className="pricing-feat">Basic loan tracking</li>
              <li className="pricing-feat muted">Email notifications</li>
              <li className="pricing-feat muted">Reports &amp; exports</li>
              <li className="pricing-feat muted">Multi-currency</li>
              <li className="pricing-feat muted">Audit logs</li>
            </ul>
            <button className="btn-pricing btn-pricing-outline" onClick={() => scrollTo('auth-section')}>Start Free</button>
          </div>

          {/* Pro */}
          <div className="pricing-card featured reveal reveal-delay-2">
            <div className="pricing-popular">Most Popular</div>
            <div className="pricing-name">Pro</div>
            <div className="pricing-price"><sup>$</sup>49<small>/month</small></div>
            <p className="pricing-zar">R899/month</p>
            <p className="pricing-desc">For growing portfolios that need automation, team collaboration, and reporting.</p>
            <div className="pricing-divider" />
            <ul className="pricing-features">
              <li className="pricing-feat">3 investors</li>
              <li className="pricing-feat">3 active loans</li>
              <li className="pricing-feat">2 staff accounts</li>
              <li className="pricing-feat">Everything in Starter</li>
              <li className="pricing-feat">Email notifications</li>
              <li className="pricing-feat">Reports &amp; exports</li>
              <li className="pricing-feat muted">SMS notifications</li>
              <li className="pricing-feat muted">Priority support</li>
            </ul>
            <button className="btn-pricing btn-pricing-solid" onClick={() => scrollTo('auth-section')}>Start Free Trial</button>
          </div>

          {/* Max */}
          <div className="pricing-card reveal reveal-delay-3">
            <div className="pricing-name">Max</div>
            <div className="pricing-price"><sup>$</sup>149<small>/month</small></div>
            <p className="pricing-zar">R2,699/month</p>
            <p className="pricing-desc">For established operations that need unlimited scale, full auditability, and priority support.</p>
            <div className="pricing-divider" />
            <ul className="pricing-features">
              <li className="pricing-feat">Unlimited investors</li>
              <li className="pricing-feat">Unlimited loans</li>
              <li className="pricing-feat">Unlimited staff</li>
              <li className="pricing-feat">Everything in Pro</li>
              <li className="pricing-feat">SMS notifications</li>
              <li className="pricing-feat">Priority support</li>
              <li className="pricing-feat">Custom branding</li>
              <li className="pricing-feat">Full audit logs</li>
            </ul>
            <button className="btn-pricing btn-pricing-outline" onClick={() => scrollTo('auth-section')}>Start Free Trial</button>
          </div>
        </div>
      </div>
    </section>
  )
}
