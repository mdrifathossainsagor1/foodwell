import { useEffect, useState } from 'react'
import { ArrowRight, MapPin, Search, Star, Store, Navigation } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import { districtsByDivision, divisions, reverseGeocodeBangladesh } from '../locationData'

export default function DiscoveryLanding({ request, language, onChangeLanguage }) {
  const [division, setDivision] = useState('')
  const [district, setDistrict] = useState('')
  const [area, setArea] = useState('')
  const [areaSuggestions, setAreaSuggestions] = useState({ key: '', areas: [] })
  const [areaLoadError, setAreaLoadError] = useState('')
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    request('/api/public/stores?limit=24&offset=0')
      .then(({ stores: items, hasMore: more }) => {
        setStores(items || [])
        setHasMore(Boolean(more))
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false))
  }, [request])

  useEffect(() => {
    if (!division || !district) return undefined
    let active = true
    const key = `${division}|${district}`
    const params = new URLSearchParams({ division, district })
    request(`/api/public/areas?${params}`)
      .then(({ areas: items }) => {
        if (active) {
          setAreaSuggestions({ key, areas: items || [] })
          setAreaLoadError('')
        }
      })
      .catch((requestError) => { if (active) setAreaLoadError(requestError.message) })
    return () => { active = false }
  }, [request, division, district])

  const areaOptions = areaSuggestions.key === `${division}|${district}` ? areaSuggestions.areas : []

  const searchStores = async (event, location = null) => {
    event?.preventDefault()
    setLoading(true)
    setSearched(true)
    setError('')
    const params = new URLSearchParams()
    if (location?.division || division) params.set('division', location?.division || division)
    if (location?.district || district) params.set('district', location?.district || district)
    if ((location?.area || area).trim()) params.set('area', (location?.area || area).trim())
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
        setArea(location.area)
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
    if (area.trim()) params.set('area', area.trim())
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

  return (
    <main className="discover-page">
      <style>{`
        .discover-page{--ink:#112019;--cream:#f7f4ed;--green:#173d30;--gold:#dcb66e;min-height:100vh;background:var(--cream);color:var(--ink);font-family:ui-sans-serif,system-ui,"Noto Sans Bengali",sans-serif}
        .discover-page *{box-sizing:border-box}.discover-nav{height:76px;background:#0a1712;color:#fff}.discover-wrap{width:min(1160px,calc(100% - 32px));margin:auto}.discover-nav-inner{height:76px;display:flex;align-items:center;justify-content:space-between}.discover-brand{display:flex;align-items:center;gap:9px;font-family:Georgia,serif;font-size:1.3rem;font-weight:700}.discover-brand img{width:34px;height:34px;flex:0 0 34px;object-fit:cover;border-radius:8px}.discover-actions{display:flex;align-items:center;gap:10px}.discover-actions a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:9px 14px;font-size:.82rem;font-weight:700}.discover-actions .owner-link{background:var(--gold);color:#1d1608;border:0}
        .discover-hero{padding:78px 0 44px;background:radial-gradient(circle at 80% 20%,rgba(220,182,110,.22),transparent 30%),#0a1712;color:#fff}.discover-hero h1{font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(2.2rem,6vw,4.6rem);line-height:1.08;margin:0 0 16px;max-width:760px}.discover-hero p{color:rgba(255,255,255,.72);font-size:1.05rem}.discover-search{margin-top:32px;padding:16px;border-radius:22px;background:#fff;display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:10px;box-shadow:0 24px 60px rgba(0,0,0,.22)}.discover-search label{display:grid;gap:5px;color:#667069;font-size:.72rem;font-weight:800}        .discover-search select,.discover-search input{width:100%;height:48px;border:1px solid #ddd8cc;border-radius:12px;background:#fbfaf7;color:#112019;padding:0 12px;font:inherit}.discover-search button{align-self:end;height:48px;border:0;border-radius:12px;background:var(--gold);color:#241a09;font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}.discover-location{padding:14px 0 18px;text-align:right}.discover-location button{border:0;background:none;color:#fff;text-decoration:underline;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
        .discover-results{padding:52px 0 80px}.discover-heading{display:flex;justify-content:space-between;align-items:end;margin-bottom:24px}.discover-heading h2{font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(1.8rem,4vw,3rem);margin:0}.discover-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.discover-card{display:block;color:inherit;text-decoration:none;background:#fff;border:1px solid #e4dfd3;border-radius:20px;overflow:hidden;transition:.18s}.discover-card:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(17,32,25,.10)}.discover-logo{height:180px;background:linear-gradient(135deg,#e8eadf,#cbd9ce);display:grid;place-items:center;color:#557264;font-size:2rem}.discover-logo img{width:100%;height:100%;object-fit:cover}.discover-card-body{padding:20px}.discover-card-name{display:flex;justify-content:space-between;gap:12px}.discover-card-name h3{margin:0;font-size:1.15rem}.discover-rating{display:flex;align-items:center;gap:5px;color:#80601e;font-weight:800}.discover-address{display:flex;gap:7px;margin-top:12px;color:#67736d;font-size:.88rem}.discover-card-footer{display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:14px;border-top:1px solid #ebe7de}.discover-card-footer span{font-size:.78rem;color:#67736d}.discover-foods{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}.discover-foods span{padding:5px 8px;border-radius:99px;background:#f1eee5;font-size:.72rem;color:#634d21}.discover-review{margin-top:12px;padding:12px;border-radius:12px;background:#f7f5ef;color:#536058;font-size:.8rem}.discover-review strong{display:block;margin-bottom:4px;color:#25382e}.discover-more{display:flex;justify-content:center;margin-top:28px}.discover-more button{min-height:48px;padding:0 22px;border:1px solid #d5cfbf;border-radius:99px;background:#fff;color:#173d30;font-weight:750;cursor:pointer}.discover-empty{grid-column:1/-1;text-align:center;padding:70px 20px;border:1px dashed #d7d1c2;border-radius:20px;color:#667069}.discover-footer{border-top:1px solid #ddd7c9;padding:28px 0}.discover-footer-inner{display:flex;align-items:center;justify-content:space-between;gap:16px}.discover-footer-links{display:flex;gap:16px;flex-wrap:wrap}.discover-footer a{color:inherit;text-decoration:none;font-size:.85rem}
        @media(max-width:900px){.discover-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.discover-search{grid-template-columns:1fr 1fr}.discover-search button{width:100%}}
        @media(max-width:600px){.discover-wrap{width:calc(100% - 24px)}.discover-nav,.discover-nav-inner{height:68px}.discover-brand{gap:6px;font-size:1.1rem}.discover-actions>a:first-of-type{display:none}.discover-hero{padding:48px 0 28px}.discover-hero h1{font-size:2.2rem}.discover-search{grid-template-columns:1fr;padding:12px}.discover-location{text-align:left}.discover-grid{grid-template-columns:1fr}.discover-heading{align-items:flex-start;flex-direction:column}.discover-footer-inner{align-items:flex-start;flex-direction:column}.discover-actions{gap:6px}.discover-actions a{padding:8px 10px}}
      `}</style>
      <header className="discover-nav">
        <div className="discover-wrap discover-nav-inner">
          <a className="discover-brand" href="/" style={{ color: '#fff', textDecoration: 'none' }}><BrandLogo /><span>FoodWell</span></a>
          <div className="discover-actions">
            <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
            <a href="/login">Sign in</a>
            <a className="owner-link" href="/for-store-owners">Open a store</a>
          </div>
        </div>
      </header>
      <section className="discover-hero">
        <div className="discover-wrap">
          <h1>{language === 'bn' ? 'আপনার কাছের সঠিক স্টোর খুঁজুন।' : 'Find the right store near you.'}</h1>
          <p>{language === 'bn' ? 'কাছের স্টোর, রেটিং ও খাবারের রিভিউ দেখে বিশ্বাসযোগ্য জায়গা থেকে অর্ডার করুন।' : 'Compare local stores, ratings and food reviews, then order from the place you trust.'}</p>
          <form className="discover-search" onSubmit={searchStores}>
            <label>Division
              <select value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}><option value="">{language === 'bn' ? 'সব বিভাগ' : 'All divisions'}</option>{divisions.map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <label>District
              <select value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}><option value="">{language === 'bn' ? 'সব জেলা' : 'All districts'}</option>{(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <label>Area
              <input list="discovery-area-options" value={area} onChange={(event) => setArea(event.target.value)} placeholder={language === 'bn' ? 'এলাকা বাছুন বা লিখুন' : 'Choose or enter an area'} />
            </label>
            <datalist id="discovery-area-options">{areaOptions.map((item) => <option value={item} key={item} />)}</datalist>
            <button type="submit"><Search size={17} /> {loading ? 'Searching...' : 'Find stores'}</button>
          </form>
          {areaLoadError && division && district && <small role="alert" style={{ color: '#ffc8c2' }}>{areaLoadError}. {language === 'bn' ? 'এলাকা নিজেও লিখতে পারেন।' : 'You can still enter an area manually.'}</small>}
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
                  <div className="discover-address"><MapPin size={16} /><span>{[store.area, store.district, store.division].filter(Boolean).join(', ') || store.address || 'Location unavailable'}</span></div>
                  {store.food_ratings?.length > 0 && <div className="discover-foods" aria-label="Food ratings">{store.food_ratings.slice(0, 3).map((food) => <span key={food.product_name}>{food.product_name} · ★ {Number(food.average_rating).toFixed(1)} ({food.rating_count})</span>)}</div>}
                  {store.recent_reviews?.[0]?.note && <div className="discover-review"><strong>{language === 'bn' ? 'সাম্প্রতিক মতামত' : 'Recent feedback'} · ★ {store.recent_reviews[0].service_rating}/5</strong>{store.recent_reviews[0].note}</div>}
                  <div className="discover-card-footer"><span>{store.review_count || 0} {language === 'bn' ? 'টি রিভিউ' : 'reviews'}</span><span>{language === 'bn' ? 'স্টোর দেখুন' : 'View store'} <ArrowRight size={14} style={{ verticalAlign: 'middle' }} /></span></div>
                </div>
              </a>
            ))}
            {!stores.length && !loading && <div className="discover-empty"><Store size={28} /><h3>{language === 'bn' ? 'কোনো স্টোর পাওয়া যায়নি' : 'No stores found'}</h3><p>{language === 'bn' ? 'অন্য বিভাগ, জেলা বা এলাকা দিয়ে চেষ্টা করুন।' : 'Try another division, district or area.'}</p></div>}
          </div>
          {hasMore && <div className="discover-more"><button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? (language === 'bn' ? 'লোড হচ্ছে...' : 'Loading...') : (language === 'bn' ? 'আরও স্টোর দেখুন' : 'Load more stores')}</button></div>}
        </div>
      </section>
      <footer className="discover-footer"><div className="discover-wrap discover-footer-inner"><a className="discover-brand" href="/" style={{ color: 'inherit', textDecoration: 'none' }}><BrandLogo /><span>FoodWell</span></a><span>{language === 'bn' ? 'আপনার এলাকার স্বাদ, এক জায়গায়।' : 'Taste around you, all in one place.'}</span><a href="/for-store-owners">{language === 'bn' ? 'স্টোর পার্টনার হোন' : 'Become a store partner'}</a></div></footer>
    </main>
  )
}
