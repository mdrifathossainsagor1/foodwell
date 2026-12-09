import InfoPageLayout from './InfoPageLayout'

const refund = {
  en: [
    'FoodWell has a no-refund policy.',
    'Subscription, renewal and service payments are non-refundable after submission or verification.',
    'Please confirm your plan, billing period, amount and receiving number before sending payment.',
    'If you need help with a payment, contact FoodWell support; a support request does not create refund eligibility.',
  ],
  bn: [
    'FoodWell-এর কোনো রিফান্ড পলিসি নেই—কোনো টাকা ফেরত দেওয়া হবে না।',
    'সাবস্ক্রিপশন, নবায়ন ও সেবার পেমেন্ট জমা বা যাচাই হওয়ার পর ফেরতযোগ্য নয়।',
    'টাকা পাঠানোর আগে প্ল্যান, সময়কাল, পরিমাণ ও গ্রহণকারী নম্বর নিশ্চিত করুন।',
    'পেমেন্টে সহায়তা প্রয়োজন হলে FoodWell support-এ যোগাযোগ করুন; সহায়তা চাওয়া রিফান্ড পাওয়ার অধিকার তৈরি করে না।',
  ],
}

export default function RefundPage({ language, onChangeLanguage }) {
  const isBn = language === 'bn'

  return (
    <InfoPageLayout
      title={isBn ? 'রিফান্ড পলিসি' : 'Refund Policy'}
      intro={isBn ? 'FoodWell-এর কোনো রিফান্ড নেই। পেমেন্টের আগে এই নীতি পড়ুন।' : 'FoodWell has no refunds. Review this policy before payment.'}
      language={language}
      onChangeLanguage={onChangeLanguage}
    >
      <ol className="info-policy">{refund[isBn ? 'bn' : 'en'].map((item) => <li key={item}>{item}</li>)}</ol>
    </InfoPageLayout>
  )
}
