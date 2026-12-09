import InfoPageLayout from './InfoPageLayout'

const terms = {
  en: [
    'Store owners must provide accurate account, business and address details.',
    'Owners are responsible for menu items, prices, order fulfillment and customer service.',
    'Paid features and public listing begin only after payment verification.',
    'Owners must review the selected plan, payment number and amount before paying.',
    'Customers must submit accurate order details and may review only eligible orders.',
    'FoodWell may restrict access for misuse, fraud or violation of these terms.',
    'All subscription and service payments are non-refundable. No refund is provided.',
  ],
  bn: [
    'স্টোর মালিককে অ্যাকাউন্ট, ব্যবসা ও ঠিকানার সঠিক তথ্য দিতে হবে।',
    'মেনু, মূল্য, অর্ডার পূরণ এবং গ্রাহকসেবার দায়িত্ব স্টোর মালিকের।',
    'পেমেন্ট যাচাইয়ের পর পেইড সুবিধা ও পাবলিক স্টোর চালু হবে।',
    'টাকা দেওয়ার আগে নির্বাচিত প্ল্যান, পেমেন্ট নম্বর ও পরিমাণ যাচাই করুন।',
    'গ্রাহককে অর্ডারের সঠিক তথ্য দিতে হবে এবং কেবল যোগ্য অর্ডারেই রিভিউ দেওয়া যাবে।',
    'অপব্যবহার, জালিয়াতি বা শর্ত ভঙ্গ হলে FoodWell অ্যাক্সেস সীমিত করতে পারে।',
    'সাবস্ক্রিপশন ও সেবার কোনো পেমেন্ট ফেরতযোগ্য নয়। কোনো রিফান্ড দেওয়া হবে না।',
  ],
}

export default function TermsPage({ language, onChangeLanguage }) {
  const isBn = language === 'bn'

  return (
    <InfoPageLayout
      title={isBn ? 'শর্তাবলী' : 'Terms and Conditions'}
      intro={isBn ? 'FoodWell স্টোর খোলা বা ব্যবহারের আগে শর্তগুলো পড়ুন।' : 'Review these terms before opening or using a FoodWell store.'}
      language={language}
      onChangeLanguage={onChangeLanguage}
    >
      <ol className="info-policy">{terms[isBn ? 'bn' : 'en'].map((item) => <li key={item}>{item}</li>)}</ol>
    </InfoPageLayout>
  )
}
