// Demo landing page for a made-up product. It contains real problems on
// purpose so skills have something to point at:
//   - p.hero-sub is #a3a3a3 on white (contrast ~2.5:1)
//   - h1 → h3 heading skip at .features-title
//   - .cta-secondary is 30px tall
//   - .card-offgrid has 22px 18px 14px 20px padding (off the 4px grid, asymmetric)

const FEATURES = [
  ['Review in place', 'Comments land on the element they’re about, not in a doc nobody opens.'],
  ['One-click fixes', 'Hand a finding to your agent and watch the pin turn green.'],
  ['Team collections', 'Share the checks your team runs before every release.'],
  ['Works with your stack', 'Next.js, Vite or plain React. One component, no config.'],
  ['Private by default', 'Everything runs on your machine. Nothing leaves localhost.'],
  ['Keyboard first', 'Triage twenty findings without touching the mouse.'],
]

const TIERS = [
  { name: 'Solo', price: '$0', items: ['Basic checks', 'Unlimited pins', 'Local skills'], cta: 'Start free' },
  { name: 'Team', price: '$12', items: ['Everything in Solo', 'Shared collections', 'Review history'], cta: 'Start trial', featured: true },
  { name: 'Studio', price: '$40', items: ['Everything in Team', 'SSO', 'Priority support'], cta: 'Talk to us' },
]

const FAQ = [
  ['Does it slow my app down?', 'Basic checks run after the page settles, on idle time. You won’t notice them.'],
  ['Which agents work?', 'Anything that speaks MCP. Claude Code is the one we test against.'],
  ['Can I write my own skills?', 'Yes. A skill is a folder with a SKILL.md. Drop it in ~/.agents/skills.'],
  ['Does it ship to production?', 'No. The overlay only mounts in development builds.'],
]

export default function Page() {
  return (
    <main className="site">
      <div className="promo-badge">New: team collections</div>
      <header className="site-nav">
        <a className="logo" href="#">
          relay
        </a>
        <nav>
          <a className="nav-link" href="#features">
            Features
          </a>
          <a className="nav-link" href="#pricing">
            Pricing
          </a>
          <a className="nav-link" href="#faq">
            FAQ
          </a>
          <a className="nav-link" href="#">
            Changelog
          </a>
        </nav>
        <button className="nav-cta">Sign in</button>
      </header>

      <section className="hero">
        <h1 className="hero-title">
          Ship faster with
          <br />
          fewer review loops
        </h1>
        <p className="hero-sub">Design feedback from your agents, pinned to the exact element on your running app. Fix it in one click, or reply and talk it through.</p>
        <div className="hero-actions">
          <button className="cta-primary">Get started</button>
          <button className="cta-secondary">Read the docs</button>
        </div>
        <div className="hero-shot">
          <div className="shot-bar">
            <span />
            <span />
            <span />
          </div>
          <div className="shot-body">
            <div className="shot-line w60" />
            <div className="shot-line w80" />
            <div className="shot-line w40" />
            <div className="shot-grid">
              <div />
              <div />
              <div />
            </div>
          </div>
        </div>
      </section>

      <section className="logos">
        <p className="logos-label">Used by small teams who care about the details</p>
        <div className="logo-row">
          {['Northwind', 'Fathom', 'Lumen', 'Parcel', 'Kite', 'Orbit'].map((l) => (
            <span className="logo-item" key={l}>
              {l}
            </span>
          ))}
        </div>
      </section>

      <section className="features" id="features">
        <h3 className="features-title">Everything you need to review the real thing</h3>
        <div className="card-grid">
          {FEATURES.map(([t, d], i) => (
            <article className={`card${i === 1 ? ' card-offgrid' : ''}`} key={t}>
              <p className="card-title">{t}</p>
              <p className="card-text">{d}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="testimonial">
        <blockquote className="quote">“We stopped sending screenshots back and forth. The agent leaves a pin, I click Fix, done.”</blockquote>
        <p className="quote-author">Priya N. · Design engineer at Fathom</p>
      </section>

      <section className="pricing" id="pricing">
        <h2 className="pricing-title">Simple pricing</h2>
        <div className="tier-grid">
          {TIERS.map((t) => (
            <div className={`tier${t.featured ? ' tier-featured' : ''}`} key={t.name}>
              <h3 className="tier-name">{t.name}</h3>
              <p className="tier-price">
                {t.price}
                <span>/mo</span>
              </p>
              <ul>
                {t.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
              <button className="tier-cta">{t.cta}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="faq" id="faq">
        <h2 className="faq-title">Questions</h2>
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary className="faq-q">{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <footer className="site-footer">
        <div className="footer-cols">
          {[
            ['Product', ['Features', 'Pricing', 'Changelog']],
            ['Company', ['About', 'Blog', 'Careers']],
            ['Legal', ['Privacy', 'Terms']],
          ].map(([h, links]) => (
            <div className="footer-col" key={h as string}>
              <p className="footer-head">{h as string}</p>
              {(links as string[]).map((l) => (
                <a className="footer-link" href="#" key={l}>
                  {l}
                </a>
              ))}
            </div>
          ))}
        </div>
        <p className="footer-legal">© 2026 Relay Labs. A made-up product for an overlay prototype.</p>
      </footer>
    </main>
  )
}
