import { useEffect, useState } from 'react'
import { ArrowRight, MapPin, Search, Star, Store, Navigation } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import { districtsByDivision, divisions, reverseGeocodeBangladesh } from '../locationData'

export default function DiscoveryLanding({ request, language, onChangeLanguage }) {
  const [division, setDivision] = useState('')
  const [district, setDistrict] = useState('')
  const [customerAccessMode, setCustomerAccessMode] = useState('')
  const [customer, setCustomer] = useState(null)
  const [customerBusy, setCustomerBusy] = useState(false)
  const [customerError, setCustomerError] = useState('')
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    request('/api/public/stores?limit=24&offset=0')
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
    return () => { active = false }
  }, [request])

  const searchStores = async (event, location = null) => {
    event?.preventDefault()
    setLoading(true)
    setSearched(true)
    setError('')
    const params = new URLSearchParams()
    if (location?.division || division) params.set('division', location?.division || division)
    if (location?.district || district) params.set('district', location?.district || district)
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

  const useLocation = () => {
    if (!navigator.geolocation) return setError('Location access is not supported.')
    setLoading(true)
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const location = await reverseGeocodeBangladesh(coords.latitude, coords.longitude)
        setDivision(location.division)
        setDistrict(location.district)
        await searchStores(undefined, location)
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

  const submitCustomerAccess = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setCustomerBusy(true)
    setCustomerError('')
    try {
      const action = customerAccessMode === 'signup' ? 'register' : 'login'
      const result = await request(`/api/customer/${action}`, {
        method: 'POST',
        body: {
          ...(customerAccessMode === 'signup' ? { name: formData.get('name') } : {}),
          phone: formData.get('phone'),
          pin: formData.get('pin'),
        },
      })
      setCustomer(result.customer)
      setCustomerAccessMode('')
    } catch (requestError) {
      setCustomerError(requestError.message)
    } finally {
      setCustomerBusy(false)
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

  return (
    <main className="discover-page">
      <style>{`
        .discover-page{--ink:#112019;--cream:#f7f4ed;--green:#173d30;--gold:#dcb66e;min-height:100vh;background:var(--cream);color:var(--ink);font-family:ui-sans-serif,system-ui,"Noto Sans Bengali",sans-serif}
        .discover-page *{box-sizing:border-box}.discover-nav{height:76px;background:#0a1712;color:#fff}.discover-wrap{width:min(1160px,calc(100% - 32px));margin:auto}.discover-nav-inner{height:76px;display:flex;align-items:center;justify-content:space-between}.discover-brand{display:flex;align-items:center;gap:9px;font-family:Georgia,serif;font-size:1.3rem;font-weight:700}.discover-brand img{width:34px;height:34px;flex:0 0 34px;object-fit:cover;border-radius:8px}.discover-actions{display:flex;align-items:center;gap:10px}.discover-actions a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:9px 14px;font-size:.82rem;font-weight:700}.discover-actions .owner-link{background:var(--gold);color:#1d1608;border:0}
        .discover-hero{padding:78px 0 44px;background:radial-gradient(circle at 80% 20%,rgba(220,182,110,.22),transparent 30%),#0a1712;color:#fff}.discover-hero h1{font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(2.2rem,6vw,4.6rem);line-height:1.08;margin:0 0 16px;max-width:760px}.discover-hero p{color:rgba(255,255,255,.72);font-size:1.05rem}        .discover-search{margin-top:32px;padding:16px;border-radius:22px;background:#fff;display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) auto;gap:10px;box-shadow:0 24px 60px rgba(0,0,0,.22)}.discover-search label{display:grid;gap:5px;color:#667069;font-size:.72rem;font-weight:800}        .discover-search select,.discover-search input{width:100%;height:48px;border:1px solid #ddd8cc;border-radius:12px;background:#fbfaf7;color:#112019;padding:0 12px;font:inherit}.discover-search button{align-self:end;height:48px;border:0;border-radius:12px;background:var(--gold);color:#241a09;font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}.discover-location{padding:14px 0 18px;text-align:right}.discover-location button{border:0;background:none;color:#fff;text-decoration:underline;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
        .discover-results{padding:52px 0 80px}.discover-heading{display:flex;justify-content:space-between;align-items:end;margin-bottom:24px}.discover-heading h2{font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(1.8rem,4vw,3rem);margin:0}.discover-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.discover-card{display:block;color:inherit;text-decoration:none;background:#fff;border:1px solid #e4dfd3;border-radius:20px;overflow:hidden;transition:.18s}.discover-card:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(17,32,25,.10)}.discover-logo{height:180px;background:linear-gradient(135deg,#e8eadf,#cbd9ce);display:grid;place-items:center;color:#557264;font-size:2rem}.discover-logo img{width:100%;height:100%;object-fit:cover}.discover-card-body{padding:20px}.discover-card-name{display:flex;justify-content:space-between;gap:12px}.discover-card-name h3{margin:0;font-size:1.15rem}.discover-rating{display:flex;align-items:center;gap:5px;color:#80601e;font-weight:800}.discover-address{display:flex;gap:7px;margin-top:12px;color:#67736d;font-size:.88rem}.discover-card-footer{display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:14px;border-top:1px solid #ebe7de}.discover-card-footer span{font-size:.78rem;color:#67736d}.discover-foods{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}.discover-foods span{padding:5px 8px;border-radius:99px;background:#f1eee5;font-size:.72rem;color:#634d21}.discover-review{margin-top:12px;padding:12px;border-radius:12px;background:#f7f5ef;color:#536058;font-size:.8rem}.discover-review strong{display:block;margin-bottom:4px;color:#25382e}.discover-more{display:flex;justify-content:center;margin-top:28px}.discover-more button{min-height:48px;padding:0 22px;border:1px solid #d5cfbf;border-radius:99px;background:#fff;color:#173d30;font-weight:750;cursor:pointer}.discover-empty{grid-column:1/-1;text-align:center;padding:70px 20px;border:1px dashed #d7d1c2;border-radius:20px;color:#667069}.discover-footer{border-top:1px solid #ddd7c9;padding:28px 0}.discover-footer-inner{display:flex;align-items:center;justify-content:space-between;gap:16px}.discover-footer-links{display:flex;gap:16px;flex-wrap:wrap}.discover-footer a{color:inherit;text-decoration:none;font-size:.85rem}
        @media(max-width:900px){.discover-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.discover-search{grid-template-columns:1fr 1fr}.discover-search button{width:100%}}
        .discover-actions button{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:9px 14px;background:transparent;font-size:.82rem;font-weight:700;white-space:nowrap}.discover-modal-backdrop{position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:18px;background:rgba(5,15,10,.72)}.discover-modal{width:min(520px,100%);max-height:min(80vh,680px);overflow:auto;padding:22px;border-radius:20px;background:#fff;color:#112019;box-shadow:0 24px 80px rgba(0,0,0,.28)}.discover-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}.discover-modal h2{margin:0;font:700 1.4rem Georgia,serif}.discover-modal p{margin:9px 0 16px;color:#667069;font-size:.9rem}.discover-modal-close{border:0;background:#f1eee5;border-radius:50%;width:36px;height:36px;font-size:1.2rem}.discover-store-choice{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 0;border-top:1px solid #e8e4da}.discover-store-choice small{display:block;color:#667069;margin-top:3px}.discover-store-choice a{flex:none;padding:9px 12px;border-radius:99px;background:#173d30;color:#fff;text-decoration:none;font-size:.8rem;font-weight:700}.discover-modal-error{color:#9e3129!important}.discover-modal-empty{padding:18px;border-radius:12px;background:#f7f4ed;color:#667069;font-size:.9rem}.discover-footer nav{display:flex;gap:14px;flex-wrap:wrap}@media(max-width:600px){.discover-wrap{width:calc(100% - 24px)}.discover-nav,.discover-nav-inner{height:68px}.discover-brand{gap:6px;font-size:1.1rem}.discover-hero{padding:48px 0 28px}.discover-hero h1{font-size:2.2rem}.discover-search{grid-template-columns:1fr;padding:12px}.discover-location{text-align:left}.discover-grid{grid-template-columns:1fr}.discover-heading{align-items:flex-start;flex-direction:column}.discover-footer-inner{align-items:flex-start;flex-direction:column}.discover-actions{gap:5px}.discover-actions a,.discover-actions button{padding:7px 8px;font-size:.72rem}}@media(max-width:360px){.discover-nav .discover-brand span{display:none}.discover-actions button{padding-inline:6px}}
        .customer-greeting{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f5e4bd;font-size:.8rem;font-weight:700}
        .discover-account-form{display:grid;gap:12px}.discover-account-form label{display:grid;gap:6px;color:#314239;font-size:.82rem;font-weight:700}.discover-account-form input{width:100%;min-height:46px;padding:10px 12px;border:1px solid #d9dfd8;border-radius:10px;background:#fff;color:#112019;font:inherit;font-size:16px}.discover-account-form input:focus{outline:2px solid #3c7757;outline-offset:1px}.discover-account-form small{color:#69766e;font-weight:400}.discover-account-form button{min-height:48px;border:0;border-radius:11px;background:#173d30;color:#fff;font:inherit;font-weight:750;cursor:pointer}.discover-account-form button:disabled{opacity:.65;cursor:wait}.discover-modal-error{padding:10px 12px;border-radius:10px;background:#fff0ee;color:#9e3129!important;font-size:.85rem}
        @media(max-width:600px){.customer-greeting{max-width:96px;font-size:.72rem}.discover-modal{padding:18px}}
      `}</style>
      <header className="discover-nav">
        <div className="discover-wrap discover-nav-inner">
          <a className="discover-brand" href="/" style={{ color: '#fff', textDecoration: 'none' }}><BrandLogo /><span>FoodWell</span></a>
          <div className="discover-actions">
            <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
            {customer ? <><span className="customer-greeting">{language === 'bn' ? `স্বাগতম, ${customer.name}` : `Hi, ${customer.name}`}</span><button type="button" disabled={customerBusy} onClick={signOutCustomer}>{language === 'bn' ? 'লগআউট' : 'Sign out'}</button></> : <><button type="button" onClick={() => { setCustomerAccessMode('login'); setCustomerError('') }}>{language === 'bn' ? 'লগইন' : 'Login'}</button><button type="button" onClick={() => { setCustomerAccessMode('signup'); setCustomerError('') }}>{language === 'bn' ? 'সাইন আপ' : 'Sign up'}</button></>}
          </div>
        </div>
      </header>
      <section className="discover-hero">
        <div className="discover-wrap">
          <h1>{language === 'bn' ? 'আপনার কাছের সঠিক স্টোর খুঁজুন।' : 'Find the right store near you.'}</h1>
          <p>{language === 'bn' ? 'কাছের স্টোর, রেটিং ও খাবারের রিভিউ দেখে বিশ্বাসযোগ্য জায়গা থেকে অর্ডার করুন।' : 'Compare local stores, ratings and food reviews, then order from the place you trust.'}</p>
          <form className="discover-search" onSubmit={searchStores}>
            <label>{language === 'bn' ? 'বিভাগ' : 'Division'}
              <select value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}><option value="">{language === 'bn' ? 'সব বিভাগ' : 'All divisions'}</option>{divisions.map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <label>{language === 'bn' ? 'জেলা' : 'District'}
              <select value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}><option value="">{language === 'bn' ? 'সব জেলা' : 'All districts'}</option>{(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <button type="submit"><Search size={17} /> {loading ? (language === 'bn' ? 'খোঁজা হচ্ছে...' : 'Searching...') : (language === 'bn' ? 'স্টোর খুঁজুন' : 'Find stores')}</button>
          </form>
          <div className="discover-location"><button type="button" onClick={useLocation}><Navigation size={15} /> {language === 'bn' ? 'আমার বর্তমান লোকেশন ব্যবহার করুন' : 'Use my current location'}</button><small>{language === 'bn' ? 'অনুমতি দিলে লোকেশন ঠিকানা জানতে OpenStreetMap-এ পাঠানো হবে।' : 'With your permission, location is sent to OpenStreetMap to look up the address.'}</small></div>
        </div>
      </section>
      <section className="discover-results">
        <div className="discover-wrap">
          <div className="discover-heading"><h2>{searched ? (language === 'bn' ? 'আপনার কাছের স্টোর' : 'Stores near you') : (language === 'bn' ? 'জনপ্রিয় স্টোর' : 'Popular stores')}</h2><small>{stores.length} {language === 'bn' ? 'টি স্টোর পাওয়া গেছে' : `stores found`}</small></div>
          {error && <p role="alert" style={{ color: '#a12d22' }}>{error}</p>}
          <div className="discover-grid">
            {stores.map((store) => (
              <a className="discover-card" href={`/store/${store.slug}`} key={store.id}>
                <div className="discover-logo">{store.logo_path ? <img src={store.logo_path} alt="" /> : <Store />}</div>
                <div className="discover-card-body">
                  <div className="discover-card-name"><h3>{store.name}</h3><span className="discover-rating"><Star size={15} fill="currentColor" /> {Number(store.review_count) > 0 ? Number(store.average_rating || 0).toFixed(1) : language === 'bn' ? 'নতুন' : 'New'}</span></div>
                  <div className="discover-address"><MapPin size={16} /><span>{[store.detail_location || store.address, store.district, store.division].filter(Boolean).join(', ') || (language === 'bn' ? 'ঠিকানা পাওয়া যায়নি' : 'Location unavailable')}</span></div>
                  {store.food_ratings?.length > 0 && <div className="discover-foods" aria-label="Food ratings">{store.food_ratings.slice(0, 3).map((food) => <span key={food.product_name}>{food.product_name} · ★ {Number(food.average_rating).toFixed(1)} ({food.rating_count})</span>)}</div>}
                  {store.recent_reviews?.[0]?.note && <div className="discover-review"><strong>{language === 'bn' ? 'সাম্প্রতিক মতামত' : 'Recent feedback'} · ★ {store.recent_reviews[0].service_rating}/5</strong>{store.recent_reviews[0].note}</div>}
                  <div className="discover-card-footer"><span>{store.review_count || 0} {language === 'bn' ? 'টি রিভিউ' : 'reviews'}</span><span>{language === 'bn' ? 'স্টোর দেখুন' : 'View store'} <ArrowRight size={14} style={{ verticalAlign: 'middle' }} /></span></div>
                </div>
              </a>
            ))}
            {!stores.length && !loading && <div className="discover-empty"><Store size={28} /><h3>{language === 'bn' ? 'কোনো স্টোর পাওয়া যায়নি' : 'No stores found'}</h3><p>{language === 'bn' ? 'অন্য বিভাগ বা জেলা দিয়ে চেষ্টা করুন।' : 'Try another division or district.'}</p></div>}
          </div>
          {hasMore && <div className="discover-more"><button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? (language === 'bn' ? 'লোড হচ্ছে...' : 'Loading...') : (language === 'bn' ? 'আরও স্টোর দেখুন' : 'Load more stores')}</button></div>}
        </div>
      </section>
      <footer className="discover-footer"><div className="discover-wrap discover-footer-inner"><a className="discover-brand" href="/" style={{ color: 'inherit', textDecoration: 'none' }}><BrandLogo /><span>FoodWell</span></a><span>{language === 'bn' ? 'আপনার এলাকার স্বাদ, এক জায়গায়।' : 'Taste around you, all in one place.'}</span><nav><a href="/login">{language === 'bn' ? 'স্টোর মালিক লগইন' : 'Store owner login'}</a><a href="/for-store-owners">{language === 'bn' ? 'স্টোর খুলুন' : 'Open a store'}</a></nav></div></footer>
      {customerAccessMode && <div className="discover-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCustomerAccessMode('') }}>
        <section className="discover-modal" role="dialog" aria-modal="true" aria-labelledby="customer-access-title">
          <div className="discover-modal-head"><h2 id="customer-access-title">{language === 'bn' ? customerAccessMode === 'login' ? 'কাস্টমার লগইন' : 'কাস্টমার অ্যাকাউন্ট তৈরি' : customerAccessMode === 'login' ? 'Customer login' : 'Create a customer account'}</h2><button className="discover-modal-close" type="button" aria-label={language === 'bn' ? 'বন্ধ করুন' : 'Close'} onClick={() => setCustomerAccessMode('')}>×</button></div>
          <p>{language === 'bn' ? 'একবার অ্যাকাউন্ট তৈরি করুন, তারপর যেকোনো FoodWell স্টোরে অর্ডার দিন।' : 'Create one account and use it to order from any FoodWell store.'}</p>
          <form onSubmit={submitCustomerAccess} className="discover-account-form">
            {customerAccessMode === 'signup' && <label>{language === 'bn' ? 'আপনার নাম' : 'Your name'}<input name="name" autoComplete="name" required maxLength="100" /></label>}
            <label>{language === 'bn' ? 'ফোন নম্বর' : 'Phone number'}<input name="phone" type="tel" autoComplete="tel" required maxLength="40" /></label>
            <label>{language === 'bn' ? '৬–১২ সংখ্যার PIN' : '6–12 digit PIN'}<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{6,12}" minLength="6" maxLength="12" autoComplete={customerAccessMode === 'signup' ? 'new-password' : 'current-password'} required /></label>
            {customerError && <div className="discover-modal-error" role="alert">{customerError}</div>}
            <button type="submit" disabled={customerBusy}>{customerBusy ? (language === 'bn' ? 'অপেক্ষা করুন…' : 'Please wait…') : customerAccessMode === 'signup' ? (language === 'bn' ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create account') : (language === 'bn' ? 'লগইন করুন' : 'Sign in')}</button>
          </form>
        </section>
      </div>}
    </main>
  )
}
