import { memo, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown, ArrowRight, BarChart3, Building2, Check, ChevronRight,
  ClipboardList, LogIn, Play, QrCode, ShieldCheck, ShoppingBag, UserRoundPlus, Users,
} from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import { getLocale } from '../i18n'

const css = `
.fw {
  --ink: #0b1712;
  --deep: #08130f;
  --green: #12392b;
  --gold: #e4bd75;
  --gold-dark: #85601f;
  --cream: #f8f5ee;
  --muted: #5d6963;
  --line: rgba(11, 23, 18, .1);
  --serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
  background: var(--cream);
  color: var(--ink);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  line-height: 1.6;
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
}
.fw *, .fw *::before, .fw *::after { box-sizing: border-box; }
.fw h1, .fw h2, .fw h3, .fw p, .fw ul { margin: 0; padding: 0; }
.fw a { color: inherit; text-decoration: none; }
.fw a:focus-visible, .fw select:focus-visible, .fw input:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px; }
.fw-wrap { width: min(1160px, 100% - 40px); margin-inline: auto; }
/* Type */
.fw h1, .fw h2 { font-family: var(--serif); font-weight: 500; letter-spacing: -.025em; text-wrap: balance; }
.fw h1 { font-size: clamp(2.6rem, 5.6vw, 4.6rem); line-height: 1.04; margin: 20px 0 24px; color: #fff; }
.fw h1 em { color: var(--gold); }
.fw h2 { font-size: clamp(2rem, 3.8vw, 3.1rem); line-height: 1.12; margin: 14px 0 16px; }
.fw h3 { font-size: 1.12rem; line-height: 1.35; margin-bottom: 10px; }
.fw-kicker { display: inline-block; font-size: .72rem; font-weight: 700; letter-spacing: .18em; color: var(--gold-dark); }
/* Buttons */
.fw .fw-btn { display: inline-flex; align-items: center; justify-content: center; gap: 9px; min-height: 52px; padding: 0 24px; border: 1px solid transparent; border-radius: 999px; font-weight: 650; font-size: .94rem; }
.fw .fw-btn:hover { transform: translateY(-2px); }
.fw .fw-btn-sm { min-height: 42px; padding: 0 18px; font-size: .85rem; }
.fw .fw-btn-gold { background: linear-gradient(135deg, #f3d89f, #d9ab5a); color: #1d1404; box-shadow: 0 8px 24px rgba(217, 171, 90, .24); }
.fw .fw-btn-ghost { color: #fff; border-color: rgba(255, 255, 255, .2); }
.fw .fw-btn-ghost:hover { background: rgba(255, 255, 255, .07); }
.fw .fw-btn-outline { border-color: currentColor; }
/* Nav */
.fw-nav { position: sticky; top: 0; z-index: 20; background: rgba(8, 19, 15, .96); color: #fff; border-bottom: 1px solid rgba(255, 255, 255, .08); }
.fw-nav-inner { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 74px; }
.fw-brand { display: inline-flex; align-items: center; gap: 10px; font-family: var(--serif); font-size: 1.35rem; }
.fw-brand > :first-child { width: 34px; height: 34px; }
.fw-nav-links { display: flex; gap: 32px; font-size: .9rem; }
.fw .fw-nav-links a, .fw .fw-login { color: rgba(255, 255, 255, .72); }
.fw .fw-nav-links a:hover, .fw .fw-login:hover { color: #fff; }
.fw .fw-login { display: inline-flex; align-items: center; gap: 7px; }
.fw-nav-action-icon { display: block; flex: none; }
.fw-nav-actions { display: flex; align-items: center; gap: 20px; font-size: .9rem; }
/* Hero */
.fw-hero { background: radial-gradient(ellipse at 82% 25%, rgba(54, 128, 94, .38), transparent 52%), radial-gradient(ellipse at 5% 100%, rgba(228, 189, 117, .13), transparent 45%), var(--deep); color: #fff; padding: 88px 0 28px; }
.fw-hero .fw-kicker, .fw-dark .fw-kicker, .fw-cta .fw-kicker { color: var(--gold); }
.fw-hero-grid { display: grid; grid-template-columns: 1.05fr .95fr; align-items: center; gap: 64px; }
.fw-lead { max-width: 520px; font-size: 1.1rem; color: rgba(255, 255, 255, .72); }
.fw-hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin: 34px 0 26px; }
.fw-proof { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: .84rem; color: rgba(255, 255, 255, .66); }
.fw-proof svg { color: var(--gold); }
.fw-proof i { width: 4px; height: 4px; border-radius: 50%; background: var(--gold); }
.fw .fw-hero-foot { margin: 76px auto 0; padding-top: 24px; border-top: 1px solid rgba(255, 255, 255, .09); text-align: center; font-family: var(--serif); font-style: italic; color: rgba(255, 255, 255, .6); }
/* Dedicated live-demo invitation */
.fw-demo-section { padding: 34px 0 78px; background: var(--cream); }
.fw-demo-card { position: relative; overflow: hidden; display: grid; grid-template-columns: 1.1fr .9fr; align-items: center; gap: 42px; padding: clamp(28px,5vw,58px); border: 1px solid rgba(228,189,117,.34); border-radius: 30px; background: radial-gradient(ellipse at 86% 12%,rgba(228,189,117,.22),transparent 44%),linear-gradient(135deg,#0b2118,#12392b 68%,#174b35); color: #fff; box-shadow: 0 28px 70px rgba(18,57,43,.18); }
.fw-demo-copy { position: relative; z-index: 1; }
.fw-demo-copy .fw-kicker { color: var(--gold); }
.fw-demo-copy h2 { max-width: 620px; margin: 13px 0; color: #fff; }
.fw-demo-copy p { max-width: 570px; color: rgba(255,255,255,.72); }
.fw-demo-points { display: flex; flex-wrap: wrap; gap: 9px 18px; margin-top: 22px; color: rgba(255,255,255,.8); font-size: .82rem; }
.fw-demo-points span { display: inline-flex; align-items: center; gap: 7px; }
.fw-demo-points svg { color: var(--gold); }
.fw-demo-action { margin-top: 28px; }
.fw .fw-demo-button { position: relative; min-height: 60px; padding: 0 27px; border: 1px solid rgba(255,255,255,.62); background: linear-gradient(135deg,#ffe6af,#d9a64e); color: #15291d; font-size: 1rem; font-weight: 800; box-shadow: 0 12px 32px rgba(4,14,9,.35), inset 0 1px rgba(255,255,255,.8); }
.fw .fw-demo-button:hover { transform: translateY(-3px); box-shadow: 0 18px 38px rgba(4,14,9,.42), inset 0 1px rgba(255,255,255,.8); }
.fw-demo-hint { display: block; margin-top: 10px; color: rgba(255,255,255,.54); font-size: .72rem; }
.fw-demo-preview { position: relative; min-height: 250px; display: grid; place-items: center; }
.fw-demo-window { width: min(100%,390px); padding: 20px; border: 1px solid rgba(255,255,255,.22); border-radius: 20px; background: rgba(255,255,255,.96); color: var(--ink); box-shadow: 0 24px 60px rgba(0,0,0,.3); transform: rotate(1.5deg); }
.fw-demo-window-top { display: flex; align-items: center; gap: 10px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
.fw-demo-window-top img { width: 35px; height: 35px; border-radius: 10px; }
.fw-demo-window-top strong,.fw-demo-window-top small { display: block; }
.fw-demo-window-top strong { font-size: .9rem; }
.fw-demo-window-top small { color: var(--muted); font-size: .65rem; }
.fw-demo-window-top>span:last-child { margin-left: auto; padding: 4px 9px; border-radius: 99px; background: #e7f5eb; color: #19714a; font-size: .65rem; font-weight: 750; }
.fw-demo-window-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 15px; }
.fw-demo-window-grid article { min-height: 72px; padding: 12px; border-radius: 12px; background: #f3f5f2; }
.fw-demo-window-grid article:first-child { background: #eaf3ec; }
.fw-demo-window-grid small,.fw-demo-window-grid strong { display: block; }
.fw-demo-window-grid small { color: var(--muted); font-size: .64rem; }
.fw-demo-window-grid strong { margin-top: 8px; color: #174b35; font-family: var(--serif); font-size: 1.2rem; }
.fw-demo-window-order { display: flex; justify-content: space-between; gap: 8px; margin-top: 10px; padding: 12px; border-radius: 12px; background: #fbf3e3; font-size: .69rem; }
.fw-demo-window-order b { color: #85601f; }
.fw-demo-float { position: absolute; right: 0; bottom: 1px; padding: 11px 15px; border: 1px solid rgba(228,189,117,.5); border-radius: 13px; background: #fff; color: #183728; box-shadow: 0 12px 30px rgba(0,0,0,.25); font-size: .72rem; font-weight: 750; transform: rotate(-3deg); }
/* Dashboard art */
.fw-art { position: relative; padding: 24px 0; min-width: 0; }
.fw-art b, .fw-art small { display: block; }
.fw-art small { font-size: .7rem; color: #738078; }
.fw-window { background: #fdfcf9; color: var(--ink); border-radius: 22px; overflow: hidden; box-shadow: 0 0 0 8px rgba(255, 255, 255, .07), 0 40px 80px rgba(0, 0, 0, .45); }
.fw-window-top { display: flex; align-items: center; gap: 11px; padding: 14px 20px; border-bottom: 1px solid var(--line); font-size: .85rem; line-height: 1.35; }
.fw-window-logo > * { display: block; width: 32px; height: 32px; }
.fw-live { margin-left: auto; display: flex; align-items: center; gap: 6px; font-size: .74rem; font-weight: 650; color: #19714a; }
.fw-live i, .fw-order i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #2fb477; }
.fw-window-body { display: grid; gap: 14px; padding: 20px; }
.fw-window-title, .fw-chart-head, .fw-chart-foot, .fw-order { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.fw-chip { font-size: .72rem; padding: 4px 11px; border: 1px solid var(--line); border-radius: 99px; }
.fw-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.fw-stats > div { padding: 15px; border-radius: 14px; background: #f1eee6; }
.fw-stats > div:first-child { background: var(--green); color: #fff; }
.fw-stats > div:first-child small, .fw-stats > div:first-child span { color: #bfd1c8; }
.fw-stats b { font-size: 1.45rem; font-variant-numeric: tabular-nums; }
.fw-stats span { font-size: .7rem; color: #738078; }
.fw-chart { border: 1px solid var(--line); border-radius: 14px; padding: 15px; font-size: .8rem; }
.fw-bars { display: flex; align-items: flex-end; gap: 7px; height: 118px; margin: 16px 0 8px; }
.fw-bars i { flex: 1; border-radius: 5px 5px 2px 2px; background: linear-gradient(#3c8768, #c9ded2); }
.fw-bars i:last-child { background: linear-gradient(#d9a84f, #f1dcae); }
.fw-chart-foot { font-size: .66rem; color: #8a948e; }
.fw-order { padding: 13px 15px; border-radius: 14px; background: #f8efd9; font-size: .8rem; }
.fw-order span, .fw-order b { display: flex; align-items: center; gap: 7px; }
.fw-float { position: absolute; display: flex; align-items: center; gap: 11px; padding: 12px 16px; border-radius: 15px; background: #fff; color: var(--ink); font-size: .8rem; line-height: 1.35; box-shadow: 0 18px 40px rgba(0, 0, 0, .28); }
.fw-float > span { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: var(--green); color: var(--gold); }
.fw-float-table { top: -22px; right: -14px; }
.fw-float-branch { bottom: -26px; left: -30px; }
/* Sections and cards */
.fw-section { padding: 108px 0; scroll-margin-top: 74px; }
.fw-defer { content-visibility: auto; contain-intrinsic-size: auto 760px; }
.fw-heading { max-width: 700px; margin: 0 auto 56px; text-align: center; }
.fw-heading p { color: var(--muted); font-size: 1.03rem; }
.fw-heading-left { margin: 0; text-align: left; }
.fw-grid { display: grid; gap: 18px; }
.fw-grid-3 { grid-template-columns: repeat(3, 1fr); }
.fw-grid-4 { grid-template-columns: repeat(4, 1fr); }
.fw-card { position: relative; padding: 32px 28px; border-radius: 22px; background: #fff; border: 1px solid var(--line); }
.fw-card:hover { transform: translateY(-5px); border-color: var(--gold); }
.fw-icon { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 28px; border-radius: 14px; background: var(--green); color: var(--gold); }
.fw-card small { display: block; margin-bottom: 8px; font-size: .68rem; font-weight: 700; letter-spacing: .15em; color: var(--gold-dark); }
.fw-card p { font-size: .92rem; color: var(--muted); }
.fw-dark { background: var(--deep); color: #fff; }
.fw-dark .fw-heading p, .fw-dark .fw-card p { color: rgba(255, 255, 255, .64); }
.fw-dark .fw-card { background: rgba(255, 255, 255, .04); border-color: rgba(255, 255, 255, .09); }
.fw-dark .fw-card:hover { border-color: rgba(228, 189, 117, .55); }
.fw-dark .fw-icon { background: rgba(228, 189, 117, .12); }
.fw-number { position: absolute; top: 24px; right: 26px; font-family: var(--serif); font-size: 1.5rem; color: rgba(228, 189, 117, .55); }
.fw-flow { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 14px; margin-top: 52px; color: var(--gold); }
.fw-flow span { padding: 9px 20px; border: 1px solid rgba(228, 189, 117, .3); border-radius: 99px; font-size: .72rem; font-weight: 700; letter-spacing: .16em; }
/* Calculator */
.fw-calc { display: grid; grid-template-columns: .9fr 1.1fr; gap: 72px; align-items: center; }
.fw-note { display: flex; gap: 10px; align-items: flex-start; margin-top: 28px; padding: 16px 18px; border-radius: 14px; background: #e9f0e9; color: var(--green); font-size: .9rem; font-weight: 600; }
.fw-note svg { flex: none; margin-top: 4px; }
.fw-calc-card { display: grid; gap: 22px; min-width: 0; padding: 36px; border-radius: 26px; background: #fff; border: 1px solid var(--line); box-shadow: 0 28px 70px rgba(18, 57, 43, .12); }
.fw-field { display: grid; gap: 9px; font-size: .85rem; font-weight: 650; }
.fw .fw-field select { width: 100%; height: 52px; padding: 0 14px; border: 1px solid var(--line); border-radius: 13px; background: var(--cream); color: var(--ink); font: inherit; font-size: .95rem; }
.fw-row { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-size: .88rem; color: var(--muted); }
.fw-row b, .fw-row strong { color: var(--ink); text-align: right; font-variant-numeric: tabular-nums; }
.fw-row strong { font-family: var(--serif); font-size: 1.7rem; }
.fw .fw-range { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; margin: 16px 0 10px; padding: 0; border: 0; border-radius: 9px; background: linear-gradient(90deg, var(--green) var(--fill), #e5e2da var(--fill)); cursor: pointer; }
.fw-range::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; border-radius: 50%; background: var(--gold); border: 4px solid #fff; box-shadow: 0 2px 9px rgba(0, 0, 0, .3); }
.fw-range::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: var(--gold); border: 4px solid #fff; box-shadow: 0 2px 9px rgba(0, 0, 0, .3); }
.fw-range-labels { display: flex; justify-content: space-between; font-size: .72rem; color: var(--muted); }
.fw-results { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.fw-results > div { padding: 18px; border-radius: 17px; background: var(--cream); }
.fw-results > .fw-annual { background: var(--green); color: #fff; }
.fw-results span { display: block; font-size: .74rem; font-weight: 650; }
.fw-results strong { display: block; margin: 6px 0; font-family: var(--serif); font-size: 2.2rem; font-weight: 500; font-variant-numeric: tabular-nums; }
.fw-annual strong { color: var(--gold); }
.fw-results p { font-size: .72rem; opacity: .75; }
.fw-disclaimer { font-size: .72rem; color: var(--muted); }
/* Plans */
.fw-plans { background: #efeade; }
.fw-plan-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); gap: 18px; }
.fw-plan { display: flex; flex-direction: column; gap: 22px; padding: 30px; border-radius: 22px; background: #fff; border: 1px solid var(--line); }
.fw-plan.is-selected { background: var(--green); color: #fff; border-color: var(--gold); box-shadow: 0 24px 50px rgba(18, 57, 43, .28); }
.fw-plan-name { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.fw-plan-name span { padding: 3px 10px; border-radius: 99px; background: var(--gold); color: #1d1404; font-size: .62rem; font-weight: 800; letter-spacing: .12em; }
.fw-price { font-family: var(--serif); font-size: 2.5rem; line-height: 1.15; }
.fw-price-pair { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; }
.fw-price-option { min-width: 0; padding: 11px 12px; border: 1px solid var(--line); border-radius: 12px; background: rgba(18,57,43,.035); }
.fw-price-option strong { display: block; font-family: var(--serif); font-size: clamp(1.05rem,2vw,1.45rem); overflow-wrap: anywhere; }
.fw-price-option span { display: block; margin-top: 2px; font-size: .72rem; color: var(--muted); }
.fw-plan.is-selected .fw-price-option { border-color: rgba(255,255,255,.2); background: rgba(255,255,255,.08); }
.fw-plan.is-selected .fw-price-option span { color: rgba(255,255,255,.7); }
.fw-plan-description { min-height: 3.2em; color: var(--muted); font-size: .82rem; }
.fw-plan.is-selected .fw-plan-description { color: rgba(255,255,255,.72); }
.fw-price small { font-family: ui-sans-serif, system-ui, sans-serif; font-size: .8rem; opacity: .7; }
.fw .fw-plan ul { display: grid; gap: 11px; list-style: none; flex: 1; align-content: start; font-size: .9rem; }
.fw-plan li { display: flex; align-items: center; gap: 10px; }
.fw-plan li svg { flex: none; color: var(--gold-dark); }
.fw-plan.is-selected li svg { color: var(--gold); }
.fw .fw-plan.is-selected .fw-btn { background: var(--gold); border-color: var(--gold); color: #1d1404; }
.fw-skeleton { min-height: 290px; }
.fw .fw-error { margin-top: 20px; text-align: center; color: #a12d22; }
.fw-compare { margin-top: 48px; }
.fw-compare h3 { margin-bottom: 14px; font-family: var(--serif); font-size: 1.5rem; }
.fw-compare-scroll { overflow-x: auto; border: 1px solid var(--line); border-radius: 18px; background: #fff; -webkit-overflow-scrolling: touch; }
.fw-compare table { width: 100%; min-width: 720px; border-collapse: collapse; text-align: left; font-size: .84rem; }
.fw-compare th,.fw-compare td { padding: 14px 16px; border-bottom: 1px solid var(--line); }
.fw-compare thead th { background: var(--green); color: #fff; }
.fw-compare tbody th { color: var(--muted); font-weight: 650; }
.fw-compare tbody tr:last-child th,.fw-compare tbody tr:last-child td { border-bottom: 0; }
.fw-compare td { text-align: center; font-weight: 700; }
/* Closing */
.fw-cta-wrap { padding: 96px 0; }
.fw-cta { display: flex; justify-content: space-between; align-items: center; gap: 36px; padding: 60px; border-radius: 30px; color: #fff; background: radial-gradient(ellipse at 90% 0, rgba(228, 189, 117, .28), transparent 55%), var(--green); }
.fw-cta p { color: rgba(255, 255, 255, .7); }
.fw-cta > div { max-width: 640px; }
.fw .fw-cta .fw-btn { flex: none; }
.fw-footer { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 18px; padding: 30px 0 38px; border-top: 1px solid var(--line); font-size: .85rem; color: var(--muted); }
.fw-footer .fw-brand { color: var(--ink); }
.fw-footer div { display: flex; gap: 22px; }
/* Responsive */
@media (max-width: 960px) {
  .fw-nav-links { display: none; }
  .fw-hero-grid, .fw-calc { grid-template-columns: minmax(0, 1fr); gap: 52px; }
  .fw-demo-card { grid-template-columns: minmax(0,1fr); gap: 25px; }
  .fw-demo-preview { min-height: 220px; }
  .fw-grid-3 { grid-template-columns: 1fr; }
  .fw-grid-4 { grid-template-columns: 1fr 1fr; }
  .fw-cta { flex-direction: column; align-items: flex-start; }
}
@media (max-width: 600px) {
  .fw-nav-inner { height: 64px; min-height: 64px; padding-block: 6px; flex-wrap: nowrap; }
  .fw-nav-actions { margin-left: auto; gap: 8px; }
  .fw .fw-login { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 44px; min-height: 44px; padding: 0 12px; border: 1px solid rgba(228, 189, 117, .55); border-radius: 999px; background: rgba(228, 189, 117, .1); color: #f3d89f; font-size: .78rem; font-weight: 700; white-space: nowrap; }
  .fw .fw-login svg { display: block; }
  .fw-nav-action-icon { display: block; flex: none; }
  .fw-nav-action-label { display: none; }
  .fw-nav-actions { gap: 8px; }
  .fw-nav-actions .language-control button { min-height: 44px; }
  .fw .fw-nav-actions > .fw-btn { width: 44px; min-width: 44px; padding: 0; gap: 0; }
  .fw .fw-nav-actions > .fw-btn > svg:last-child { display: none; }
  .fw .fw-login:hover { transform: translateY(-1px); background: rgba(228, 189, 117, .18); }
  .fw-brand { font-size: 1.15rem; }
  .fw h1 { font-size: clamp(1.75rem, 8vw, 2.2rem); line-height: 1.08; }
  .fw h2 { font-size: clamp(1.6rem, 6.5vw, 2rem); }
  .fw h3 { font-size: 1rem; }
  .fw .fw-btn-sm { padding: 0 13px; font-size: .78rem; }
  .fw-hero { padding-top: 68px; }
  .fw-hero-actions .fw-btn { width: 100%; }
  .fw-demo-section { padding: 12px 0 58px; }
  .fw-demo-card { gap: 10px; padding: 25px 20px; border-radius: 22px; }
  .fw .fw-demo-button { width: 100%; min-height: 56px; padding-inline: 16px; }
  .fw-demo-preview { min-height: 205px; }
  .fw-demo-window { padding: 15px; }
  .fw-demo-float { right: 3px; bottom: -3px; }
  .fw-section { padding: 82px 0; }
  .fw-grid-4, .fw-results { grid-template-columns: 1fr; }
  .fw-calc-card { gap: 17px; padding: 20px; border-radius: 20px; }
  .fw-results strong { font-size: 1.8rem; }
  .fw-plan { gap: 17px; padding: 23px; border-radius: 18px; }
  .fw-price { font-size: 2rem; }
  .fw-float { position: static; margin-top: 14px; }
  .fw-cta-wrap { padding: 68px 0; }
  .fw-cta { gap: 20px; padding: 28px 20px; border-radius: 20px; }
  .fw-footer { gap: 12px; padding: 22px 0 30px; font-size: .75rem; }
  .fw-footer div { gap: 14px; }
}
@media (max-width: 380px) {
  .fw-wrap { width: min(100% - 28px, 1160px); }
  .fw-nav-inner { height: 60px; min-height: 60px; }
  .fw-nav-actions { width: auto; min-width: 0; justify-content: flex-end; }
  .fw-brand > span { display: none; }
  .fw-nav-actions > .fw-btn { min-width: 0; }
  .fw-brand { font-size: 1rem; }
  .fw-brand > :first-child { width: 29px; height: 29px; }
  .fw-nav-actions { gap: 8px; }
  .fw .fw-login { min-height: 36px; padding-inline: 9px; font-size: .72rem; }
  .fw .fw-btn-sm { padding: 0 10px; font-size: .72rem; }
  .fw-calc-card { padding: 16px; }
  .fw-row { align-items: flex-start; gap: 8px; font-size: .78rem; }
  .fw-row strong { font-size: 1.45rem; }
}
@media (prefers-reduced-motion: no-preference) {
  html:has(.fw) { scroll-behavior: auto; }
  .fw-float { }
  .fw-float-branch { }
}
`

const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const count = (value) => Number(value).toLocaleString(getLocale())

const benefits = [
  { icon: ShoppingBag, title: 'One workspace for every sale', copy: 'Run counter POS and online orders together. Your menu, order queue, payment records and reports stay in sync.' },
  { icon: Building2, title: 'Built for multiple locations', copy: 'Organize branches, dining tables, QR ordering and staff access without losing sight of the whole business.' },
  { icon: BarChart3, title: 'Know what is working', copy: 'Review sales, orders, popular items and branch performance with clear, practical reports.' },
  { icon: ShieldCheck, title: 'Keep control in your hands', copy: 'You manage your menu, team and customer requests. Subscription payments are reviewed transparently.' },
]

const audiences = [
  { icon: Users, label: 'FOR CUSTOMERS', title: 'Order without the friction', copy: 'Browse a polished menu, choose pickup, delivery or a table, and follow order progress from a phone.' },
  { icon: ClipboardList, label: 'FOR YOUR TEAM', title: 'Keep every request moving', copy: 'Handle counter and online orders in one queue, with branch access and clear staff responsibilities.' },
  { icon: BarChart3, label: 'FOR OWNERS', title: 'See the whole business', copy: 'Manage products, branches and subscriptions while tracking orders, sales and team activity.' },
]

const bars = [31, 47, 39, 67, 55, 79, 62, 92, 72, 83, 61, 100]

const Brand = () => (
  <Link className="fw-brand" to="/" aria-label="FoodWell home"><BrandLogo /><span>FoodWell</span></Link>
)

const Nav = memo(function Nav({ language, onChangeLanguage }) {
  return (
    <header className="fw-nav">
      <div className="fw-wrap fw-nav-inner">
        <Brand />
        <nav className="fw-nav-links" aria-label="Main navigation">
          <a href="#solutions">Solutions</a>
          <a href="#how-it-works">How it works</a>
          <a href="#pricing">Plans</a>
        </nav>
        <div className="fw-nav-actions">
          <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
          <Link className="fw-login" to="/login" aria-label="Sign in" title="Sign in"><LogIn size={17} aria-hidden="true" /><span className="fw-nav-action-label">Sign in</span></Link>
          <Link className="fw-btn fw-btn-gold fw-btn-sm" to="/signup" aria-label="Create your store" title="Create your store"><UserRoundPlus className="fw-nav-action-icon" size={17} aria-hidden="true" /><span className="fw-nav-action-label">Create your store</span><ArrowRight size={15} /></Link>
        </div>
      </div>
    </header>
  )
})

const Hero = memo(function Hero({ language }) {
  return (
    <section className="fw-hero">
      <div className="fw-wrap fw-hero-grid">
        <div>
          <span className="fw-kicker">RESTAURANT OPERATIONS, MADE CLEAR</span>
          <h1>{language === 'bn' ? 'রেস্টুরেন্ট পরিচালনার সবকিছু—আরও ভালো সেবার জন্য।' : <>Everything your restaurant needs to <em>serve better.</em></>}</h1>
          <p className="fw-lead">FoodWell brings your counter, online store, branches, tables, staff and sales reports into one dependable workspace.</p>
          <div className="fw-hero-actions">
            <Link className="fw-btn fw-btn-gold" to="/signup">Start with the Free plan <ArrowRight size={17} /></Link>
            <a className="fw-btn fw-btn-ghost" href="#solutions">See what FoodWell does <ArrowDown size={16} /></a>
          </div>
          <div className="fw-proof"><ShieldCheck size={17} /><span>No trial countdown</span><i /><span>Start free, upgrade when you grow</span></div>
        </div>

        <div className="fw-art" role="img" aria-label="Illustration of the FoodWell restaurant dashboard">
          <div className="fw-window">
            <div className="fw-window-top">
              <span className="fw-window-logo"><BrandLogo /></span>
              <span><b>FoodWell</b><small>Restaurant workspace</small></span>
              <span className="fw-live"><i /> Live</span>
            </div>
            <div className="fw-window-body">
              <div className="fw-window-title"><span><small>BUSINESS OVERVIEW</small><b>Your day, at a glance</b></span><span className="fw-chip">This month</span></div>
              <div className="fw-stats">
                <div><small>Sales</small><b>৳ 1,28,450</b><span>Across your branches</span></div>
                <div><small>Orders</small><b>286</b><span>POS + online</span></div>
              </div>
              <div className="fw-chart">
                <div className="fw-chart-head"><b>Sales performance</b><small>Monthly overview</small></div>
                <div className="fw-bars">{bars.map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>
                <div className="fw-chart-foot"><span>Week 1</span><span>Week 2</span><span>Week 3</span><span>Week 4</span></div>
              </div>
              <div className="fw-order"><span><ClipboardList size={15} /> New order</span><b>Preparing <i /></b></div>
            </div>
          </div>
          <div className="fw-float fw-float-table"><span><QrCode size={17} /></span><div><b>Table QR ordering</b><small>At every branch</small></div></div>
          <div className="fw-float fw-float-branch"><span><Building2 size={17} /></span><div><b>Branch-ready</b><small>One connected business</small></div></div>
        </div>
      </div>
      <p className="fw-wrap fw-hero-foot">A clear view of your restaurant — from first order to daily close.</p>
    </section>
  )
})

const DemoInvitation = memo(function DemoInvitation({ language }) {
  const isBangla = language === 'bn'
  return (
    <section className="fw-demo-section" aria-labelledby="fw-demo-title">
      <div className="fw-wrap fw-demo-card">
        <div className="fw-demo-copy">
          <span className="fw-kicker">{isBangla ? 'সিদ্ধান্তের আগে নিজেই ব্যবহার করে দেখুন' : 'TRY IT BEFORE YOU DECIDE'}</span>
          <h2 id="fw-demo-title">{isBangla ? 'আপনার রেস্টুরেন্টে FoodWell কেমন চলবে, দেখে নিন।' : 'See how FoodWell fits your restaurant.'}</h2>
          <p>{isBangla ? 'একটি sample restaurant-এ owner dashboard থেকে customer ordering পর্যন্ত আসল workflow ঘুরে দেখুন। কোনো account বা real payment লাগবে না।' : 'Explore the real owner dashboard and customer ordering flow using a sample restaurant. No account or real payment needed.'}</p>
          <div className="fw-demo-points">
            <span><Check size={15} />{isBangla ? 'নিজে click করে সব feature দেখুন' : 'Click through the real features'}</span>
            <span><ShieldCheck size={15} />{isBangla ? 'সব পরিবর্তন শুধু demo-তে' : 'Changes stay in the demo'}</span>
          </div>
          <div className="fw-demo-action">
            <Link className="fw-btn fw-demo-button" to="/demo"><Play size={18} fill="currentColor" />{isBangla ? 'লাইভ ডেমো চালু করুন' : 'Launch the live demo'}<ArrowRight size={18} /></Link>
            <small className="fw-demo-hint">{isBangla ? 'বাস্তব store, order বা payment-এ কোনো পরিবর্তন হবে না।' : 'Your real store, orders and payments stay untouched.'}</small>
          </div>
        </div>
        <div className="fw-demo-preview" aria-hidden="true">
          <div className="fw-demo-window">
            <div className="fw-demo-window-top"><BrandLogo /><span><strong>The Green Spoon</strong><small>Restaurant workspace</small></span><span>DEMO</span></div>
            <div className="fw-demo-window-grid"><article><small>Recorded sales</small><strong>৳ 24,860</strong></article><article><small>Orders today</small><strong>32</strong></article></div>
            <div className="fw-demo-window-order"><span>Order #108 · Chicken bowl</span><b>Preparing</b></div>
          </div>
          <span className="fw-demo-float"><QrCode size={15} /> Owner tools + customer store</span>
        </div>
      </div>
    </section>
  )
})

const Story = memo(function Story() {
  return (
    <>
      <section className="fw-section fw-defer" id="solutions">
        <div className="fw-wrap">
          <div className="fw-heading">
            <span className="fw-kicker">MADE FOR THE WAY YOU SERVE</span>
            <h2>One platform. Every part of the restaurant.</h2>
            <p>Give customers an easy way to order, and give your team the tools to keep service moving.</p>
          </div>
          <div className="fw-grid fw-grid-3">
            {audiences.map(({ icon: Icon, label, title, copy }) => (
              <article className="fw-card" key={label}><span className="fw-icon"><Icon size={20} /></span><small>{label}</small><h3>{title}</h3><p>{copy}</p></article>
            ))}
          </div>
        </div>
      </section>

      <section className="fw-section fw-dark fw-defer" id="how-it-works">
        <div className="fw-wrap">
          <div className="fw-heading">
            <span className="fw-kicker">ONE CONNECTED WORKFLOW</span>
            <h2>From the menu to the numbers, everything has a place.</h2>
            <p>FoodWell is built to make daily restaurant work simpler—not add another disconnected tool.</p>
          </div>
          <div className="fw-grid fw-grid-4">
            {benefits.map(({ icon: Icon, title, copy }, index) => (
              <article className="fw-card" key={title}><span className="fw-number">0{index + 1}</span><span className="fw-icon"><Icon size={20} /></span><h3>{title}</h3><p>{copy}</p></article>
            ))}
          </div>
          <div className="fw-flow"><span>MENU</span><ChevronRight size={16} /><span>ORDER</span><ChevronRight size={16} /><span>PREPARE</span><ChevronRight size={16} /><span>REPORT</span></div>
        </div>
      </section>
    </>
  )
})

// Slider state lives here, so dragging it re-renders only the calculator.
function Calculator({ plans, loading, selectedPlanId, onSelect }) {
  const [dailySales, setDailySales] = useState(500)
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId)
  const monthlyFee = Number(selectedPlan?.monthly_price || 0)
  const monthlySales = dailySales * 30
  const monthlyPercent = (monthlyFee / monthlySales) * 100
  const annualPercent = monthlySales ? ((monthlyFee * 10) / (monthlySales * 12)) * 100 : 0
  const fill = Number.isFinite(dailySales) ? ((dailySales - 500) / (100000 - 500)) * 100 : 0

  return (
    <section className="fw-section" id="pricing">
      <div className="fw-wrap fw-calc">
        <div className="fw-heading fw-heading-left">
          <span className="fw-kicker">STRAIGHTFORWARD SUBSCRIPTIONS</span>
          <h2>Know what your plan costs against your sales.</h2>
          <p>Choose your estimated daily sales and a plan. The calculator shows the subscription as a share of sales—no hidden percentage on each order.</p>
          <div className="fw-note"><Check size={16} /> Your subscription is a fixed fee, not a commission on each sale.</div>
        </div>

        <div className="fw-calc-card">
          <label className="fw-field">Choose a monthly plan
            <select value={selectedPlanId} disabled={loading || !plans.length} onChange={(event) => onSelect(event.target.value)}>
              {!plans.length && <option value="">{loading ? 'Loading plans…' : 'No plans available'}</option>}
              {plans.map((plan) => <option value={plan.id} key={plan.id}>{plan.name} · {Number(plan.monthly_price) === 0 ? 'Free' : `${money(plan.monthly_price)} / month`}</option>)}
            </select>
          </label>
          <div>
            <div className="fw-row"><span>Estimated daily sales</span><strong>{money(dailySales)}</strong></div>
            <input className="fw-range" type="range" min="500" max="100000" step="500" value={dailySales} style={{ '--fill': `${fill}%` }} onChange={(event) => setDailySales(Number(event.target.value))} aria-label="Estimated daily sales" />
            <div className="fw-range-labels"><span>{money(500)}</span><span>{money(100000)}</span></div>
          </div>
          <div className="fw-row"><span>Estimated monthly sales · 30 days</span><b>{money(monthlySales)}</b></div>
          <div className="fw-row"><span>Selected plan fee</span><b>{selectedPlan ? `${money(monthlyFee)} / month` : '—'}</b></div>
          <div className="fw-results">
            <div><span>Monthly plan · share of sales</span><strong>{selectedPlan ? `${monthlyPercent.toFixed(2)}%` : '—'}</strong><p>{money(monthlyFee)} ÷ {money(monthlySales)} monthly sales</p></div>
            <div className="fw-annual"><span>12 months · 2 months free</span><strong>{selectedPlan ? `${annualPercent.toFixed(2)}%` : '—'}</strong><p>{money(monthlyFee * 10)} total for a full year</p></div>
          </div>
          <small className="fw-disclaimer">Illustration only; your actual sales may vary. Daily order quotas depend on the plan selected.</small>
        </div>
      </div>
    </section>
  )
}

function Plans({ plans, loading, error, selectedPlanId }) {
  return (
    <section className="fw-section fw-plans">
      <div className="fw-wrap">
        <div className="fw-heading">
          <span className="fw-kicker">GROW AT YOUR PACE</span>
          <h2>Start free. Upgrade when you need more.</h2>
          <p>Choose the order capacity and tools that fit your business today. Every paid plan includes two free months on a 12-month subscription.</p>
        </div>
        <div className="fw-plan-grid" aria-busy={loading}>
          {loading && [1, 2, 3].map((key) => <div className="fw-plan fw-skeleton" key={key} aria-hidden="true" />)}
          {plans.map((plan) => {
            const price = Number(plan.monthly_price)
            return (
              <article className={`fw-plan${plan.id === selectedPlanId ? ' is-selected' : ''}`} key={plan.id}>
                <div className="fw-plan-name"><strong>{plan.name}</strong>{plan.id === 'free' && <span>STARTER</span>}</div>
                <div className="fw-price-pair">
                  <div className="fw-price-option"><strong>{price ? money(price) : 'Free'}</strong><span>{price ? 'per month' : 'to get started'}</span></div>
                  {price > 0
                    ? <div className="fw-price-option"><strong>{money(price * 10)}</strong><span>per year · 2 months free</span></div>
                    : <div className="fw-price-option"><strong>৳0</strong><span>no subscription fee</span></div>}
                </div>
                <p className="fw-plan-description">{plan.description || 'Restaurant tools for your team and customers.'}</p>
                <ul>
                  <li><Check size={15} />{plan.daily_order_limit ? `${count(plan.daily_order_limit)} orders / day` : 'Unlimited daily orders'}</li>
                  <li><Check size={15} />{plan.max_products ? `${count(plan.max_products)} menu items` : 'Unlimited menu items'}</li>
                  <li><Check size={15} />{plan.max_branches ? `${count(plan.max_branches)} branches` : 'Unlimited branches'}</li>
                  <li><Check size={15} />{plan.max_staff ? `${count(plan.max_staff)} staff members` : 'Unlimited staff members'}</li>
                </ul>
                {price > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <Link className="fw-btn fw-btn-outline" to={`/signup?plan=${encodeURIComponent(plan.id)}&billing=monthly`}>Monthly <ArrowRight size={14} /></Link>
                    <Link className="fw-btn fw-btn-outline" to={`/signup?plan=${encodeURIComponent(plan.id)}&billing=yearly`}>Yearly <ArrowRight size={14} /></Link>
                  </div>
                ) : <Link className="fw-btn fw-btn-outline" to={`/signup?plan=${encodeURIComponent(plan.id)}&billing=monthly`}>Choose Free <ArrowRight size={15} /></Link>}
              </article>
            )
          })}
        </div>
        <div className="fw-compare">
          <h3>Compare plans and features</h3>
          <div className="fw-compare-scroll">
            <table>
              <thead><tr><th scope="col">Feature</th>{plans.map((plan) => <th scope="col" key={plan.id}>{plan.name}</th>)}</tr></thead>
              <tbody>
                {[
                  ['Monthly price', (plan) => Number(plan.monthly_price) ? `${money(plan.monthly_price)} / month` : 'Free'],
                  ['Yearly price · 2 months free', (plan) => Number(plan.monthly_price) ? `${money(Number(plan.monthly_price) * 10)} / year` : 'Free'],
                  ['Orders per day', (plan) => plan.daily_order_limit ? count(plan.daily_order_limit) : 'Unlimited'],
                  ['Menu items', (plan) => plan.max_products ? count(plan.max_products) : 'Unlimited'],
                  ['Branches', (plan) => plan.max_branches ? count(plan.max_branches) : 'Unlimited'],
                  ['Active team members', (plan) => plan.max_staff ? count(plan.max_staff) : 'Unlimited'],
                  ['Online store & online orders', () => 'Included'],
                  ['Point of sale & order management', () => 'Included'],
                  ['QR ordering & table service', () => 'Included'],
                  ['Customer and food ratings', () => 'Included'],
                  ['Reports and sales overview', () => 'Included'],
                ].map(([label, value]) => <tr key={label}><th scope="row">{label}</th>{plans.map((plan) => <td key={plan.id}>{value(plan)}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
        </div>
        {error && <p className="fw-error" role="status">{error}</p>}
      </div>
    </section>
  )
}

const Closing = memo(function Closing() {
  return (
    <>
      <section className="fw-wrap fw-cta-wrap">
        <div className="fw-cta">
          <div>
            <span className="fw-kicker">MAKE YOUR NEXT SHIFT SIMPLER</span>
            <h2>Build a better way to run your restaurant.</h2>
            <p>Set up your store, bring your team together and give customers a smoother way to order.</p>
          </div>
          <Link className="fw-btn fw-btn-gold" to="/signup">Create your free store <ArrowRight size={17} /></Link>
        </div>
      </section>
      <footer className="fw-wrap fw-footer">
        <Brand />
        <span>Restaurant operations, connected.</span>
        <div><Link to="/login">Owner sign in</Link><Link to="/staff">Staff sign in</Link><Link to="/contact">Contact Us</Link><Link to="/faq">FAQ</Link><Link to="/tutorial">Tutorial / Help</Link><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/refund">Refund Policy</Link></div>
      </footer>
    </>
  )
})

export default function LandingPage({ request, language, onChangeLanguage }) {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [planError, setPlanError] = useState('')
  const [selectedPlanId, setSelectedPlanId] = useState('')

  useEffect(() => {
    let active = true
    request('/api/public/plans')
      .then(({ plans: availablePlans }) => {
        if (!active) return
        setPlans(availablePlans)
        setPlanError('')
        setSelectedPlanId(availablePlans.find((plan) => plan.id === 'free')?.id || availablePlans[0]?.id || '')
      })
      .catch((error) => { if (active) setPlanError(error.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [request])

  return (
    <main className="fw">
      <style>{css}</style>
      <Nav language={language} onChangeLanguage={onChangeLanguage} />
      <Hero language={language} />
      <DemoInvitation language={language} />
      <Story />
      <Calculator plans={plans} loading={loading} selectedPlanId={selectedPlanId} onSelect={setSelectedPlanId} />
      <Plans plans={plans} loading={loading} error={planError} selectedPlanId={selectedPlanId} />
      <Closing />
    </main>
  )
}