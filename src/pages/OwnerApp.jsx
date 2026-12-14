import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  BarChart3, Building2, Check, ClipboardList, CreditCard, Download, ExternalLink, LayoutDashboard,
  LogOut, Minus, Plus, Search, ShoppingBag, Star, Store, Users,
  Trash2, UtensilsCrossed, X,
} from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import SeatPicker from '../components/SeatPicker'
import { getLocale } from '../i18n'
import OwnerDashboard from './owner/OwnerDashboard'
import OwnerOrders from './owner/OwnerOrders'

// Heavy sections load only when opened. Hovering a nav item pre-loads its chunk.
const loaders = {
  customers: () => import('./owner/CustomerManagement'),
  reviews: () => import('./owner/RestaurantReviewManagement'),
  reports: () => import('../components/ReportsPanel'),
  operations: () => import('./owner/BranchOperations'),
  store: () => import('./owner/StoreSettings'),
  subscription: () => import('./owner/SubscriptionPage'),
}
const CustomerManagement = lazy(loaders.customers)
const RestaurantReviewManagement = lazy(loaders.reviews)
const ReportsPanel = lazy(loaders.reports)
const BranchOperations = lazy(loaders.operations)
const StoreSettings = lazy(loaders.store)
const SubscriptionPage = lazy(loaders.subscription)
const MenuEditor = lazy(() => import('./owner/MenuEditor'))
const preloadSection = (id) => { loaders[id]?.() }

const ownerSections = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pos', label: 'POS', icon: ShoppingBag },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reviews', label: 'Ratings & feedback', icon: Star },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'operations', label: 'Branches & team', icon: Building2 },
  { id: 'store', label: 'My store', icon: Store },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
]
const money = (amount) => `৳${Number(amount || 0).toLocaleString(getLocale())}`
const xmlText = (value) => String(value || '').replace(/[<>&"']/g, (character) => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
}[character]))

/* Premium skin for the owner workspace. It sits on top of your existing app.css:
   colors, radius, shadows and larger readable type. Layout and responsive rules stay yours. */
const ownerStyles = `
.workspace{--green:#15744a;--green-dark:#0e4f33;--green-soft:#e8f4ed;--ink:#14261c;--muted:#6a776e;--line:#e5ebe6;--canvas:#f7f9f6;--danger:#b4372b;--deep:#0e3a27;background:var(--canvas);color:var(--ink);-webkit-font-smoothing:antialiased}
.workspace :focus-visible{outline:2px solid var(--green);outline-offset:2px}
.workspace .eyebrow{color:var(--green);font-size:12px;font-weight:600;letter-spacing:0;text-transform:none}

.workspace .workspace-sidebar{background:#fff;border-right:1px solid var(--line)}
.workspace .workspace-brand,.workspace .workspace-restaurant{border-bottom:0}
.workspace .workspace-brand strong{font-size:17px;letter-spacing:-.01em}
.workspace .workspace-brand small{color:var(--muted);font-size:10.5px;letter-spacing:.02em}
.workspace .workspace-nav button{border-radius:12px;color:var(--muted);font-weight:650;transition:background-color .15s,color .15s}
.workspace .workspace-nav button:hover{background:#f1f5f2;color:var(--ink)}
.workspace .workspace-nav button.selected{background:var(--deep);color:#fff;box-shadow:0 8px 18px -10px rgba(14,58,39,.7)}
.workspace .workspace-logout{background:#fff;color:var(--muted)}

.workspace .workspace-header{background:transparent;border-bottom:0}
.workspace .subscription-chip{padding:6px 12px;font-size:11.5px;font-weight:700}

.workspace .primary-button,.workspace .secondary-button{border-radius:10px;font-size:12.5px;font-weight:700;transition:background-color .15s,transform .1s,border-color .15s}
.workspace .primary-button{background:var(--deep);min-height:42px}
.workspace .primary-button:hover:not(:disabled){background:var(--green)}
.workspace .secondary-button{min-height:40px;background:#fff}
.workspace .small-button{min-height:34px}
.workspace .primary-button:active:not(:disabled),.workspace .secondary-button:active:not(:disabled){transform:scale(.98)}

.workspace .notice-banner{border-radius:12px;font-size:13px;padding:12px 16px}
.workspace .owner-page .notice-banner{margin:0 0 14px}
.workspace .pos-page>.notice-banner,.workspace .pos-page>.pos-serial-highlight{grid-column:1/-1;margin:0}

.workspace .stat-card,.workspace .traffic-stat,.workspace .customer-card,.workspace .owner-order-card,.workspace .report-card,.workspace .report-financial-strip,.workspace .report-filters,.workspace .branch-card,.workspace .branch-summary-grid article,.workspace .review-summary-grid article{border-radius:16px;border-color:var(--line);box-shadow:0 1px 2px rgba(14,58,39,.04),0 12px 28px -18px rgba(14,58,39,.16)}
.workspace .traffic-stat{background:linear-gradient(135deg,#f1faf4,#fff)}
.workspace .traffic-stat.limit-reached,.workspace .traffic-stat.is-limited{border-color:#efc9c4;background:#fff6f4}
.workspace .stats-grid,.workspace .traffic-grid{gap:14px}

.workspace .section-heading h2{font-weight:800;letter-spacing:-.01em}
.workspace .empty-state{border-radius:16px;border-color:#d9e3db}

.workspace .pos-menu-area,.workspace .pos-cart{border-radius:18px;border-color:var(--line);box-shadow:0 1px 2px rgba(14,58,39,.04),0 14px 32px -20px rgba(14,58,39,.18)}
.workspace .search-field{border-radius:12px;background:#fff}
.workspace .search-field:focus-within{border-color:var(--green)}
.workspace .owner-product{border-radius:14px;padding:10px;transition:transform .15s,border-color .15s;content-visibility:auto;contain-intrinsic-size:auto 72px}
.workspace .owner-product:hover:not(:disabled){transform:translateY(-2px);border-color:#b7d7c3}
.workspace .owner-product:active:not(:disabled){transform:scale(.98)}
.workspace .owner-product>i{border-radius:50%;background:var(--green-soft)}
.workspace .menu-thumb{border-radius:10px}
.workspace .pos-order-type select{border-radius:10px}
.workspace .pos-cart-row>div button,.workspace .store-cart-row>div button{border-radius:50%}
.workspace .empty-cart{border:1.5px dashed var(--line);border-radius:12px}
.workspace .pos-total{padding:16px;border-radius:14px;background:var(--deep);color:#d7e8de}
.workspace .pos-total b{color:#fff}
.workspace .pos-total strong{border-top:1px solid rgba(255,255,255,.2);color:#fff;font-size:17px}
.workspace .pos-serial-highlight{border-color:#f0d9a6;border-radius:16px;background:#fff4dd}
.workspace .pos-serial-highlight small,.workspace .pos-serial-highlight span{color:#8a5a0c}
.workspace .pos-serial-highlight strong{color:#7a4d08}

.workspace .owner-menu-list{border-radius:16px;border-color:var(--line)}
.workspace .owner-menu-row{min-height:72px;padding:12px 16px;content-visibility:auto;contain-intrinsic-size:auto 72px}
.workspace .owner-menu-row:hover{background:#fafcfa}
.workspace .owner-order-card,.workspace .customer-card{content-visibility:auto;contain-intrinsic-size:auto 160px}
.workspace .status-chip,.workspace .report-status{padding:5px 10px;font-size:11px}
.workspace .owner-order-controls select{min-height:36px;border-radius:8px;font-size:12.5px}

.workspace .settings-form,.workspace .subscription-summary,.workspace .plan-request-form,.workspace .info-card,.workspace .language-settings-card{border-radius:16px;border-color:var(--line)}
.workspace :is(.settings-form,.plan-request-form,.edit-modal,.branch-create-form,.customer-block-form) :is(input:not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea){border-radius:10px;border-color:var(--line)}
.workspace :is(.settings-form,.plan-request-form,.edit-modal,.branch-create-form) :is(input,select,textarea):focus{border-color:var(--green);box-shadow:0 0 0 3px rgba(21,116,74,.1);outline:0}
.workspace .modal-backdrop{background:rgba(14,38,26,.5)}
.workspace .edit-modal{border-radius:18px}

.workspace .owner-support-footer{margin-top:40px;border-top:1px solid var(--line)}
.workspace .owner-support-footer a{color:var(--muted);font-weight:600}
.workspace .owner-support-footer a:hover{color:var(--green)}

.ow-skeleton{display:grid;gap:14px;padding:20px 0}
.ow-skeleton i{display:block;height:96px;border-radius:16px;background:linear-gradient(90deg,#eef3ef 25%,#f8fbf8 37%,#eef3ef 63%);background-size:400% 100%;animation:ow-shimmer 1.3s ease infinite}
.ow-skeleton i:first-child{width:40%;height:44px}
@keyframes ow-shimmer{from{background-position:100% 0}to{background-position:0 0}}

@media (min-width:851px){
  .workspace .workspace-brand{height:84px}
  .workspace .workspace-restaurant{margin:0 14px 8px;min-height:64px;padding:10px 12px;border-radius:14px;background:#f3f8f4}
  .workspace .workspace-restaurant strong{font-size:13px}
  .workspace .workspace-restaurant small{font-size:11px}
  .workspace .workspace-nav{padding:10px 14px;gap:3px}
  .workspace .workspace-nav button{min-height:44px;padding:0 14px;font-size:13.5px}
  .workspace .workspace-logout{font-size:13px}
  .workspace .workspace-header{min-height:0;padding:30px 32px 10px}
  .workspace .workspace-header h1{margin:6px 0 0;font-size:30px;font-weight:800;letter-spacing:-.025em;line-height:1.1}
  .workspace .owner-page{padding:20px 32px 56px}
  .workspace .notice-banner{margin:12px 32px 0}
  .workspace .owner-page .notice-banner{margin:0 0 14px}
  .workspace .stat-card{min-height:128px;padding:20px}
  .workspace .stat-card span{font-size:12.5px}
  .workspace .stat-card strong{margin:10px 0 6px;font-size:28px;font-weight:800;letter-spacing:-.02em}
  .workspace .stat-card small{font-size:11.5px}
  .workspace .traffic-stat span,.workspace .traffic-stat small{font-size:11.5px}
  .workspace .traffic-stat strong{font-size:24px}
  .workspace .section-heading h2{font-size:20px}
  .workspace .section-heading p{font-size:13px}
  .workspace .pos-page{grid-template-columns:minmax(0,1fr) 372px;gap:20px}
  .workspace .pos-menu-area,.workspace .pos-cart{padding:20px}
  .workspace .pos-cart{top:20px}
  .workspace .owner-product small{font-size:10.5px}
  .workspace .owner-product strong{font-size:12.5px}
  .workspace .owner-product b{font-size:12.5px}
  .workspace .owner-product .menu-thumb{width:54px;height:54px}
  .workspace .pos-cart-row>span{font-size:12.5px}
  .workspace .pos-cart-row small{font-size:10.5px}
  .workspace .pos-total{font-size:12.5px}
  .workspace .menu-row-info strong{font-size:14px}
  .workspace .menu-row-info small{font-size:12px}
  .workspace .owner-order-head strong{font-size:14px}
  .workspace .owner-order-meta{font-size:11.5px}
  .workspace .owner-order-items{font-size:12.5px}
  .workspace .customer-card-heading strong{font-size:14px}
  .workspace .customer-card-stats{font-size:11.5px}
  .workspace .report-card{padding:18px}
  .workspace .report-card-heading h2{font-size:15px}
  .workspace .report-card-heading p{font-size:11px}
  .workspace .report-table-wrap th{font-size:10.5px}
  .workspace .report-table-wrap td{font-size:12px}
  .workspace .report-table-wrap td strong{font-size:12.5px}
  .workspace .report-breakdown-row>strong,.workspace .report-channel-row>strong{font-size:12.5px}
  .workspace .report-breakdown-row>small,.workspace .report-channel-row>small,.workspace .report-channel-row>span{font-size:11px}
  .workspace .report-financial-strip small{font-size:11px}
  .workspace .report-financial-strip strong{font-size:16px}
  .workspace .settings-form,.workspace .plan-request-form{padding:24px}
  .workspace .settings-fields label,.workspace .plan-request-form label{font-size:12.5px}
}

@media (max-width:650px){
  .workspace .workspace-sidebar{box-shadow:0 -10px 28px -18px rgba(14,58,39,.35)}
  .workspace .workspace-nav button.selected{background:var(--green-soft);color:var(--deep);box-shadow:none}
  .workspace .primary-button,.workspace .secondary-button{min-height:44px}
}

@media (prefers-reduced-motion:reduce){
  .workspace *,.ow-skeleton i{animation:none!important;transition:none!important}
}
`

async function imageAsDataUri(imagePath) {
  const response = await fetch(imagePath, { credentials: 'same-origin', cache: 'force-cache' })
  if (!response.ok) throw new Error(`Could not load a menu photo (${response.status}).`)
  const image = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Could not embed a menu photo in the downloadable card.'))
    reader.readAsDataURL(image)
  })
}

async function downloadMenuCard(restaurant, items) {
  const missingPhotos = items.filter((item) => !item.image_path)
  if (missingPhotos.length) {
    throw new Error(`Upload photos for all ${missingPhotos.length} menu item${missingPhotos.length === 1 ? '' : 's'} before downloading the premium menu card.`)
  }
  const imageEntries = await Promise.all(items.map(async (item) => [item.id, xmlText(await imageAsDataUri(item.image_path))]))
  const imageByItemId = new Map(imageEntries)
  const groupedItems = new Map()
  for (const item of items) {
    const category = item.category || 'Other'
    groupedItems.set(category, [...(groupedItems.get(category) || []), item])
  }
  const columns = [[], []]
  const heights = [0, 0]
  for (const [category, categoryItems] of groupedItems) {
    const column = heights[0] <= heights[1] ? 0 : 1
    const height = 68 + categoryItems.length * 154
    columns[column].push({ category, items: categoryItems, y: heights[column] })
    heights[column] += height + 18
  }
  const columnX = [70, 730]
  const headerHeight = restaurant.promotion_text ? 258 : 208
  const svgHeight = headerHeight + Math.max(...heights, 0) + 92
  const logoHref = restaurant.logo_path?.startsWith('/uploads/')
    ? xmlText(new URL(restaurant.logo_path, window.location.origin).href)
    : ''
  const categoryCards = columns.flatMap((column, columnIndex) => column.map(({ category, items: categoryItems, y }) => {
    const x = columnX[columnIndex]
    const top = headerHeight + y
    const height = 68 + categoryItems.length * 154
    const rows = categoryItems.map((item, index) => {
      const rowY = top + 76 + index * 154
      const description = String(item.description || '').replace(/\s+/g, ' ').trim()
      const imageId = `menu-photo-${columnIndex}-${index}`
      return `<image href="${imageByItemId.get(item.id)}" x="${x + 22}" y="${rowY}" width="120" height="112" preserveAspectRatio="xMidYMid slice" clip-path="url(#${imageId})"/>
        <defs><clipPath id="${imageId}"><rect x="${x + 22}" y="${rowY}" width="120" height="112" rx="12"/></clipPath></defs>
        <text x="${x + 160}" y="${rowY + 27}" class="item">${xmlText(item.name.slice(0, 42))}</text>
        <text x="${x + 578}" y="${rowY + 28}" text-anchor="end" class="price">${xmlText(money(item.price))}</text>
        <text x="${x + 160}" y="${rowY + 54}" class="description">${xmlText(description.length > 76 ? `${description.slice(0, 73)}…` : description)}</text>
        ${item.promotion_label ? `<rect x="${x + 160}" y="${rowY + 72}" width="220" height="23" rx="11" fill="#fff1d8"/><text x="${x + 172}" y="${rowY + 88}" class="promo">${xmlText(item.promotion_label.slice(0, 32))}</text>` : ''}
        ${index < categoryItems.length - 1 ? `<path d="M${x + 22} ${rowY + 132}H${x + 578}" class="rule"/>` : ''}`
    }).join('')
    return `<g><rect x="${x}" y="${top}" width="600" height="${height}" rx="15" class="category-card"/>
      <path d="M${x + 15} ${top + 16}H${x + 585}" class="category-rule"/>
      <text x="${x + 24}" y="${top + 46}" class="category">${xmlText(category)}</text>
      ${rows}</g>`
  })).join('')
  const brandImage = logoHref
    ? `<image href="${logoHref}" x="70" y="58" width="70" height="70" preserveAspectRatio="xMidYMid slice" clip-path="url(#logoClip)"/>`
    : '<circle cx="105" cy="93" r="35" fill="#d9efe0"/><path d="M89 94h32M105 78v32" stroke="#1b7546" stroke-width="4" stroke-linecap="round"/>'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="${svgHeight}" viewBox="0 0 1400 ${svgHeight}">
    <defs><linearGradient id="header" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#103e2b"/><stop offset="1" stop-color="#1b7048"/></linearGradient><clipPath id="logoClip"><rect x="70" y="58" width="70" height="70" rx="18"/></clipPath></defs>
    <style>text{font-family:"Nirmala UI","Noto Sans Bengali",Arial,sans-serif}.item{font-size:19px;font-weight:700;fill:#253d2e}.description{font-size:13px;fill:#78857b}.price{font-size:18px;font-weight:800;fill:#176b40}.promo{font-size:11px;font-weight:800;fill:#805315}.category-card{fill:#fff;stroke:#e3ebe4;stroke-width:2}.category-rule{stroke:#dbe8de;stroke-width:2}.rule{stroke:#edf1ed;stroke-width:1}.category{font-size:20px;font-weight:800;fill:#1a5937;letter-spacing:.5px}</style>
    <rect width="1400" height="${svgHeight}" fill="#f3f6f2"/>
    <rect x="34" y="28" width="1332" height="158" rx="22" fill="url(#header)"/>
    ${brandImage}
    <text x="164" y="82" fill="#b9ddc5" font-size="12" font-weight="700" letter-spacing="3">RESTAURANT MENU</text>
    <text x="164" y="124" fill="#fff" font-size="35" font-weight="800">${xmlText(restaurant.name.slice(0, 42))}</text>
    <text x="164" y="153" fill="#d4e8da" font-size="15">${xmlText(restaurant.address || 'Freshly prepared · Order online')}</text>
    <text x="1332" y="91" fill="#c6e7d0" font-size="11" text-anchor="end">BROWSE · CHOOSE · ENJOY</text>
    ${restaurant.promotion_text ? `<rect x="54" y="202" width="1292" height="38" rx="11" fill="#fff1d8"/><text x="75" y="226" fill="#805315" font-size="15" font-weight="800">${xmlText(restaurant.promotion_text.slice(0, 145))}</text>` : ''}
    ${categoryCards}
    <text x="700" y="${svgHeight - 36}" fill="#718077" font-size="12" text-anchor="middle">Powered by FoodWell · ${xmlText(restaurant.slug)}</text>
  </svg>`
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${String(restaurant.slug || 'restaurant').replace(/[^a-z0-9-]/gi, '-')}-menu.svg`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function SectionSkeleton() {
  return <div className="ow-skeleton" aria-busy="true" aria-label="Loading"><i /><i /><i /></div>
}

export default function OwnerApp({ request, user, onLogout, language, onChangeLanguage }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedSection = searchParams.get('section')
    || (searchParams.get('setup') === 'subscription' ? 'subscription' : 'dashboard')
  const section = ownerSections.some((item) => item.id === requestedSection) ? requestedSection : 'dashboard'
  const setSection = useCallback((nextSection) => {
    if (nextSection === section) return
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('setup')
    nextParams.delete('months')
    nextParams.set('section', nextSection)
    setSearchParams(nextParams)
  }, [searchParams, section, setSearchParams])
  const [overview, setOverview] = useState(null)
  const [menu, setMenu] = useState([])
  const [menuCategories, setMenuCategories] = useState([])
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [customersLoading, setCustomersLoading] = useState(false)
  const [customersError, setCustomersError] = useState('')
  const [plans, setPlans] = useState([])
  const [paymentMethods, setPaymentMethods] = useState([])
  const [storePaymentMethods, setStorePaymentMethods] = useState([])
  const [subscriptionPayments, setSubscriptionPayments] = useState([])
  const [report, setReport] = useState(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [reviewReport, setReviewReport] = useState(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [cart, setCart] = useState([])
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [posTables, setPosTables] = useState([])
  const [posTablesLoading, setPosTablesLoading] = useState(true)
  const [posTablesError, setPosTablesError] = useState('')
  const [posFulfillment, setPosFulfillment] = useState('pickup')
  const [posTableId, setPosTableId] = useState('')
  const [posSeatNumbers, setPosSeatNumbers] = useState([])
  const [menuDraft, setMenuDraft] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [posReceipt, setPosReceipt] = useState(null)

  // Overview, menu, orders and plans all start together instead of one after another.
  const loadData = useCallback(async () => {
    setError('')
    const overviewRequest = request('/api/owner/overview')
    const endpoints = [
      { path: '/api/owner/menu', load: request('/api/owner/menu'), onSuccess: (result) => { setMenu(result.menu); setMenuCategories(result.categories || []) } },
      { path: '/api/owner/orders', load: request('/api/owner/orders'), onSuccess: (result) => setOrders(result.orders) },
      {
        path: '/api/owner/plans',
        load: request('/api/owner/plans'),
        onSuccess: (result) => {
          setPlans(result.plans)
          setPaymentMethods(result.paymentMethods || [])
          setStorePaymentMethods(result.storePaymentMethods || [])
          setSubscriptionPayments(result.subscriptionPayments || [])
        },
      },
    ]
    const secondary = Promise.all(endpoints.map(async ({ path, load, onSuccess }) => {
      try {
        onSuccess(await load)
        return ''
      } catch (requestError) {
        return `${path}: ${requestError.message}`
      }
    }))
    try {
      setOverview(await overviewRequest)
    } catch (requestError) {
      setError(requestError.message)
      return
    }
    const failedRequests = (await secondary).filter(Boolean)
    if (failedRequests.length) setError(`Some workspace data could not be loaded. ${failedRequests.join(' · ')}`)
  }, [request])

  useEffect(() => {
    if (section !== 'pos') return undefined
    let active = true
    request('/api/owner/branches')
      .then((result) => {
        if (active) {
          setPosTablesError('')
          setPosTables(result.tables.filter((table) => table.is_active))
        }
      })
      .catch((requestError) => {
        if (active) setPosTablesError(requestError.message)
      })
      .finally(() => {
        if (active) setPosTablesLoading(false)
      })
    return () => { active = false }
  }, [request, section])

  const loadCustomers = useCallback(async () => {
    setCustomersLoading(true)
    setCustomersError('')
    try {
      const result = await request('/api/owner/customers')
      setCustomers(result.customers)
    } catch (requestError) {
      setCustomersError(requestError.message)
    } finally {
      setCustomersLoading(false)
    }
  }, [request])

  const loadReport = useCallback(async ({ startDate, endDate, page = 1 } = {}) => {
    setReportLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page) })
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)
      const result = await request(`/api/owner/reports?${params}`)
      setReport(result)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
      setNotice('')
    } finally {
      setReportLoading(false)
    }
  }, [request])

  const loadReviews = useCallback(async () => {
    setReviewLoading(true)
    try {
      const result = await request('/api/owner/reviews')
      setReviewReport(result.report)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setReviewLoading(false)
    }
  }, [request])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => { if (active) return loadData() })
    return () => { active = false }
  }, [loadData])

  useEffect(() => {
    let active = true
    if (section === 'reports') Promise.resolve().then(() => { if (active) return loadReport() })
    return () => { active = false }
  }, [section, loadReport])

  useEffect(() => {
    let active = true
    if (section === 'customers') Promise.resolve().then(() => { if (active) return loadCustomers() })
    return () => { active = false }
  }, [section, loadCustomers])

  useEffect(() => {
    if (section === 'reviews') Promise.resolve().then(() => loadReviews())
  }, [section, loadReviews])

  useEffect(() => {
    if (!['dashboard', 'orders'].includes(section)) return undefined
    let active = true
    let loading = false
    const refreshOrders = async () => {
      if (!active || loading || document.visibilityState === 'hidden') return
      loading = true
      try {
        const result = await request('/api/owner/orders')
        if (active) setOrders(result.orders)
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        loading = false
      }
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshOrders()
    }
    const timer = window.setInterval(refreshOrders, 8000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [request, section])

  useEffect(() => {
    if (section !== 'dashboard') return undefined
    let active = true
    const refreshAnalytics = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const result = await request('/api/owner/analytics')
        if (active) setOverview((current) => current ? { ...current, analytics: result.analytics } : current)
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }
    refreshAnalytics()
    const timer = window.setInterval(refreshAnalytics, 20000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [request, section])

  const restaurant = overview?.restaurant
  const activeMenu = useMemo(() => menu.filter((item) => item.is_available), [menu])
  const filteredMenu = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase()
    return needle ? activeMenu.filter((item) => `${item.name} ${item.category}`.toLowerCase().includes(needle)) : activeMenu
  }, [activeMenu, deferredQuery])
  const cartTotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart])
  const cartTax = Math.round(cartTotal * (Number(restaurant?.tax_rate) || 0) / 100)
  const canTakeOrders = restaurant?.is_active && restaurant?.subscription_status === 'active'
  const selectedPosTable = posTables.find((table) => table.id === posTableId)

  const exportMenuCard = async () => {
    setBusy(true)
    setError('')
    try {
      await downloadMenuCard(restaurant, activeMenu)
      setNotice('Premium menu card downloaded with embedded product photos.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const reportError = (requestError) => {
    setError(requestError.message)
    setNotice('')
  }

  const addToCart = (item) => setCart((current) => {
    const existing = current.find((entry) => entry.id === item.id)
    return existing
      ? current.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry)
      : [...current, { ...item, quantity: 1 }]
  })

  const changeCartQty = (id, difference) => setCart((current) => current
    .map((item) => item.id === id ? { ...item, quantity: item.quantity + difference } : item)
    .filter((item) => item.quantity > 0))

  const submitPosOrder = async (event) => {
    event.preventDefault()
    if (!cart.length) return
    if (posFulfillment === 'dine_in' && !selectedPosTable) {
      setError(posTablesError || 'Choose an active dining table for this dine-in order.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await request('/api/owner/orders', {
        method: 'POST',
        body: {
          customerName: 'Walk-in customer',
          fulfillmentType: posFulfillment,
          branchId: selectedPosTable?.branch_id,
          tableId: posFulfillment === 'dine_in' ? selectedPosTable.id : undefined,
          seatNumbers: posFulfillment === 'dine_in' ? posSeatNumbers : undefined,
          paymentMethod: 'Cash',
          items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
        },
      })
      setPosReceipt(result.order)
      setNotice(`POS order serial #${result.order.daily_serial} recorded.`)
      if (posFulfillment === 'dine_in') {
        setPosTables((current) => current.map((table) => table.id === selectedPosTable.id
          ? { ...table, reserved_seats: [...new Set([...(table.reserved_seats || []), ...posSeatNumbers])] }
          : table))
      }
      setPosSeatNumbers([])
      setCart([])
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const submitMenu = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const path = menuDraft.id ? `/api/owner/menu/${menuDraft.id}` : '/api/owner/menu'
      await request(path, { method: menuDraft.id ? 'PATCH' : 'POST', body: formData })
      setMenuDraft(null)
      setNotice(menuDraft.id ? 'Menu item updated.' : 'Menu item added.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const addMenuCategory = async (name) => {
    const result = await request('/api/owner/menu/categories', { method: 'POST', body: { name } })
    setMenuCategories(result.categories || [])
    setNotice('Menu category saved.')
    return result.categories || []
  }

  const deleteMenuItem = async (item) => {
    if (!window.confirm(`Permanently remove ${item.name} from this restaurant menu?`)) return
    try {
      await request(`/api/owner/menu/${item.id}`, { method: 'DELETE' })
      setNotice('Menu item removed.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    }
  }

  const updateAvailability = async (item) => {
    const formData = new FormData()
    formData.set('name', item.name)
    formData.set('category', item.category)
    formData.set('description', item.description || '')
    formData.set('promotionLabel', item.promotion_label || '')
    formData.set('price', item.price)
    formData.set('isAvailable', item.is_available ? 'false' : 'true')
    try {
      await request(`/api/owner/menu/${item.id}`, { method: 'PATCH', body: formData })
      setNotice(item.is_available ? 'Item hidden from the public menu.' : 'Item is available in the public menu.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    }
  }

  const saveStore = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await request('/api/owner/restaurant', { method: 'PATCH', body: formData })
      setOverview((current) => current ? { ...current, restaurant: result.restaurant, publicStorePath: `/store/${result.restaurant.slug}` } : current)
      setNotice('Restaurant details saved.')
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const saveStorePaymentMethod = async (providerId, form) => {
    const formData = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const result = await request(`/api/owner/payment-methods/${providerId}`, {
        method: 'PUT',
        body: { receiveNumber: formData.get('receiveNumber'), isActive: formData.get('isActive') === 'on' },
      })
      setStorePaymentMethods(result.methods)
      setNotice('Store payment account saved.')
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const requestSubscription = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await request('/api/owner/subscription/request', {
        method: 'POST',
        body: {
          planId: formData.get('planId'),
          months: Number(formData.get('months')),
          paymentMethodId: formData.get('paymentMethodId'),
          senderNumber: formData.get('senderNumber'),
          transactionId: formData.get('transactionId'),
          note: formData.get('note'),
        },
      })
      setNotice('Subscription payment submitted. The platform admin will verify the transaction.')
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const changeOrder = async (order, updates) => {
    try {
      await request(`/api/owner/orders/${order.id}`, {
        method: 'PATCH',
        body: { status: order.status, paymentStatus: order.payment_status, paymentMethod: order.payment_method, ...updates },
      })
      await loadData()
    } catch (requestError) {
      reportError(requestError)
    }
  }

  const blockCustomer = async (customer, reason) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/owner/customers/${customer.id}/block`, { method: 'POST', body: { reason } })
      setNotice(`${customer.full_name} is blocked from placing online orders.`)
      await loadCustomers()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const unblockCustomer = async (customer) => {
    setBusy(true)
    setError('')
    try {
      await request(`/api/owner/customers/${customer.id}/block`, { method: 'DELETE' })
      setNotice(`${customer.full_name} can place online orders again.`)
      await loadCustomers()
    } catch (requestError) {
      reportError(requestError)
    } finally {
      setBusy(false)
    }
  }

  if (!overview) {
    return <main className="loading-view">{error || 'Loading restaurant workspace…'}{error && <button className="secondary-button" onClick={loadData}>Try again</button>}</main>
  }

  return (
    <div className="workspace">
      <style>{ownerStyles}</style>
      <aside className="workspace-sidebar">
        <div className="workspace-brand"><BrandLogo className="brand-mark" /><span><strong>FoodWell</strong><small>Restaurant admin</small></span></div>
        <div className="workspace-restaurant"><RestaurantLogo path={restaurant.logo_path} /><span><strong>{restaurant.name}</strong><small>/{restaurant.slug}</small></span></div>
        <nav className="workspace-nav" aria-label="Restaurant admin">
          {ownerSections.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={section === id ? 'selected' : ''}
              aria-current={section === id ? 'page' : undefined}
              aria-label={label}
              title={label}
              onPointerEnter={() => preloadSection(id)}
              onFocus={() => preloadSection(id)}
              onClick={() => { setSection(id); setError(''); setNotice('') }}
            ><Icon size={18} /><span>{label}</span></button>
          ))}
        </nav>
        <button className="workspace-logout" aria-label="Sign out" title="Sign out" onClick={onLogout}><LogOut size={17} /> Sign out <small>{user.name}</small></button>
      </aside>

      <main className="workspace-main">
        <header className="workspace-header">
          <div><span className="eyebrow">{restaurant.name}</span><h1>{ownerSections.find((item) => item.id === section)?.label}</h1></div>
          <div className="header-tools">
            <span className={`subscription-chip ${restaurant.subscription_status}`}>{restaurant.subscription_status}</span>
            <a className="secondary-button" href={`${window.location.origin}${overview.publicStorePath}`} target="_blank" rel="noreferrer" aria-label="View public store" title="View public store">View public store <ExternalLink size={15} /></a>
          </div>
        </header>
        {(error || notice) && <div className={error ? 'notice-banner error' : 'notice-banner success'} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss"><X size={15} /></button></div>}

        {section === 'dashboard' && <OwnerDashboard overview={overview} orders={orders} setSection={setSection} />}
        {section === 'orders' && <OwnerOrders orders={orders} onChange={changeOrder} />}
        {section === 'pos' && (
          <section className="owner-page pos-page">
            {posReceipt && <div className="pos-serial-highlight"><div><small>Today's order serial</small><strong>#{posReceipt.daily_serial}</strong><span>Order recorded · {money(posReceipt.total)}</span></div><button className="secondary-button small-button" onClick={() => setPosReceipt(null)}>Dismiss</button></div>}
            {!canTakeOrders && <div className="notice-banner warning">POS is locked until the platform administrator activates your monthly subscription. You can still build your menu and store profile.</div>}
            <div className="pos-menu-area">
              <div className="page-toolbar"><label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your menu" /></label><span>{filteredMenu.length} items</span></div>
              <div className="owner-menu-grid">{filteredMenu.map((item) => <button key={item.id} className="owner-product" disabled={!canTakeOrders} onClick={() => addToCart(item)}><ImageThumb path={item.image_path} /><span><small>{item.category}</small><strong>{item.name}</strong><b>{money(item.price)}</b></span><i><Plus size={16} /></i></button>)}</div>
            </div>
            <form className="pos-cart" onSubmit={submitPosOrder}>
              <div className="section-title"><div><span className="eyebrow">Counter sale</span><h2>New order</h2></div><button type="button" className="text-button" disabled={!cart.length} onClick={() => setCart([])}>Clear</button></div>
              <label className="pos-order-type">Order type<select value={posFulfillment} onChange={(event) => { setPosFulfillment(event.target.value); setPosTableId(''); setPosSeatNumbers([]) }}><option value="pickup">Pickup / counter sale</option><option value="dine_in">Dine in</option></select></label>
              {posFulfillment === 'dine_in' && <label className="pos-order-type">Dining table<select required value={posTableId} disabled={posTablesLoading || !posTables.length} onChange={(event) => { setPosTableId(event.target.value); setPosSeatNumbers([]) }}><option value="" disabled>{posTablesLoading ? 'Loading active tables…' : 'Choose an active table'}</option>{posTables.map((table) => <option key={table.id} value={table.id}>{table.branch_name} · Table {table.table_number}{table.name ? ` · ${table.name}` : ''}</option>)}</select>{!posTablesLoading && !posTables.length && <small>No active dining tables. Add or activate one in Branches & team.</small>}{posTablesError && <small role="alert">{posTablesError}</small>}</label>}
              {posFulfillment === 'dine_in' && selectedPosTable && <SeatPicker table={selectedPosTable} limit={restaurant.max_seats_per_order || 1} selected={posSeatNumbers} onChange={setPosSeatNumbers} />}
              <div className="pos-cart-items">{cart.map((item) => <div className="pos-cart-row" key={item.id}><span>{item.name}<small>{money(item.price)} each</small></span><div><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeCartQty(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeCartQty(item.id, 1)}><Plus size={13} /></button></div><strong>{money(item.price * item.quantity)}</strong></div>)}
                {!cart.length && <div className="empty-cart">Add a menu item to begin this order.</div>}
              </div>
              <div className="pos-total"><span>Subtotal</span><b>{money(cartTotal)}</b><span>Tax ({restaurant.tax_rate}%)</span><b>{money(cartTax)}</b><strong>Total</strong><strong>{money(cartTotal + cartTax)}</strong></div>
              <button className="primary-button full-button" disabled={!canTakeOrders || !cart.length || busy || (posFulfillment === 'dine_in' && (!selectedPosTable || !posSeatNumbers.length))}><Check size={17} /> {busy ? 'Recording…' : 'Record cash sale'}</button>
              <small className="subtle-copy">Use this only after you have collected cash at the counter.</small>
            </form>
          </section>
        )}
        {section === 'menu' && (
          <section className="owner-page">
            <div className="section-heading"><div><h2>Menu items</h2><p>{menu.length} of {restaurant.plan_max_products ? restaurant.plan_max_products : 'unlimited'} products. Download a print-ready vector menu grouped by category.</p></div>
              <div className="menu-heading-actions"><button className="secondary-button" disabled={!activeMenu.length || busy} onClick={exportMenuCard}><Download size={15} /> Download premium menu</button><button className="primary-button" disabled={Boolean(restaurant.plan_max_products && menu.length >= restaurant.plan_max_products)} onClick={() => setMenuDraft({ name: '', category: '', price: '', description: '', promotion_label: '' })}><Plus size={16} /> Add menu item</button></div></div>
            <div className="owner-menu-list">{menu.map((item) => <article className="owner-menu-row" key={item.id}><ImageThumb path={item.image_path} /><span className="menu-row-info"><strong>{item.name}</strong><small>{item.category} · {money(item.price)} · {item.is_available ? 'Available' : 'Hidden'}</small></span><button className="secondary-button small-button" onClick={() => setMenuDraft(item)}>Edit</button><button className="secondary-button small-button" onClick={() => updateAvailability(item)}>{item.is_available ? 'Hide' : 'Show'}</button><button className="icon-danger" aria-label={`Delete ${item.name}`} onClick={() => deleteMenuItem(item)}><Trash2 size={16} /></button></article>)}
              {!menu.length && <div className="empty-state">No menu items yet. Add your first product and upload its photo.</div>}
            </div>
          </section>
        )}

        <Suspense fallback={<SectionSkeleton />}>
          {section === 'operations' && <BranchOperations request={request} restaurant={restaurant} />}
          {section === 'customers' && <CustomerManagement customers={customers} loading={customersLoading} error={customersError} onRetry={loadCustomers} onBlock={blockCustomer} onUnblock={unblockCustomer} busy={busy} />}
          {section === 'reviews' && <RestaurantReviewManagement report={reviewReport} loading={reviewLoading} onRefresh={loadReviews} />}
          {section === 'reports' && (report
            ? <ReportsPanel
              report={report}
              loading={reportLoading}
              onFilter={(startDate, endDate) => loadReport({ startDate, endDate, page: 1 })}
              onPage={(page) => loadReport({ ...report.range, page })}
            />
            : <section className="owner-page"><div className="empty-state">Full restaurant reports are loading…{error && <button className="secondary-button" onClick={() => loadReport()}>Try again</button>}</div></section>)}
          {section === 'store' && <StoreSettings restaurant={restaurant} paymentMethods={storePaymentMethods} onSavePaymentMethod={saveStorePaymentMethod} onSubmit={saveStore} busy={busy} language={language} onChangeLanguage={onChangeLanguage} />}
          {section === 'subscription' && <SubscriptionPage restaurant={restaurant} plans={plans} paymentMethods={paymentMethods} payments={subscriptionPayments} onSubmit={requestSubscription} busy={busy} />}
        </Suspense>

        <footer className="owner-support-footer"><strong>FoodWell support & policies</strong><nav><Link to="/contact">Contact Us</Link><Link to="/faq">FAQ</Link><Link to="/tutorial">Tutorial / Help</Link><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/refund">Refund Policy</Link></nav></footer>
      </main>

      {menuDraft && <Suspense fallback={null}><MenuEditor item={menuDraft} categories={menuCategories} onAddCategory={addMenuCategory} onSubmit={submitMenu} onClose={() => setMenuDraft(null)} busy={busy} /></Suspense>}
    </div>
  )
}

function RestaurantLogo({ path }) {
  return <span className="workspace-logo-wrap">
    <BrandLogo className="workspace-logo-fallback-brand" />
    {path && <img className="workspace-logo" src={path} alt="" width="40" height="40" decoding="async" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
  </span>
}

function ImageThumb({ path }) {
  return <span className="menu-thumb menu-thumb-empty"><UtensilsCrossed size={18} />{path && <img src={path} alt="" width="48" height="48" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.style.display = 'none' }} />}</span>
}