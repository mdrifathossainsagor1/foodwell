import { useEffect, useState } from 'react'
import { ArrowRight, MapPin, Search, Star, Store, Navigation } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'

const divisions = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Barishal', 'Sylhet', 'Rangpur', 'Mymensingh']
const districts = {
  Dhaka: ['Dhaka', 'Gazipur', 'Narayanganj', 'Tangail', 'Manikganj', 'Munshiganj'],
  Chattogram: ['Chattogram', 'Coxs Bazar', 'Cumilla', 'Feni', 'Noakhali'],
  Rajshahi: ['Rajshahi', 'Bogura', 'Pabna', 'Natore'],
  Khulna: ['Khulna', 'Jashore', 'Kushtia', 'Satkhira'],
  Barishal: ['Barishal', 'Bhola', 'Patuakhali'],
  Sylhet: ['Sylhet', 'Moulvibazar', 'Habiganj'],
  Rangpur: ['Rangpur', 'Dinajpur', 'Gaibandha'],
  Mymensingh: ['Mymensingh', 'Jamalpur', 'Netrokona'],
}

export default function DiscoveryLanding({ request, language, onChangeLanguage }) {
  const [division, setDivision] = useState('')
  const [district, setDistrict] = useState('')
  const [area, setArea] = useState('')
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    request('/api/public/stores')
      .then(({ stores: items }) => setStores(items || []))
      .catch((requestError) => setError(requestError.message))
  }, [request])

  const searchStores = async (event) => {
    event?.preventEvent?.()
    event?.preventDefault()
    setLoading(true)
    setSearched(true)
    setError('')
    const params = new URLSearchParams()
    if (division) params.set('division', division)
    if (district) params.set('district', district)
    if (area.trim()) params.set('area', area.trim())
    try {
      const result = await request(`/api/public/stores${params.size ? `?${params}` : ''}`)
      setStores(result.stores || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const useLocation = () => {
    if (!navigator.geolocation) return setError('Location access is not supported.')
    navigator.geolocation.getCurrentPosition(
      () => searchStores(),
      () => setError('Location permission was not granted.')
    )
  }

  return (
    <main className="discover-page">
      <style>{`
        .discover-page{--ink:#112019;--cream:#f7f4ed;--green:#173d30;--gold:#dcb66e;min-height:100vh;background:var(--cream);color:var(--ink);font-family:ui-sans-serif,system-ui,"Noto Sans Bengali",sans-serif}
        .discover-page *{box-sizing:border-box}.discover-nav{height:76px;background:#0a1712;color:#fff}.discover-wrap{width:min(1160px,calc(100% - 32px));margin:auto}.discover-nav-inner{height:76px;display:flex;align-items:center;justify-content:space-between}.discover-brand{display:flex;align-items:center;gap:9px;font-family:Georgia,serif;font-size:1.3rem;font-weight:700}.discover-brand svg{width:34px;height:34px}.discover-actions{display:flex;align-items:center;gap:10px}.discover-actions a{color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:9px 14px;font-size:.82rem;font-weight:700}.discover-actions .owner-link{background:var(--gold);color:#1d1608;border:0}
        .discover-hero{padding:78px 0 44px;background:radial-gradient(circle at 80% 20%,rgba(220,182,110,.22),transparent 30%),#0a1712;color:#fff}.discover-hero h1{font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(2.2rem,6vw,4.6rem);line-height:1.08;margin:0 0 16px;max-width:760px}.discover-hero p{color:rgba(255,255,255,.72);font-size:1.05rem}.discover-search{margin-top:32px;padding:16px;border-radius:22px;background:#fff;display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:10px;box-shadow:0 24px 60px rgba(0,0,0,.22)}.discover-search label{display:grid;gap:5px;color:#667069;font-size:.72rem;font-weight:800}.discover-search select,.discover-search input{width:100%;height:48px;border:1px solid #ddd8cc;border-radius:12px;background:#fbfaf7;color:#112019;padding:0 12px;font:inherit}.discover-search button{align-self:end;height:48px;border:0;border-radius:12px;background:var(--gold);color:#241a09;font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}.discover-location{padding:14px 0 18px;text-align:right}.discover-location button{border:0;background:none;color:#fff;text-decoration:underline;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
        .discover-results{padding:52px 0 80px}.discover-heading{display:flex;justify-content:space-between;align-items:end;margin-bottom:24px}.discover-heading h2{font-family:Georgia,"Noto Serif Bengali",serif;font-size:clamp(1.8rem,4vw,3rem);margin:0}.discover-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.discover-card{display:block;color:inherit;text-decoration:none;background:#fff;border:1px solid #e4dfd3;border-radius:20px;overflow:hidden;transition:.18s}.discover-card:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(17,32,25,.10)}.discover-logo{height:180px;background:linear-gradient(135deg,#e8eadf,#cbd9ce);display:grid;place-items:center;color:#557264;font-size:2rem}.discover-logo img{width:100%;height:100%;object-fit:cover}.discover-card-body{padding:20px}.discover-card-name{display:flex;justify-content:space-between;gap:12px}.discover-card-name h3{margin:0;font-size:1.15rem}.discover-rating{display:flex;align-items:center;gap:5px;color:#80601e;font-weight:800}.discover-address{display:flex;gap:7px;margin-top:12px;color:#67736d;font-size:.88rem}.discover-card-footer{display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:14px;border-top:1px solid #ebe7de}.discover-card-footer span{font-size:.78rem;color:#67736d}.discover-empty{grid-column:1/-1;text-align:center;padding:70px 20px;border:1px dashed #d7d1c2;border-radius:20px;color:#667069}.discover-footer{border-top:1px solid #ddd7c9;padding:28px 0}.discover-footer-inner{display:flex;align-items:center;justify-content:space-between;gap:16px}.discover-footer-links{display:flex;gap:16px;flex-wrap:wrap}.discover-footer a{color:inherit;text-decoration:none;font-size:.85rem}
        @media(max-width:900px){.discover-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.discover-search{grid-template-columns:1fr 1fr}.discover-search button{width:100%}}
        @media(max-width:600px){.discover-wrap{width:calc(100% - 24px)}.discover-nav,.discover-nav-inner{height:68px}.discover-actions a:first-child{display:none}.discover-hero{padding:48px 0 28px}.discover-hero h1{font-size:2.2rem}.discover-search{grid-template-columns:1fr;padding:12px}.discover-location{text-align:left}.discover-grid{grid-template-columns:1fr}.discover-heading{align-items:flex-start;flex-direction:column}.discover-footer-inner{align-items:flex-start;flex-direction:column}.discover-actions{gap:6px}.discover-actions a{padding:8px 10px}}
      `}</style>
      <header className="discover-nav">
        <div className="discover-wrap discover-nav-inner">
          <a className="discover-brand" href="/" style={{ color: '#fff', textDecoration: 'none' }}><BrandLogo /><span>Foodwell</span></a>
          <div className="discover-actions">
            <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
            <a href="/login">Sign in</a>
            <a className="owner-link" href="/for-store-owners">Open a store</a>
          </div>
        </div>
      </header>
      <section className="discover-hero">
        <div className="discover-wrap">
          <h1>Find the right store near you.</h1>
          <p>Compare local stores, ratings and food reviews, then order from the place you trust.</p>
          <form className="discover-search" onSubmit={searchStores}>
            <label>Division
              <select value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}><option value="">All divisions</option>{divisions.map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <label>District
              <select value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}><option value="">All districts</option>{(districts[division] || []).map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <label>Area
              <input value={area} onChange={(event) => setArea(event.target.value)} placeholder="e.g. Mirpur" />
            </label>
            <button type="submit"><Search size={17} /> {loading ? 'Searching...' : 'Find stores'}</button>
          </form>
          <div className="discover-location"><button type="button" onClick={useLocation}><Navigation size={15} /> Use my current location</button></div>
        </div>
      </section>
      <section className="discover-results">
        <div className="discover-wrap">
          <div className="discover-heading"><h2>{searched ? 'Stores near you' : 'Popular stores'}</h2><small>{stores.length} {stores.length === 1 ? 'store' : 'stores'} found</small></div>
          {error && <p role="alert" style={{ color: '#a12d22' }}>{error}</p>}
          <div className="discover-grid">
            {stores.map((store) => (
              <a className="discover-card" href={`/store/${store.slug}`} key={store.id}>
                <div className="discover-logo">{store.logo_path ? <img src={store.logo_path} alt="" /> : <Store />}</div>
                <div className="discover-card-body">
                  <div className="discover-card-name"><h3>{store.name}</h3><span className="discover-rating"><Star size={15} fill="currentColor" /> {Number(store.average_rating || 0).toFixed(1)}</span></div>
                  <div className="discover-address"><MapPin size={16} /><span>{[store.area, store.district, store.division].filter(Boolean).join(', ') || store.address || 'Location unavailable'}</span></div>
                  <div className="discover-card-footer"><span>{store.review_count || 0} reviews</span><span>View store <ArrowRight size={14} style={{ verticalAlign: 'middle' }} /></span></div>
                </div>
              </a>
            ))}
            {!stores.length && !loading && <div className="discover-empty"><Store size={28} /><h3>No stores found</h3><p>Try another division, district or area.</p></div>}
          </div>
        </div>
      </section>
      <footer className="discover-footer"><div className="discover-wrap discover-footer-inner"><a className="discover-brand" href="/" style={{ color: 'inherit', textDecoration: 'none' }}><BrandLogo /><span>Foodwell</span></a><nav className="discover-footer-links"><a href="/contact">Contact Us</a><a href="/faq">FAQ</a><a href="/tutorial">Tutorial / Help</a><a href="/plans">Plans</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/refund">Refund Policy</a></nav></div></footer>
    </main>
  )
}
