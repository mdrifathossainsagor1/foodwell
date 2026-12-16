import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarClock, Check, Minus, Phone, Plus, ShoppingBag, UserRound, UtensilsCrossed } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import SeatPicker from '../components/SeatPicker'
import ActiveOrderTrackingSection from '../components/ActiveOrderTrackingSection'
import OrderTrackingTimeline from '../components/OrderTrackingTimeline'
import { getLocale } from '../i18n'
import { applyPageMetadata, createRestaurantSchema, publicSiteOrigin } from '../seo'

const css = `
.fs{--ink:#0b1712;--deep:#08130f;--green:#12392b;--gold:#e4bd75;--gold-dark:#85601f;--cream:#f8f5ee;--muted:#5d6963;--line:rgba(11,23,18,.11);--serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;min-height:100vh;background:var(--cream);color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;line-height:1.55;text-align:left;-webkit-font-smoothing:antialiased}
.fs *,.fs *::before,.fs *::after{box-sizing:border-box}
.fs h1,.fs h2,.fs h3,.fs p{margin:0;padding:0}
.fs h1,.fs h2{font-family:var(--serif);font-weight:500;letter-spacing:-.02em;line-height:1.15}
.fs a{color:inherit;text-decoration:none}
.fs button{font:inherit;cursor:pointer;margin:0}
.fs button:disabled{cursor:not-allowed;opacity:.5}
.fs :is(a,button,input,select,textarea):focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.fs label{display:grid;gap:7px;margin:0;font-size:.8rem;font-weight:650;text-align:left}
.fs :is(input,select,textarea){width:100%;min-width:0;min-height:54px;margin:0;padding:13px 16px;border:1px solid rgba(11,23,18,.13);border-radius:15px;background:#fff;color:var(--ink);font:inherit;font-size:16px;font-weight:400}
.fs :is(input,select,textarea):hover{border-color:rgba(18,57,43,.32)}
.fs :is(input,select,textarea):focus{border-color:var(--green);background:#fff;box-shadow:0 0 0 4px rgba(18,57,43,.08);outline:0}
.fs :is(input,select,textarea)::placeholder{color:#929a94}
.fs textarea{resize:vertical}
.fs label small{font-weight:400;font-size:.72rem;color:var(--muted)}
.fs-wrap{width:min(1220px,100% - 32px);margin-inline:auto}
.fs .fs-eyebrow{display:block;font-size:.68rem;font-weight:750;letter-spacing:.17em;color:var(--gold-dark)}
.fs-header{background:var(--deep);color:#fff;border-bottom:1px solid rgba(255,255,255,.09)}
.fs-header-inner{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:78px}
.fs-header-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.fs-header,.fs-hero-copy,.fs-seal,.fs-menu,.fs-checkout-page{}
.fs-brand{display:flex;align-items:center;gap:13px;min-width:0}
.fs-logo{position:relative;flex:none;display:grid;place-items:center;width:48px;height:48px;overflow:hidden;border-radius:14px;background:#fff}
.fs-logo>*{width:34px;height:34px}
.fs .fs-logo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#fff}
.fs .fs-brand h1{font-size:1.3rem;overflow-wrap:anywhere}
.fs-brand small{display:block;font-size:.76rem;color:rgba(255,255,255,.62)}
.fs .fs-phone{flex:none;display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border:1px solid rgba(228,189,117,.5);border-radius:99px;color:var(--gold);font-size:.84rem;font-weight:650}
.fs .fs-profile-icon{display:grid;place-items:center;flex:none;width:42px;height:42px;border:1px solid rgba(255,255,255,.2);border-radius:50%;color:#fff}
.fs .fs-profile-icon:hover{background:rgba(255,255,255,.12);transform:translateY(-1px)}
.fs-hero{position:relative;overflow:hidden;padding:70px 0 76px;color:#fff;background:radial-gradient(ellipse at 85% 20%,rgba(54,128,94,.45),transparent 55%),radial-gradient(ellipse at 0 100%,rgba(228,189,117,.16),transparent 48%),var(--deep)}
.fs-hero::after{position:absolute;inset:0;content:"";pointer-events:none;background:radial-gradient(circle at 72% 54%,rgba(255,255,255,.035),transparent 34%)}
.fs-hero-inner{display:flex;align-items:center;justify-content:space-between;gap:48px}
.fs-hero-copy{display:grid;justify-items:start;gap:16px;max-width:700px}
.fs .fs-hero .fs-eyebrow{color:var(--gold)}
.fs .fs-hero h2{font-size:clamp(2.2rem,5vw,4rem);line-height:1.07;text-wrap:balance;color:#fff}
.fs-hero p{max-width:560px;color:rgba(255,255,255,.72)}
.fs-promo{display:inline-block;padding:10px 18px;border-radius:12px;background:linear-gradient(135deg,#f3d89f,#d9ab5a);color:#1d1404;font-size:.9rem}
.fs-branch{display:inline-flex;align-items:center;gap:8px;padding:8px 15px;border:1px solid rgba(255,255,255,.18);border-radius:99px;font-size:.8rem}
.fs-seal{flex:none;display:grid;place-content:center;justify-items:center;width:230px;height:230px;margin-right:30px;border-radius:50%;border:1px solid rgba(228,189,117,.55);box-shadow:0 0 0 14px rgba(228,189,117,.07);color:var(--gold);text-align:center}
.fs-seal span,.fs-seal small{font-size:.66rem;letter-spacing:.24em}
.fs-seal strong{margin:8px 0;font-family:var(--serif);font-size:2.3rem;font-weight:500;line-height:1}
.fs-quota{display:grid;gap:4px;margin-top:22px;padding:17px 20px;border:1px solid #e3bd6b;border-radius:15px;background:#fff4d9;font-size:.88rem}
.fs-closed-notice{border-color:#b56b4b;background:#fff0e9;color:#67351f}
.fs-account-top{margin-top:24px}
.fs-layout{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:42px;align-items:start;padding:58px 0 84px}
.fs-menu{min-width:0}
.fs-menu-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:18px}
.fs .fs-menu-head h2{margin:7px 0 4px;font-size:2.2rem}
.fs-menu-head p{color:var(--muted);font-size:.88rem}
.fs .fs-search{width:min(100%,280px)}
.fs .fs-search input{border-radius:99px;padding-inline:20px;background:#fff}
.fs-categories{position:sticky;top:0;z-index:5;display:flex;gap:10px;overflow-x:auto;margin:24px 0 20px;padding:12px 2px;background:var(--cream);scrollbar-width:none}
.fs .fs-categories button{flex:none;min-height:40px;padding:0 19px;border:1px solid var(--line);border-radius:99px;background:#fff;color:var(--ink);font-size:.83rem;font-weight:600}
.fs .fs-categories button.is-selected{background:var(--green);border-color:var(--green);color:#fff}
.fs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:22px}
.fs-product{display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(11,23,18,.08);border-radius:24px;background:#fff;content-visibility:auto;contain-intrinsic-size:auto 360px}
.fs-product:hover{transform:translateY(-4px);border-color:rgba(228,189,117,.8);box-shadow:0 22px 48px rgba(18,57,43,.12)}
.fs-image{position:relative;display:grid;place-items:center;aspect-ratio:4/3;background:linear-gradient(140deg,#e9f0e9,#efe6d2);color:#6f8a7c}
.fs .fs-image img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.fs-product:hover .fs-image img{transform:scale(1.045)}
.fs-details{display:flex;flex:1;flex-direction:column;align-items:flex-start;gap:10px;padding:20px}
.fs-details>small{font-size:.65rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--gold-dark)}
.fs .fs-details h3{font-size:1.06rem;line-height:1.35}
.fs-details p{font-size:.83rem;color:var(--muted)}
.fs-tag{padding:3px 10px;border-radius:99px;background:#fbeed0;color:#704d0e;font-size:.7rem;font-weight:700}
.fs-stock{font-size:.72rem;font-weight:650;color:var(--muted)}
.fs-stock.is-empty{color:#97271c}
.fs-buy{display:flex;align-self:stretch;align-items:center;justify-content:space-between;gap:10px;margin-top:auto;padding-top:9px}
.fs-buy strong{font-family:var(--serif);font-size:1.4rem}
.fs .fs-buy button{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 18px;border:0;border-radius:99px;background:var(--green);color:#fff;font-size:.82rem;font-weight:650}
.fs .fs-buy button:hover:not(:disabled){transform:translateY(-2px);background:#1b513c;box-shadow:0 8px 18px rgba(18,57,43,.2)}
.fs-empty{padding:56px 20px;border:1px dashed var(--line);border-radius:20px;text-align:center;color:var(--muted)}
.fs-side{display:flex;flex-direction:column;gap:18px;min-width:0;scroll-margin-top:12px}
.fs-checkout-page{display:grid;gap:18px;width:min(680px,100%);margin-inline:auto}
.fs-layout.is-checkout{display:block;max-width:1220px}
.fs .fs-back-menu{display:inline-flex;align-items:center;justify-self:start;gap:8px;min-height:44px;padding:0 15px;border:1px solid var(--line);border-radius:99px;background:#fff;color:var(--green);font-size:.84rem;font-weight:700}
.fs-checkout-signed{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.fs-checkout-signed a{margin-left:auto;color:var(--gold-dark);font-weight:700}
.fs-panel,.fs-account{padding:30px;border:1px solid rgba(11,23,18,.08);border-radius:28px;background:#fff;box-shadow:0 22px 60px rgba(18,57,43,.075)}
.fs-account.is-guest{order:2}
.fs .fs-success{order:-1}
.fs form{display:grid;gap:22px;margin:0}
.fs .fs-panel h2,.fs .fs-account h2{margin-top:7px;font-size:1.8rem}
.fs-checkout-head{padding-bottom:18px;border-bottom:1px solid rgba(11,23,18,.08)}
.fs-items{display:grid;gap:10px}
.fs-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:12px;padding-bottom:10px;border-bottom:1px solid var(--line);font-size:.86rem}
.fs-row small{display:block;color:var(--muted);font-size:.72rem}
.fs-row>div{display:flex;align-items:center;gap:9px}
.fs .fs-row button{display:grid;place-items:center;width:32px;height:32px;padding:0;border:1px solid var(--line);border-radius:50%;background:var(--cream);color:var(--ink)}
.fs-cart-empty{display:grid;justify-items:center;gap:8px;padding:26px;border:1px dashed var(--line);border-radius:16px;color:var(--muted);font-size:.85rem}
.fs-total{display:grid;grid-template-columns:1fr auto;gap:7px 12px;padding:17px;border-radius:16px;background:var(--cream);font-size:.86rem}
.fs-total strong{padding-top:9px;border-top:1px solid var(--line);font-family:var(--serif);font-size:1.4rem}
.fs-note,.fs-pay,.fs-ready{display:grid;gap:3px;padding:13px 15px;border-radius:13px;background:#eaf1eb;color:var(--green);font-size:.78rem;text-align:left}
.fs-pay{background:#fbeed0;color:#59400f;overflow-wrap:anywhere}
.fs-payment-instructions{white-space:pre-line}
.fs-payment-destinations{display:grid;gap:8px}
.fs-payment-destination{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:#fff;font-size:.82rem}
.fs-payment-destination strong{overflow-wrap:anywhere}
.fs-ready{background:var(--green);color:#fff}
.fs-fields{display:grid;gap:20px}
.fs .fs-seat-picker{min-width:0;margin:0;padding:19px;border:1px solid rgba(11,23,18,.1);border-radius:18px;background:#fdfcf9}
.fs .fs-seat-picker legend{padding:0 8px;font-size:.82rem;font-weight:750}
.fs .fs-seat-picker>div{display:flex;flex-wrap:wrap;gap:10px}
.fs .fs-seat-picker label{display:flex;align-items:center;gap:9px;padding:10px 13px;border:1px solid var(--line);border-radius:12px;background:#fff;font-size:.78rem}
.fs .fs-seat-picker label:has(input:checked){border-color:rgba(18,57,43,.55);background:#edf4ee}
.fs .fs-seat-picker label:hover:not(.is-reserved){transform:translateY(-1px);border-color:rgba(18,57,43,.35)}
.fs .fs-seat-picker label.is-reserved{opacity:.55}
.fs .fs-seat-picker input,.fs .checkbox-label input{appearance:none;flex:none;width:22px;min-width:22px;height:22px;min-height:22px;margin:0;padding:0;border:1.5px solid #b8c2ba;border-radius:7px;background-color:#fff;background-position:center;background-repeat:no-repeat;background-size:0 0;cursor:pointer}
.fs .fs-seat-picker input:checked,.fs .checkbox-label input:checked{border-color:var(--green);background-color:var(--green);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m3 8 3.2 3.2L13 4.5' fill='none' stroke='white' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'/%3E%3C/svg%3E");background-size:15px 15px}
.fs .fs-seat-picker input:focus-visible,.fs .checkbox-label input:focus-visible{outline:0;box-shadow:0 0 0 4px rgba(18,57,43,.16)}
.fs .fs-seat-picker input:disabled{cursor:not-allowed}
.fs-schedule{display:grid;gap:14px;padding:18px;border:1px solid rgba(11,23,18,.08);border-radius:18px;background:linear-gradient(145deg,#fbfaf6,#fff)}
.fs .fs-schedule-toggle{display:flex;align-items:center;gap:13px;width:100%;min-height:76px;padding:15px 17px;border:1px solid rgba(11,23,18,.1);border-radius:16px;background:#fff;color:var(--ink);text-align:left}
.fs .fs-schedule-toggle:hover{transform:translateY(-1px);border-color:rgba(18,57,43,.3);box-shadow:0 8px 20px rgba(18,57,43,.06)}
.fs .fs-schedule-toggle.is-selected{border-color:rgba(18,57,43,.38);background:#f0f5ef;box-shadow:0 7px 20px rgba(18,57,43,.06)}
.fs-schedule-icon{display:grid;place-items:center;flex:none;width:42px;height:42px;border-radius:13px;background:#f4efe2;color:var(--gold-dark)}
.fs-schedule-toggle.is-selected .fs-schedule-icon{background:var(--green);color:#fff}
.fs-schedule-copy{display:grid;flex:1;gap:3px}
.fs-schedule-copy strong{font-size:.88rem}
.fs-schedule-copy small{color:var(--muted);font-size:.74rem;font-weight:450}
.fs-schedule-action{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:50%;background:#f7f6f1;color:var(--green)}
.fs-schedule-toggle.is-selected .fs-schedule-action{background:var(--green);color:#fff}
.fs-schedule>label{}
.fs-schedule>small{padding-left:4px;color:var(--muted);font-size:.76rem}
.fs-signed{padding:12px 15px;border-radius:12px;background:var(--cream);font-size:.82rem}
.fs-hint{font-size:.74rem;color:var(--muted);text-align:center}
.fs .fs-error{padding:11px 14px;border-radius:11px;background:#fdecea;color:#97271c;font-size:.8rem}
.fs .fs-primary,.fs .fs-secondary{width:100%;min-height:52px;padding:0 20px;border-radius:99px;font-weight:700;font-size:.9rem}
.fs .fs-primary{border:0;background:linear-gradient(120deg,#efd49b,#d9ab5a);color:#1d1404;box-shadow:0 10px 26px rgba(217,171,90,.26)}
.fs .fs-primary:hover:not(:disabled){transform:translateY(-2px);filter:saturate(1.08);box-shadow:0 14px 32px rgba(217,171,90,.38)}
.fs .fs-primary:active:not(:disabled){transform:translateY(0) scale(.99)}
.fs .fs-secondary{border:1px solid var(--green);background:transparent;color:var(--green)}
.fs .fs-link{padding:4px;border:0;background:none;color:var(--gold-dark);font-size:.8rem;font-weight:700}
.fs-account-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.fs .fs-google-button,.fs .fs-profile-link{display:flex;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:8px 12px;border:1px solid var(--line);border-radius:11px;background:#fff;color:var(--ink);font-size:.82rem;font-weight:700;text-decoration:none}
.fs .fs-google-button span{color:#4285f4;font-size:18px;font-weight:850}
.fs .fs-profile-link{margin-top:10px;border-color:transparent;background:var(--cream);color:var(--gold-dark)}
.fs-success{display:grid;justify-items:center;gap:12px;text-align:center;font-size:.88rem}
.fs-success-icon{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:var(--green);color:var(--gold)}
.fs-serial{font-family:var(--serif);font-size:3.6rem;font-weight:500;line-height:1;color:var(--green)}
.fs-account-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}
.fs-copy{margin-bottom:14px!important;font-size:.84rem;color:var(--muted)}
.fs-tabs{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:16px;padding:5px;border-radius:99px;background:var(--cream)}
.fs .fs-tabs button{min-height:38px;border:0;border-radius:99px;background:transparent;color:var(--muted);font-size:.82rem;font-weight:650}
.fs .fs-tabs button.is-selected{background:var(--green);color:#fff}
.fs-history{display:grid;gap:12px;max-height:520px;overflow-y:auto}
.fs-history-tabs{display:grid;grid-template-columns:1fr 1fr;gap:5px;width:min(300px,100%);margin:-2px 0 14px;padding:5px;border-radius:99px;background:var(--cream)}
.fs-history-tabs button{min-height:38px;border:0;border-radius:99px;background:transparent;color:var(--muted);font-size:.78rem;font-weight:700}
.fs-history-tabs button.is-selected{background:var(--green);color:#fff}
.fs-history-tabs button b{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:5px;border-radius:50%;background:var(--gold);color:#1d1404;font-size:.65rem}
.fs-order{display:grid;gap:9px;padding:16px;border:1px solid var(--line);border-radius:16px;font-size:.84rem}
.fs-order>div:first-child{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px}
.fs-order small{color:var(--muted)}
.fs-status{padding:4px 11px;border-radius:99px;background:#fbeed0;color:#704d0e;font-size:.7rem;font-weight:700}
.fs-status.ready,.fs-status.completed{background:#dcf1e5;color:#12603c}
.fs-status.cancelled{background:#fdecea;color:#97271c}
.fs-meta{display:block;font-size:.76rem;color:var(--gold-dark)}
.fs .fs-review{padding-top:12px;border-top:1px solid var(--line)}
.fs-rating{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px}
.fs .fs-rating button{padding:2px 3px;border:0;background:none;color:#d5d2c8;font-size:1.35rem;line-height:1}
.fs .fs-rating button.is-selected{color:#d49b2c}
.fs-footer{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;padding:28px 16px;background:var(--deep);color:rgba(255,255,255,.65);font-size:.8rem}
.fs-powered{display:inline-flex;align-items:center;gap:7px}
.fs-powered>:first-child{width:22px;height:22px}
.fs .fs-cartbar{display:none}
.fs-state{display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center}
.fs-state>img{width:64px;height:64px;object-fit:contain}
.fs-state>p{max-width:100%;overflow-wrap:anywhere}
.fs-spinner{width:44px;height:44px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--gold-dark)}
@media(max-width:960px){.fs-layout{grid-template-columns:minmax(0,1fr)}.fs-seal{display:none}.fs .fs-cartbar{position:fixed;z-index:20;left:16px;right:16px;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 22px;border-radius:99px;background:linear-gradient(115deg,#12392b,#1d513b);color:#fff;box-shadow:0 14px 34px rgba(0,0,0,.22);font-weight:700;font-size:.9rem}.fs .fs-cartbar:active{transform:scale(.985)}.fs.has-cartbar .fs-footer{padding-bottom:100px}}
@media(max-width:600px){.fs-hero{padding:44px 0 50px}.fs-layout{padding-top:38px;padding-bottom:58px}.fs .fs-search{width:100%}.fs-grid{gap:14px}.fs-product{flex-direction:row;contain-intrinsic-size:auto 160px;border-radius:20px}.fs-image{flex:none;width:112px;aspect-ratio:auto;align-self:stretch}.fs-details{min-width:0;padding:15px;gap:8px}.fs-panel,.fs-account{padding:24px;border-radius:24px}.fs-checkout-page{gap:16px}.fs .fs-phone{min-height:44px;padding:9px 13px;font-size:.74rem}.fs .fs-tabs button{min-height:44px}.fs .fs-categories button{min-height:44px}.fs .fs-row button{width:44px;height:44px}.fs .fs-link{min-height:44px;padding:8px}.fs .language-control button{min-height:44px}.fs .fs-brand h1{font-size:1.08rem}.fs .fs-menu-head h2{font-size:1.9rem}.fs-checkout-head{padding-bottom:16px}.fs-schedule{padding:14px}.fs .fs-schedule-toggle{padding:13px}.fs .fs-seat-picker{padding:16px}}
@media(max-width:420px){.fs-wrap{width:calc(100% - 24px)}.fs-header-inner{min-height:62px;gap:7px;flex-wrap:nowrap;padding-block:7px}.fs-header-actions{flex-wrap:nowrap;gap:5px;margin-left:auto}.fs-brand{align-items:flex-start;gap:8px}.fs-brand>div{min-width:0}.fs-logo{width:36px;height:36px;border-radius:11px}.fs .fs-brand h1{font-size:.9rem;line-height:1.25;overflow-wrap:anywhere}.fs-brand small{display:block;max-width:210px;font-size:.66rem;line-height:1.35;overflow-wrap:anywhere}.fs .fs-phone{width:44px;height:44px;justify-content:center;padding:0;border-radius:50%;font-size:0}.fs .fs-phone svg{width:16px;height:16px}.fs-hero{padding:34px 0 40px}.fs .fs-hero h2{font-size:clamp(1.7rem,8vw,2rem)}.fs-layout{padding:28px 0 48px}.fs .fs-menu-head h2{font-size:1.65rem}.fs-grid{gap:11px}.fs-image{width:88px}.fs-details{gap:6px;padding:11px}.fs .fs-details h3{font-size:.92rem}.fs-details p{font-size:.74rem;line-height:1.4}.fs-buy{gap:5px}.fs-buy strong{font-size:1.15rem}.fs .fs-buy button{min-height:44px;padding:0 10px;font-size:.74rem}.fs-panel,.fs-account{padding:19px;border-radius:21px}.fs .fs-panel h2,.fs .fs-account h2{font-size:1.45rem}.fs .fs-cartbar{left:10px;right:10px;bottom:calc(9px + env(safe-area-inset-bottom));gap:8px;padding:13px 16px;font-size:.82rem}.fs-serial{font-size:2.8rem}.fs-success{font-size:.82rem}.fs .fs-fields{gap:17px}.fs form{gap:18px}.fs .fs-primary,.fs .fs-secondary{min-height:54px}.fs .fs-row{gap:8px}}
`

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const displayDhakaTime = (date) => date ? new Date(date).toLocaleTimeString(getLocale(), { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : ''
const formatCountdown = (date, now) => {
  const remaining = Math.max(0, Math.ceil((new Date(date).getTime() - now) / 1000))
  const hours = Math.floor(remaining / 3600)
  const minutes = Math.floor((remaining % 3600) / 60)
  const seconds = remaining % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
}
const visitorIds = new Map()
const orderStatuses = {
  pending: 'Awaiting restaurant confirmation',
  confirmed: 'Confirmed',
  preparing: 'Being prepared',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
}
const isCustomerSessionExpired = (error) => /\b401\b|sign in/i.test(error?.message || '')

export default function Storefront({ request, language, onChangeLanguage, isDemo = false, slugOverride }) {
  const routeParams = useParams()
  const slug = slugOverride || routeParams.slug
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const storeParams = new URLSearchParams(searchParams)
  storeParams.delete('checkout')
  const storeContext = storeParams.toString()
  const isCheckoutPage = searchParams.get('checkout') === '1'
  const [loadResult, setLoadResult] = useState({ slug: '', context: '', record: null, error: '' })
  const [cart, setCart] = useState(() => {
    try {
      const savedCart = JSON.parse(window.sessionStorage.getItem(`foodwell:store-cart:${slug}`) || '[]')
      return Array.isArray(savedCart) ? savedCart.filter((item) => item && typeof item.id === 'string' && Number.isInteger(item.quantity) && item.quantity > 0) : []
    } catch (error) {
      console.warn('Unable to restore the previous restaurant cart:', error)
      return []
    }
  })
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [orderError, setOrderError] = useState('')
  const [success, setSuccess] = useState(null)
  const [busy, setBusy] = useState(false)
  const [fulfillmentChoice, setFulfillmentChoice] = useState('delivery')
  const [selectedTableId, setSelectedTableId] = useState('')
  const [selectedSeatNumbers, setSelectedSeatNumbers] = useState([])
  const [customer, setCustomer] = useState(null)
  const [customerOrders, setCustomerOrders] = useState([])
  const [trackingError, setTrackingError] = useState('')
  const [trackingNow, setTrackingNow] = useState(() => Date.now())
  const [accountError, setAccountError] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)
  const [seatAvailabilityError, setSeatAvailabilityError] = useState('')
  const [scheduledOrder, setScheduledOrder] = useState(false)
  const [scheduledAt, setScheduledAt] = useState('')
  const [scheduledOptions] = useState(() => Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.now() + (index + 1) * 30 * 60 * 1000)
    return { value: date.toISOString(), label: date.toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }) }
  }))

  useEffect(() => {
    let active = true
    const query = storeContext ? `?${storeContext}` : ''
    request(`/api/store/${encodeURIComponent(slug)}${query}`)
      .then((result) => { if (active) setLoadResult({ slug, context: storeContext, record: result, error: '' }) })
      .catch((requestError) => { if (active) setLoadResult({ slug, context: storeContext, record: null, error: requestError.message }) })
    return () => { active = false }
  }, [request, slug, storeContext])

  const isCurrentStoreContext = loadResult.slug === slug && loadResult.context === storeContext
  const record = isCurrentStoreContext ? loadResult.record : null
  const storeError = isCurrentStoreContext ? loadResult.error : ''
  useEffect(() => {
    if (!record?.restaurant) {
      if (storeError) applyPageMetadata({
        pathname: isDemo ? '/demo/store' : `/store/${encodeURIComponent(slug)}`,
        language,
        title: isDemo ? 'Restaurant demo | FoodWell' : 'Restaurant unavailable | FoodWell',
        description: 'This FoodWell restaurant page is not currently available.',
        robots: 'noindex,nofollow',
        structuredData: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'FoodWell', url: `${publicSiteOrigin}/` },
      })
      return
    }
    const restaurant = record.restaurant
    const description = (restaurant.description
      || `Browse the menu and order delivery, pickup or dine-in from ${restaurant.name} on FoodWell.`).slice(0, 300)
    applyPageMetadata({
      pathname: isDemo ? '/demo/store' : `/store/${encodeURIComponent(restaurant.slug)}`,
      language,
      title: `${restaurant.name} menu & online ordering${isDemo ? ' demo' : ''} | FoodWell`,
      description,
      robots: isDemo ? 'noindex,nofollow' : 'index,follow,max-image-preview:large',
      image: restaurant.logo_path ? new URL(restaurant.logo_path, publicSiteOrigin).href : undefined,
      structuredData: createRestaurantSchema(restaurant, record.menu || [], isDemo ? '/demo/store' : `/store/${encodeURIComponent(restaurant.slug)}`),
    })
  }, [record, storeError, slug, language, isDemo])
  useEffect(() => {
    try {
      window.sessionStorage.setItem(`foodwell:store-cart:${slug}`, JSON.stringify(cart))
    } catch (error) {
      console.warn('Unable to preserve the restaurant cart for browser Back:', error)
    }
  }, [cart, slug])

  const selectedBranchId = record?.selectedBranch?.id
  const qrTableId = record?.selectedTable?.id
  const hasRecord = Boolean(record)
  useEffect(() => {
    if (!hasRecord || !selectedBranchId) return undefined
    let active = true
    const refreshSeats = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const result = await request(`/api/store/${encodeURIComponent(slug)}/seats?branch=${encodeURIComponent(selectedBranchId)}`)
        if (!active) return
        setSeatAvailabilityError('')
        const currentTableId = qrTableId || selectedTableId
        const reservedSeats = new Set(result.tables.find((table) => table.id === currentTableId)?.reserved_seats || [])
        setSelectedSeatNumbers((current) => {
          const availableSelections = current.filter((seatNumber) => !reservedSeats.has(seatNumber))
          return availableSelections.length === current.length ? current : availableSelections
        })
        setLoadResult((current) => {
          if (current.slug !== slug || current.context !== storeContext || !current.record) return current
          const currentTableId = current.record.selectedTable?.id
          const selectedTable = currentTableId
            ? result.tables.find((table) => table.id === currentTableId) || current.record.selectedTable
            : null
          return {
            ...current,
            record: { ...current.record, tables: result.tables, selectedTable },
          }
        })
      } catch (error) {
        if (active) setSeatAvailabilityError(error.message)
      }
    }
    const interval = window.setInterval(refreshSeats, 20000)
    document.addEventListener('visibilitychange', refreshSeats)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refreshSeats)
    }
  }, [hasRecord, qrTableId, request, selectedBranchId, selectedTableId, slug, storeContext])
  const customerId = customer?.id
  useEffect(() => {
    if (!record) return undefined
    let active = true
    const loadCustomer = async () => {
      try {
        const result = await request('/api/customer/me')
        if (!active) return
        setCustomer(result.customer)
        if (result.customer) {
          const history = await request(`/api/store/${encodeURIComponent(slug)}/customer/orders`)
          if (active) {
            setCustomerOrders(history.orders)
            setTrackingError('')
          }
        } else {
          setCustomerOrders([])
          setTrackingError('')
        }
      } catch (error) {
        if (!active) return
        if (isCustomerSessionExpired(error)) {
          setCustomer(null)
          setCustomerOrders([])
          setTrackingError('')
          setAccountError('')
        } else {
          setAccountError(error.message)
          setTrackingError(error.message)
        }
      }
    }
    loadCustomer()
    return () => { active = false }
  }, [record, request, slug])
  useEffect(() => {
    if (!record || !customerId) return undefined
    let active = true
    let loading = false
    const refreshOrders = async () => {
      if (loading) return
      loading = true
      try {
        const history = await request(`/api/store/${encodeURIComponent(slug)}/customer/orders`)
        if (active) {
          setCustomerOrders(history.orders)
          setTrackingError('')
          setAccountError('')
        }
      } catch (error) {
        if (active) {
          if (isCustomerSessionExpired(error)) {
            setCustomer(null)
            setCustomerOrders([])
            setTrackingError('')
            setAccountError('')
          } else {
            setAccountError(error.message)
            setTrackingError(error.message)
          }
        }
      } finally {
        loading = false
      }
    }
    refreshOrders()
    const timer = window.setInterval(refreshOrders, 15000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [customerId, record, request, slug])
  useEffect(() => {
    if (!customerOrders.some((order) => order.status === 'preparing' && order.estimated_ready_at)) return undefined
    const timer = window.setInterval(() => setTrackingNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [customerOrders])
  useEffect(() => {
    if (!record) return undefined
    let active = true
    const visitorId = getVisitorId(slug)
    const heartbeat = () => request(`/api/store/${encodeURIComponent(slug)}/presence`, {
      method: 'POST',
      body: { visitorId },
    }).catch((error) => {
      if (active) console.error('Unable to update live store presence:', error)
    })
    heartbeat()
    const timer = window.setInterval(heartbeat, 20000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [record, request, slug])

  const unavailableMessage = storeError === 'This restaurant store is not available.'
    ? 'This store address may be incorrect, or the restaurant subscription has not been approved yet.'
    : storeError
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const taxRate = Number(record?.restaurant.tax_rate) || 0
  const tax = Math.round(subtotal * taxRate / 100)
  const categories = useMemo(() => ['All', ...new Set((record?.menu || []).map((item) => item.category))], [record?.menu])
  const deferredSearch = useDeferredValue(search)
  const visibleMenu = useMemo(() => {
    const term = deferredSearch.toLowerCase()
    return (record?.menu || []).filter((item) =>
      (category === 'All' || category === item.category)
      && `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(term),
    )
  }, [record?.menu, category, deferredSearch])

  const addItem = useCallback((item) => {
    setOrderError('')
    setCart((current) => {
      const existing = current.find((entry) => entry.id === item.id)
      if (item.stock_quantity != null && (existing?.quantity || 0) >= item.stock_quantity) return current
      return existing
        ? current.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry)
        : [...current, { ...item, quantity: 1 }]
    })
  }, [])

  const changeQuantity = (id, difference) => setCart((current) => current
    .map((item) => item.id === id
      ? { ...item, quantity: Math.min(item.stock_quantity ?? Infinity, item.quantity + difference) }
      : item)
    .filter((item) => item.quantity > 0))

  const submitOrder = async (event) => {
    event.preventDefault()
    if (!cart.length) return
    if (!record.restaurant.is_store_open) {
      setOrderError('This store is currently closed and cannot accept orders.')
      return
    }
    const form = event.currentTarget
    setBusy(true)
    setOrderError('')
    const formData = new FormData(form)
    const fulfillmentType = String(formData.get('fulfillmentType') || '')
    const isDineIn = fulfillmentType === 'dine_in'
    const orderTable = isDineIn
      ? record.selectedTable || record.tables.find((table) => table.id === selectedTableId) || null
      : null
    try {
      const requestBody = {
        customerName: formData.get('customerName'),
        customerPhone: formData.get('customerPhone'),
        customerPin: formData.get('customerPin'),
        fulfillmentType,
        deliveryAddress: formData.get('deliveryAddress'),
        notes: formData.get('notes'),
        paymentReference: formData.get('paymentReference'),
        paymentMethodId: formData.get('paymentMethodId'),
        paymentSenderNumber: formData.get('paymentSenderNumber'),
        scheduledAt: scheduledAt || undefined,
        branchId: isDineIn
          ? orderTable?.branch_id || record.selectedBranch?.id
          : record.selectedBranch?.id,
        items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
        ...(isDineIn && orderTable ? { tableId: orderTable.id, seatNumbers: selectedSeatNumbers } : {}),
      }
      const result = await request(`/api/store/${encodeURIComponent(slug)}/orders`, { method: 'POST', body: requestBody })
      if (isDineIn && orderTable) {
        const reservedSeats = result.order.seat_numbers || selectedSeatNumbers
        setLoadResult((current) => {
          if (current.slug !== slug || current.context !== storeContext || !current.record) return current
          const updateTable = (table) => table?.id === orderTable.id
            ? { ...table, reserved_seats: [...new Set([...(table.reserved_seats || []), ...reservedSeats])] }
            : table
          return {
            ...current,
            record: {
              ...current.record,
              tables: current.record.tables.map(updateTable),
              selectedTable: updateTable(current.record.selectedTable),
            },
          }
        })
      }
      setSuccess({
        ...result.order,
        status: result.order.status || 'pending',
        active_orders_ahead: result.order.active_orders_ahead,
        table_number: orderTable?.table_number,
        seat_numbers: selectedSeatNumbers,
      })
      setCustomer(result.customer)
      setCart([])
      form.reset()
      setFulfillmentChoice(restaurant.fulfillment_mode === 'pickup_only' ? 'pickup' : 'delivery')
      setSelectedTableId('')
      setSelectedSeatNumbers([])
      setScheduledOrder(false)
      setScheduledAt('')
      request(`/api/store/${encodeURIComponent(slug)}/customer/orders`)
        .then((history) => setCustomerOrders(history.orders))
        .catch((historyError) => setAccountError(historyError.message))
    } catch (requestError) {
      setOrderError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const signOutCustomer = async () => {
    setAccountBusy(true)
    setAccountError('')
    try {
      await request('/api/customer/logout', { method: 'POST', body: {} })
      setCustomer(null)
      setCustomerOrders([])
    } catch (error) {
      setAccountError(error.message)
    } finally {
      setAccountBusy(false)
    }
  }

  const signInDemoCustomer = async () => {
    setAccountBusy(true)
    setAccountError('')
    try {
      const result = await request('/api/demo/customer/login', { method: 'POST', body: {} })
      setCustomer(result.customer)
    } catch (error) {
      setAccountError(error.message)
    } finally {
      setAccountBusy(false)
    }
  }

  const submitOrderReview = async (order, feedback) => {
    await request(`/api/store/${encodeURIComponent(slug)}/customer/orders/${order.id}/review`, {
      method: 'POST',
      body: feedback,
    })
    setCustomerOrders((current) => current.map((item) => item.id === order.id ? { ...item, has_review: 1 } : item))
  }

  if (!record && !storeError) return <main className="fs fs-state"><style>{css}</style><span className="fs-spinner" />Loading restaurant store…</main>
  if (storeError && !record) return <main className="fs fs-state"><style>{css}</style><BrandLogo /><h1>Store unavailable</h1><p>{unavailableMessage}</p><Link to="/">Restaurant platform</Link></main>

  const { restaurant } = record
  const canDineIn = Boolean(record.selectedTable || record.tables.length)
  const fulfillment = record.selectedTable
    ? 'dine_in'
    : fulfillmentChoice === 'dine_in' && canDineIn
      ? 'dine_in'
      : restaurant.fulfillment_mode === 'pickup_only' ? 'pickup' : fulfillmentChoice
  const selectedOrderTable = record.selectedTable
    || record.tables.find((table) => table.id === selectedTableId)
    || null
  const seatLimit = Math.min(Number(restaurant.max_seats_per_order) || 1, Number(selectedOrderTable?.capacity) || 1)
  const orderUsage = record.orderUsage
  const orderLimitReached = Boolean(orderUsage?.orderLimitReached)
  const isQrTable = Boolean(record.selectedTable)
  const scheduledOrdersEnabled = restaurant.scheduled_orders_enabled !== false && Number(restaurant.scheduled_orders_enabled) !== 0
  const requiresScheduledPrepayment = Boolean(scheduledOrder && restaurant.scheduled_prepayment_required)
  const requiresPrepayment = Boolean(restaurant.prepayment_required || requiresScheduledPrepayment)
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0)
  const showCartBar = itemCount > 0 && !success && !isCheckoutPage
  const storeReturnTo = window.location.hash.startsWith('#/')
    ? `/#${location.pathname}${location.search}`
    : `${location.pathname}${location.search}`
  const restaurantLocation = [restaurant.detail_location || restaurant.address, restaurant.district, restaurant.division]
    .filter(Boolean)
    .filter((part, index, parts) => !parts.slice(0, index).some((previous) => previous.toLowerCase().includes(part.toLowerCase())))
    .join(', ')
  return (
    <main className={`fs${showCartBar ? ' has-cartbar' : ''}`}>
      <style>{css}</style>
      <header className="fs-header">
        <div className="fs-wrap fs-header-inner">
        <div className="fs-brand">
          <span className="fs-logo"><BrandLogo />{restaurant.logo_path && <img src={restaurant.logo_path} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}</span>
          <div><h1>{restaurant.name}</h1><small>{restaurantLocation || 'Restaurant · Online ordering'}</small></div>
        </div>
        <div className="fs-header-actions">
          {restaurant.phone && <a className="fs-phone" href={`tel:${restaurant.phone}`} aria-label={`Call ${restaurant.phone}`} title={`Call ${restaurant.phone}`}><Phone size={17} aria-hidden="true" /><span>Call {restaurant.phone}</span></a>}
          {isDemo
            ? <span className="fs-profile-icon" aria-label="Demo customer profile" title="Demo customer profile"><UserRound size={18} aria-hidden="true" /></span>
            : <Link className="fs-profile-icon" to="/customer/profile" aria-label="My profile and order history" title="My profile and order history"><UserRound size={18} aria-hidden="true" /></Link>}
          <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
        </div>
        </div>
      </header>
      <section className="fs-hero">
        <div className="fs-wrap fs-hero-inner">
        <div className="fs-hero-copy">
          <span className="fs-eyebrow">WELCOME TO {restaurant.name.toLocaleUpperCase()}</span>
          <h2>Freshly made. Ready when you are.</h2>
          <p>{restaurant.description || 'Explore our menu and send your order directly to the restaurant.'}</p>
          {restaurant.promotion_text && <strong className="fs-promo">{restaurant.promotion_text}</strong>}
          <span className="fs-branch"><UtensilsCrossed size={14} /> {record.selectedBranch?.name || 'Main branch'}{record.selectedTable ? ` · Table ${record.selectedTable.table_number}` : ''}</span>
        </div>
        <div className="fs-seal"><span>ORDER</span><strong>GOOD<br />FOOD</strong><small>made with care</small></div>
        </div>
      </section>
      {orderLimitReached && <section className="fs-wrap fs-quota" role="status"><strong>Online orders are temporarily paused</strong><span>This restaurant has reached its daily order capacity. You can still browse the menu; please contact the restaurant directly for assistance.</span></section>}
      {!restaurant.is_store_open && <section className="fs-wrap fs-quota fs-closed-notice" role="status"><strong>This store is currently closed</strong><span>You can still browse the menu and view your account. New orders will be available when the store reopens.</span></section>}

      {trackingError && customer && <p className="fs-wrap fs-error" role="alert">Order tracking is temporarily unavailable: {trackingError}</p>}
      {!isCheckoutPage && customer && <ActiveOrderTrackingSection orders={customerOrders} now={trackingNow} />}

      <section className={`fs-wrap fs-layout${isCheckoutPage ? ' is-checkout' : ''}`}>
        {!isCheckoutPage ? <>
        <div className="fs-menu">
          <div className="fs-menu-head"><div><span className="fs-eyebrow">MADE FRESH FOR YOU</span><h2>Explore the menu</h2><p>{record.menu.length} dishes · Choose your favourites</p></div><label className="fs-search"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search dishes" /></label></div>
          <div className="fs-categories">{categories.map((item) => <button key={item} className={category === item ? 'is-selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
          {visibleMenu.length ? <div className="fs-grid">{visibleMenu.map((item) => <ProductCard key={item.id} item={item} cartQuantity={cart.find((entry) => entry.id === item.id)?.quantity || 0} onAdd={addItem} />)}</div> : <div className="fs-empty">No matching menu items.</div>}
        </div>

        <aside className="fs-side" id="checkout">
          <div className="fs-panel fs-cart-preview">
            <div className="fs-checkout-head"><span className="fs-eyebrow">YOUR SELECTION</span><h2>Your cart</h2></div>
            {cart.length ? <div className="fs-items">{cart.map((item) => <div className="fs-row" key={item.id}><span>{item.name}<small>{money(item.price)} each</small></span><div><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)}><Plus size={13} /></button></div><strong>{money(item.price * item.quantity)}</strong></div>)}</div> : <div className="fs-cart-empty"><ShoppingBag size={24} /><span>Your cart is empty</span><small>Add dishes from the menu to continue.</small></div>}
            <div className="fs-total"><span>Subtotal</span><b>{money(subtotal)}</b><span>Tax ({taxRate}%)</span><b>{money(tax)}</b><strong>Total</strong><strong>{money(subtotal + tax)}</strong></div>
            <button type="button" className="fs-primary" disabled={!cart.length || !restaurant.is_store_open || orderLimitReached} onClick={() => {
              const nextParams = new URLSearchParams(searchParams)
              nextParams.set('checkout', '1')
              setSearchParams(nextParams)
              window.scrollTo({ top: 0, behavior: 'auto' })
            }}>{!restaurant.is_store_open ? 'Store closed' : orderLimitReached ? 'Online ordering paused' : `Continue to checkout · ${money(subtotal + tax)}`}</button>
            {!restaurant.is_store_open && <small className="fs-hint">The menu is still available to browse. Ordering resumes when the store opens.</small>}
          </div>
        </aside>
        </> : <div className="fs-checkout-page">
          <button type="button" className="fs-back-menu" onClick={() => {
            const nextParams = new URLSearchParams(searchParams)
            nextParams.delete('checkout')
            setSearchParams(nextParams)
            window.scrollTo({ top: 0, behavior: 'auto' })
          }}><ArrowLeft size={17} /> Back to menu</button>
          {!customer && !success && <CustomerAccount
            customer={customer}
            orders={customerOrders}
            error={accountError}
            busy={accountBusy}
            returnTo={storeReturnTo}
            isDemo={isDemo}
            onSignOut={signOutCustomer}
            onDemoSignIn={signInDemoCustomer}
            onReview={submitOrderReview}
          />}
          {customer && !success && <div className="fs-signed fs-checkout-signed">Signed in as <strong>{customer.name}</strong> · {customer.phone}{!isDemo && <Link to="/customer/profile" aria-label="Open my profile">My profile</Link>}</div>}
          {success ? (
            <div className="fs-panel fs-success"><span className="fs-success-icon"><ShoppingBag size={26} /></span><h2>Order received!</h2><p>Your request is with {restaurant.name}. Call the restaurant if you need to update it.</p>{success.table_number && <b>Table {success.table_number} · Seats {success.seat_numbers.join(', ')}</b>}<b>Order #{success.number} · {money(success.total)}</b><OrderTrackingTimeline order={{ ...success, active_orders_ahead: success.activeOrdersAhead ?? success.active_orders_ahead }} compact /><div className="fs-note"><strong>Estimated preparation: about {success.preparationTimeMinutes || restaurant.preparation_time_minutes || 20} minutes</strong><span>The estimate starts when the restaurant begins preparing your order. You’ll see an expected ready time and status updates in your account.</span></div>{success.activeOrdersAhead > 0 && <span>{success.activeOrdersAhead} active orders ahead of yours.</span>}{success.paymentReceiverNumber && <div className="fs-pay"><strong>Payment details submitted for verification</strong><p>{success.paymentMethod}: {money(success.total)} · Transaction {success.paymentReference} · From {success.paymentSenderNumber} to {success.paymentReceiverNumber}</p></div>}<button className="fs-primary" onClick={() => setSuccess(null)}>Place another order</button></div>
          ) : (
            <form className="fs-panel" onSubmit={submitOrder}>
              <div className="fs-checkout-head"><span className="fs-eyebrow">YOUR ORDER</span><h2>Checkout</h2></div>
              <div className="fs-items">
                {cart.length ? cart.map((item) => <div className="fs-row" key={item.id}><span>{item.name}<small>{money(item.price)} each</small></span><div><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)}><Plus size={13} /></button></div><strong>{money(item.price * item.quantity)}</strong></div>) : <div className="fs-cart-empty"><ShoppingBag size={24} /><span>Your cart is empty</span></div>}
              </div>
              <div className="fs-total"><span>Subtotal</span><b>{money(subtotal)}</b><span>Tax ({taxRate}%)</span><b>{money(tax)}</b><strong>Total</strong><strong>{money(subtotal + tax)}</strong></div>
              <div className="fs-note"><strong>Typical preparation: about {restaurant.preparation_time_minutes || 20} minutes</strong><span>The restaurant will confirm your order before preparation starts.</span></div>
              <div className="fs-fields">
                {customer && <div className="fs-signed">Ordering as <strong>{customer.name}</strong> · {customer.phone}</div>}
                <label>Restaurant branch<select value={record.selectedBranch?.id || ''} disabled={record.branches.length <= 1} onChange={(event) => {
                  setSelectedTableId('')
                  setSelectedSeatNumbers([])
                  const nextParams = new URLSearchParams(searchParams)
                  nextParams.set('branch', event.target.value)
                  nextParams.delete('table')
                  setSearchParams(nextParams)
                }}>{record.branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
                <label>Order type<select name="fulfillmentType" value={fulfillment} onChange={(event) => { setFulfillmentChoice(event.target.value); setSelectedTableId(record.selectedTable?.id || ''); setSelectedSeatNumbers([]) }}>{restaurant.fulfillment_mode !== 'pickup_only' && <option value="delivery">Delivery</option>}{canDineIn && <option value="dine_in">Dine in</option>}<option value="pickup">Pickup</option></select></label>
                {scheduledOrdersEnabled && <div className="fs-schedule">
                  <button type="button" className={`fs-schedule-toggle${scheduledOrder ? ' is-selected' : ''}`} aria-pressed={scheduledOrder} onClick={() => {
                    setScheduledOrder((current) => !current)
                    if (scheduledOrder) setScheduledAt('')
                  }}>
                    <span className="fs-schedule-icon"><CalendarClock size={19} aria-hidden="true" /></span>
                    <span className="fs-schedule-copy"><strong>{scheduledOrder ? 'Scheduled order selected' : 'Schedule this order'}</strong><small>Choose a future time that works for you.</small></span>
                    <span className="fs-schedule-action">{scheduledOrder ? <Check size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}</span>
                  </button>
                  {scheduledOrder && <label>Coming to collect/eat or receive on<select name="scheduledAt" required value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)}>
                    <option value="" disabled>Choose an available time</option>
                    {scheduledOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                  </select></label>}
                  {scheduledOrder && <small>Choose at least 30 minutes ahead. The restaurant can confirm the exact time.</small>}
                </div>}
                {fulfillment === 'dine_in' && <label>Dining table{isQrTable ? <input value={`${record.selectedTable.table_number}${record.selectedTable.name ? ` · ${record.selectedTable.name}` : ''}`} readOnly /> : <select required value={selectedTableId} onChange={(event) => { setSelectedTableId(event.target.value); setSelectedSeatNumbers([]) }}><option value="" disabled>Choose your table</option>{record.tables.map((table) => <option key={table.id} value={table.id}>Table {table.table_number}{table.name ? ` · ${table.name}` : ''} · up to {table.capacity}</option>)}</select>}</label>}
                {fulfillment === 'dine_in' && selectedOrderTable && <SeatPicker table={selectedOrderTable} limit={seatLimit} selected={selectedSeatNumbers} onChange={setSelectedSeatNumbers} className="fs-seat-picker" />}
                {fulfillment === 'dine_in' && seatAvailabilityError && <div className="fs-error" role="alert">Could not refresh seat availability: {seatAvailabilityError}</div>}
                {fulfillment === 'delivery' && <label>Delivery address<input name="deliveryAddress" required maxLength="500" autoComplete="street-address" /></label>}
                <label>Order note (optional)<textarea name="notes" rows="2" maxLength="500" /></label>
                {requiresPrepayment && <>
                  <div className="fs-pay">
                    <strong>How to pay</strong>
                    <p className="fs-payment-instructions">{restaurant.payment_instructions || 'Send the order total to one of the payment numbers below. Then select the provider you used and enter your sender number and transaction ID.'}</p>
                    <span>Send exactly {money(subtotal + tax)} to one of these accounts:</span>
                  </div>
                  <div className="fs-payment-destinations" aria-label="Restaurant payment accounts">
                    {record.paymentMethods.map((method) => <div className="fs-payment-destination" key={method.id}><span>{method.name}</span><strong>{method.receive_number}</strong></div>)}
                  </div>
                  <label>Which provider did you pay with?<select name="paymentMethodId" required defaultValue=""><option value="" disabled>Choose the provider you used</option>{record.paymentMethods.map((method) => <option value={method.id} key={method.id}>{method.name}</option>)}</select></label>
                  <label>Number you paid from<input name="paymentSenderNumber" type="tel" required maxLength="40" placeholder="Your MFS sender number" /></label>
                  <label>Transaction ID<input name="paymentReference" required maxLength="100" placeholder="Enter the transfer transaction ID" /></label>
                </>}
              </div>
              {orderError && <div className="fs-error" role="alert">{orderError}</div>}
              <div className="fs-hint">{requiresPrepayment ? 'Your order will remain pending until the restaurant verifies your payment.' : 'This submits an order request. The restaurant will contact you to confirm availability and payment.'}</div>
              <button className="fs-primary" disabled={!customer || !cart.length || busy || orderLimitReached || !restaurant.is_store_open || (fulfillment === 'dine_in' && (!selectedOrderTable || !selectedSeatNumbers.length))}>{busy ? 'Sending order…' : !restaurant.is_store_open ? 'Store closed' : orderLimitReached ? 'Online ordering paused' : !customer ? 'Sign in to order' : `Send order request · ${money(subtotal + tax)}`}</button>
            </form>
          )}
        </div>}
      </section>
      {showCartBar && <button type="button" className="fs-cartbar" onClick={() => {
        const nextParams = new URLSearchParams(searchParams)
        nextParams.set('checkout', '1')
        setSearchParams(nextParams)
        window.scrollTo({ top: 0, behavior: 'auto' })
      }}><span>Continue · {itemCount} {itemCount === 1 ? 'item' : 'items'}</span><span>{money(subtotal + tax)}</span></button>}
      <footer className="fs-footer">{restaurant.name} · <span className="fs-powered"><BrandLogo /> Powered by FoodWell</span></footer>
    </main>
  )
}

const ProductCard = memo(function ProductCard({ item, cartQuantity, onAdd }) {
  const soldOut = item.stock_quantity === 0
  const stockLimitReached = item.stock_quantity != null && cartQuantity >= item.stock_quantity
  return (
    <article className="fs-product">
            <PublicImage path={item.image_path} />
            <div className="fs-details"><small>{item.category}</small><h3>{item.name}</h3>{item.promotion_label && <span className="fs-tag">{item.promotion_label}</span>}{item.description && <p>{item.description}</p>}{item.stock_quantity != null && <span className={`fs-stock${soldOut ? ' is-empty' : ''}`}>{soldOut ? 'Out of stock' : `Only ${item.stock_quantity} left`}</span>}<div className="fs-buy"><strong>{money(item.price)}</strong><button type="button" disabled={soldOut || stockLimitReached} onClick={() => onAdd(item)} aria-label={soldOut ? `${item.name} is out of stock` : `Add ${item.name}`}><Plus size={17} /> {soldOut ? 'Sold out' : stockLimitReached ? 'Max in cart' : 'Add'}</button></div></div>
          </article>
  )
})

function CustomerAccount({ customer, orders, error, busy, returnTo, isDemo, onSignOut, onDemoSignIn, onReview }) {
  const [now, setNow] = useState(() => Date.now())
  const trackingOrders = orders.filter((order) => !['completed', 'cancelled'].includes(order.status))
  const completedOrders = orders.filter((order) => ['completed', 'cancelled'].includes(order.status))
  const [showAllOrders, setShowAllOrders] = useState(false)
  const visibleOrders = showAllOrders ? [...trackingOrders, ...completedOrders] : trackingOrders
  const hasPendingCountdown = orders.some((order) => order.status === 'preparing'
    && order.estimated_ready_at
    && new Date(order.estimated_ready_at).getTime() > now)

  useEffect(() => {
    if (!hasPendingCountdown) return undefined
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [hasPendingCountdown])

  return (
    <section className={`fs-account${customer ? '' : ' is-guest'}`} id="customer-account">
      <div className="fs-account-head"><div><span className="fs-eyebrow">CUSTOMER ACCOUNT</span><h2>{customer ? `Hello, ${customer.name}` : 'Sign in before checkout'}</h2></div>{customer && <div className="fs-account-actions"><Link className="fs-link" to="/customer/profile">My Profile</Link><button className="fs-link" disabled={busy} onClick={onSignOut}>Sign out</button></div>}</div>
      {customer ? (
        trackingOrders.length || orders.length ? (
        <>
          {customer && <div className="fs-history-tabs" aria-label="Filter customer orders">
            <button type="button" className={!showAllOrders ? 'is-selected' : ''} onClick={() => setShowAllOrders(false)}>Tracking <b>{trackingOrders.length}</b></button>
            <button type="button" className={showAllOrders ? 'is-selected' : ''} onClick={() => setShowAllOrders(true)}>All orders</button>
          </div>}
          {visibleOrders.length ? <div className="fs-history">{visibleOrders.map((order) => <article className="fs-order" key={order.id}>
        <div><strong>Order #{order.order_number}</strong><span className={`fs-status ${order.status}`}>{orderStatuses[order.status] || order.status}</span></div>
        <OrderTrackingTimeline order={order} now={now} compact />
        {order.status === 'ready' && <div className="fs-ready" role="status"><strong>Your food is ready!</strong><span>{order.fulfillment_type === 'delivery' ? 'Your order is ready for delivery.' : 'Please come and pick it up.'}</span></div>}
        {order.table_number && <small>Table {order.table_number}{order.seat_numbers?.length ? ` · Seats ${order.seat_numbers.join(', ')}` : ''}</small>}
        {order.status === 'preparing' && order.estimated_ready_at && <div className="fs-note"><strong>{new Date(order.estimated_ready_at).getTime() > now ? `Food ready in ${formatCountdown(order.estimated_ready_at, now)}` : 'Estimated ready time reached'}</strong><span>Expected ready around {displayDhakaTime(order.estimated_ready_at)} · Bangladesh time</span></div>}
        {!['ready', 'completed', 'cancelled'].includes(order.status) && !order.estimated_ready_at && <div className="fs-note"><strong>Estimated preparation: about {order.preparation_time_minutes || 20} minutes</strong><span>The estimate starts when the restaurant begins preparing your order.</span></div>}
        <b>{money(order.total)}</b><small>{new Date(order.created_at).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' })}</small>
        <small>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(' · ')}</small>
        {!['completed', 'cancelled'].includes(order.status) && <span className="fs-meta">{order.active_orders_ahead ? `${order.active_orders_ahead} active orders ahead` : 'You are next in the queue'}</span>}
        {order.payment_status !== 'paid' && <span className="fs-meta">Payment: {order.payment_status}</span>}
        {order.status === 'completed' && (order.has_review
          ? <span className="fs-meta">Thanks — your feedback has been sent to the restaurant.</span>
          : <OrderReviewForm order={order} onSubmit={onReview} />)}
      </article>)}</div> : <p className="fs-copy">{showAllOrders ? 'Your orders at this store will appear here.' : 'No active tracking orders right now.'}</p>}
        </>
        ) : <p className="fs-copy">Your orders at this store will appear here.</p>
      ) : (
        <>
          {isDemo ? (
            <>
              <p className="fs-copy">Use a sample customer account to try checkout and order tracking. This demo does not contact a real restaurant or process payments.</p>
              <button type="button" className="fs-google-button" disabled={busy} onClick={onDemoSignIn}><span aria-hidden="true"><UserRound size={17} /></span>{busy ? 'Opening demo account…' : 'Continue as demo customer'}</button>
            </>
          ) : (
            <>
              <p className="fs-copy">Sign in with Google once to order from any FoodWell restaurant and track your recent orders. You’ll return here to finish checkout.</p>
              <a className="fs-google-button" href={`/api/auth/google/start?flow=customer&returnTo=${encodeURIComponent(returnTo || '')}`}><span aria-hidden="true">G</span>Continue with Google</a>
              <Link className="fs-profile-link" to={`/customer/profile?returnTo=${encodeURIComponent(returnTo || '')}`}>My Profile and 30-day order history</Link>
            </>
          )}
        </>
      )}
      {error && <div className="fs-error" role="alert">{error}</div>}
    </section>
  )
}

function OrderReviewForm({ order, onSubmit }) {
  const products = [...new Map(order.items.filter((item) => item.id).map((item) => [item.id, item])).values()]
  const [serviceRating, setServiceRating] = useState(5)
  const [productRatings, setProductRatings] = useState(() => Object.fromEntries(products.map((item) => [item.id, 5])))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit(order, {
        serviceRating,
        note,
        productRatings: products.map((item) => ({ productId: item.id, rating: productRatings[item.id] })),
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="fs-review" onSubmit={submit}>
      <strong>How was your order?</strong>
      <RatingInput label="Restaurant service" value={serviceRating} onChange={setServiceRating} />
      {products.map((item) => <RatingInput key={item.id} label={item.name} value={productRatings[item.id]} onChange={(rating) => setProductRatings((current) => ({ ...current, [item.id]: rating }))} />)}
      <label>Note or advice (optional)<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength="1000" rows="2" /></label>
      {error && <span className="fs-error" role="alert">{error}</span>}
      <button className="fs-secondary" disabled={busy}>{busy ? 'Sending feedback…' : 'Send private feedback'}</button>
      <small>Your ratings and note are visible only to the restaurant owner and platform administrator.</small>
    </form>
  )
}

function RatingInput({ label, value, onChange }) {
  return (
    <div className="fs-rating">
      <span>{label}</span>
      <div role="group" aria-label={`${label} rating`}>
        {[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" className={rating <= value ? 'is-selected' : ''} aria-label={`${rating} out of 5`} aria-pressed={rating === value} onClick={() => onChange(rating)}>★</button>)}
      </div>
    </div>
  )
}

function getVisitorId(slug) {
  if (visitorIds.has(slug)) return visitorIds.get(slug)
  const key = `foodwell-live-visitor:${slug}`
  let visitorId
  try {
    visitorId = window.sessionStorage.getItem(key)
  } catch (error) {
    console.warn('Session storage is unavailable for live visitor tracking:', error)
  }
  if (!visitorId || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(visitorId)) {
    visitorId = window.crypto.randomUUID()
    try {
      window.sessionStorage.setItem(key, visitorId)
    } catch (error) {
      console.warn('Unable to persist the live visitor id for this tab:', error)
    }
  }
  visitorIds.set(slug, visitorId)
  return visitorId
}

function PublicImage({ path }) {
  return <div className="fs-image">
    <UtensilsCrossed size={26} />
    {path && <img src={path} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
  </div>
}