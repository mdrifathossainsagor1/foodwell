import InfoPageLayout from './InfoPageLayout'

const privacy = {
  en: [
    'FoodWell stores account, business, menu, order and payment-verification data to operate the service.',
    'A store address, division and district are used to help customers discover stores.',
    'If you grant browser location permission and choose automatic address lookup, your coordinates are sent to OpenStreetMap Nominatim to identify the address. You may instead enter the location manually.',
    'Customer names, phone numbers and delivery addresses are shared with the store only to process an order.',
    'Restaurant owner, customer and staff accounts sign in with Google. Keep your Google account credentials and payment details private. Platform administrators use a separate password.',
  ],
  bn: [
    'সেবা চালাতে FoodWell অ্যাকাউন্ট, ব্যবসা, মেনু, অর্ডার ও পেমেন্ট যাচাইয়ের তথ্য সংরক্ষণ করে।',
    'গ্রাহককে স্টোর খুঁজে পেতে সাহায্য করতে স্টোরের ঠিকানা, বিভাগ ও জেলা ব্যবহার করা হয়।',
    'ব্রাউজারের লোকেশন পারমিশন দিয়ে স্বয়ংক্রিয় ঠিকানা খুঁজলে আপনার কোঅর্ডিনেট ঠিকানা শনাক্ত করার জন্য OpenStreetMap Nominatim-এ পাঠানো হয়। চাইলে নিজে লোকেশন লিখতে পারবেন।',
    'অর্ডার পূরণ করতে গ্রাহকের নাম, ফোন ও ডেলিভারি ঠিকানা শুধু সংশ্লিষ্ট স্টোরের সঙ্গে শেয়ার করা হয়।',
    'রেস্টুরেন্ট মালিক, গ্রাহক ও কর্মীরা Google দিয়ে সাইন ইন করেন। Google অ্যাকাউন্টের তথ্য ও পেমেন্টের গোপন তথ্য ব্যক্তিগত রাখুন। প্ল্যাটফর্ম অ্যাডমিনের জন্য আলাদা পাসওয়ার্ড ব্যবহৃত হয়।',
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
