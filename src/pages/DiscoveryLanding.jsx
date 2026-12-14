import { memo, useEffect, useState } from 'react'
import { Link, useLocation as useRouterLocation } from 'react-router-dom'
import { ArrowRight, LogIn, LogOut, MapPin, Navigation, Search, Star, Store, UserPlus, UserRound } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import { districtsByDivision, divisions, reverseGeocodeBangladesh } from '../locationData'

/* Static CSS: defined once outside the component, mobile-first, no external fonts or requests. */
const CSS = `
.dp{--ink:#0b1a14;--deep:#08211a;--forest:#0f3a2b;--gold:#c9a24f;--gold2:#e6cf94;--paper:#f5f4ee;--muted:#5f6d66;--line:#e2e4da;
  --serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
  --sans:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
  min-height:100vh;background:var(--paper);color:var(--ink);font-family:var(--sans);-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
.dp *{box-sizing:border-box}
.dp a:focus-visible,.dp button:focus-visible,.dp select:focus-visible,.dp input:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.dp-wrap{width:calc(100% - 28px);max-width:1180px;margin:0 auto}

.dp-top{background:radial-gradient(520px 300px at 100% 0,rgba(201,162,79,.26),transparent 70%),linear-gradient(165deg,#06180f,#0f3a2b 60%,#08211a);color:#fff}
.dp-nav{position:sticky;top:0;z-index:20;background:var(--deep);border-bottom:1px solid rgba(255,255,255,.06)}
.dp-nav-in{height:64px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.dp-brand{display:flex;align-items:center;gap:8px;color:inherit;text-decoration:none;font:600 1.2rem var(--serif);letter-spacing:.01em}
.dp-brand img{width:30px;height:30px;border-radius:9px;object-fit:cover}
.dp-actions{display:flex;align-items:center;gap:6px}
.dp-icon-btn{width:40px;height:40px;display:inline-flex;flex:none;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.22);border-radius:50%;background:transparent;color:#fff;text-decoration:none;cursor:pointer}
.dp-icon-btn.gold{border-color:var(--gold);background:var(--gold);color:#1e1606}
.dp-icon-btn:active{transform:scale(.96)}

.dp-hero{padding:58px 0 0;animation:dpEnter .45s ease-out both}
@keyframes dpEnter{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
.dp-hero-eyebrow{display:inline-flex;align-items:center;gap:9px;margin-bottom:12px;color:var(--gold2);font-size:.72rem;font-weight:750;letter-spacing:.13em;text-transform:uppercase}
.dp-hero-eyebrow i{width:7px;height:7px;border-radius:50%;background:var(--gold);box-shadow:0 0 0 4px rgba(201,162,79,.16)}
.dp-hero h1{margin:0 0 14px;font:500 clamp(2.15rem,9.5vw,4.8rem)/1.05 var(--serif);letter-spacing:-.02em;max-width:14ch;text-wrap:balance}
.dp-hero p{margin:0;max-width:34rem;color:rgba(255,255,255,.74);font-size:1.02rem;line-height:1.7}

.dp-panel{position:relative;z-index:2;margin:28px 0 -44px;padding:10px;border-radius:22px;background:#fff;box-shadow:0 0 0 1px rgba(201,162,79,.35),0 24px 48px -22px rgba(0,0,0,.55);animation:dpEnter .5s .06s ease-out both}
.dp-search{display:grid;grid-template-columns:1fr;gap:8px}
.dp-field{display:grid;gap:2px;padding:9px 14px 2px;border-radius:14px;background:#f6f6f1;border:1px solid var(--line);color:var(--muted);font-size:.72rem;font-weight:600}
.dp-field:focus-within{border-color:var(--gold);background:#fff}
.dp-field select{width:100%;height:36px;border:0;background:transparent;color:var(--ink);font:600 1rem var(--sans);padding:0;outline:0;cursor:pointer}
.dp-field select:disabled{opacity:.5}
.dp-go-btn{min-height:52px;border:0;border-radius:14px;background:linear-gradient(135deg,#0f3a2b,#176048);color:#fff;font:700 .95rem var(--sans);display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}
.dp-go-btn:active{transform:scale(.98)}
.dp-loc{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:10px 6px 4px}
.dp-loc button{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--forest);font:600 .82rem var(--sans);cursor:pointer}
.dp-loc small{color:var(--muted);font-size:.74rem;line-height:1.45}

.dp-results{padding:84px 0 88px}
.dp-heading{display:flex;flex-direction:column;gap:6px;margin-bottom:26px}
.dp-heading h2{margin:0;font:500 clamp(1.7rem,6vw,2.7rem)/1.15 var(--serif);letter-spacing:-.015em}
.dp-heading small{color:var(--muted);font-size:.86rem}
.dp-error{padding:12px 14px;border-radius:12px;background:#fff1ee;color:#a12d22;font-size:.9rem;margin:0 0 18px}
.dp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}

.dp-card{display:flex;flex-direction:column;color:inherit;text-decoration:none;background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 0 0 1px var(--line);content-visibility:auto;contain-intrinsic-size:auto 380px;animation:dpEnter .35s ease-out both}
.dp-card:nth-child(2){animation-delay:.04s}.dp-card:nth-child(3){animation-delay:.08s}
.dp-media{position:relative;aspect-ratio:16/10;overflow:hidden;background:linear-gradient(135deg,#dde5da,#c3d2c6);display:grid;place-items:center;color:#5a7667}
.dp-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.dp-media::after{content:"";position:absolute;inset:auto 0 0;height:40%;background:linear-gradient(to top,rgba(6,24,15,.5),transparent);pointer-events:none}
.dp-badge{position:absolute;z-index:2;top:12px;right:12px;display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;background:#fff;color:#6e5014;font-size:.8rem;font-weight:700;box-shadow:0 4px 12px -4px rgba(0,0,0,.35)}
.dp-body{display:flex;flex-direction:column;flex:1;padding:18px 18px 16px}
.dp-body h3{margin:0;font:600 1.22rem/1.25 var(--serif);letter-spacing:-.01em}
.dp-addr{display:flex;gap:7px;margin-top:8px;color:var(--muted);font-size:.86rem;line-height:1.5}
.dp-addr svg{flex:none;margin-top:3px;color:var(--gold)}
.dp-foods{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
.dp-foods span{padding:6px 10px;border-radius:999px;background:#f3efe1;color:#5e4818;font-size:.76rem;font-weight:600}
.dp-review{margin-top:14px;padding:12px 14px;border-radius:12px;background:#f5f6f0;border-left:3px solid var(--gold);color:#4a5a52;font-size:.84rem;line-height:1.55}
.dp-review strong{display:block;margin-bottom:3px;color:var(--forest);font-size:.8rem}
.dp-foot{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:16px}
.dp-foot span:first-child{color:var(--muted);font-size:.8rem}
.dp-view{display:inline-flex;align-items:center;gap:6px;color:var(--forest);font-size:.86rem;font-weight:700}

.dp-skel{border-radius:22px;background:#fff;box-shadow:0 0 0 1px var(--line);overflow:hidden}
.dp-skel i{display:block;position:relative;overflow:hidden;background:#e9ece4}
.dp-skel i::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.65),transparent);animation:dpShim 1.3s infinite}
.dp-skel .a{aspect-ratio:16/10}.dp-skel .b{height:16px;width:60%;margin:18px 18px 10px;border-radius:8px}.dp-skel .c{height:12px;width:82%;margin:0 18px 22px;border-radius:8px}
@keyframes dpShim{to{transform:translateX(100%)}}
.dp-empty{grid-column:1/-1;text-align:center;padding:56px 20px;border:1px dashed #cdd3c5;border-radius:22px;color:var(--muted)}
.dp-empty h3{margin:10px 0 4px;color:var(--ink);font-family:var(--serif)}
.dp-empty p{margin:0}
.dp-more{display:flex;justify-content:center;margin-top:30px}
.dp-more button{min-height:50px;padding:0 30px;border-radius:999px;border:1px solid var(--forest);background:transparent;color:var(--forest);font:700 .92rem var(--sans);cursor:pointer}
.dp-more button:disabled{opacity:.6}

.dp-footer{background:linear-gradient(165deg,#06180f,#0f3a2b);color:#fff;padding:36px 0 calc(36px + env(safe-area-inset-bottom,0px));border-top:1px solid rgba(201,162,79,.45)}
.dp-footer-in{display:flex;flex-direction:column;gap:20px}
.dp-footer-copy{display:grid;gap:8px}
.dp-footer-copy span{color:rgba(255,255,255,.64);font-size:.9rem}
.dp-open{display:flex;align-items:center;justify-content:center;gap:9px;min-height:52px;padding:0 26px;border-radius:999px;background:var(--gold);color:#1e1606;text-decoration:none;font-weight:700;font-size:.95rem}
.dp-open:active{transform:scale(.98)}

.dp-backdrop{position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end;justify-content:center;background:rgba(5,18,12,.72)}
.dp-modal{width:100%;max-height:92vh;overflow:auto;padding:24px 20px calc(24px + env(safe-area-inset-bottom,0px));border-radius:26px 26px 0 0;background:#fff;color:var(--ink);animation:dpUp .22s ease-out}
@keyframes dpUp{from{transform:translateY(24px);opacity:.6}}
.dp-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.dp-modal h2{margin:0;font:500 1.5rem/1.2 var(--serif)}
.dp-modal p{margin:10px 0 18px;color:var(--muted);font-size:.9rem;line-height:1.55}
.dp-close{flex:none;border:0;background:#f0f2eb;border-radius:50%;width:40px;height:40px;font-size:1.3rem;color:var(--forest);cursor:pointer}
.dp-form{display:grid;gap:14px}
.dp-form label{display:grid;gap:6px;color:#33443b;font-size:.82rem;font-weight:600}
.dp-form input{width:100%;min-height:50px;padding:10px 14px;border:1px solid #d9dfd6;border-radius:14px;background:#fafbf8;color:var(--ink);font:inherit;font-size:16px}
.dp-form input:focus{outline:0;border-color:var(--gold);background:#fff;box-shadow:0 0 0 3px rgba(201,162,79,.25)}
.dp-form button{min-height:52px;border:0;border-radius:14px;background:linear-gradient(135deg,#0f3a2b,#176048);color:#fff;font:700 .95rem var(--sans);cursor:pointer}
.dp-form button:disabled{opacity:.65}
.dp-modal-error{padding:11px 14px;border-radius:12px;background:#fff1ee;color:#9e3129;font-size:.85rem}

@media(min-width:640px){
  .dp-wrap{width:calc(100% - 56px)}
  .dp-nav-in{height:72px}.dp-brand{font-size:1.35rem}.dp-brand img{width:34px;height:34px}
  .dp-hero{padding-top:70px}.dp-hero p{font-size:1.08rem}
  .dp-panel{margin:40px 0 -52px;padding:14px;border-radius:26px}
  .dp-search{grid-template-columns:1fr 1fr}.dp-go-btn{grid-column:1/-1}
  .dp-loc{flex-direction:row;align-items:center;gap:12px;padding:12px 6px 2px}
  .dp-results{padding:96px 0 104px}
  .dp-heading{flex-direction:row;justify-content:space-between;align-items:flex-end}
  .dp-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px}
  .dp-footer-in{flex-direction:row;align-items:center;justify-content:space-between}
  .dp-open{display:inline-flex}
  .dp-backdrop{align-items:center;padding:18px}
  .dp-modal{width:min(480px,100%);border-radius:26px;padding:30px}
}
@media(min-width:1000px){
  .dp-wrap{width:calc(100% - 80px)}
  .dp-search{grid-template-columns:1fr 1fr auto}.dp-go-btn{grid-column:auto;min-width:176px;padding:0 26px}
  .dp-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:26px}
  .dp-card{transition:box-shadow .2s,transform .2s}
  .dp-card:hover{transform:translateY(-4px);box-shadow:0 0 0 1px rgba(201,162,79,.6),0 26px 46px -26px rgba(15,58,43,.45)}
  .dp-open:hover{background:#d8b366}
}
@media(max-width:420px){
  .dp-wrap{width:calc(100% - 24px)}
  .dp-nav-in{height:60px;gap:7px}
  .dp-brand{gap:6px;font-size:1.04rem}
  .dp-brand img{width:28px;height:28px}
  .dp-actions{gap:4px}
  .dp-actions .language-control{gap:0;padding:2px}
  .dp-actions .language-control button{min-height:44px;padding-inline:5px;font-size:9px}
  .dp-icon-btn{width:44px;height:44px}
  .dp-icon-btn svg{width:16px;height:16px}
  .dp-hero{padding-top:38px}
  .dp-hero-eyebrow{font-size:.64rem;letter-spacing:.1em}
  .dp-hero h1{font-size:clamp(2rem,10vw,2.65rem)}
  .dp-panel{margin-top:22px;border-radius:18px}
  .dp-results{padding:76px 0 72px}
  .dp-heading{margin-bottom:20px}
  .dp-grid{gap:10px}
  .dp-card{border-radius:17px}
  .dp-body{padding:12px}
  .dp-body h3{font-size:1.02rem}
  .dp-addr{gap:5px;font-size:.74rem;line-height:1.4}
  .dp-addr svg{width:13px;height:13px}
  .dp-badge{top:8px;right:8px;padding:5px 8px;font-size:.7rem}
  .dp-footer{padding-top:30px}
}
@media(max-width:360px){
  .dp-nav .dp-brand span{display:none}
  .dp-brand{flex:0 0 auto}
}
@media(prefers-reduced-motion:reduce){.dp *{animation:none!important;transition:none!important}}
`

const StoreCard = memo(function StoreCard({ store, bn, index }) {
  const hasRating = Number(store.review_count) > 0
  const review = store.recent_reviews?.[0]
  return (
    <Link className="dp-card" to={`/store/${store.slug}`}>
      <div className="dp-media">
        {store.logo_path
          ? <img src={store.logo_path} alt="" width="640" height="400" decoding="async" loading={index < 3 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'auto'} />
          : <Store size={34} />}
        <span className="dp-badge"><Star size={14} fill="currentColor" /> {hasRating ? Number(store.average_rating || 0).toFixed(1) : bn ? 'নতুন' : 'New'}</span>
      </div>
      <div className="dp-body">
        <h3>{store.name}</h3>
        <div className="dp-addr"><MapPin size={15} /><span>{[store.detail_location || store.address, store.district, store.division].filter(Boolean).join(', ') || (bn ? 'ঠিকানা পাওয়া যায়নি' : 'Location unavailable')}</span></div>
        {store.food_ratings?.length > 0 && <div className="dp-foods" aria-label="Food ratings">{store.food_ratings.slice(0, 3).map((food) => <span key={food.product_name}>{food.product_name} · ★ {Number(food.average_rating).toFixed(1)} ({food.rating_count})</span>)}</div>}
        {review?.note && <div className="dp-review"><strong>{bn ? 'সাম্প্রতিক মতামত' : 'Recent feedback'} · ★ {review.service_rating}/5</strong>{review.note}</div>}
        <div className="dp-foot"><span>{store.review_count || 0} {bn ? 'টি রিভিউ' : 'reviews'}</span><span className="dp-view">{bn ? 'স্টোর দেখুন' : 'View store'} <ArrowRight size={15} /></span></div>
      </div>
    </Link>
  )
})

const SkeletonCard = () => <div className="dp-skel" aria-hidden="true"><i className="a" /><i className="b" /><i className="c" /></div>

export default function DiscoveryLanding({ request, language, onChangeLanguage }) {
  const location = useRouterLocation()
  const storageKey = `foodwell:discovery:${location.key}`
  const [division, setDivision] = useState(() => {
    try { return JSON.parse(window.sessionStorage.getItem(storageKey) || '{}').division || '' } catch { return '' }
  })
  const [district, setDistrict] = useState(() => {
    try { return JSON.parse(window.sessionStorage.getItem(storageKey) || '{}').district || '' } catch { return '' }
  })
  const [customerAccessMode, setCustomerAccessMode] = useState('')
  const [customer, setCustomer] = useState(null)
  const [customerBusy, setCustomerBusy] = useState(false)
  const [customerError, setCustomerError] = useState('')
  const [googleEnabled, setGoogleEnabled] = useState(null)
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [searched, setSearched] = useState(() => {
    try { return Boolean(JSON.parse(window.sessionStorage.getItem(storageKey) || '{}').searched) } catch { return false }
  })
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const savedFilters = (() => {
      try { return JSON.parse(window.sessionStorage.getItem(storageKey) || '{}') } catch { return {} }
    })()
    const params = new URLSearchParams({ limit: '24', offset: '0' })
    if (savedFilters.division) params.set('division', savedFilters.division)
    if (savedFilters.district) params.set('district', savedFilters.district)
    request(`/api/public/stores?${params}`)
      .then(({ stores: items, hasMore: more }) => {
        if (!active) return
        setStores(items || [])
        setHasMore(Boolean(more))
      })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    request('/api/customer/me')
      .then(({ customer: account }) => { if (active) setCustomer(account) })
      .catch((requestError) => { if (active) setCustomerError(requestError.message) })
    request('/api/auth/google/status')
      .then(({ enabled }) => { if (active) setGoogleEnabled(Boolean(enabled)) })
      .catch(() => { if (active) setGoogleEnabled(false) })
    return () => { active = false }
  }, [request, storageKey])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ division, district, searched }))
    } catch (error) {
      console.warn('Unable to preserve restaurant search filters:', error)
    }
  }, [storageKey, division, district, searched])

  useEffect(() => {
    if (!customerAccessMode) return undefined
    const onKey = (event) => { if (event.key === 'Escape') setCustomerAccessMode('') }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [customerAccessMode])

  const runSearch = async (div, dist) => {
    setLoading(true)
    setSearched(true)
    setError('')
    const params = new URLSearchParams()
    if (div) params.set('division', div)
    if (dist) params.set('district', dist)
    params.set('limit', '24')
    params.set('offset', '0')
    try {
      const result = await request(`/api/public/stores?${params}`)
      setStores(result.stores || [])
      setHasMore(Boolean(result.hasMore))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const searchStores = (event) => {
    event.preventDefault()
    return runSearch(division, district)
  }

  const useLocation = () => {
    if (!navigator.geolocation) return setError('Location access is not supported.')
    setLoading(true)
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const location = await reverseGeocodeBangladesh(coords.latitude, coords.longitude)
        setDivision(location.division)
        setDistrict(location.district)
        await runSearch(location.division, location.district)
      } catch (locationError) {
        setError(locationError.message)
      } finally {
        setLoading(false)
      }
    }, () => {
      setError('Location permission was not granted.')
      setLoading(false)
    }, { enableHighAccuracy: false, timeout: 10000 })
  }

  const loadMore = async () => {
    setLoadingMore(true)
    setError('')
    const params = new URLSearchParams({ limit: '24', offset: String(stores.length) })
    if (division) params.set('division', division)
    if (district) params.set('district', district)
    try {
      const result = await request(`/api/public/stores?${params}`)
      setStores((current) => [...current, ...(result.stores || [])])
      setHasMore(Boolean(result.hasMore))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoadingMore(false)
    }
  }

  const signOutCustomer = async () => {
    setCustomerBusy(true)
    setCustomerError('')
    try {
      await request('/api/customer/logout', { method: 'POST', body: {} })
      setCustomer(null)
    } catch (requestError) {
      setCustomerError(requestError.message)
    } finally {
      setCustomerBusy(false)
    }
  }

  const bn = language === 'bn'
  const openAccess = (mode) => { setCustomerAccessMode(mode); setCustomerError('') }
  const showSkeleton = loading && !stores.length

  return (
    <main className="dp">
      <style>{CSS}</style>

      <div className="dp-top">
        <header className="dp-nav">
          <div className="dp-wrap dp-nav-in">
            <Link className="dp-brand" to="/"><BrandLogo /><span>FoodWell</span></Link>
            <div className="dp-actions">
              <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
              {customer ? (
                <>
                  <Link className="dp-icon-btn" to="/customer/profile" aria-label={bn ? 'আমার প্রোফাইল' : 'My profile'} title={bn ? 'আমার প্রোফাইল' : 'My profile'}><UserRound size={18} /></Link>
                  <button className="dp-icon-btn" type="button" aria-label={bn ? 'লগআউট' : 'Sign out'} title={bn ? 'লগআউট' : 'Sign out'} disabled={customerBusy} onClick={signOutCustomer}><LogOut size={17} /></button>
                </>
              ) : (
                <>
                  <button className="dp-icon-btn" type="button" aria-label={bn ? 'লগইন' : 'Sign in'} title={bn ? 'লগইন' : 'Sign in'} onClick={() => openAccess('login')}><LogIn size={17} /></button>
                  <button className="dp-icon-btn gold" type="button" aria-label={bn ? 'সাইন আপ' : 'Sign up'} title={bn ? 'সাইন আপ' : 'Sign up'} onClick={() => openAccess('signup')}><UserPlus size={17} /></button>
                </>
              )}
            </div>
          </div>
        </header>

        <section className="dp-hero">
          <div className="dp-wrap">
            <span className="dp-hero-eyebrow"><i aria-hidden="true" />{bn ? 'আপনার এলাকার বাছাই করা স্বাদ' : 'A better way to discover local food'}</span>
            <h1>{bn ? 'আপনার কাছের সঠিক স্টোর খুঁজুন।' : 'Find the right store near you.'}</h1>
            <p>{bn ? 'কাছের স্টোর, রেটিং ও খাবারের রিভিউ দেখে বিশ্বাসযোগ্য জায়গা থেকে অর্ডার করুন।' : 'Compare local stores, ratings and food reviews, then order from the place you trust.'}</p>

            <div className="dp-panel">
              <form className="dp-search" onSubmit={searchStores}>
                <label className="dp-field">{bn ? 'বিভাগ' : 'Division'}
                  <select value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}>
                    <option value="">{bn ? 'সব বিভাগ' : 'All divisions'}</option>
                    {divisions.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="dp-field">{bn ? 'জেলা' : 'District'}
                  <select value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}>
                    <option value="">{bn ? 'সব জেলা' : 'All districts'}</option>
                    {(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <button className="dp-go-btn" type="submit"><Search size={18} /> {loading ? (bn ? 'খোঁজা হচ্ছে...' : 'Searching...') : (bn ? 'স্টোর খুঁজুন' : 'Find stores')}</button>
              </form>
              <div className="dp-loc">
                <button type="button" onClick={useLocation}><Navigation size={14} /> {bn ? 'আমার বর্তমান লোকেশন ব্যবহার করুন' : 'Use my current location'}</button>
                <small>{bn ? 'অনুমতি দিলে লোকেশন ঠিকানা জানতে OpenStreetMap-এ পাঠানো হবে।' : 'With your permission, location is sent to OpenStreetMap to look up the address.'}</small>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="dp-results">
        <div className="dp-wrap">
          <div className="dp-heading">
            <h2>{searched ? (bn ? 'আপনার কাছের স্টোর' : 'Stores near you') : (bn ? 'জনপ্রিয় স্টোর' : 'Popular stores')}</h2>
            {!showSkeleton && <small>{stores.length} {bn ? 'টি স্টোর পাওয়া গেছে' : 'stores found'}</small>}
          </div>
          {error && <p role="alert" className="dp-error">{error}</p>}
          <div className="dp-grid" aria-busy={loading}>
            {showSkeleton && [0, 1, 2, 3, 4, 5].map((item) => <SkeletonCard key={item} />)}
            {stores.map((store, index) => <StoreCard key={store.id} store={store} bn={bn} index={index} />)}
            {!stores.length && !loading && <div className="dp-empty"><Store size={30} /><h3>{bn ? 'কোনো স্টোর পাওয়া যায়নি' : 'No stores found'}</h3><p>{bn ? 'অন্য বিভাগ বা জেলা দিয়ে চেষ্টা করুন।' : 'Try another division or district.'}</p></div>}
          </div>
          {hasMore && <div className="dp-more"><button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? (bn ? 'লোড হচ্ছে...' : 'Loading...') : (bn ? 'আরও স্টোর দেখুন' : 'Load more stores')}</button></div>}
        </div>
      </section>

      <footer className="dp-footer">
        <div className="dp-wrap dp-footer-in">
          <div className="dp-footer-copy">
            <Link className="dp-brand" to="/"><BrandLogo /><span>FoodWell</span></Link>
            <span>{bn ? 'আপনার এলাকার স্বাদ, এক জায়গায়।' : 'Taste around you, all in one place.'}</span>
          </div>
          <Link className="dp-open" to="/for-store-owners">{bn ? 'স্টোর খুলুন' : 'Open a store'} <ArrowRight size={16} /></Link>
        </div>
      </footer>

      {customerAccessMode && (
        <div className="dp-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCustomerAccessMode('') }}>
          <section className="dp-modal" role="dialog" aria-modal="true" aria-labelledby="customer-access-title">
            <div className="dp-modal-head">
              <h2 id="customer-access-title">{bn ? 'Google দিয়ে কাস্টমার লগইন' : 'Customer Google sign-in'}</h2>
              <button className="dp-close" type="button" aria-label={bn ? 'বন্ধ করুন' : 'Close'} onClick={() => setCustomerAccessMode('')}>×</button>
            </div>
            <p>{bn ? 'একবার Google দিয়ে লগইন করে যেকোনো FoodWell স্টোরে অর্ডার দিন এবং ৩০ দিনের অর্ডার ইতিহাস দেখুন।' : 'Sign in once with Google to order from any FoodWell restaurant and view your 30-day order history.'}</p>
            {customerError && <div className="dp-modal-error" role="alert">{customerError}</div>}
            {googleEnabled && <a className="dp-google-button" href="/api/auth/google/start?flow=customer"><span aria-hidden="true">G</span>{bn ? 'Google দিয়ে চালিয়ে যান' : 'Continue with Google'}</a>}
            {googleEnabled === false && <div className="dp-modal-error" role="status">{bn ? 'লোকাল Google লগইনের জন্য project .env-এ GOOGLE_CLIENT_ID ও GOOGLE_CLIENT_SECRET দিন, Google Console-এ local callback URI যোগ করে npm run dev আবার চালান।' : 'For local Google sign-in, set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the project .env, add the local callback URI in Google Console, then restart npm run dev.'}</div>}
          </section>
        </div>
      )}
    </main>
  )
}