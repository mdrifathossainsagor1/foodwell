import { useEffect, useState } from 'react'
import { ArrowLeft, Mail, MessageCircle, PlayCircle } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'

const faq = {
  en: [
    ['How do I find stores near me?', 'Browse the stores on the FoodWell home page, filter by division or district, or allow location access to find stores near your current location. Each store page shows its address and menu.'],
    ['How do I open a store?', 'Choose Open a store, select a plan, complete the location and account details, then accept the terms. Paid-plan owners submit a payment request from the subscription page.'],
    ['When does a paid store become public?', 'The store becomes public after the platform administrator verifies the subscription payment.'],
    ['How do yearly subscriptions work?', 'A 12-month subscription is charged for 10 months. Two months are free; the platform extends service for the full 12 months after approval.'],
    ['How are store and food ratings calculated?', 'Customers can review store service and rate each purchased food item after an eligible order. The home page shows store averages, food averages and recent feedback.'],
    ['How do I place an order?', 'Open a store, add menu items, choose delivery, pickup or dine-in, and submit your order. Delivery orders need a complete address.'],
    ['Can I change menu categories?', 'Owners can save a category once and select it for future menu items.'],
    ['How do I contact FoodWell?', 'Use the WhatsApp or email buttons on the Contact Us page.'],
    ['Are subscription payments refundable?', 'No. FoodWell does not provide refunds for subscriptions or services. Read the Refund Policy before paying.'],
  ],
  bn: [
    ['কাছের স্টোর কীভাবে খুঁজব?', 'FoodWell হোমপেজে স্টোরগুলো দেখুন, বিভাগ বা জেলা দিয়ে ফিল্টার করুন, অথবা বর্তমান লোকেশনের কাছের স্টোর খুঁজতে লোকেশন পারমিশন দিন। প্রতিটি স্টোর পেজে ঠিকানা ও মেনু দেখা যাবে।'],
    ['স্টোর কীভাবে খুলব?', 'স্টোর খুলুন নির্বাচন করে প্ল্যান বাছাই করুন, লোকেশন ও অ্যাকাউন্টের তথ্য পূরণ করে শর্তে সম্মতি দিন। পেইড প্ল্যানের মালিকরা সাবস্ক্রিপশন পেজ থেকে পেমেন্ট জমা দেবেন।'],
    ['পেইড স্টোর কখন পাবলিক হবে?', 'প্ল্যাটফর্ম অ্যাডমিন সাবস্ক্রিপশন পেমেন্ট যাচাই করার পর স্টোর পাবলিক হবে।'],
    ['বার্ষিক সাবস্ক্রিপশন কীভাবে কাজ করে?', '১২ মাসের সাবস্ক্রিপশনে ১০ মাসের টাকা দিতে হয়। ২ মাস ফ্রি; অনুমোদনের পর পূর্ণ ১২ মাসের সেবা চালু হবে।'],
    ['স্টোর ও খাবারের রেটিং কীভাবে হয়?', 'যোগ্য অর্ডারের পর গ্রাহক স্টোরের সেবা রিভিউ এবং কেনা প্রতিটি খাবারে রেটিং দিতে পারেন। হোমপেজে গড় রেটিং, খাবারের রেটিং ও সাম্প্রতিক মতামত দেখা যায়।'],
    ['অর্ডার কীভাবে করব?', 'স্টোর খুলে মেনু থেকে খাবার যোগ করুন, ডেলিভারি, পিকআপ বা ডাইন-ইন বেছে নিয়ে অর্ডার দিন। ডেলিভারির জন্য সম্পূর্ণ ঠিকানা দিতে হবে।'],
    ['মেনুর ক্যাটাগরি কি বারবার লিখতে হবে?', 'না। মালিক একবার ক্যাটাগরি সংরক্ষণ করে পরের মেনু আইটেমে সেটি নির্বাচন করতে পারবেন।'],
    ['FoodWell-এর সঙ্গে যোগাযোগ করব কীভাবে?', 'Contact Us পেজের WhatsApp অথবা ইমেইল বাটন ব্যবহার করুন।'],
    ['সাবস্ক্রিপশনের টাকা কি ফেরত পাওয়া যাবে?', 'না। FoodWell সাবস্ক্রিপশন বা সেবার টাকা ফেরত দেয় না। পেমেন্টের আগে Refund Policy পড়ুন।'],
  ],
}

const policies = {
  terms: {
    en: ['Store owners must provide accurate account, business and address details.', 'Owners are responsible for menu items, prices, order fulfillment and customer service.', 'Paid features and public listing begin only after payment verification.', 'Owners must review the selected plan, payment number and amount before paying.', 'Customers must submit accurate order details and may review only eligible orders.', 'FoodWell may restrict access for misuse, fraud or violation of these terms.', 'All subscription and service payments are non-refundable. No refund is provided.'],
    bn: ['স্টোর মালিককে অ্যাকাউন্ট, ব্যবসা ও ঠিকানার সঠিক তথ্য দিতে হবে।', 'মেনু, মূল্য, অর্ডার পূরণ এবং গ্রাহকসেবার দায়িত্ব স্টোর মালিকের।', 'পেমেন্ট যাচাইয়ের পর পেইড সুবিধা ও পাবলিক স্টোর চালু হবে।', 'টাকা দেওয়ার আগে নির্বাচিত প্ল্যান, পেমেন্ট নম্বর ও পরিমাণ যাচাই করুন।', 'গ্রাহককে অর্ডারের সঠিক তথ্য দিতে হবে এবং কেবল যোগ্য অর্ডারেই রিভিউ দেওয়া যাবে।', 'অপব্যবহার, জালিয়াতি বা শর্ত ভঙ্গ হলে FoodWell অ্যাক্সেস সীমিত করতে পারে।', 'সাবস্ক্রিপশন ও সেবার কোনো পেমেন্ট ফেরতযোগ্য নয়। কোনো রিফান্ড দেওয়া হবে না।'],
  },
  privacy: {
    en: ['FoodWell stores account, business, menu, order and payment-verification data to operate the service.', 'A store address, division and district are used to help customers discover stores.', 'If you grant browser location permission and choose automatic address lookup, your coordinates are sent to OpenStreetMap Nominatim to identify the address. You may instead enter the location manually.', 'Customer names, phone numbers and delivery addresses are shared with the store only to process an order.', 'Never share account passwords, customer PINs or payment credentials.'],
    bn: ['সেবা চালাতে FoodWell অ্যাকাউন্ট, ব্যবসা, মেনু, অর্ডার ও পেমেন্ট যাচাইয়ের তথ্য সংরক্ষণ করে।', 'গ্রাহককে স্টোর খুঁজে পেতে সাহায্য করতে স্টোরের ঠিকানা, বিভাগ ও জেলা ব্যবহার করা হয়।', 'ব্রাউজারের লোকেশন পারমিশন দিয়ে স্বয়ংক্রিয় ঠিকানা খুঁজলে আপনার কোঅর্ডিনেট ঠিকানা শনাক্ত করার জন্য OpenStreetMap Nominatim-এ পাঠানো হয়। চাইলে নিজে লোকেশন লিখতে পারবেন।', 'অর্ডার পূরণ করতে গ্রাহকের নাম, ফোন ও ডেলিভারি ঠিকানা শুধু সংশ্লিষ্ট স্টোরের সঙ্গে শেয়ার করা হয়।', 'অ্যাকাউন্ট পাসওয়ার্ড, গ্রাহক PIN বা পেমেন্টের গোপন তথ্য কাউকে দেবেন না।'],
  },
  refund: {
    en: ['FoodWell has a no-refund policy.', 'Subscription, renewal and service payments are non-refundable after submission or verification.', 'Please confirm your plan, billing period, amount and receiving number before sending payment.', 'If you need help with a payment, contact FoodWell support; a support request does not create refund eligibility.'],
    bn: ['FoodWell-এর কোনো রিফান্ড পলিসি নেই—কোনো টাকা ফেরত দেওয়া হবে না।', 'সাবস্ক্রিপশন, নবায়ন ও সেবার পেমেন্ট জমা বা যাচাই হওয়ার পর ফেরতযোগ্য নয়।', 'টাকা পাঠানোর আগে প্ল্যান, সময়কাল, পরিমাণ ও গ্রহণকারী নম্বর নিশ্চিত করুন।', 'পেমেন্টে সহায়তা প্রয়োজন হলে FoodWell support-এ যোগাযোগ করুন; সহায়তা চাওয়া রিফান্ড পাওয়ার অধিকার তৈরি করে না।'],
  },
}

export function InfoPage({ type, request, language, onChangeLanguage }) {
  const isBn = language === 'bn'
  const text = isBn ? {
    contactTitle: 'যোগাযোগ করুন',
    contactIntro: 'FoodWell, স্টোর, প্ল্যান বা সহায়তা নিয়ে আমাদের সঙ্গে যোগাযোগ করুন।',
    faqTitle: 'প্রশ্নোত্তর',
    faqIntro: 'FoodWell ব্যবহার নিয়ে সাধারণ প্রশ্নের উত্তর।',
    tutorialTitle: 'টিউটোরিয়াল ও সহায়তা',
    tutorialIntro: 'FoodWell ব্যবহার শিখতে ভিডিও গাইড দেখুন।',
    termsTitle: 'শর্তাবলী',
    termsIntro: 'FoodWell স্টোর খোলা বা ব্যবহারের আগে শর্তগুলো পড়ুন।',
    privacyTitle: 'গোপনীয়তা নীতি',
    privacyIntro: 'FoodWell কীভাবে অ্যাকাউন্ট, স্টোর ও অর্ডারের তথ্য ব্যবহার করে।',
    refundTitle: 'রিফান্ড পলিসি',
    refundIntro: 'FoodWell-এর কোনো রিফান্ড নেই। পেমেন্টের আগে এই নীতি পড়ুন।',
    back: 'FoodWell-এ ফিরে যান',
    whatsapp: 'WhatsApp-এ যোগাযোগ',
    email: 'ইমেইল করুন',
    loading: 'টিউটোরিয়াল লোড হচ্ছে…',
    empty: 'এখনও কোনো টিউটোরিয়াল প্রকাশ করা হয়নি।',
    loadError: 'টিউটোরিয়াল লোড করা যায়নি।',
    video: 'ভিডিও দেখুন',
  } : {
    contactTitle: 'Contact Us',
    contactIntro: 'Get in touch with us about FoodWell, stores, plans or support.',
    faqTitle: 'Frequently Asked Questions',
    faqIntro: 'Answers to common questions about using FoodWell.',
    tutorialTitle: 'Tutorial & Help',
    tutorialIntro: 'Watch video guides to learn how to use FoodWell.',
    termsTitle: 'Terms and Conditions',
    termsIntro: 'Review these terms before opening or using a FoodWell store.',
    privacyTitle: 'Privacy Policy',
    privacyIntro: 'How FoodWell handles account, store and order information.',
    refundTitle: 'Refund Policy',
    refundIntro: 'FoodWell has no refunds. Review this policy before payment.',
    back: 'Back to FoodWell',
    whatsapp: 'Chat on WhatsApp',
    email: 'Send an email',
    loading: 'Loading tutorials…',
    empty: 'No tutorials have been published yet.',
    loadError: 'Could not load tutorials.',
    video: 'Watch video',
  }
  const labels = {
    contact: [text.contactTitle, text.contactIntro],
    faq: [text.faqTitle, text.faqIntro],
    tutorial: [text.tutorialTitle, text.tutorialIntro],
    terms: [text.termsTitle, text.termsIntro],
    privacy: [text.privacyTitle, text.privacyIntro],
    refund: [text.refundTitle, text.refundIntro],
  }[type]
  const [tutorials, setTutorials] = useState([])
  const [tutorialLoading, setTutorialLoading] = useState(type === 'tutorial')
  const [tutorialError, setTutorialError] = useState('')

  useEffect(() => {
    if (type !== 'tutorial' || !request) return undefined
    let active = true
    request('/api/public/tutorials')
      .then(({ tutorials: entries }) => { if (active) setTutorials(entries || []) })
      .catch(() => { if (active) setTutorialError(text.loadError) })
      .finally(() => { if (active) setTutorialLoading(false) })
    return () => { active = false }
  }, [type, request, text.loadError])

  return (
    <main className="info-page">
      <style>{`
        .info-page{min-height:100vh;background:#f7f4ed;color:#112019;font-family:ui-sans-serif,system-ui,"Noto Sans Bengali",sans-serif}
        .info-page *{box-sizing:border-box}.info-nav{min-height:72px;background:#0a1712;color:#fff}        .info-nav-inner{width:min(1160px,calc(100% - 32px));min-height:72px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:12px}.info-brand{display:flex;align-items:center;gap:9px;color:inherit;text-decoration:none;font-family:Georgia,serif;font-size:1.3rem;font-weight:700}.info-brand img{width:34px;height:34px;flex:0 0 34px;border-radius:8px;object-fit:cover}.info-back{display:flex;align-items:center;gap:7px;color:#e4bd75;text-decoration:none;font-size:.86rem}.info-content{width:min(860px,calc(100% - 32px));margin:48px auto 64px;padding:clamp(22px,6vw,52px);border:1px solid #e3ded2;border-radius:24px;background:#fff;box-shadow:0 20px 55px rgba(17,32,25,.07)}.info-eyebrow{color:#85601f;font-size:.72rem;font-weight:800;letter-spacing:.15em}.info-content h1{margin:10px 0 12px;font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(2rem,6vw,3.4rem);line-height:1.1}.info-intro{color:#647069;font-size:1.02rem;line-height:1.65}.info-contact{display:grid;gap:12px;margin-top:30px}.info-contact a{display:flex;align-items:center;gap:12px;padding:17px;border:1px solid #dcd6c8;border-radius:16px;color:#112019;text-decoration:none}.info-contact a:hover{border-color:#c49c50;background:#fcfaf5}.info-contact small{display:block;color:#647069;margin-top:3px}.info-faq,.info-policy,.info-tutorials{display:grid;gap:12px;margin-top:28px}.info-faq details,.info-policy li,.info-tutorial{border:1px solid #dfdacd;border-radius:14px;padding:16px 18px}.info-faq summary{cursor:pointer;font-weight:800}.info-faq p,.info-tutorial p{margin:8px 0 0;color:#647069;line-height:1.6}.info-policy{padding-left:22px;color:#536058;line-height:1.7}.info-policy li{padding-left:14px}.info-tutorial{overflow:hidden}.info-tutorial h2{margin:12px 0 0;font-size:1.05rem}.info-video{position:relative;overflow:hidden;width:100%;margin-top:14px;border-radius:12px;background:#101813;aspect-ratio:16/9}.info-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.info-error{color:#a12d22}.info-empty{padding:30px;text-align:center;border:1px dashed #d7d1c2;border-radius:14px;color:#647069}
        @media(max-width:600px){.info-nav-inner{width:calc(100% - 24px);min-height:66px;flex-wrap:wrap;gap:6px;padding-block:8px}.info-nav-inner>div{flex:1 1 100%;justify-content:space-between}.info-brand{font-size:1.08rem}.info-back{font-size:.76rem}.info-content{width:calc(100% - 24px);margin:24px auto 36px;border-radius:18px}.info-content h1{font-size:2rem}.info-contact a{padding:14px}.info-faq details,.info-policy li,.info-tutorial{padding:14px}}
      `}</style>
      <header className="info-nav">
        <div className="info-nav-inner">
          <a className="info-brand" href="/"><BrandLogo /><span>FoodWell</span></a>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
            <a className="info-back" href="/"><ArrowLeft size={16} />{text.back}</a>
          </div>
        </div>
      </header>
      <section className="info-content">
        <span className="info-eyebrow">FOODWELL</span>
        <h1>{labels[0]}</h1>
        <p className="info-intro">{labels[1]}</p>
        {type === 'contact' && <div className="info-contact">
          <a href="https://wa.me/8801642695161" target="_blank" rel="noreferrer"><MessageCircle color="#1f9d55" /><span><strong>{text.whatsapp}</strong><small>01642695161</small></span></a>
          <a href="mailto:r18productionbusiness@gmail.com"><Mail color="#85601f" /><span><strong>{text.email}</strong><small>r18productionbusiness@gmail.com</small></span></a>
        </div>}
        {type === 'faq' && <div className="info-faq">{faq[language === 'bn' ? 'bn' : 'en'].map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>}
        {type === 'tutorial' && <div className="info-tutorials">
          {tutorialLoading && <div className="info-empty">{text.loading}</div>}
          {tutorialError && <p className="info-error" role="alert">{tutorialError}</p>}
          {!tutorialLoading && !tutorialError && tutorials.map((tutorial) => {
            const videoId = new URL(tutorial.video_url).searchParams.get('v')
            return <article className="info-tutorial" key={tutorial.id}>
              <PlayCircle color="#85601f" size={22} />
              <h2>{tutorial.title}</h2>
              {tutorial.description && <p>{tutorial.description}</p>}
              {videoId && <div className="info-video"><iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`} title={tutorial.title} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>}
            </article>
          })}
          {!tutorialLoading && !tutorialError && !tutorials.length && <div className="info-empty">{text.empty}</div>}
        </div>}
        {['terms', 'privacy', 'refund'].includes(type) && <ol className="info-policy">{policies[type][language === 'bn' ? 'bn' : 'en'].map((item) => <li key={item}>{item}</li>)}</ol>}
      </section>
    </main>
  )
}
