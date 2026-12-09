import InfoPageLayout from './InfoPageLayout'

const privacy = {
  en: [
    'FoodWell stores account, business, menu, order and payment-verification data to operate the service.',
    'A store address, division and district are used to help customers discover stores.',
    'If you grant browser location permission and choose automatic address lookup, your coordinates are sent to OpenStreetMap Nominatim to identify the address. You may instead enter the location manually.',
    'Customer names, phone numbers and delivery addresses are shared with the store only to process an order.',
    'Never share account passwords, customer PINs or payment credentials.',
  ],
  bn: [
    'সেবা চালাতে FoodWell অ্যাকাউন্ট, ব্যবসা, মেনু, অর্ডার ও পেমেন্ট যাচাইয়ের তথ্য সংরক্ষণ করে।',
    'গ্রাহককে স্টোর খুঁজে পেতে সাহায্য করতে স্টোরের ঠিকানা, বিভাগ ও জেলা ব্যবহার করা হয়।',
    'ব্রাউজারের লোকেশন পারমিশন দিয়ে স্বয়ংক্রিয় ঠিকানা খুঁজলে আপনার কোঅর্ডিনেট ঠিকানা শনাক্ত করার জন্য OpenStreetMap Nominatim-এ পাঠানো হয়। চাইলে নিজে লোকেশন লিখতে পারবেন।',
    'অর্ডার পূরণ করতে গ্রাহকের নাম, ফোন ও ডেলিভারি ঠিকানা শুধু সংশ্লিষ্ট স্টোরের সঙ্গে শেয়ার করা হয়।',
    'অ্যাকাউন্ট পাসওয়ার্ড, গ্রাহক PIN বা পেমেন্টের গোপন তথ্য কাউকে দেবেন না।',
  ],
}

export default function PrivacyPage({ language, onChangeLanguage }) {
  const isBn = language === 'bn'

  return (
    <InfoPageLayout
      title={isBn ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
      intro={isBn ? 'FoodWell কীভাবে অ্যাকাউন্ট, স্টোর ও অর্ডারের তথ্য ব্যবহার করে।' : 'How FoodWell handles account, store and order information.'}
      language={language}
      onChangeLanguage={onChangeLanguage}
    >
      <ol className="info-policy">{privacy[isBn ? 'bn' : 'en'].map((item) => <li key={item}>{item}</li>)}</ol>
    </InfoPageLayout>
  )
}
