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

  const bn = language === 'bn'

  return (
    <main className="dp">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap');
        .dp{--ink:#0c1b15;--forest:#0f3427;--forest2:#174a39;--gold:#c8a04f;--goldsoft:#ead9ab;--paper:#f4f6f1;--muted:#62706a;--line:#e1e5dc;
          min-height:100vh;background:var(--paper);color:var(--ink);font-family:Inter,"Hind Siliguri",ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
        .dp *{box-sizing:border-box}
        .dp a:focus-visible,.dp button:focus-visible,.dp select:focus-visible,.dp input:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
        .dp-wrap{width:min(1180px,calc(100% - 40px));margin:auto}

        /* Hero + nav share one surface */
        .dp-top{position:relative;color:#fff;background:
          radial-gradient(900px 420px at 85% -10%,rgba(200,160,79,.30),transparent 60%),
          radial-gradient(700px 500px at -10% 110%,rgba(23,74,57,.9),transparent 60%),
          linear-gradient(160deg,#0a261c 0%,#0f3427 55%,#0b2a1f 100%)}
        .dp-nav{height:84px;display:flex;align-items:center;justify-content:space-between}
        .dp-brand{display:flex;align-items:center;gap:10px;color:inherit;text-decoration:none;font-family:Fraunces,Georgia,serif;font-size:1.45rem;font-weight:600;letter-spacing:.01em}
        .dp-brand img{width:36px;height:36px;border-radius:10px;object-fit:cover}
        .dp-actions{display:flex;align-items:center;gap:10px}
        .dp-actions button{height:40px;padding:0 18px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#fff;font:600 .84rem inherit;font-family:inherit;white-space:nowrap;cursor:pointer;backdrop-filter:blur(8px);transition:background .2s,border-color .2s}
        .dp-actions button:hover{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.4)}
        .dp-actions button:last-child:not(:only-child){background:var(--gold);border-color:var(--gold);color:#1e1606}
        .dp-actions button:last-child:not(:only-child):hover{background:#d6b061}
        .dp-greet{max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--goldsoft);font-size:.86rem;font-weight:600}

        .dp-hero{padding:64px 0 0;position:relative}
        .dp-hero h1{font-family:Fraunces,"Hind Siliguri",Georgia,serif;font-weight:500;font-size:clamp(2.5rem,6.4vw,5rem);line-height:1.04;letter-spacing:-.02em;margin:0 0 20px;max-width:820px}
        .dp-hero p{margin:0;max-width:560px;color:rgba(255,255,255,.72);font-size:1.08rem;line-height:1.65}
        .dp-rise{opacity:0;transform:translateY(14px);animation:dpRise .8s cubic-bezier(.2,.7,.2,1) forwards}
        .dp-rise.d1{animation-delay:.12s}.dp-rise.d2{animation-delay:.26s}
        @keyframes dpRise{to{opacity:1;transform:none}}

        /* Floating search panel overlapping results */
        .dp-panel{position:relative;z-index:3;margin:44px 0 -64px;padding:14px;border-radius:26px;background:rgba(255,255,255,.96);box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 30px 70px -20px rgba(4,20,14,.55),0 0 0 1px rgba(200,160,79,.25)}
        .dp-search{display:grid;grid-template-columns:1fr 1fr auto;gap:10px}
        .dp-search label{display:grid;gap:6px;padding:10px 14px 0;border-radius:16px;background:#f6f7f3;border:1px solid var(--line);color:var(--muted);font-size:.74rem;font-weight:600;transition:border-color .2s,background .2s}
        .dp-search label:focus-within{border-color:var(--gold);background:#fff}
        .dp-search select{width:100%;height:36px;border:0;background:transparent;color:var(--ink);font:600 .98rem inherit;font-family:inherit;padding:0;cursor:pointer;outline:0}
        .dp-search select:disabled{opacity:.5;cursor:not-allowed}
        .dp-search button{min-width:170px;height:auto;border:0;border-radius:16px;background:linear-gradient(135deg,#0f3427,#174a39);color:#fff;font:700 .95rem inherit;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:9px;cursor:pointer;padding:0 26px;transition:transform .15s,box-shadow .2s;box-shadow:0 10px 24px -10px rgba(15,52,39,.8)}
        .dp-search button:hover{box-shadow:0 14px 28px -10px rgba(15,52,39,.9)}
        .dp-search button:active{transform:scale(.98)}
        .dp-loc{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 8px 4px}
        .dp-loc button{display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--forest);font:600 .82rem inherit;font-family:inherit;cursor:pointer;transition:border-color .2s,background .2s}
        .dp-loc button:hover{border-color:var(--gold);background:#fbf7ec}
        .dp-loc small{color:var(--muted);font-size:.76rem;line-height:1.4}

        /* Results */
        .dp-results{padding:120px 0 96px}
        .dp-heading{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:30px}
        .dp-heading h2{font-family:Fraunces,"Hind Siliguri",Georgia,serif;font-weight:500;font-size:clamp(1.9rem,4vw,2.8rem);letter-spacing:-.015em;margin:0}
        .dp-heading small{color:var(--muted);font-size:.9rem;font-weight:500}
        .dp-error{padding:12px 16px;border-radius:12px;background:#fff1ee;color:#a12d22;font-size:.9rem;margin:0 0 20px}
        .dp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:26px}
        .dp-card{display:flex;flex-direction:column;color:inherit;text-decoration:none;background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 0 0 1px var(--line),0 12px 30px -18px rgba(15,52,39,.25);transition:box-shadow .25s,transform .25s}
        .dp-card:hover{transform:translateY(-4px);box-shadow:0 0 0 1px rgba(200,160,79,.55),0 28px 50px -24px rgba(15,52,39,.4)}
        .dp-media{position:relative;height:210px;overflow:hidden;background:linear-gradient(135deg,#dfe6dc,#c4d3c7);display:grid;place-items:center;color:#5a7667}
        .dp-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s cubic-bezier(.2,.7,.2,1)}
        .dp-card:hover .dp-media img{transform:scale(1.06)}
        .dp-media::after{content:"";position:absolute;inset:auto 0 0 0;height:45%;background:linear-gradient(to top,rgba(8,26,19,.55),transparent);pointer-events:none}
        .dp-badge{position:absolute;z-index:2;top:14px;right:14px;display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;background:rgba(255,255,255,.92);backdrop-filter:blur(6px);color:#6e5014;font-size:.82rem;font-weight:700;box-shadow:0 6px 16px -8px rgba(0,0,0,.4)}
        .dp-body{display:flex;flex-direction:column;flex:1;padding:22px 22px 20px}
        .dp-body h3{margin:0;font-family:Fraunces,"Hind Siliguri",Georgia,serif;font-weight:600;font-size:1.3rem;letter-spacing:-.01em;line-height:1.25}
        .dp-addr{display:flex;gap:7px;margin-top:10px;color:var(--muted);font-size:.88rem;line-height:1.5}
        .dp-addr svg{flex:none;margin-top:3px;color:var(--gold)}
        .dp-foods{display:flex;flex-wrap:wrap;gap:7px;margin-top:16px}
        .dp-foods span{padding:6px 11px;border-radius:999px;background:#f3efe2;color:#5e4818;font-size:.76rem;font-weight:600}
        .dp-review{margin-top:16px;padding:14px 16px;border-radius:14px;background:#f5f7f2;border-left:3px solid var(--gold);color:#4a5a52;font-size:.84rem;line-height:1.55}
        .dp-review strong{display:block;margin-bottom:4px;color:var(--forest);font-size:.8rem}
        .dp-foot{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:18px}
        .dp-foot span:first-child{color:var(--muted);font-size:.8rem}
        .dp-go{display:inline-flex;align-items:center;gap:6px;color:var(--forest);font-size:.85rem;font-weight:700}
        .dp-go svg{transition:transform .2s}
        .dp-card:hover .dp-go svg{transform:translateX(4px)}
        .dp-empty{grid-column:1/-1;text-align:center;padding:80px 20px;border:1px dashed #cfd5c8;border-radius:24px;color:var(--muted);background:rgba(255,255,255,.5)}
        .dp-empty h3{margin:12px 0 4px;color:var(--ink);font-family:Fraunces,"Hind Siliguri",Georgia,serif}
        .dp-empty p{margin:0}
        .dp-more{display:flex;justify-content:center;margin-top:40px}
        .dp-more button{height:52px;padding:0 32px;border-radius:999px;border:1px solid var(--forest);background:transparent;color:var(--forest);font:700 .92rem inherit;font-family:inherit;cursor:pointer;transition:background .2s,color .2s}
        .dp-more button:hover:not(:disabled){background:var(--forest);color:#fff}
        .dp-more button:disabled{opacity:.6;cursor:wait}

        /* Footer */
        .dp-footer{background:linear-gradient(160deg,#0a261c,#0f3427);color:#fff;padding:44px 0;position:relative}
        .dp-footer::before{content:"";position:absolute;inset:0 0 auto 0;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent);opacity:.6}
        .dp-footer-inner{display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap}
        .dp-footer-copy{display:grid;gap:8px}
        .dp-footer-copy span{color:rgba(255,255,255,.62);font-size:.9rem}
        .dp-open{display:inline-flex;align-items:center;gap:9px;height:50px;padding:0 26px;border-radius:999px;background:var(--gold);color:#1e1606;text-decoration:none;font-weight:700;font-size:.92rem;box-shadow:0 14px 30px -14px rgba(200,160,79,.8);transition:background .2s,transform .15s}
        .dp-open:hover{background:#d8b366}
        .dp-open:active{transform:scale(.98)}

        /* Modal */
        .dp-backdrop{position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:18px;background:rgba(5,18,12,.7);backdrop-filter:blur(6px)}
        .dp-modal{width:min(480px,100%);max-height:min(88vh,720px);overflow:auto;padding:30px;border-radius:26px;background:#fff;color:var(--ink);box-shadow:0 40px 100px -20px rgba(0,0,0,.5);animation:dpPop .25s cubic-bezier(.2,.7,.2,1)}
        @keyframes dpPop{from{opacity:0;transform:translateY(10px) scale(.98)}}
        .dp-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}
        .dp-modal h2{margin:0;font-family:Fraunces,"Hind Siliguri",Georgia,serif;font-weight:500;font-size:1.6rem;letter-spacing:-.01em}
        .dp-modal p{margin:10px 0 20px;color:var(--muted);font-size:.92rem;line-height:1.55}
        .dp-close{flex:none;border:0;background:#f1f3ed;border-radius:50%;width:38px;height:38px;font-size:1.3rem;color:var(--forest);cursor:pointer}
        .dp-close:hover{background:#e6eadf}
        .dp-form{display:grid;gap:14px}
        .dp-form label{display:grid;gap:7px;color:#33443b;font-size:.82rem;font-weight:600}
        .dp-form input{width:100%;min-height:50px;padding:10px 14px;border:1px solid #d9dfd6;border-radius:14px;background:#fafbf8;color:var(--ink);font:inherit;font-size:16px;transition:border-color .2s,background .2s}
        .dp-form input:focus{outline:0;border-color:var(--gold);background:#fff;box-shadow:0 0 0 3px rgba(200,160,79,.22)}
        .dp-form button{min-height:52px;border:0;border-radius:14px;background:linear-gradient(135deg,#0f3427,#174a39);color:#fff;font:700 .95rem inherit;font-family:inherit;cursor:pointer;box-shadow:0 12px 26px -12px rgba(15,52,39,.8)}
        .dp-form button:disabled{opacity:.65;cursor:wait}
        .dp-modal-error{padding:11px 14px;border-radius:12px;background:#fff1ee;color:#9e3129;font-size:.85rem}

        @media(max-width:960px){.dp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dp-search{grid-template-columns:1fr 1fr}.dp-search button{grid-column:1/-1;min-height:54px}}
        @media(max-width:600px){
          .dp-wrap{width:calc(100% - 28px)}
          .dp-nav{height:68px}.dp-brand{font-size:1.2rem}.dp-brand img{width:30px;height:30px}
          .dp-actions{gap:6px}.dp-actions button{height:36px;padding:0 12px;font-size:.76rem}.dp-greet{max-width:90px;font-size:.74rem}
          .dp-hero{padding-top:36px}.dp-hero p{font-size:.98rem}
          .dp-panel{margin:30px 0 -48px;padding:10px;border-radius:22px}
          .dp-search{grid-template-columns:1fr}
          .dp-results{padding:92px 0 64px}
          .dp-heading{flex-direction:column;align-items:flex-start;gap:6px}
          .dp-grid{grid-template-columns:1fr;gap:20px}
          .dp-media{height:190px}
          .dp-footer-inner{flex-direction:column;align-items:flex-start}
          .dp-open{width:100%;justify-content:center}
          .dp-modal{padding:22px}
        }
        @media(max-width:360px){.dp-nav .dp-brand span{display:none}}
        @media(prefers-reduced-motion:reduce){.dp *,.dp-rise{animation:none!important;transition:none!important}.dp-rise{opacity:1;transform:none}}
      `}</style>

      <div className="dp-top">
        <div className="dp-wrap">
          <header className="dp-nav">
            <a className="dp-brand" href="/"><BrandLogo /><span>FoodWell</span></a>
            <div className="dp-actions">
              <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
              {customer ? (
                <>
                  <span className="dp-greet">{bn ? `স্বাগতম, ${customer.name}` : `Hi, ${customer.name}`}</span>
                  <button type="button" disabled={customerBusy} onClick={signOutCustomer}>{bn ? 'লগআউট' : 'Sign out'}</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => { setCustomerAccessMode('login'); setCustomerError('') }}>{bn ? 'লগইন' : 'Login'}</button>
                  <button type="button" onClick={() => { setCustomerAccessMode('signup'); setCustomerError('') }}>{bn ? 'সাইন আপ' : 'Sign up'}</button>
                </>
              )}
            </div>
          </header>

          <section className="dp-hero">
            <h1 className="dp-rise">{bn ? 'আপনার কাছের সঠিক স্টোর খুঁজুন।' : 'Find the right store near you.'}</h1>
            <p className="dp-rise d1">{bn ? 'কাছের স্টোর, রেটিং ও খাবারের রিভিউ দেখে বিশ্বাসযোগ্য জায়গা থেকে অর্ডার করুন।' : 'Compare local stores, ratings and food reviews, then order from the place you trust.'}</p>

            <div className="dp-panel dp-rise d2">
              <form className="dp-search" onSubmit={searchStores}>
                <label>{bn ? 'বিভাগ' : 'Division'}
                  <select value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}>
                    <option value="">{bn ? 'সব বিভাগ' : 'All divisions'}</option>
                    {divisions.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>{bn ? 'জেলা' : 'District'}
                  <select value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}>
                    <option value="">{bn ? 'সব জেলা' : 'All districts'}</option>
                    {(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <button type="submit"><Search size={18} /> {loading ? (bn ? 'খোঁজা হচ্ছে...' : 'Searching...') : (bn ? 'স্টোর খুঁজুন' : 'Find stores')}</button>
              </form>
              <div className="dp-loc">
                <button type="button" onClick={useLocation}><Navigation size={14} /> {bn ? 'আমার বর্তমান লোকেশন ব্যবহার করুন' : 'Use my current location'}</button>
                <small>{bn ? 'অনুমতি দিলে লোকেশন ঠিকানা জানতে OpenStreetMap-এ পাঠানো হবে।' : 'With your permission, location is sent to OpenStreetMap to look up the address.'}</small>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section className="dp-results">
        <div className="dp-wrap">
          <div className="dp-heading">
            <h2>{searched ? (bn ? 'আপনার কাছের স্টোর' : 'Stores near you') : (bn ? 'জনপ্রিয় স্টোর' : 'Popular stores')}</h2>
            <small>{stores.length} {bn ? 'টি স্টোর পাওয়া গেছে' : 'stores found'}</small>
          </div>
          {error && <p role="alert" className="dp-error">{error}</p>}
          <div className="dp-grid">
            {stores.map((store) => (
              <a className="dp-card" href={`/store/${store.slug}`} key={store.id}>
                <div className="dp-media">
                  {store.logo_path ? <img src={store.logo_path} alt="" /> : <Store size={34} />}
                  <span className="dp-badge"><Star size={14} fill="currentColor" /> {Number(store.review_count) > 0 ? Number(store.average_rating || 0).toFixed(1) : bn ? 'নতুন' : 'New'}</span>
                </div>
                <div className="dp-body">
                  <h3>{store.name}</h3>
                  <div className="dp-addr"><MapPin size={15} /><span>{[store.detail_location || store.address, store.district, store.division].filter(Boolean).join(', ') || (bn ? 'ঠিকানা পাওয়া যায়নি' : 'Location unavailable')}</span></div>
                  {store.food_ratings?.length > 0 && <div className="dp-foods" aria-label="Food ratings">{store.food_ratings.slice(0, 3).map((food) => <span key={food.product_name}>{food.product_name} · ★ {Number(food.average_rating).toFixed(1)} ({food.rating_count})</span>)}</div>}
                  {store.recent_reviews?.[0]?.note && <div className="dp-review"><strong>{bn ? 'সাম্প্রতিক মতামত' : 'Recent feedback'} · ★ {store.recent_reviews[0].service_rating}/5</strong>{store.recent_reviews[0].note}</div>}
                  <div className="dp-foot"><span>{store.review_count || 0} {bn ? 'টি রিভিউ' : 'reviews'}</span><span className="dp-go">{bn ? 'স্টোর দেখুন' : 'View store'} <ArrowRight size={15} /></span></div>
                </div>
              </a>
            ))}
            {!stores.length && !loading && <div className="dp-empty"><Store size={30} /><h3>{bn ? 'কোনো স্টোর পাওয়া যায়নি' : 'No stores found'}</h3><p>{bn ? 'অন্য বিভাগ বা জেলা দিয়ে চেষ্টা করুন।' : 'Try another division or district.'}</p></div>}
          </div>
          {hasMore && <div className="dp-more"><button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? (bn ? 'লোড হচ্ছে...' : 'Loading...') : (bn ? 'আরও স্টোর দেখুন' : 'Load more stores')}</button></div>}
        </div>
      </section>

      <footer className="dp-footer">
        <div className="dp-wrap dp-footer-inner">
          <div className="dp-footer-copy">
            <a className="dp-brand" href="/"><BrandLogo /><span>FoodWell</span></a>
            <span>{bn ? 'আপনার এলাকার স্বাদ, এক জায়গায়।' : 'Taste around you, all in one place.'}</span>
          </div>
          <a className="dp-open" href="/for-store-owners">{bn ? 'স্টোর খুলুন' : 'Open a store'} <ArrowRight size={16} /></a>
        </div>
      </footer>

      {customerAccessMode && (
        <div className="dp-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCustomerAccessMode('') }}>
          <section className="dp-modal" role="dialog" aria-modal="true" aria-labelledby="customer-access-title">
            <div className="dp-modal-head">
              <h2 id="customer-access-title">{bn ? customerAccessMode === 'login' ? 'কাস্টমার লগইন' : 'কাস্টমার অ্যাকাউন্ট তৈরি' : customerAccessMode === 'login' ? 'Customer login' : 'Create a customer account'}</h2>
              <button className="dp-close" type="button" aria-label={bn ? 'বন্ধ করুন' : 'Close'} onClick={() => setCustomerAccessMode('')}>×</button>
            </div>
            <p>{bn ? 'একবার অ্যাকাউন্ট তৈরি করুন, তারপর যেকোনো FoodWell স্টোরে অর্ডার দিন।' : 'Create one account and use it to order from any FoodWell store.'}</p>
            <form onSubmit={submitCustomerAccess} className="dp-form">
              {customerAccessMode === 'signup' && <label>{bn ? 'আপনার নাম' : 'Your name'}<input name="name" autoComplete="name" required maxLength="100" /></label>}
              <label>{bn ? 'ফোন নম্বর' : 'Phone number'}<input name="phone" type="tel" autoComplete="tel" required maxLength="40" /></label>
              <label>{bn ? '৬–১২ সংখ্যার PIN' : '6–12 digit PIN'}<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{6,12}" minLength="6" maxLength="12" autoComplete={customerAccessMode === 'signup' ? 'new-password' : 'current-password'} required /></label>
              {customerError && <div className="dp-modal-error" role="alert">{customerError}</div>}
              <button type="submit" disabled={customerBusy}>{customerBusy ? (bn ? 'অপেক্ষা করুন…' : 'Please wait…') : customerAccessMode === 'signup' ? (bn ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create account') : (bn ? 'লগইন করুন' : 'Sign in')}</button>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}