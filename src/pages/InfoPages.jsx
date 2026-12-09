import { ArrowLeft, Mail, MessageCircle, PlayCircle } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'

const faqItems = [
  ['How do I find stores near me?', 'Select your division, district and area on the Foodwell home page. Your matching stores, ratings and reviews will appear below.'],
  ['How do I open a store?', 'Choose Open a store, select a plan, complete registration and submit required payment details for paid plans.'],
  ['How are ratings calculated?', 'Customers rate store service and individual food items after an order. Foodwell shows the overall average and review count.'],
  ['How do I place an order?', 'Open a store, choose menu items, select pickup, delivery or dine-in, and submit the order request.'],
]

export function InfoPage({ type }) {
  const content = {
    contact: { title: 'Contact Us', intro: 'We are ready to help you with stores, plans and support.', links: true },
    faq: { title: 'Frequently Asked Questions', intro: 'Quick answers to the most common Foodwell questions.' },
    tutorial: { title: 'Tutorial & Help', intro: 'Watch guides and learn how to use Foodwell.' },
    terms: { title: 'Terms and Conditions', intro: 'Please review these terms before creating or using a Foodwell store.' },
    privacy: { title: 'Privacy Policy', intro: 'How Foodwell handles account, store and order information.' },
    refund: { title: 'Refund Policy', intro: 'Foodwell does not offer refunds for subscription payments or store services.' },
  }[type]

  return (
    <main style={{ minHeight: '100vh', background: '#f7f4ed', color: '#112019', fontFamily: 'ui-sans-serif,system-ui,"Noto Sans Bengali",sans-serif' }}>
      <header style={{ background: '#0a1712', color: '#fff', height: 76 }}>
        <div style={{ width: 'min(1160px,calc(100% - 32px))', height: '100%', margin: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <a href="/" style={{ display: 'flex', alignItems: 'center', gap: 9, color: '#fff', textDecoration: 'none', fontWeight: 700 }}><BrandLogo style={{ width: 34 }} /> <span style={{ fontFamily: 'Georgia,serif', fontSize: '1.3rem' }}>Foodwell</span></a>
          <a href="/" style={{ color: '#e4bd75', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 7 }}><ArrowLeft size={16} /> Back to Foodwell</a>
        </div>
      </header>
      <section style={{ width: 'min(860px,calc(100% - 32px))', margin: '64px auto', background: '#fff', border: '1px solid #e3ded2', borderRadius: 24, padding: 'clamp(24px,6vw,56px)' }}>
        <span style={{ color: '#85601f', fontSize: '.72rem', fontWeight: 800, letterSpacing: '.15em' }}>FOODWELL</span>
        <h1 style={{ fontFamily: 'Georgia,"Noto Serif Bengali",serif', fontSize: 'clamp(2rem,6vw,3.5rem)', margin: '10px 0 12px' }}>{content.title}</h1>
        <p style={{ color: '#647069', fontSize: '1.05rem' }}>{content.intro}</p>
        {type === 'contact' && (
          <div style={{ display: 'grid', gap: 14, marginTop: 32 }}>
            <a href="https://wa.me/8801642695161" target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#112019', textDecoration: 'none', border: '1px solid #dcd6c8', borderRadius: 16, padding: 18 }}>
              <MessageCircle color="#1f9d55" /><span><strong>WhatsApp</strong><small style={{ display: 'block', color: '#647069' }}>01642695161</small></span>
            </a>
            <a href="mailto:r18productionbusiness@gmail.com" style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#112019', textDecoration: 'none', border: '1px solid #dcd6c8', borderRadius: 16, padding: 18 }}>
              <Mail color="#85601f" /><span><strong>Email</strong><small style={{ display: 'block', color: '#647069' }}>r18productionbusiness@gmail.com</small></span>
            </a>
          </div>
        )}
        {type === 'faq' && <div style={{ display: 'grid', gap: 12, marginTop: 32 }}>{faqItems.map(([question, answer]) => <details key={question} style={{ border: '1px solid #dfdacd', borderRadius: 14, padding: 18 }}><summary style={{ cursor: 'pointer', fontWeight: 800 }}>{question}</summary><p style={{ color: '#647069', marginBottom: 0 }}>{answer}</p></details>)}</div>}
        {type === 'tutorial' && <div style={{ display: 'grid', gap: 12, marginTop: 32 }}><div style={{ border: '1px solid #dfdacd', borderRadius: 16, padding: 20, display: 'flex', gap: 12, alignItems: 'center' }}><PlayCircle color="#85601f" /><div><strong>Getting started with Foodwell</strong><p style={{ color: '#647069', margin: '4px 0 0' }}>Tutorial videos will be published here by the platform administrator.</p></div></div></div>}
        {type === 'terms' && <PolicyText items={['Store owners must provide accurate business and location information.', 'Paid plans require payment verification by the platform administrator.', 'Store owners are responsible for menu prices, orders and customer service.', 'Foodwell may suspend accounts that violate platform rules.', 'Customers must use truthful order and review information.', 'No refund is provided for subscription or service payments.']} />}
        {type === 'privacy' && <PolicyText items={['We collect account, store, location, order and payment information needed to operate Foodwell.', 'Store and customer data is used for ordering, reporting and support.', 'Payment details are reviewed only for subscription verification and store payment confirmation.', 'Do not share passwords or PIN numbers.', 'Account information may be removed by platform administrators when required.']} />}
        {type === 'refund' && <PolicyText items={['Foodwell has no refund policy.', 'No subscription or service payment is refundable.', 'Refund eligibility is not offered after payment submission or verification.', 'Store owners must confirm the selected plan and payment instructions before submission.']} />}
      </section>
    </main>
  )
}

function PolicyText({ items }) {
  return <ol style={{ marginTop: 32, display: 'grid', gap: 12, color: '#647069', lineHeight: 1.7 }}>{items.map((item) => <li key={item}>{item}</li>)}</ol>
}
