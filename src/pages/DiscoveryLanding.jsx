import { memo, useEffect, useRef, useState } from 'react'
import { Link, useLocation as useRouterLocation } from 'react-router-dom'
import { ArrowRight, Navigation, Search, Star, Store } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import { districtsByDivision, divisions, reverseGeocodeBangladesh } from '../locationData'

/*
  Quiet, white, type-led design. Static CSS, system fonts, lazy images with reserved space.
  Every rule is scoped under .dp so it cannot leak into (or be broken by) the rest of the app.
*/
const CSS = `
.dp{--ink:#17211c;--mute:#667169;--line:#e9ede8;--rule:#cfd6cf;--mist:#f4f6f3;--leaf:#0f3a2b;--leaf2:#1a6a4d;--sun:#e9a82b;--sunink:#9a6700;
  --sans:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Bengali","Kohinoor Bangla","Nirmala UI",sans-serif;
  display:block;width:100%;min-height:100vh;overflow-x:clip;background:#fff;color:var(--ink);font-family:var(--sans);line-height:1.5;text-align:left;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
.dp *,.dp *::before,.dp *::after{box-sizing:border-box}
.dp h1,.dp h2,.dp h3,.dp p{margin:0;padding:0}
.dp img{display:block;max-width:100%}
.dp a:focus-visible,.dp button:focus-visible,.dp select:focus-visible{outline:2px solid var(--leaf2);outline-offset:3px}
.dp-wrap{width:calc(100% - 48px);max-width:1200px;margin-left:auto;margin-right:auto}

.dp-nav{position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid var(--line)}
.dp-nav-in{min-height:58px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.dp-brand{display:flex;align-items:center;gap:9px;color:var(--ink);text-decoration:none;font:600 1.05rem var(--sans);letter-spacing:-.01em}
.dp-actions{display:flex;align-items:center;gap:6px}
.dp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 15px;border-radius:999px;border:1px solid var(--rule);background:#fff;color:var(--ink);font:600 .82rem var(--sans);text-decoration:none;white-space:nowrap;cursor:pointer}
.dp-btn.solid{background:var(--leaf);border-color:var(--leaf);color:#fff}
.dp-btn:disabled{opacity:.6}
.dp-hi{display:none;color:var(--mute);font-size:.86rem;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.dp-hero{padding:72px 0 0}
.dp-hero h1{max-width:11ch;font-size:clamp(2.4rem,12vw,6rem);font-weight:300;line-height:1.04;letter-spacing:-.04em;overflow-wrap:break-word}
.dp.bn .dp-hero h1{max-width:14ch;font-size:clamp(2.1rem,10vw,4.6rem);font-weight:500;line-height:1.3;letter-spacing:0}
.dp-hero p{margin-top:26px;max-width:32ch;color:var(--mute);font-size:1.05rem;line-height:1.7}

.dp-search{margin-top:60px;display:grid;grid-template-columns:minmax(0,1fr);gap:30px}
.dp-field{display:grid;gap:4px;min-width:0;color:var(--mute);font-size:.8rem;font-weight:600}
.dp-field select{display:block;width:100%;height:52px;margin:0;padding:0 26px 0 0;border:0;border-bottom:1.5px solid var(--rule);border-radius:0;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2317211c' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 2px center;color:var(--ink);font:500 1.25rem var(--sans);appearance:none;-webkit-appearance:none;cursor:pointer}
.dp-field select:focus{outline:0;border-bottom-color:var(--leaf)}
.dp-field select:disabled{opacity:.4;cursor:default}
.dp-go{display:flex;align-items:center;justify-content:center;gap:10px;min-height:58px;padding:0 36px;border:0;border-radius:999px;background:var(--leaf);color:#fff;font:600 1rem var(--sans);cursor:pointer}
.dp-go:active{transform:scale(.985)}
.dp-loc{margin-top:26px;display:grid;gap:6px;justify-items:start}
.dp-loc button{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0;border:0;background:none;color:var(--leaf);font:600 .92rem var(--sans);text-decoration:underline;text-underline-offset:5px;text-decoration-color:var(--rule);cursor:pointer}
.dp-loc small{max-width:46ch;color:var(--mute);font-size:.78rem;line-height:1.55}

.dp-tabs{display:flex;gap:30px;margin:96px -24px 0;padding:0 24px;overflow-x:auto;border-bottom:1px solid var(--line);scrollbar-width:none;-webkit-overflow-scrolling:touch}
.dp-tabs::-webkit-scrollbar{display:none}
.dp-tab{flex:none;padding:14px 0 13px;border:0;border-bottom:2px solid transparent;background:none;color:var(--mute);font:600 .95rem var(--sans);cursor:pointer}
.dp-tab[aria-pressed="true"]{color:var(--ink);border-bottom-color:var(--leaf)}

.dp-results{padding-bottom:40px}
.dp-heading{display:flex;flex-direction:column;gap:6px;margin:64px 0 40px}
.dp-heading h2{font-size:clamp(1.5rem,5.5vw,2.2rem);font-weight:400;line-height:1.25;letter-spacing:-.02em}
.dp-heading small{color:var(--mute);font-size:.88rem}
.dp-error{margin:0 0 32px;padding:13px 16px;border-radius:14px;background:#fdf1ee;color:#a12d22;font-size:.9rem}
.dp-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:68px}

.dp-card{display:block;min-width:0;color:inherit;text-decoration:none;content-visibility:auto;contain-intrinsic-size:auto 420px}
.dp-media{position:relative;width:100%;aspect-ratio:4/3;overflow:hidden;border-radius:26px;background:var(--mist);display:grid;place-items:center;color:#b3c0b7}
.dp-media img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
.dp-row{display:flex;justify-content:space-between;align-items:baseline;gap:14px;margin-top:20px}
.dp-row h3{min-width:0;font-size:1.25rem;font-weight:500;line-height:1.3;letter-spacing:-.01em;overflow-wrap:anywhere}
.dp-rate{flex:none;display:inline-flex;align-items:center;gap:5px;font-size:.95rem;font-weight:600}
.dp-rate svg{color:var(--sun)}
.dp-rate em{font-style:normal;font-weight:400;color:var(--mute);font-size:.82rem}
.dp-rate.new{color:var(--leaf2)}
.dp-addr{margin-top:6px;color:var(--mute);font-size:.9rem;line-height:1.55}
.dp-foods{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:16px;font-size:.88rem}
.dp-foods b{margin-left:5px;color:var(--sunink);font-weight:600}
.dp-foods i{margin-left:3px;font-style:normal;color:var(--mute);font-size:.8rem}
.dp-quote{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:14px;color:var(--mute);font-size:.88rem;line-height:1.65}

.dp-skel i{display:block;position:relative;overflow:hidden;background:var(--mist)}
.dp-skel i::after{content:"";position:absolute;top:0;right:0;bottom:0;left:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.8),transparent);animation:dpShim 1.3s infinite}
.dp-skel .a{aspect-ratio:4/3;border-radius:26px}.dp-skel .b{height:18px;width:55%;margin-top:20px;border-radius:9px}.dp-skel .c{height:13px;width:80%;margin-top:12px;border-radius:9px}
@keyframes dpShim{to{transform:translateX(100%)}}
.dp-empty{grid-column:1/-1;text-align:center;padding:72px 0;color:var(--mute)}
.dp-empty svg{color:#b3c0b7}
.dp-empty h3{margin:16px 0 6px;color:var(--ink);font-size:1.3rem;font-weight:500}
.dp-more{display:flex;justify-content:center;margin-top:80px}
.dp-more button{min-height:56px;padding:0 38px;border-radius:999px;border:1px solid var(--leaf);background:#fff;color:var(--leaf);font:600 .95rem var(--sans);cursor:pointer}
.dp-more button:disabled{opacity:.6}

.dp-footer{margin-top:72px;border-top:1px solid var(--line);padding:96px 0 calc(72px + env(safe-area-inset-bottom,0px))}
.dp-footer-in{display:flex;flex-direction:column;gap:44px}
.dp-footer p{max-width:15ch;font-size:clamp(1.8rem,8vw,3.1rem);font-weight:300;line-height:1.15;letter-spacing:-.03em}
.dp.bn .dp-footer p{max-width:16ch;font-weight:500;line-height:1.4;letter-spacing:0}
.dp-open{display:inline-flex;align-items:center;justify-content:center;gap:10px;align-self:flex-start;min-height:58px;padding:0 32px;border-radius:999px;background:var(--leaf);color:#fff;text-decoration:none;font-weight:600;font-size:1rem}
.dp-open:active{transform:scale(.985)}
.dp-fbrand{margin-top:56px;display:flex;align-items:center;gap:9px;color:var(--mute);font-size:.88rem}

.dp-backdrop{position:fixed;top:0;right:0;bottom:0;left:0;z-index:50;display:flex;align-items:flex-end;justify-content:center;background:rgba(15,30,22,.5)}
.dp-modal{width:100%;max-height:92vh;overflow:auto;padding:28px 24px calc(30px + env(safe-area-inset-bottom,0px));border-radius:28px 28px 0 0;background:#fff;color:var(--ink);animation:dpUp .22s ease-out}
@keyframes dpUp{from{transform:translateY(24px);opacity:.5}}
.dp-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.dp-modal h2{font-size:1.4rem;font-weight:500;line-height:1.3;letter-spacing:-.02em}
.dp-modal p{margin:12px 0 26px;color:var(--mute);font-size:.94rem;line-height:1.65}
.dp-close{flex:none;border:0;background:var(--mist);border-radius:50%;width:40px;height:40px;font-size:1.3rem;color:var(--ink);cursor:pointer}
.dp-google-button{display:flex;align-items:center;justify-content:center;gap:12px;min-height:56px;border:1px solid var(--rule);border-radius:999px;background:#fff;color:var(--ink);font-weight:600;font-size:.98rem;text-decoration:none}
.dp-google-button span{color:#4285f4;font-weight:800;font-size:1.1rem}
.dp-modal-error{margin-bottom:16px;padding:12px 15px;border-radius:14px;background:#fdf1ee;color:#9e3129;font-size:.86rem;line-height:1.55}

@media(min-width:640px){
  .dp-wrap{width:calc(100% - 80px)}
  .dp-nav-in{min-height:68px}
  .dp-hi{display:block}
  .dp-hero{padding-top:112px}.dp-hero p{font-size:1.15rem}
  .dp-search{grid-template-columns:repeat(2,minmax(0,1fr));gap:36px 48px;margin-top:72px}
  .dp-go{grid-column:1/-1;justify-self:start}
  .dp-tabs{margin:120px 0 0;padding:0;gap:36px}
  .dp-heading{flex-direction:row;justify-content:space-between;align-items:baseline;margin:80px 0 52px}
  .dp-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:88px 44px}
  .dp-footer{padding-top:128px}
  .dp-footer-in{flex-direction:row;align-items:flex-end;justify-content:space-between}
  .dp-backdrop{align-items:center;padding:18px}
  .dp-modal{width:min(460px,100%);border-radius:28px;padding:34px}
}
@media(min-width:1080px){
  .dp-wrap{width:calc(100% - 128px)}
  .dp-search{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;align-items:end}
  .dp-go{grid-column:auto;justify-self:auto}
  .dp-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:96px 56px}
  .dp-card:nth-child(3n+2){margin-top:64px}
}
@media(hover:hover){
  .dp-media img{transition:transform .6s cubic-bezier(.2,.7,.2,1)}
  .dp-card:hover .dp-media img{transform:scale(1.035)}
  .dp-btn:hover{border-color:var(--ink)}.dp-btn.solid:hover,.dp-go:hover,.dp-open:hover{background:var(--leaf2)}
  .dp-tab:hover{color:var(--ink)}
}
@media(max-width:359px){.dp-nav .dp-brand span{display:none}}
@media(prefers-reduced-motion:reduce){.dp *{animation:none!important;transition:none!important}}
`

const readSaved = (key) => {
  try { return JSON.parse(window.sessionStorage.getItem(key) || '{}') } catch { return {} }
}

const StoreCard = memo(function StoreCard({ store, bn }) {
  const hasRating = Number(store.review_count) > 0
  const review = store.recent_reviews?.[0]
  const place = [store.detail_location || store.address, store.district, store.division].filter(Boolean).join(', ')
  return (
    <Link className="dp-card" to={`/store/${store.slug}`}>
      <div className="dp-media">
        {store.logo_path
          ? <img src={store.logo_path} alt="" width="640" height="480" decoding="async" loading="lazy" />
          : <Store size={34} strokeWidth={1.5} />}
      </div>
      <div className="dp-row">
        <h3>{store.name}</h3>
        {hasRating
          ? <span className="dp-rate"><Star size={14} fill="currentColor" />{Number(store.average_rating || 0).toFixed(1)} <em>({store.review_count})</em></span>
          : <span className="dp-rate new">{bn ? 'নতুন' : 'New'}</span>}
      </div>
      <p className="dp-addr">{place || (bn ? 'ঠিকানা পাওয়া যায়নি' : 'Location unavailable')}</p>
      {store.food_ratings?.length > 0 && (
        <div className="dp-foods">
          {store.food_ratings.slice(0, 3).map((food) => (
            <span key={food.product_name}>{food.product_name}<b>{Number(food.average_rating).toFixed(1)}</b><i>({food.rating_count})</i></span>
          ))}
        </div>
      )}
      {review?.note && <p className="dp-quote">“{review.note}”</p>}
    </Link>
  )
})

const SkeletonCard = () => <div className="dp-skel" aria-hidden="true"><i className="a" /><i className="b" /><i className="c" /></div>

export default function DiscoveryLanding({ request, language, onChangeLanguage }) {
  const routerLocation = useRouterLocation()
  const storageKey = `foodwell:discovery:${routerLocation.key}`
  const [initial] = useState(() => readSaved(storageKey))
  const [division, setDivision] = useState(initial.division || '')
  const [district, setDistrict] = useState(initial.district || '')
  const [searched, setSearched] = useState(Boolean(initial.searched))
  const [customerAccessMode, setCustomerAccessMode] = useState('')
  const [customer, setCustomer] = useState(null)
  const [customerBusy, setCustomerBusy] = useState(false)
  const [customerError, setCustomerError] = useState('')
  const [googleEnabled, setGoogleEnabled] = useState(null)
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState('')

  const bn = language === 'bn'
  const t = (bnText, enText) => (bn ? bnText : enText)

  // Keep the latest `request` in a ref so effects never re-run just because its identity changed.
  const requestRef = useRef(request)
  requestRef.current = request
  // Latest search wins; `applied` is what the visible list was actually loaded with.
  const seq = useRef(0)
  const applied = useRef({ division: initial.division || '', district: initial.district || '' })

  const fetchStores = (div, dist, offset = 0) => {
    const params = new URLSearchParams({ limit: '24', offset: String(offset) })
    if (div) params.set('division', div)
    if (dist) params.set('district', dist)
    return requestRef.current(`/api/public/stores?${params}`)
  }

  useEffect(() => {
    let active = true
    const id = ++seq.current
    fetchStores(initial.division, initial.district)
      .then(({ stores: items, hasMore: more }) => {
        if (!active || id !== seq.current) return
        setStores(items || [])
        setHasMore(Boolean(more))
      })
      .catch((requestError) => { if (active && id === seq.current) setError(requestError.message) })
      .finally(() => { if (active && id === seq.current) setLoading(false) })
    requestRef.current('/api/customer/me')
      .then(({ customer: account }) => { if (active) setCustomer(account) })
      .catch(() => {})
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Google status is only needed once the sign-in sheet opens.
  useEffect(() => {
    if (!customerAccessMode || googleEnabled !== null) return undefined
    let active = true
    requestRef.current('/api/auth/google/status')
      .then(({ enabled }) => { if (active) setGoogleEnabled(Boolean(enabled)) })
      .catch(() => { if (active) setGoogleEnabled(false) })
    return () => { active = false }
  }, [customerAccessMode, googleEnabled])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ division, district, searched }))
    } catch (storageError) {
      console.warn('Unable to preserve store search filters:', storageError)
    }
  }, [storageKey, division, district, searched])

  useEffect(() => {
    if (!customerAccessMode) return undefined
    const onKey = (event) => { if (event.key === 'Escape') setCustomerAccessMode('') }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [customerAccessMode])

  const runSearch = async (div, dist) => {
    const id = ++seq.current
    applied.current = { division: div, district: dist }
    setLoading(true)
    setSearched(true)
    setError('')
    try {
      const result = await fetchStores(div, dist)
      if (id !== seq.current) return
      setStores(result.stores || [])
      setHasMore(Boolean(result.hasMore))
    } catch (requestError) {
      if (id === seq.current) setError(requestError.message)
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }

  const searchStores = (event) => {
    event.preventDefault()
    return runSearch(division, district)
  }

  const pickDivision = (item) => {
    setDivision(item)
    setDistrict('')
    runSearch(item, '')
  }

  const locateMe = () => {
    if (!navigator.geolocation) return setError(t('এই ডিভাইসে লোকেশন সাপোর্ট নেই।', 'Location access is not supported.'))
    setLoading(true)
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const place = await reverseGeocodeBangladesh(coords.latitude, coords.longitude)
        setDivision(place.division)
        setDistrict(place.district)
        await runSearch(place.division, place.district)
      } catch (locationError) {
        setError(locationError.message)
        setLoading(false)
      }
    }, () => {
      setError(t('লোকেশনের অনুমতি দেওয়া হয়নি।', 'Location permission was not granted.'))
      setLoading(false)
    }, { enableHighAccuracy: false, timeout: 10000 })
  }

  const loadMore = async () => {
    const id = seq.current
    setLoadingMore(true)
    setError('')
    try {
      const result = await fetchStores(applied.current.division, applied.current.district, stores.length)
      if (id !== seq.current) return
      setStores((current) => [...current, ...(result.stores || [])])
      setHasMore(Boolean(result.hasMore))
    } catch (requestError) {
      if (id === seq.current) setError(requestError.message)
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

  const openAccess = (mode) => { setCustomerAccessMode(mode); setCustomerError('') }
  const showSkeleton = loading && !stores.length

  return (
    <main className={`dp${bn ? ' bn' : ''}`}>
      <style>{CSS}</style>

      <header className="dp-nav">
        <div className="dp-wrap dp-nav-in">
          <Link className="dp-brand" to="/"><BrandLogo /><span>FoodWell</span></Link>
          <div className="dp-actions">
            <LanguageControl language={language} onChange={onChangeLanguage} compact />
            {customer ? (
              <>
                <span className="dp-hi">{bn ? `স্বাগতম, ${customer.name}` : `Hi, ${customer.name}`}</span>
                <Link className="dp-btn" to="/customer/profile">{t('আমার প্রোফাইল', 'My Profile')}</Link>
                <button className="dp-btn" type="button" disabled={customerBusy} onClick={signOutCustomer}>{t('লগআউট', 'Sign out')}</button>
              </>
            ) : (
              <>
                <button className="dp-btn" type="button" onClick={() => openAccess('login')}>{t('লগইন', 'Login')}</button>
                <button className="dp-btn solid" type="button" onClick={() => openAccess('signup')}>{t('সাইন আপ', 'Sign up')}</button>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="dp-hero">
        <div className="dp-wrap">
          <h1>{t('আপনার কাছের সঠিক স্টোর খুঁজুন।', 'Find the right store near you.')}</h1>
          <p>{t('কাছের স্টোর, রেটিং ও খাবারের রিভিউ দেখে বিশ্বাসযোগ্য জায়গা থেকে অর্ডার করুন।', 'Compare local stores, ratings and food reviews, then order from the place you trust.')}</p>

          <form className="dp-search" onSubmit={searchStores}>
            <label className="dp-field">{t('বিভাগ', 'Division')}
              <select value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}>
                <option value="">{t('সব বিভাগ', 'All divisions')}</option>
                {divisions.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="dp-field">{t('জেলা', 'District')}
              <select value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}>
                <option value="">{t('সব জেলা', 'All districts')}</option>
                {(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <button className="dp-go" type="submit"><Search size={18} />{loading ? t('খোঁজা হচ্ছে...', 'Searching...') : t('স্টোর খুঁজুন', 'Find stores')}</button>
          </form>

          <div className="dp-loc">
            <button type="button" onClick={locateMe}><Navigation size={15} />{t('আমার বর্তমান লোকেশন ব্যবহার করুন', 'Use my current location')}</button>
            <small>{t('অনুমতি দিলে লোকেশন ঠিকানা জানতে OpenStreetMap-এ পাঠানো হবে।', 'With your permission, location is sent to OpenStreetMap to look up the address.')}</small>
          </div>
        </div>
      </section>

      <section className="dp-results">
        <div className="dp-wrap">
          <div className="dp-tabs" role="group" aria-label={t('বিভাগ অনুযায়ী দেখুন', 'Browse by division')}>
            <button className="dp-tab" type="button" aria-pressed={!division} onClick={() => pickDivision('')}>{t('সব', 'All')}</button>
            {divisions.map((item) => <button key={item} className="dp-tab" type="button" aria-pressed={division === item} onClick={() => pickDivision(item)}>{item}</button>)}
          </div>

          <div className="dp-heading">
            <h2>{searched ? t('আপনার কাছের স্টোর', 'Stores near you') : t('জনপ্রিয় স্টোর', 'Popular stores')}</h2>
            {!showSkeleton && <small>{bn ? `${stores.length}টি স্টোর পাওয়া গেছে` : `${stores.length} stores found`}</small>}
          </div>

          {error && <p role="alert" className="dp-error">{error}</p>}

          <div className="dp-grid" aria-busy={loading}>
            {showSkeleton && [0, 1, 2, 3, 4, 5].map((item) => <SkeletonCard key={item} />)}
            {stores.map((store) => <StoreCard key={store.id} store={store} bn={bn} />)}
            {!stores.length && !loading && (
              <div className="dp-empty">
                <Store size={30} strokeWidth={1.5} />
                <h3>{t('কোনো স্টোর পাওয়া যায়নি', 'No stores found')}</h3>
                <p>{t('অন্য বিভাগ বা জেলা দিয়ে চেষ্টা করুন।', 'Try another division or district.')}</p>
              </div>
            )}
          </div>

          {hasMore && <div className="dp-more"><button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? t('লোড হচ্ছে...', 'Loading...') : t('আরও স্টোর দেখুন', 'Load more stores')}</button></div>}
        </div>
      </section>

      <footer className="dp-footer">
        <div className="dp-wrap">
          <div className="dp-footer-in">
            <p>{t('আপনার এলাকার স্বাদ, এক জায়গায়।', 'Taste around you, all in one place.')}</p>
            <Link className="dp-open" to="/for-store-owners">{t('স্টোর খুলুন', 'Open a store')} <ArrowRight size={17} /></Link>
          </div>
          <div className="dp-fbrand"><BrandLogo /><span>FoodWell</span></div>
        </div>
      </footer>

      {customerAccessMode && (
        <div className="dp-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCustomerAccessMode('') }}>
          <section className="dp-modal" role="dialog" aria-modal="true" aria-labelledby="customer-access-title">
            <div className="dp-modal-head">
              <h2 id="customer-access-title">{t('Google দিয়ে কাস্টমার লগইন', 'Customer Google sign-in')}</h2>
              <button className="dp-close" type="button" aria-label={t('বন্ধ করুন', 'Close')} onClick={() => setCustomerAccessMode('')}>×</button>
            </div>
            <p>{t('একবার Google দিয়ে লগইন করে যেকোনো FoodWell স্টোরে অর্ডার দিন এবং ৩০ দিনের অর্ডার ইতিহাস দেখুন।', 'Sign in once with Google to order from any FoodWell restaurant and view your 30-day order history.')}</p>
            {customerError && <div className="dp-modal-error" role="alert">{customerError}</div>}
            {googleEnabled && <a className="dp-google-button" href="/api/auth/google/start?flow=customer"><span aria-hidden="true">G</span>{t('Google দিয়ে চালিয়ে যান', 'Continue with Google')}</a>}
            {googleEnabled === false && <div className="dp-modal-error" role="status">{t('লোকাল Google লগইনের জন্য project .env-এ GOOGLE_CLIENT_ID ও GOOGLE_CLIENT_SECRET দিন, Google Console-এ local callback URI যোগ করে npm run dev আবার চালান।', 'For local Google sign-in, set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the project .env, add the local callback URI in Google Console, then restart npm run dev.')}</div>}
          </section>
        </div>
      )}
    </main>
  )
}