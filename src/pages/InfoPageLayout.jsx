import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'

const styles = `
  .info-page{min-height:100vh;background:#f7f4ed;color:#112019;font-family:ui-sans-serif,system-ui,"Noto Sans Bengali",sans-serif}
  .info-page *{box-sizing:border-box}.info-nav{min-height:72px;background:#0a1712;color:#fff}.info-nav-inner{width:min(1160px,calc(100% - 32px));min-height:72px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:12px}.info-brand{display:flex;align-items:center;gap:9px;color:inherit;text-decoration:none;font-family:Georgia,serif;font-size:1.3rem;font-weight:700}.info-brand img{width:34px;height:34px;flex:0 0 34px;border-radius:8px;object-fit:cover}.info-back{display:flex;align-items:center;gap:7px;color:#e4bd75;text-decoration:none;font-size:.86rem}.info-content{width:min(860px,calc(100% - 32px));margin:48px auto 64px;padding:clamp(22px,6vw,52px);border:1px solid #e3ded2;border-radius:24px;background:#fff;box-shadow:0 20px 55px rgba(17,32,25,.07)}.info-eyebrow{color:#85601f;font-size:.72rem;font-weight:800;letter-spacing:.15em}.info-content h1{margin:10px 0 12px;font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(2rem,6vw,3.4rem);line-height:1.1}.info-intro{color:#647069;font-size:1.02rem;line-height:1.65}.info-contact{display:grid;gap:12px;margin-top:30px}.info-contact a{display:flex;align-items:center;gap:12px;padding:17px;border:1px solid #dcd6c8;border-radius:16px;color:#112019;text-decoration:none}.info-contact a:hover{border-color:#c49c50;background:#fcfaf5}.info-contact small{display:block;color:#647069;margin-top:3px}.info-faq,.info-policy,.info-tutorials{display:grid;gap:12px;margin-top:28px}.info-faq details,.info-policy li,.info-tutorial{border:1px solid #dfdacd;border-radius:14px;padding:16px 18px}.info-faq summary{cursor:pointer;font-weight:800}.info-faq p,.info-tutorial p{margin:8px 0 0;color:#647069;line-height:1.6}.info-policy{padding-left:22px;color:#536058;line-height:1.7}.info-policy li{padding-left:14px}.info-tutorial{overflow:hidden}.info-tutorial h2{margin:12px 0 0;font-size:1.05rem}.info-video{position:relative;overflow:hidden;width:100%;margin-top:14px;border-radius:12px;background:#101813;aspect-ratio:16/9}.info-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.info-error{color:#a12d22}.info-empty{padding:30px;text-align:center;border:1px dashed #d7d1c2;border-radius:14px;color:#647069}
  @media(max-width:600px){.info-nav-inner{width:calc(100% - 24px);min-height:60px;flex-wrap:nowrap;gap:8px;padding-block:6px}.info-nav-inner>div{flex:none;gap:8px!important}.info-nav .language-control button{min-height:44px}.info-brand{font-size:1rem}.info-brand img{width:30px;height:30px}.info-back{width:44px;height:44px;justify-content:center;border:1px solid rgba(228,189,117,.35);border-radius:50%;font-size:0}.info-back svg{flex:none}.info-content{width:calc(100% - 24px);margin:30px auto 44px;border-radius:18px}.info-content h1{font-size:2rem}.info-contact a{padding:16px}.info-faq details,.info-policy li,.info-tutorial{padding:16px}}
`

export default function InfoPageLayout({ title, intro, language, onChangeLanguage, children }) {
  const backLabel = language === 'bn' ? 'FoodWell-এ ফিরে যান' : 'Back to FoodWell'

  return (
    <main className="info-page">
      <style>{styles}</style>
      <header className="info-nav">
        <div className="info-nav-inner">
          <Link className="info-brand" to="/"><BrandLogo /><span>FoodWell</span></Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
            <Link className="info-back" to="/" aria-label={backLabel} title={backLabel}><ArrowLeft size={16} />{backLabel}</Link>
          </div>
        </div>
      </header>
      <section className="info-content">
        <span className="info-eyebrow">FOODWELL</span>
        <h1>{title}</h1>
        <p className="info-intro">{intro}</p>
        {children}
      </section>
    </main>
  )
}
