import { Mail, MessageCircle } from 'lucide-react'
import InfoPageLayout from './InfoPageLayout'

export default function ContactPage({ language, onChangeLanguage }) {
  const text = language === 'bn'
    ? {
        title: 'যোগাযোগ করুন',
        intro: 'FoodWell, স্টোর, প্ল্যান বা সহায়তা নিয়ে আমাদের সঙ্গে যোগাযোগ করুন।',
        whatsapp: 'WhatsApp-এ যোগাযোগ',
        email: 'ইমেইল করুন',
      }
    : {
        title: 'Contact Us',
        intro: 'Get in touch with us about FoodWell, stores, plans or support.',
        whatsapp: 'Chat on WhatsApp',
        email: 'Send an email',
      }

  return (
    <InfoPageLayout title={text.title} intro={text.intro} language={language} onChangeLanguage={onChangeLanguage}>
      <div className="info-contact">
        <a href="https://wa.me/8801642695161" target="_blank" rel="noreferrer"><MessageCircle color="#1f9d55" /><span><strong>{text.whatsapp}</strong><small>01642695161</small></span></a>
        <a href="mailto:r18productionbusiness@gmail.com"><Mail color="#85601f" /><span><strong>{text.email}</strong><small>r18productionbusiness@gmail.com</small></span></a>
      </div>
    </InfoPageLayout>
  )
}
