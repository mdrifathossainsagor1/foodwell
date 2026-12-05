import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown, ArrowRight, BarChart3, Building2, Check, ChevronRight,
  ClipboardList, QrCode, ShieldCheck, ShoppingBag, Users,
} from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import { getLocale } from '../i18n'

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`

const benefits = [
  { icon: ShoppingBag, title: 'One workspace for every sale', copy: 'Run counter POS and online orders together. Your menu, order queue, payment records and reports stay in sync.' },
  { icon: Building2, title: 'Built for multiple locations', copy: 'Organize branches, dining tables, QR ordering and staff access without losing sight of the whole business.' },
  { icon: BarChart3, title: 'Know what is working', copy: 'Review sales, orders, popular items and branch performance with clear, practical reports.' },
  { icon: ShieldCheck, title: 'Keep control in your hands', copy: 'You manage your menu, team and customer requests. Subscription payments are reviewed transparently.' },
]

export default function LandingPage({ request }) {
  const [plans, setPlans] = useState([])
  const [planError, setPlanError] = useState('')
  const [dailySales, setDailySales] = useState(500)
  const [selectedPlanId, setSelectedPlanId] = useState('')

  useEffect(() => {
    let active = true
    request('/api/public/plans')
      .then(({ plans: availablePlans }) => {
        if (!active) return
        setPlans(availablePlans)
        setSelectedPlanId(availablePlans.find((plan) => plan.id === 'free')?.id || availablePlans[0]?.id || '')
      })
      .catch((error) => { if (active) setPlanError(error.message) })
    return () => { active = false }
  }, [request])

  const selectedPlan = useMemo(() => plans.find((plan) => plan.id === selectedPlanId), [plans, selectedPlanId])
  const monthlyFee = Number(selectedPlan?.monthly_price || 0)
  const monthlySales = dailySales * 30
  const monthlyPercent = monthlySales > 0 ? (monthlyFee / monthlySales) * 100 : 0
  const annualMonthlyFee = monthlyFee * 10 / 12
  const annualPercent = monthlySales > 0 ? (annualMonthlyFee / monthlySales) * 100 : 0

  return (
    <main className="marketing-page">
      <header className="marketing-nav">
        <a className="marketing-brand" href="/" aria-label="Foodwell home"><BrandLogo /><span>Foodwell</span></a>
        <nav aria-label="Main navigation">
          <a href="#solutions">Solutions</a>
          <a href="#how-it-works">How it works</a>
          <a href="#pricing">Plans</a>
        </nav>
        <div className="marketing-nav-actions">
          <a className="marketing-login" href="/login">Sign in</a>
          <a className="primary-button" href="/signup">Create your store <ArrowRight size={15} /></a>
        </div>
      </header>

      <section className="marketing-hero">
        <div className="marketing-hero-copy">
          <span className="marketing-kicker"><span /> RESTAURANT OPERATIONS, MADE CLEAR</span>
          <h1>Everything your restaurant needs to serve better.</h1>
          <p>Foodwell brings your counter, online store, branches, tables, staff and sales reports into one dependable workspace.</p>
          <div className="marketing-hero-actions">
            <a className="marketing-cta" href="/signup">Start with the Free plan <ArrowRight size={17} /></a>
            <a className="marketing-secondary-link" href="#solutions"><span><ArrowDown size={16} /></span> See what Foodwell does</a>
          </div>
          <div className="marketing-proof"><ShieldCheck size={17} /><span>No trial countdown</span><i /> <span>Start free, upgrade when you grow</span></div>
        </div>
        <div className="marketing-dashboard-art" aria-label="Illustration of the Foodwell restaurant dashboard">
          <div className="marketing-art-window">
            <div className="marketing-art-top"><span className="marketing-art-logo"><BrandLogo /></span><span><b>Foodwell</b><small>Restaurant workspace</small></span><span className="marketing-art-online"><i /> Live</span></div>
            <div className="marketing-art-content">
              <div className="marketing-art-title"><span><small>BUSINESS OVERVIEW</small><b>Your day, at a glance</b></span><span className="marketing-art-date">This month</span></div>
              <div className="marketing-art-stats"><div><small>Sales</small><b>৳ 1,28,450</b><span>Across your branches</span></div><div><small>Orders</small><b>286</b><span>POS + online</span></div></div>
              <div className="marketing-art-chart"><div className="marketing-art-chart-head"><b>Sales performance</b><small>Monthly overview</small></div><div className="marketing-bars">{[31, 47, 39, 67, 55, 79, 62, 92, 72, 83, 61, 100].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div><div className="marketing-art-chart-foot"><span>Week 1</span><span>Week 2</span><span>Week 3</span><span>Week 4</span></div></div>
              <div className="marketing-art-order"><span><ClipboardList size={15} /> New order</span><b>Preparing <i /></b></div>
            </div>
          </div>
          <div className="marketing-float-card marketing-float-table"><span><QrCode size={16} /></span><b>Table QR ordering</b><small>At every branch</small></div>
          <div className="marketing-float-card marketing-float-branch"><span><Building2 size={16} /></span><b>Branch-ready</b><small>One connected business</small></div>
        </div>
        <div className="marketing-hero-foot">A clear view of your restaurant — from first order to daily close.</div>
      </section>

      <section className="marketing-audience" id="solutions">
        <div><span className="marketing-kicker">MADE FOR THE WAY YOU SERVE</span><h2>One platform. Every part of the restaurant.</h2><p>Give customers an easy way to order, and give your team the tools to keep service moving.</p></div>
        <div className="marketing-audience-cards">
          <article><span><Users size={18} /></span><small>FOR CUSTOMERS</small><h3>Order without the friction</h3><p>Browse a polished menu, choose pickup, delivery or a table, and follow order progress from a phone.</p></article>
          <article><span><ClipboardList size={18} /></span><small>FOR YOUR TEAM</small><h3>Keep every request moving</h3><p>Handle counter and online orders in one queue, with branch access and clear staff responsibilities.</p></article>
          <article><span><BarChart3 size={18} /></span><small>FOR OWNERS</small><h3>See the whole business</h3><p>Manage products, branches and subscriptions while tracking orders, sales and team activity.</p></article>
        </div>
      </section>

      <section className="marketing-feature-section" id="how-it-works">
        <div className="marketing-section-heading"><span className="marketing-kicker">ONE CONNECTED WORKFLOW</span><h2>From the menu to the numbers,<br />everything has a place.</h2><p>Foodwell is built to make daily restaurant work simpler—not add another disconnected tool.</p></div>
        <div className="marketing-benefits">
          {benefits.map(({ icon: Icon, title, copy }, index) => <article key={title}><span className="marketing-benefit-number">0{index + 1}</span><span className="marketing-benefit-icon"><Icon size={20} /></span><h3>{title}</h3><p>{copy}</p></article>)}
        </div>
        <div className="marketing-workflow"><span>MENU</span><ChevronRight /><span>ORDER</span><ChevronRight /><span>PREPARE</span><ChevronRight /><span>REPORT</span></div>
      </section>

      <section className="marketing-calculator" id="pricing">
        <div className="marketing-calculator-copy"><span className="marketing-kicker">STRAIGHTFORWARD SUBSCRIPTIONS</span><h2>Know what your plan costs against your sales.</h2><p>Choose your estimated monthly sales and a plan. The calculator shows the subscription as a share of sales—no hidden percentage on each order.</p><div className="marketing-no-commission"><Check size={16} /> Your subscription is a fixed fee, not a commission on each sale.</div></div>
        <div className="marketing-calculator-card">
          <label className="marketing-plan-field">Choose a monthly plan<select value={selectedPlanId} onChange={(event) => setSelectedPlanId(event.target.value)}>{plans.map((plan) => <option value={plan.id} key={plan.id}>{plan.name} · {Number(plan.monthly_price) === 0 ? 'Free' : `${money(plan.monthly_price)} / month`}</option>)}</select></label>
          <div className="marketing-sales-control">
            <div><span>Estimated daily sales</span><strong>{money(dailySales)}</strong></div>
            <input type="range" min="500" max="100000" step="500" value={dailySales} onChange={(event) => setDailySales(Number(event.target.value))} aria-label="Estimated daily sales" />
            <div className="marketing-range-labels"><span>{money(500)}</span><span>{money(100000)}</span></div>
            <div className="marketing-monthly-sales"><span>Estimated monthly sales · 30 days</span><strong>{money(monthlySales)}</strong></div>
          </div>
          <div className="marketing-cost-row"><span>Selected plan fee</span><b>{money(monthlyFee)} <small>/ month</small></b></div>
          <div className="marketing-cost-result"><div><span>Monthly plan · share of sales</span><strong>{monthlyPercent.toFixed(2)}%</strong></div><p>{money(monthlyFee)} subscription ÷ {money(monthlySales)} monthly sales</p></div>
          <div className="marketing-cost-result annual"><div><span>12 months · 2 Month Free</span><strong>{annualPercent.toFixed(2)}%</strong></div><p>{money(monthlyFee * 10)} total for a full year · two months free</p></div>
          <small className="marketing-calculator-disclaimer">Illustration only; your actual sales may vary. Monthly order quotas depend on the plan selected.</small>
        </div>
      </section>

      <section className="marketing-plan-strip">
        <div><span className="marketing-kicker">GROW AT YOUR PACE</span><h2>Start free. Upgrade when you need more.</h2><p>Choose the order capacity and tools that fit your business today. Every paid plan includes two free months on a 12-month subscription.</p></div>
        <div className="marketing-plan-cards">{plans.map((plan) => <article className={plan.id === selectedPlanId ? 'selected' : ''} key={plan.id}><div><strong>{plan.name}</strong>{plan.id === 'free' && <span>STARTER</span>}</div><b>{Number(plan.monthly_price) ? money(plan.monthly_price) : 'Free'}<small>{Number(plan.monthly_price) ? '/ month' : ' to get started'}</small></b><p><span>{plan.monthly_order_limit ? `${Number(plan.monthly_order_limit).toLocaleString(getLocale())} orders / month` : 'Unlimited monthly orders'}</span><span> · </span><span>{plan.max_products ? `${plan.max_products} menu items` : 'Unlimited menu items'}</span></p><a href="/signup">Choose plan <ArrowRight size={14} /></a></article>)}</div>
        {planError && <p className="marketing-plan-error" role="status">{planError}</p>}
      </section>

      <section className="marketing-final-cta"><div><span className="marketing-kicker">MAKE YOUR NEXT SHIFT SIMPLER</span><h2>Build a better way to run your restaurant.</h2><p>Set up your store, bring your team together and give customers a smoother way to order.</p></div><a className="marketing-cta" href="/signup">Create your free store <ArrowRight size={17} /></a></section>
      <footer className="marketing-footer"><a className="marketing-brand" href="/"><BrandLogo /><span>Foodwell</span></a><span>Restaurant operations, connected.</span><div><a href="/login">Owner sign in</a><a href="/staff">Staff sign in</a></div></footer>
    </main>
  )
}
