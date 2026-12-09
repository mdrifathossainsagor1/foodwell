import { useEffect } from 'react'
import InfoPageLayout from './InfoPageLayout'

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

export default function FaqPage({ language, onChangeLanguage }) {
  const isBn = language === 'bn'

  useEffect(() => {
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq[isBn ? 'bn' : 'en'].map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    }
    let node = document.head.querySelector('#foodwell-faq-schema')
    if (!node) {
      node = document.createElement('script')
      node.id = 'foodwell-faq-schema'
      node.type = 'application/ld+json'
      document.head.append(node)
    }
    node.textContent = JSON.stringify(schema).replace(/</g, '\\u003c')
    return () => node.remove()
  }, [isBn])

  return (
    <InfoPageLayout
      title={isBn ? 'প্রশ্নোত্তর' : 'Frequently Asked Questions'}
      intro={isBn ? 'FoodWell ব্যবহার নিয়ে সাধারণ প্রশ্নের উত্তর।' : 'Answers to common questions about using FoodWell.'}
      language={language}
      onChangeLanguage={onChangeLanguage}
    >
      <div className="info-faq">
        {faq[isBn ? 'bn' : 'en'].map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      </div>
    </InfoPageLayout>
  )
}
