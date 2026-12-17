import { memo, useEffect, useState } from 'react'
import { Link, useLocation as useRouterLocation } from 'react-router-dom'
import { ArrowRight, LogIn, LogOut, MapPin, Navigation, Search, Star, Store, UserRoundPlus, UserRound } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import ActiveOrderTrackingSection from '../components/ActiveOrderTrackingSection'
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

.dp-top{position:relative;overflow:hidden;background:radial-gradient(ellipse at 84% 32%,rgba(201,162,79,.2),transparent 32%),radial-gradient(ellipse at 0 100%,rgba(55,128,91,.38),transparent 46%),linear-gradient(145deg,#06180f,#0f3a2b 58%,#08211a);color:#fff}
.dp-top::before{position:absolute;inset:0;content:"";pointer-events:none;opacity:.14;background-image:radial-gradient(rgba(255,255,255,.5) .7px,transparent .7px);background-size:22px 22px;mask-image:linear-gradient(90deg,transparent 35%,#000)}
.dp-nav{position:sticky;top:0;z-index:20;background:rgba(6,24,15,.78);border-bottom:1px solid rgba(255,255,255,.1);backdrop-filter:blur(16px)}
.dp-nav-in{height:72px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.dp-brand{display:flex;align-items:center;gap:10px;color:inherit;text-decoration:none;font:600 1.3rem var(--serif);letter-spacing:.01em}
.dp-brand img{width:30px;height:30px;border-radius:9px;object-fit:cover}
.dp-actions{display:flex;align-items:center;gap:6px}
.dp-icon-btn{width:42px;height:42px;display:inline-flex;flex:none;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.24);border-radius:50%;background:rgba(255,255,255,.04);color:#fff;text-decoration:none;cursor:pointer}
.dp-icon-btn:hover{border-color:rgba(230,207,148,.65);background:rgba(255,255,255,.12)}
.dp-icon-btn.gold{border-color:var(--gold);background:linear-gradient(135deg,#e6cf94,#c9a24f);color:#1e1606;box-shadow:0 7px 18px rgba(201,162,79,.2)}
.dp-icon-btn.gold:hover{background:#e6cf94}

.dp-hero{position:relative;z-index:1;padding:64px 0 0}
.dp-hero-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(280px,.9fr);align-items:center;gap:26px}
.dp-hero-copy{position:relative;z-index:1;max-width:640px;padding-bottom:24px}
.dp-hero-eyebrow{display:inline-flex;align-items:center;gap:9px;margin-bottom:20px;padding:8px 13px;border:1px solid rgba(230,207,148,.24);border-radius:999px;background:rgba(255,255,255,.055);color:var(--gold2);font-size:.68rem;font-weight:750;letter-spacing:.13em;text-transform:uppercase}
.dp-hero-eyebrow i{width:7px;height:7px;border-radius:50%;background:var(--gold);box-shadow:0 0 0 4px rgba(201,162,79,.16)}
.dp-hero h1{margin:0 0 19px;font:500 clamp(2.8rem,5.3vw,5.2rem)/1.02 var(--serif);letter-spacing:-.04em;max-width:11ch;text-wrap:balance}
.dp-hero h1 em{color:var(--gold2);font-weight:500}
.dp-hero p{margin:0;max-width:34rem;color:rgba(255,255,255,.72);font-size:1rem;line-height:1.8}
.dp-proof{display:flex;align-items:center;gap:22px;margin-top:30px}
.dp-proof-item{display:grid;gap:3px}
.dp-proof-item strong{font:500 1.2rem var(--serif);color:#fff}
.dp-proof-item span{color:rgba(255,255,255,.58);font-size:.65rem;letter-spacing:.07em;text-transform:uppercase}
.dp-proof-divider{width:1px;height:31px;background:rgba(255,255,255,.18)}
.dp-hero-art{position:relative;display:grid;place-items:center;min-height:320px}
.dp-orbit{position:absolute;width:min(29vw,350px);aspect-ratio:1;border:1px solid rgba(230,207,148,.18);border-radius:50%}
.dp-orbit::before,.dp-orbit::after{position:absolute;width:9px;height:9px;border-radius:50%;background:var(--gold2);content:"";box-shadow:0 0 18px rgba(230,207,148,.7)}
.dp-orbit::before{top:14%;left:18%}.dp-orbit::after{right:7%;bottom:27%;width:6px;height:6px}
.dp-plate{position:relative;width:min(25vw,285px);aspect-ratio:1;border:1px solid rgba(255,255,255,.72);border-radius:50%;background:radial-gradient(circle,#f9f7ef 0 32%,#ded9ca 32.5% 35%,#fff 35.5% 50%,rgba(230,207,148,.88) 50.5% 52%,rgba(255,255,255,.09) 52.5% 100%);box-shadow:0 34px 80px rgba(0,0,0,.28),inset 0 0 14px rgba(255,255,255,.5)}
.dp-plate::before{position:absolute;inset:34%;border-radius:50%;content:"";background:radial-gradient(circle at 29% 33%,#efc85f 0 9%,transparent 10%),radial-gradient(circle at 68% 29%,#d86f46 0 10%,transparent 11%),radial-gradient(circle at 48% 56%,#417a52 0 13%,transparent 14%),radial-gradient(circle at 72% 69%,#e9b957 0 8%,transparent 9%),radial-gradient(circle at 28% 72%,#56895b 0 10%,transparent 11%),radial-gradient(circle at 50% 50%,#f0e2b9 0 60%,transparent 62%);filter:drop-shadow(0 5px 8px rgba(18,44,28,.2))}
.dp-plate::after{position:absolute;inset:20%;border:1px solid rgba(255,255,255,.7);border-radius:50%;content:""}
.dp-art-card{position:absolute;right:2%;bottom:8%;display:grid;gap:7px;width:210px;padding:17px 19px;border:1px solid rgba(255,255,255,.52);border-radius:17px;background:rgba(255,255,255,.94);color:var(--ink);box-shadow:0 18px 45px rgba(0,0,0,.22);transform:rotate(-3deg)}
.dp-art-card>span{color:#85601f;font-size:.57rem;font-weight:800;letter-spacing:.15em}
.dp-art-card>strong{font:500 1.28rem/1.1 var(--serif)}
.dp-art-card>div{display:flex;align-items:center;gap:8px;padding-top:7px;border-top:1px solid var(--line)}
.dp-art-stars{color:#b78934;font-size:.72rem;letter-spacing:.08em}
.dp-art-card small{color:var(--muted);font-size:.62rem}

.dp-panel{position:relative;z-index:2;margin:12px 0 -48px;padding:22px 24px 16px;border:1px solid rgba(255,255,255,.68);border-radius:24px;background:rgba(255,255,255,.98);box-shadow:0 24px 65px rgba(0,0,0,.2),0 2px 6px rgba(23,47,34,.05)}
.dp-search-intro{display:flex;align-items:baseline;gap:12px;margin:0 4px 14px}
.dp-search-intro span{color:#85601f;font-size:.61rem;font-weight:800;letter-spacing:.14em}
.dp-search-intro strong{font:500 1.25rem var(--serif);color:var(--ink)}
.dp-search{display:grid;grid-template-columns:1fr;gap:10px}
.dp-field{display:grid;gap:3px;min-width:0;padding:9px 15px 7px;border-radius:14px;background:#f8f8f4;border:1px solid #e8e9e1;color:var(--muted);font-size:.66rem;font-weight:700;letter-spacing:.04em}
.dp-field:focus-within{border-color:var(--gold);background:#fff;box-shadow:0 0 0 3px rgba(201,162,79,.12)}
.dp-field select{width:100%;height:34px;border:0;background:transparent;color:var(--ink);font:600 .94rem var(--sans);padding:0;outline:0;cursor:pointer}
.dp-field select:disabled{opacity:.5}
.dp-go-btn{min-height:54px;border:0;border-radius:14px;background:linear-gradient(125deg,#0f3a2b,#176048);color:#fff;font:700 .9rem var(--sans);display:flex;align-items:center;justify-content:center;gap:9px;cursor:pointer;box-shadow:0 9px 20px rgba(15,58,43,.18)}
.dp-go-btn:hover{filter:brightness(1.08);box-shadow:0 13px 24px rgba(15,58,43,.23)}
.dp-loc{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px 4px 0}
.dp-loc button{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:0 12px;border-radius:999px;border:1px solid transparent;background:#f5f4ee;color:var(--forest);font:650 .76rem var(--sans);cursor:pointer}
.dp-loc button:hover{border-color:#e4ddc9;background:#f0ede3}
.dp-loc small{color:#79847c;font-size:.68rem;line-height:1.45}

.dp-results{padding:100px 0 100px;background:linear-gradient(180deg,#f5f4ee,#faf9f5 48%,#f5f4ee)}
.dp-heading{display:flex;flex-direction:column;gap:7px;margin-bottom:24px}
.dp-heading .dp-kicker{color:#85601f;font-size:.64rem;font-weight:800;letter-spacing:.15em;text-transform:uppercase}
.dp-heading h2{margin:0;font:500 clamp(1.8rem,4vw,3rem)/1.1 var(--serif);letter-spacing:-.025em}
.dp-heading small{padding:7px 12px;border:1px solid #e2e4da;border-radius:999px;background:rgba(255,255,255,.7);color:var(--muted);font-size:.72rem}
.dp-error{padding:12px 14px;border-radius:12px;background:#fff1ee;color:#a12d22;font-size:.9rem;margin:0 0 18px}
.dp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}

.dp-card{display:flex;flex-direction:column;color:inherit;text-decoration:none;background:#fff;border:1px solid rgba(21,51,34,.06);border-radius:24px;overflow:hidden;box-shadow:0 10px 35px rgba(24,49,32,.045);content-visibility:auto;contain-intrinsic-size:auto 400px}
.dp-media{position:relative;aspect-ratio:16/9;overflow:hidden;background:linear-gradient(135deg,#dde5da,#c3d2c6);display:grid;place-items:center;color:#5a7667}
.dp-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.dp-media::after{content:"";position:absolute;inset:auto 0 0;height:40%;background:linear-gradient(to top,rgba(6,24,15,.5),transparent);pointer-events:none}
.dp-badge{position:absolute;z-index:2;top:12px;right:12px;display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;background:#fff;color:#6e5014;font-size:.8rem;font-weight:700;box-shadow:0 4px 12px -4px rgba(0,0,0,.35)}
.dp-body{display:flex;flex-direction:column;flex:1;padding:22px 22px 20px}
.dp-body h3{margin:0;font:600 1.22rem/1.25 var(--serif);letter-spacing:-.01em}
.dp-addr{display:flex;gap:7px;margin-top:8px;color:var(--muted);font-size:.86rem;line-height:1.5}
.dp-addr svg{flex:none;margin-top:3px;color:var(--gold)}
.dp-foods{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px}
.dp-foods span{padding:6px 10px;border-radius:999px;background:#f3efe1;color:#5e4818;font-size:.76rem;font-weight:600}
.dp-review{margin-top:14px;padding:12px 14px;border-radius:12px;background:#f5f6f0;border-left:3px solid var(--gold);color:#4a5a52;font-size:.84rem;line-height:1.55}
.dp-review strong{display:block;margin-bottom:3px;color:var(--forest);font-size:.8rem}
.dp-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:auto;padding-top:19px;border-top:1px solid #eff0e9}
.dp-foot span:first-child{color:var(--muted);font-size:.8rem}
.dp-view{display:inline-flex;align-items:center;gap:6px;color:var(--forest);font-size:.86rem;font-weight:700}

.dp-skel{border-radius:22px;background:#fff;box-shadow:0 0 0 1px var(--line);overflow:hidden}
.dp-skel i{display:block;position:relative;overflow:hidden;background:#e9ece4}
.dp-skel .a{aspect-ratio:16/10}.dp-skel .b{height:16px;width:60%;margin:18px 18px 10px;border-radius:8px}.dp-skel .c{height:12px;width:82%;margin:0 18px 22px;border-radius:8px}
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

.dp-backdrop{position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end;justify-content:center;background:rgba(5,18,12,.72)}
.dp-modal{width:100%;max-height:92vh;overflow:auto;padding:24px 20px calc(24px + env(safe-area-inset-bottom,0px));border-radius:26px 26px 0 0;background:#fff;color:var(--ink)}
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
  .dp-hero{padding-top:76px}.dp-hero p{font-size:1.04rem}
  .dp-hero-art{min-height:300px}
  .dp-plate{width:min(31vw,250px)}
  .dp-orbit{width:min(35vw,300px)}
  .dp-art-card{right:-2%;bottom:4%;width:180px;padding:14px 16px}
  .dp-panel{margin:8px 0 -52px;padding:22px;border-radius:26px}
  .dp-search{grid-template-columns:1fr 1fr}.dp-go-btn{grid-column:1/-1}
  .dp-loc{flex-direction:row;align-items:center;gap:12px;padding:12px 6px 2px}
  .dp-results{padding:104px 0 112px}
  .dp-heading{flex-direction:row;justify-content:space-between;align-items:flex-end}
  .dp-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px}
  .dp-footer-in{flex-direction:row;align-items:center;justify-content:space-between}
  .dp-open{display:inline-flex}
  .dp-backdrop{align-items:center;padding:18px}
  .dp-modal{width:min(480px,100%);border-radius:26px;padding:30px}
}
@media(min-width:1000px){
  .dp-wrap{width:calc(100% - 80px)}
  .dp-hero{padding-top:82px}
  .dp-hero-layout{gap:36px}
  .dp-hero-art{min-height:360px}
  .dp-plate{width:min(25vw,285px)}
  .dp-orbit{width:min(29vw,350px)}
  .dp-art-card{right:1%;bottom:5%;width:210px;padding:17px 19px}
  .dp-panel{padding:22px 24px 16px}
  .dp-search{grid-template-columns:1fr 1fr auto}.dp-go-btn{grid-column:auto;min-width:176px;padding:0 26px}
  .dp-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:26px}
  .dp-card:hover{box-shadow:0 0 0 1px rgba(201,162,79,.6),0 26px 46px -26px rgba(15,58,43,.45)}
  .dp-open:hover{background:#d8b366}
}
@media(min-width:1400px){
  .dp-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
}
@media(max-width:760px){
  .dp-hero{padding-top:56px}
  .dp-hero-layout{position:relative;display:block}
  .dp-hero-copy{padding-bottom:0}
  .dp-hero-art{position:absolute;top:-28px;right:-135px;width:300px;min-height:250px;opacity:.23;pointer-events:none}
  .dp-plate{width:205px}
  .dp-orbit{width:260px}
  .dp-art-card{display:none}
}
@media(max-width:420px){
  .dp-wrap{width:calc(100% - 24px)}
  .dp-nav-in{height:60px;gap:7px}
  .dp-brand{gap:6px;font-size:1.04rem}
  .dp-brand img{width:28px;height:28px}
  .dp-actions{gap:4px}
  .dp-icon-btn{width:44px;height:44px}
  .dp-icon-btn svg{width:16px;height:16px}
  .dp-hero{padding-top:44px}
  .dp-hero-eyebrow{margin-bottom:16px;padding:7px 10px;font-size:.6rem;letter-spacing:.1em}
  .dp-hero h1{max-width:10ch;margin-bottom:15px;font-size:clamp(2.15rem,10.2vw,2.7rem)}
  .dp-hero p{max-width:29rem;font-size:.9rem;line-height:1.65}
  .dp-proof{gap:13px;margin-top:24px}
  .dp-proof-item strong{font-size:1.02rem}
  .dp-proof-item span{font-size:.54rem;letter-spacing:.04em}
  .dp-proof-divider{height:27px}
  .dp-hero-art{top:-12px;right:-151px;width:270px;min-height:220px}
  .dp-plate{width:180px}
  .dp-orbit{width:230px}
  .dp-panel{margin-top:24px;padding:16px 15px 13px;border-radius:20px}
  .dp-search-intro{display:grid;gap:4px;margin:0 3px 12px}
  .dp-search-intro span{font-size:.57rem}
  .dp-search-intro strong{font-size:1.12rem}
  .dp-loc{padding-top:10px}
  .dp-results{padding:88px 0 78px}
  .dp-heading{margin-bottom:20px}
  .dp-heading h2{font-size:1.75rem}
  .dp-heading small{padding:6px 9px;font-size:.65rem}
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
  .dp-proof{gap:9px}
  .dp-proof-item span{font-size:.49rem}
}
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

export default function DiscoveryLanding({ request, language }) {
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
  const [activeOrders, setActiveOrders] = useState([])
  const [trackingError, setTrackingError] = useState('')
  const [trackingNow, setTrackingNow] = useState(() => Date.now())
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
      .then(async ({ customer: account }) => {
        if (!active) return
        setCustomer(account)
        if (!account) {
          setActiveOrders([])
          return
        }
        try {
          const result = await request('/api/customer/active-orders')
          if (active) {
            setActiveOrders(result.orders || [])
            setTrackingError('')
          }
        } catch (requestError) {
          if (active) setTrackingError(requestError.message)
        }
      })
      .catch((requestError) => { if (active) setCustomerError(requestError.message) })
    request('/api/auth/google/status')
      .then(({ enabled }) => { if (active) setGoogleEnabled(Boolean(enabled)) })
      .catch(() => { if (active) setGoogleEnabled(false) })
    return () => { active = false }
  }, [request, storageKey])

  useEffect(() => {
    if (!customer) return undefined
    let active = true
    let loadingOrders = false
    const refreshOrders = async () => {
      if (loadingOrders || document.visibilityState === 'hidden') return
      loadingOrders = true
      try {
        const result = await request('/api/customer/active-orders')
        if (active) {
          setActiveOrders(result.orders || [])
          setTrackingError('')
          setTrackingNow(Date.now())
        }
      } catch (requestError) {
        if (active) setTrackingError(requestError.message)
      } finally {
        loadingOrders = false
      }
    }
    const timer = window.setInterval(refreshOrders, 20000)
    document.addEventListener('visibilitychange', refreshOrders)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshOrders)
    }
  }, [customer, request])

  useEffect(() => {
    if (!activeOrders.some((order) => order.status === 'preparing' && order.estimated_ready_at)) return undefined
    const timer = window.setInterval(() => setTrackingNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [activeOrders])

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
      setActiveOrders([])
      setTrackingError('')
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
              {customer ? (
                <>
                  <Link className="dp-icon-btn" to="/customer/profile" aria-label={bn ? 'আমার প্রোফাইল' : 'My profile'} title={bn ? 'আমার প্রোফাইল' : 'My profile'}><UserRound size={18} /></Link>
                  <button className="dp-icon-btn" type="button" aria-label={bn ? 'লগআউট' : 'Sign out'} title={bn ? 'লগআউট' : 'Sign out'} disabled={customerBusy} onClick={signOutCustomer}><LogOut size={17} /></button>
                </>
              ) : (
                <>
                  <button className="dp-icon-btn" type="button" aria-label={bn ? 'লগইন' : 'Sign in'} title={bn ? 'লগইন' : 'Sign in'} onClick={() => openAccess('login')}><LogIn size={17} /></button>
                  <button className="dp-icon-btn gold" type="button" aria-label={bn ? 'সাইন আপ' : 'Sign up'} title={bn ? 'সাইন আপ' : 'Sign up'} onClick={() => openAccess('signup')}><UserRoundPlus size={17} /></button>
                </>
              )}
            </div>
          </div>
        </header>

        <section className="dp-hero">
          <div className="dp-wrap">
            <div className="dp-hero-layout">
              <div className="dp-hero-copy">
                <span className="dp-hero-eyebrow"><i aria-hidden="true" />{bn ? 'আপনার এলাকার বাছাই করা স্বাদ' : 'A better way to discover local food'}</span>
                <h1>{bn ? 'আপনার কাছের সঠিক স্টোর খুঁজুন।' : <>Find good food <em>close to home.</em></>}</h1>
                <p>{bn ? 'কাছের স্টোর, রেটিং ও খাবারের রিভিউ দেখে বিশ্বাসযোগ্য জায়গা থেকে অর্ডার করুন।' : 'Discover independent restaurants, see what people love, and order from a place worth coming back to.'}</p>
                <div className="dp-proof" aria-label="FoodWell highlights">
                  <div className="dp-proof-item"><strong>Local</strong><span>Independent stores</span></div>
                  <i className="dp-proof-divider" aria-hidden="true" />
                  <div className="dp-proof-item"><strong>Rated</strong><span>By real customers</span></div>
                  <i className="dp-proof-divider" aria-hidden="true" />
                  <div className="dp-proof-item"><strong>Easy</strong><span>Order in moments</span></div>
                </div>
              </div>
              <div className="dp-hero-art" aria-hidden="true">
                <div className="dp-orbit" />
                <div className="dp-plate" />
                <div className="dp-art-card">
                  <span>CURATED FOR YOU</span>
                  <strong>Good food,<br />closer to home.</strong>
                  <div><span className="dp-art-stars">★★★★★</span><small>Neighborhood favorites</small></div>
                </div>
              </div>
            </div>

            <div className="dp-panel">
              <div className="dp-search-intro"><span>START EXPLORING</span><strong>Find your next favorite</strong></div>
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

      {trackingError && customer && <p className="active-order-tracking-error" role="alert">Order tracking is temporarily unavailable: {trackingError}</p>}
      <ActiveOrderTrackingSection orders={customer ? activeOrders : []} now={trackingNow} />

      <section className="dp-results">
        <div className="dp-wrap">
          <div className="dp-heading">
            <div><span className="dp-kicker">{searched ? 'YOUR SEARCH' : 'A TASTE OF YOUR NEIGHBORHOOD'}</span><h2>{searched ? (bn ? 'আপনার কাছের স্টোর' : 'Stores near you') : (bn ? 'জনপ্রিয় স্টোর' : 'Popular stores')}</h2></div>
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