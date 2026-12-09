import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight, BarChart3, Building2, Check, ClipboardList, CreditCard, Download, ExternalLink, LayoutDashboard,
  LogOut, Minus, Plus, Search, ShoppingBag, Star, Store, Users,
  Trash2, UtensilsCrossed, X,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import SeatPicker from '../components/SeatPicker'
import ReportsPanel from '../components/ReportsPanel'
import StoreQrCard from '../components/StoreQrCard'
import { getLocale } from '../i18n'
import { districtsByDivision, divisions, reverseGeocodeBangladesh } from '../locationData'
import { areasByDistrict } from '../bangladeshAreas'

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
const displayDate = (date) => date ? new Date(date).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const displayDhakaTime = (date) => date ? new Date(date).toLocaleTimeString(getLocale(), { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : '—'
const xmlText = (value) => String(value || '').replace(/[<>&"']/g, (character) => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
}[character]))
const statusLabels = {
  pending: 'New request', confirmed: 'Confirmed', preparing: 'Preparing',
  ready: 'Ready for pickup', completed: 'Completed', cancelled: 'Cancelled',
}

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

export default function OwnerApp({ request, user, onLogout, language, onChangeLanguage }) {
  const [section, setSection] = useState(() => new URLSearchParams(window.location.search).get('setup') === 'subscription' ? 'subscription' : 'dashboard')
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

  const loadData = useCallback(async () => {
    setError('')
    let nextOverview
    try {
      nextOverview = await request('/api/owner/overview')
      setOverview(nextOverview)
    } catch (requestError) {
      setError(requestError.message)
      return
    }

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
    const requestErrors = await Promise.all(endpoints.map(async ({ path, load, onSuccess }) => {
      try {
        onSuccess(await load)
        return ''
      } catch (requestError) {
        return `${path}: ${requestError.message}`
      }
    }))
    const failedRequests = requestErrors.filter(Boolean)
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
  const activeMenu = menu.filter((item) => item.is_available)
  const filteredMenu = useMemo(() => activeMenu.filter((item) =>
    `${item.name} ${item.category}`.toLowerCase().includes(query.toLowerCase()),
  ), [activeMenu, query])
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const cartTax = Math.round(cartTotal * (Number(restaurant?.tax_rate) || 0) / 100)
  const canTakeOrders = restaurant?.is_active && restaurant?.subscription_status === 'active'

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
    const selectedTable = posTables.find((table) => table.id === posTableId)
    if (posFulfillment === 'dine_in' && !selectedTable) {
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
          branchId: selectedTable?.branch_id,
          tableId: posFulfillment === 'dine_in' ? selectedTable.id : undefined,
          seatNumbers: posFulfillment === 'dine_in' ? posSeatNumbers : undefined,
          paymentMethod: 'Cash',
          items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
        },
      })
      setPosReceipt(result.order)
      setNotice(`POS order serial #${result.order.daily_serial} recorded.`)
      if (posFulfillment === 'dine_in') {
        setPosTables((current) => current.map((table) => table.id === selectedTable.id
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
      <aside className="workspace-sidebar">
        <div className="workspace-brand"><BrandLogo className="brand-mark" /><span><strong>FoodWell</strong><small>RESTAURANT ADMIN</small></span></div>
        <div className="workspace-restaurant"><RestaurantLogo path={restaurant.logo_path} /><span><strong>{restaurant.name}</strong><small>/{restaurant.slug}</small></span></div>
        <nav className="workspace-nav" aria-label="Restaurant admin">
          {ownerSections.map(({ id, label, icon: Icon }) => <button key={id} className={section === id ? 'selected' : ''} aria-label={label} title={label} onClick={() => { setSection(id); setError(''); setNotice('') }}><Icon size={18} /><span>{label}</span></button>)}
        </nav>
        <button className="workspace-logout" aria-label="Sign out" title="Sign out" onClick={onLogout}><LogOut size={17} /> Sign out <small>{user.name}</small></button>
      </aside>

      <main className="workspace-main">
        <header className="workspace-header">
          <div><span className="eyebrow">{restaurant.name}</span><h1>{ownerSections.find((item) => item.id === section)?.label}</h1></div>
          <div className="header-tools">
            <span className={`subscription-chip ${restaurant.subscription_status}`}>{restaurant.subscription_status}</span>
            <a className="secondary-button" href={`${window.location.origin}${overview.publicStorePath}`} target="_blank" rel="noreferrer">View public store <ExternalLink size={15} /></a>
          </div>
        </header>
        {(error || notice) && <div className={error ? 'notice-banner error' : 'notice-banner success'} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss"><X size={15} /></button></div>}

        {section === 'dashboard' && <OwnerDashboard overview={overview} orders={orders} setSection={setSection} />}
        {section === 'pos' && (
          <section className="owner-page pos-page">
            {posReceipt && <div className="pos-serial-highlight"><div><small>TODAY'S ORDER SERIAL</small><strong>#{posReceipt.daily_serial}</strong><span>Order recorded · {money(posReceipt.total)}</span></div><button className="secondary-button small-button" onClick={() => setPosReceipt(null)}>Dismiss</button></div>}
            {!canTakeOrders && <div className="notice-banner warning">POS is locked until the platform administrator activates your monthly subscription. You can still build your menu and store profile.</div>}
            <div className="pos-menu-area">
              <div className="page-toolbar"><label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your menu" /></label><span>{filteredMenu.length} items</span></div>
              <div className="owner-menu-grid">{filteredMenu.map((item) => <button key={item.id} className="owner-product" disabled={!canTakeOrders} onClick={() => addToCart(item)}><ImageThumb path={item.image_path} /><span><small>{item.category}</small><strong>{item.name}</strong><b>{money(item.price)}</b></span><i><Plus size={16} /></i></button>)}</div>
            </div>
            <form className="pos-cart" onSubmit={submitPosOrder}>
              <div className="section-title"><div><span className="eyebrow">COUNTER SALE</span><h2>New order</h2></div><button type="button" className="text-button" disabled={!cart.length} onClick={() => setCart([])}>Clear</button></div>
              <label className="pos-order-type">Order type<select value={posFulfillment} onChange={(event) => { setPosFulfillment(event.target.value); setPosTableId(''); setPosSeatNumbers([]) }}><option value="pickup">Pickup / counter sale</option><option value="dine_in">Dine in</option></select></label>
              {posFulfillment === 'dine_in' && <label className="pos-order-type">Dining table<select required value={posTableId} disabled={posTablesLoading || !posTables.length} onChange={(event) => { setPosTableId(event.target.value); setPosSeatNumbers([]) }}><option value="" disabled>{posTablesLoading ? 'Loading active tables…' : 'Choose an active table'}</option>{posTables.map((table) => <option key={table.id} value={table.id}>{table.branch_name} · Table {table.table_number}{table.name ? ` · ${table.name}` : ''}</option>)}</select>{!posTablesLoading && !posTables.length && <small>No active dining tables. Add or activate one in Branches & team.</small>}{posTablesError && <small role="alert">{posTablesError}</small>}</label>}
              {posFulfillment === 'dine_in' && posTables.find((table) => table.id === posTableId) && <SeatPicker table={posTables.find((table) => table.id === posTableId)} limit={restaurant.max_seats_per_order || 1} selected={posSeatNumbers} onChange={setPosSeatNumbers} />}
              <div className="pos-cart-items">{cart.map((item) => <div className="pos-cart-row" key={item.id}><span>{item.name}<small>{money(item.price)} each</small></span><div><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeCartQty(item.id, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeCartQty(item.id, 1)}><Plus size={13} /></button></div><strong>{money(item.price * item.quantity)}</strong></div>)}
                {!cart.length && <div className="empty-cart">Add a menu item to begin this order.</div>}
              </div>
              <div className="pos-total"><span>Subtotal</span><b>{money(cartTotal)}</b><span>Tax ({restaurant.tax_rate}%)</span><b>{money(cartTax)}</b><strong>Total</strong><strong>{money(cartTotal + cartTax)}</strong></div>
              <button className="primary-button full-button" disabled={!canTakeOrders || !cart.length || busy || (posFulfillment === 'dine_in' && (!posTableId || !posTables.some((table) => table.id === posTableId) || !posSeatNumbers.length))}><Check size={17} /> {busy ? 'Recording…' : 'Record cash sale'}</button>
              <small className="subtle-copy">Use this only after you have collected cash at the counter.</small>
            </form>
          </section>
        )}
        {section === 'orders' && <OwnerOrders orders={orders} onChange={changeOrder} />}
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
        {section === 'menu' && (
          <section className="owner-page">
            <div className="section-heading"><div><h2>Menu items</h2><p>{menu.length} of {restaurant.plan_max_products ? restaurant.plan_max_products : 'unlimited'} products. Download a print-ready vector menu grouped by category.</p></div>            <div className="menu-heading-actions"><button className="secondary-button" disabled={!activeMenu.length || busy} onClick={exportMenuCard}><Download size={15} /> Download premium menu</button><button className="primary-button" disabled={Boolean(restaurant.plan_max_products && menu.length >= restaurant.plan_max_products)} onClick={() => setMenuDraft({ name: '', category: '', price: '', description: '', promotion_label: '' })}><Plus size={16} /> Add menu item</button></div></div>
            <div className="owner-menu-list">{menu.map((item) => <article className="owner-menu-row" key={item.id}><ImageThumb path={item.image_path} /><span className="menu-row-info"><strong>{item.name}</strong><small>{item.category} · {money(item.price)} · {item.is_available ? 'Available' : 'Hidden'}</small></span><button className="secondary-button small-button" onClick={() => setMenuDraft(item)}>Edit</button><button className="secondary-button small-button" onClick={() => updateAvailability(item)}>{item.is_available ? 'Hide' : 'Show'}</button><button className="icon-danger" aria-label={`Delete ${item.name}`} onClick={() => deleteMenuItem(item)}><Trash2 size={16} /></button></article>)}
              {!menu.length && <div className="empty-state">No menu items yet. Add your first product and upload its photo.</div>}
            </div>
          </section>
        )}
        {section === 'store' && <StoreSettings restaurant={restaurant} paymentMethods={storePaymentMethods} onSavePaymentMethod={saveStorePaymentMethod} onSubmit={saveStore} busy={busy} language={language} onChangeLanguage={onChangeLanguage} />}
        {section === 'subscription' && <SubscriptionPage restaurant={restaurant} plans={plans} paymentMethods={paymentMethods} payments={subscriptionPayments} onSubmit={requestSubscription} busy={busy} />}
        <footer className="owner-support-footer"><strong>FoodWell support & policies</strong><nav><a href="/contact">Contact Us</a><a href="/faq">FAQ</a><a href="/tutorial">Tutorial / Help</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/refund">Refund Policy</a></nav></footer>
      </main>

      {menuDraft && <MenuEditor item={menuDraft} categories={menuCategories} onAddCategory={addMenuCategory} onSubmit={submitMenu} onClose={() => setMenuDraft(null)} busy={busy} />}
    </div>
  )
}

function OwnerDashboard({ overview, orders, setSection }) {
  const { restaurant, summary } = overview
  const sales = orders.filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0)
  return (
    <section className="owner-page">
      {restaurant.subscription_status !== 'active' && <div className="notice-banner warning">Your store is not public yet. Choose a monthly plan and request admin approval to start accepting customer orders.<button className="text-button" onClick={() => setSection('subscription')}>View plans <ArrowUpRight size={14} /></button></div>}
      <div className="stats-grid">
        <Stat label="Recorded sales" value={money(sales)} note="Paid orders, excluding cancellations" />
        <Stat label="All orders" value={summary.order_count} note={`${summary.pending_orders} awaiting a response`} />
        <Stat label="Menu products" value={overview.menuCount} note="Across all menu categories" />
        <Stat label="Subscription" value={restaurant.subscription_status} note={restaurant.subscription_expires_at ? `Until ${displayDate(restaurant.subscription_expires_at)}` : 'Awaiting platform admin approval'} />
      </div>
      <div className="traffic-grid">
        <TrafficStat label="Orders today" value={overview.analytics?.ordersToday || 0} note={overview.analytics?.usageDay || 'Bangladesh time'} />
        <TrafficStat label="Daily order quota" value={overview.analytics?.dailyOrderLimit ? overview.analytics.dailyOrderLimit.toLocaleString(getLocale()) : 'Unlimited'} note={overview.analytics?.orderLimitReached ? 'Daily capacity reached; online orders paused' : 'Customer visits remain unlimited'} limited={overview.analytics?.orderLimitReached} />
        <TrafficStat label="Live visitors" value={overview.analytics?.liveVisitors || 0} note="Visitors active in the last minute" />
      </div>
      <div className="section-heading"><div><h2>Latest orders</h2><p>Customer requests and counter sales</p></div><button className="secondary-button" onClick={() => setSection('orders')}>Manage orders</button></div>
      <OwnerOrders orders={orders.slice(0, 5)} compact />
    </section>
  )
}

function OwnerOrders({ orders, onChange, compact = false }) {
  if (!orders.length) return <div className="empty-state"><ClipboardList size={28} /><strong>No orders yet</strong><span>Customer orders from your public store appear here.</span></div>
  return (
    <div className="owner-order-list">
      {orders.map((order) => (
        <article className="owner-order-card" key={order.id}>
          <div className="owner-order-head"><div><strong>Order serial #{order.daily_serial ?? order.order_number}</strong><span className={`status-chip ${order.status}`}>{statusLabels[order.status] || order.status}</span></div><b>{money(order.total)}</b></div>
          <div className="owner-order-meta"><span>{order.customer_name || 'Customer'} · {order.customer_phone || 'No phone'}{order.branch_name ? ` · ${order.branch_name}` : ''}{order.table_number ? ` · Table ${order.table_number}` : ''}{order.seat_numbers?.length ? ` · Seats ${order.seat_numbers.join(', ')}` : ''}</span><span>{displayDate(order.created_at)}</span></div>
          {order.fulfillment_type === 'delivery' && <div className="owner-order-address"><strong>Delivery address</strong><span>{order.delivery_address || 'No delivery address provided'}</span>{order.delivery_address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`} target="_blank" rel="noreferrer">Open in Maps <ExternalLink size={13} /></a>}</div>}
          <div className="owner-order-items">{order.items.map((item) => `${item.item_name} × ${item.quantity}`).join(' · ')}</div>
          <div className="order-preparation-estimate"><span>Prep estimate: about {order.preparation_time_minutes || 20} min</span>{order.estimated_ready_at && <span>Expected ready around {displayDhakaTime(order.estimated_ready_at)} · Bangladesh time</span>}</div>
          {order.requires_prepayment ? <div className="order-payment-proof"><strong>Customer payment · {order.payment_method || 'MFS'}</strong><span>Transaction ID: {order.payment_reference || 'Not provided'}</span><span>Sender: {order.payment_sender_number || '—'} · Received at: {order.payment_receiver_number || '—'}</span><small>Verify the transfer against your MFS account before confirming the order.</small></div> : null}
          {!compact && <div className="owner-order-controls">
            <label>Payment<select value={order.payment_status} onChange={(event) => onChange(order, { paymentStatus: event.target.value, paymentMethod: event.target.value === 'paid' ? (order.payment_method || 'Cash') : order.payment_method })}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="refunded">Refunded</option></select></label>
            {order.payment_method && <span className="order-payment-method">{order.payment_method}</span>}
            <div className="order-status-actions">
              {order.status === 'pending' && <button className="primary-button small-button" onClick={() => onChange(order, order.requires_prepayment && order.payment_status !== 'paid'
                ? { status: 'confirmed', paymentStatus: 'paid' }
                : { status: 'confirmed' })}>{order.requires_prepayment && order.payment_status !== 'paid' ? 'Verify payment & confirm' : 'Confirm order'}</button>}
              {order.status === 'confirmed' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'preparing' })}>Start preparing</button>}
              {order.status === 'preparing' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'ready' })}>Mark ready</button>}
              {order.status === 'ready' && <button className="primary-button small-button" onClick={() => onChange(order, { status: 'completed' })}>Complete order</button>}
              {!['completed', 'cancelled'].includes(order.status) && <button className="text-danger" onClick={() => onChange(order, { status: 'cancelled' })}>Cancel order</button>}
            </div>
          </div>}
        </article>
      ))}
    </div>
  )
}

function BranchOperations({ request, restaurant }) {
  const [data, setData] = useState({ branches: [], tables: [], staff: [], quotas: { maxBranches: 0, maxStaff: 0 } })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await request('/api/owner/branches'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [request])

  useEffect(() => { Promise.resolve().then(() => loadData()) }, [loadData])

  const submit = async (event, endpoint, method, successMessage) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const body = Object.fromEntries(formData.entries())
    const activeField = form.elements.namedItem('isActive')
    if (activeField) body.isActive = activeField.checked
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request(endpoint, { method, body })
      if (method === 'POST') form.reset()
      setNotice(successMessage)
      await loadData()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updateBranch = (event, branch) => {
    return submit(event, `/api/owner/branches/${branch.id}`, 'PATCH', `${branch.name} branch updated.`)
  }

  const updateTable = (event, table) =>
    submit(event, `/api/owner/tables/${table.id}`, 'PATCH', `Table ${table.table_number} updated.`)

  const updateStaff = (event, staff) =>
    submit(event, `/api/owner/staff/${staff.id}`, 'PATCH', `${staff.full_name}'s access updated.`)

  const downloadQr = (table) => {
    const svg = document.getElementById(`table-qr-${table.id}`)
    if (!svg) {
      setError('The table QR code could not be found.')
      return
    }
    const file = new Blob([svg.outerHTML], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${restaurant.slug}-table-${table.table_number}.svg`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const tableUrl = (table) => `${window.location.origin}/store/${restaurant.slug}?table=${encodeURIComponent(table.qr_token)}`
  const branchLimitReached = data.quotas.maxBranches > 0 && data.quotas.activeBranches >= data.quotas.maxBranches
  const staffLimitReached = data.quotas.maxStaff > 0 && data.quotas.activeStaff >= data.quotas.maxStaff
  const copyTableLink = async (table) => {
    try {
      await navigator.clipboard.writeText(tableUrl(table))
      setNotice(`Link copied for table ${table.table_number}.`)
    } catch (copyError) {
      setError(`Unable to copy the table link: ${copyError.message}`)
    }
  }

  return (
    <section className="owner-page branch-operations">
      <div className="section-heading"><div><span className="eyebrow">MULTI-LOCATION OPERATIONS</span><h2>Branches, dining tables & team</h2><p>Keep each location’s orders and staff access organized. Table QR codes open the menu at the correct branch and table.</p></div></div>
      {(error || notice) && <div className={error ? 'notice-banner error' : 'notice-banner success'} role={error ? 'alert' : 'status'}>{error || notice}<button type="button" onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss"><X size={15} /></button></div>}
      {loading ? <div className="empty-state">Loading branch and team settings…</div> : <>
        <div className="branch-summary-grid">
          <article><span>Active branches</span><strong>{data.quotas.activeBranches} / {data.quotas.maxBranches || 'unlimited'}</strong></article>
          <article><span>Active dining tables</span><strong>{data.tables.filter((table) => table.is_active).length}</strong></article>
          <article><span>Active staff members</span><strong>{data.quotas.activeStaff} / {data.quotas.maxStaff || 'unlimited'}</strong></article>
        </div>
        <div className="section-heading"><div><h2>Restaurant branches</h2><p>Sales and order counts are reported separately for each location.</p></div></div>
        <form className="branch-create-form" onSubmit={(event) => submit(event, '/api/owner/branches', 'POST', 'Branch added.')}>
          <label>Branch name<input name="name" required maxLength="80" placeholder="Dhanmondi branch" /></label>
          <label>Branch code<input name="code" required maxLength="32" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="dhanmondi" /></label>
          <label>Address<input name="address" maxLength="500" placeholder="Street address" /></label>
          <label>Phone<input name="phone" type="tel" maxLength="40" placeholder="Branch phone" /></label>
          <button className="primary-button" disabled={busy || branchLimitReached}><Building2 size={15} /> Add branch</button>
        </form>
        {branchLimitReached && <p className="subtle-copy">Your current subscription plan has reached its active branch limit. Contact the platform administrator to change your plan.</p>}
        <div className="branch-card-list">{data.branches.map((branch) => <form className="branch-card" key={branch.id} onSubmit={(event) => updateBranch(event, branch)}>
          <div className="branch-card-heading"><div><strong>{branch.name}</strong>{branch.is_primary && <span className="branch-primary-tag">MAIN</span>}</div><span className={`subscription-chip ${branch.is_active ? 'active' : 'expired'}`}>{branch.is_active ? 'active' : 'inactive'}</span></div>
          <div className="branch-card-stats"><span>{branch.orders_today} orders today</span><span>{money(branch.sales_today)} paid sales today</span><span>{branch.active_tables} active tables</span><span>{branch.active_staff} active staff</span></div>
          <div className="branch-edit-fields"><label>Name<input name="name" required maxLength="80" defaultValue={branch.name} /></label><label>Address<input name="address" maxLength="500" defaultValue={branch.address} /></label><label>Phone<input name="phone" type="tel" maxLength="40" defaultValue={branch.phone} /></label><label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(branch.is_active)} disabled={Boolean(branch.is_primary)} /> Active</label><button className="secondary-button small-button" disabled={busy}>Save branch</button></div>
        </form>)}</div>

        <div className="section-heading branch-section-heading"><div><h2>Dining tables & QR codes</h2><p>Customers scanning a table QR code land on the menu with branch and table preselected.</p></div></div>
        <form className="branch-create-form table-create-form" onSubmit={(event) => {
          const form = event.currentTarget
          const dataForm = new FormData(form)
          const branchId = dataForm.get('branchId')
          submit(event, `/api/owner/branches/${branchId}/tables`, 'POST', 'Dining table added.')
        }}>
          <label>Branch<select name="branchId" required>{data.branches.filter((branch) => branch.is_active).map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
          <label>Table number<input name="tableNumber" required maxLength="20" placeholder="T-01" /></label>
          <label>Table name (optional)<input name="name" maxLength="50" placeholder="Window seat" /></label>
          <label>Capacity<input name="capacity" type="number" min="1" max="100" step="1" defaultValue="2" required /></label>
          <button className="primary-button" disabled={busy}><Plus size={15} /> Add table</button>
        </form>
        <div className="dining-table-grid">{data.tables.map((table) => <form className="dining-table-card" key={table.id} onSubmit={(event) => updateTable(event, table)}>
          <div className="dining-table-qr"><QRCodeSVG id={`table-qr-${table.id}`} value={tableUrl(table)} size={112} level="H" includeMargin /></div>
          <div className="dining-table-info"><strong>{table.name || `Table ${table.table_number}`}</strong><small>{table.branch_name} · capacity {table.capacity} · {table.active_orders} active orders</small><label>Table number<input name="tableNumber" required maxLength="20" defaultValue={table.table_number} /></label><label>Name<input name="name" maxLength="50" defaultValue={table.name} /></label><label>Capacity<input name="capacity" type="number" min="1" max="100" defaultValue={table.capacity} required /></label><label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(table.is_active)} /> Active</label><div className="dining-table-actions"><button type="button" className="secondary-button small-button" onClick={() => downloadQr(table)}>Download QR</button><button type="button" className="secondary-button small-button" onClick={() => copyTableLink(table)}>Copy link</button><button className="primary-button small-button" disabled={busy}>Save</button></div></div>
        </form>)}</div>

        <div className="section-heading branch-section-heading"><div><h2>Staff access</h2><p>Give staff a branch-specific PIN and role. Waiters can take dine-in orders at their tables; kitchen staff can update preparation status.</p></div></div>
        <form className="branch-create-form staff-create-form" onSubmit={(event) => submit(event, '/api/owner/staff', 'POST', 'Staff account created.')}>
          <label>Full name<input name="name" required maxLength="100" placeholder="Staff member" /></label>
          <label>Phone number<input name="phone" type="tel" required maxLength="40" /></label>
          <label>6–12 digit PIN<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{6,12}" minLength="6" maxLength="12" required autoComplete="new-password" /></label>
          <label>Role<select name="role"><option value="manager">Manager</option><option value="cashier">Cashier</option><option value="waiter">Waiter</option><option value="kitchen">Kitchen</option></select></label>
          <label>Branch<select name="branchId" required>{data.branches.filter((branch) => branch.is_active).map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
          <button className="primary-button" disabled={busy || staffLimitReached}><Users size={15} /> Add staff</button>
        </form>
        {staffLimitReached && <p className="subtle-copy">Your current subscription plan has reached its active staff limit. Contact the platform administrator to change your plan.</p>}
        <div className="staff-access-list">{data.staff.map((staff) => <form className="staff-access-card" key={staff.id} onSubmit={(event) => updateStaff(event, staff)}>
          <div><strong>{staff.full_name}</strong><small>{staff.phone} · added {displayDate(staff.created_at)}</small></div>
          <label>Branch<select name="branchId" defaultValue={staff.branch_id}>{data.branches.filter((branch) => branch.is_active).map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
          <label>Role<select name="role" defaultValue={staff.role}><option value="manager">Manager</option><option value="cashier">Cashier</option><option value="waiter">Waiter</option><option value="kitchen">Kitchen</option></select></label>
          <label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(staff.is_active)} /> Active</label>
          <button className="secondary-button small-button" disabled={busy}>Save access</button>
        </form>)}</div>
        <p className="subtle-copy">Staff sign in at <a href="/staff" target="_blank" rel="noreferrer">/staff</a> using your store slug, their phone number and PIN. Waiters can take orders at assigned-branch tables; kitchen staff can mark food ready; managers can manage the full order flow.</p>
      </>}
    </section>
  )
}

function RestaurantReviewManagement({ report, loading, onRefresh }) {
  if (loading && !report) return <section className="owner-page"><div className="empty-state">Loading customer ratings and feedback…</div></section>
  if (!report) return <section className="owner-page"><div className="empty-state">Ratings are unavailable right now.<button className="secondary-button" onClick={onRefresh}>Try again</button></div></section>
  const { summary, products, reviews } = report
  return (
    <section className="owner-page review-management">
      <div className="section-heading"><div><h2>Customer ratings & feedback</h2><p>Private feedback is visible only to you and the platform administrator.</p></div><button className="secondary-button" onClick={onRefresh}>Refresh ratings</button></div>
      <div className="review-summary-grid">
        <article><span>Overall rating</span><strong>{summary.average_rating ? `${summary.average_rating} / 5` : '—'}</strong><small>{summary.rating_count || 0} food and service ratings</small></article>
        <article><span>Restaurant service</span><strong>{summary.service_average ? `${summary.service_average} / 5` : '—'}</strong><small>{summary.review_count || 0} completed-order reviews</small></article>
        <article><span>Food items rated</span><strong>{products.length}</strong><small>Product quality from purchased orders</small></article>
      </div>
      <div className="section-heading review-subheading"><div><h2>Product performance</h2><p>Compare food ratings to understand what customers like most.</p></div></div>
      {products.length ? <div className="product-rating-list">{products.map((product) => <article key={product.product_id}><div><strong>{product.product_name}</strong><small>{product.rating_count} customer rating{product.rating_count === 1 ? '' : 's'}</small></div><b>{product.average_rating} / 5</b></article>)}</div> : <div className="empty-state">Product ratings will appear after customers review completed orders.</div>}
      <div className="section-heading review-subheading"><div><h2>Recent private feedback</h2><p>Customer advice and service ratings.</p></div></div>
      {reviews.length ? <div className="private-review-list">{reviews.map((review) => <article key={review.id}>
        <header><div><strong>{review.customer_name}</strong><small>{review.customer_phone} · {displayDate(review.created_at)}</small></div><b>{review.service_rating} / 5 service</b></header>
        <p>{review.note || 'No note provided.'}</p>
        {!!review.products.length && <div className="private-review-products">{review.products.map((product) => <span key={`${review.id}-${product.name}`}>{product.name}: {product.rating} / 5</span>)}</div>}
      </article>)}</div> : <div className="empty-state">No customer feedback has been submitted yet.</div>}
    </section>
  )
}

function CustomerManagement({ customers, loading, error, onRetry, onBlock, onUnblock, busy }) {
  if (loading) return <section className="owner-page"><div className="section-heading"><div><h2>Customers</h2><p>Customer accounts are created when customers order or register on your public store.</p></div></div><div className="empty-state">Loading customer accounts…</div></section>
  if (error) return <section className="owner-page"><div className="section-heading"><div><h2>Customers</h2><p>Customer-management API request failed; the rest of the owner workspace remains available.</p></div></div><div className="notice-banner error" role="alert">{error}<button className="secondary-button small-button" onClick={onRetry}>Retry</button></div></section>
  if (!customers.length) return <section className="owner-page"><div className="section-heading"><div><h2>Customers</h2><p>Customer accounts are created when customers order or register on your public store.</p></div></div><div className="empty-state">No customers yet.</div></section>
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Store customers</h2><p>Review each customer’s past orders and control who may place new online orders.</p></div><span className="customer-count">{customers.length} customers</span></div>
      <div className="customer-list">{customers.map((customer) => <CustomerRow key={customer.id} customer={customer} onBlock={onBlock} onUnblock={onUnblock} busy={busy} />)}</div>
    </section>
  )
}

function CustomerRow({ customer, onBlock, onUnblock, busy }) {
  const [reason, setReason] = useState('')
  return (
    <article className="customer-card">
      <div className="customer-card-heading"><div><strong>{customer.full_name}</strong><span>{customer.phone}</span></div><span className={`customer-block-chip${customer.blocked_reason ? ' blocked' : ''}`}>{customer.blocked_reason ? 'Blocked' : 'Active'}</span></div>
      <div className="customer-card-stats"><span>{customer.order_count} orders</span><span>Last order: {displayDate(customer.latest_order_at)}</span><span>Account created: {displayDate(customer.created_at)}</span></div>
      {customer.blocked_reason ? <div className="customer-block-reason"><strong>Block reason</strong><p>{customer.blocked_reason}</p><button className="secondary-button small-button" disabled={busy} onClick={() => onUnblock(customer)}>Unblock customer</button></div> : <form className="customer-block-form" onSubmit={(event) => { event.preventDefault(); onBlock(customer, reason) }}><label>Reason for blocking<input value={reason} onChange={(event) => setReason(event.target.value)} maxLength="300" required placeholder="Explain why this customer cannot place online orders" /></label><button className="secondary-button small-button" disabled={busy || !reason.trim()}>Block online orders</button></form>}
    </article>
  )
}

function StoreSettings({ restaurant, paymentMethods, onSavePaymentMethod, onSubmit, busy, language, onChangeLanguage }) {
  const [preview, setPreview] = useState(restaurant.logo_path ? `${window.location.origin}${restaurant.logo_path}` : '')
  const [error, setError] = useState('')
  const [division, setDivision] = useState(restaurant.division || '')
  const [district, setDistrict] = useState(restaurant.district || '')
  const [area, setArea] = useState(restaurant.area || '')
  const [detailLocation, setDetailLocation] = useState(restaurant.detail_location || restaurant.address || '')
  const [coordinates, setCoordinates] = useState({ latitude: restaurant.latitude || '', longitude: restaurant.longitude || '' })
  const [locationBusy, setLocationBusy] = useState(false)
  const submit = async (event) => {
    setError('')
    try { await onSubmit(event) } catch (submitError) { setError(submitError.message) }
  }
  const fillCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location access is not supported by this browser.')
      return
    }
    setLocationBusy(true)
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      setCoordinates({ latitude: String(coords.latitude), longitude: String(coords.longitude) })
      try {
        const location = await reverseGeocodeBangladesh(coords.latitude, coords.longitude)
        if (!location.division || !location.district) throw new Error('Could not identify the area. Please select division, district and area manually.')
        setDivision(location.division)
        setDistrict(location.district)
        setArea(location.area)
        setDetailLocation(location.detailLocation)
        setError(location.area ? '' : 'Select an area from the list; this location could not be matched automatically.')
      } catch (locationError) {
        setError(locationError.message)
      } finally {
        setLocationBusy(false)
      }
    }, () => {
      setError('Location permission was not granted. Enter the store address manually.')
      setLocationBusy(false)
    }, { enableHighAccuracy: false, timeout: 10000 })
  }
  return (
    <section className="owner-page">
      <div className="language-settings-card"><div><strong>Language</strong><small>Choose the language used across FoodWell on this device.</small></div><LanguageControl language={language} onChange={onChangeLanguage} /></div>
      <div className="section-heading"><div><h2>Public store details</h2><p>Customers see these details on your online restaurant store.</p></div></div>
      <form className="settings-form" onSubmit={submit}>
        <div className="settings-fields">
          <label>Restaurant name<input name="name" required maxLength="100" defaultValue={restaurant.name} /></label>
          <label>Store URL slug<input name="slug" required maxLength="50" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" defaultValue={restaurant.slug} /><small>Public link: /store/{restaurant.slug}</small></label>
          <label>Contact phone<input name="phone" maxLength="40" defaultValue={restaurant.phone} /></label>
          <div className="form-columns">
            <label>Division<select name="division" required value={division} onChange={(event) => { setDivision(event.target.value); setDistrict(''); setArea('') }}><option value="" disabled>Select division</option>{divisions.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>District<select name="district" required value={district} onChange={(event) => { setDistrict(event.target.value); setArea('') }} disabled={!division}><option value="" disabled>Select district</option>{(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <label>Area / Thana<select name="area" required value={area} onChange={(event) => setArea(event.target.value)} disabled={!district}><option value="" disabled>Select area / thana</option>{area && !areasByDistrict[district]?.includes(area) && <option value={area}>{area}</option>}{(areasByDistrict[district] || []).map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Detailed location / address<textarea name="detailLocation" rows="2" maxLength="500" value={detailLocation} onChange={(event) => setDetailLocation(event.target.value)} /></label>
          <input type="hidden" name="latitude" value={coordinates.latitude} />
          <input type="hidden" name="longitude" value={coordinates.longitude} />
          <button type="button" className="secondary-button" onClick={fillCurrentLocation} disabled={locationBusy}>{locationBusy ? 'Getting your location…' : 'Use current location to fill address'}</button>
          <small>Location lookup sends coordinates to OpenStreetMap only after you grant permission.</small>
          <label>Order fulfillment<select name="fulfillmentMode" defaultValue={restaurant.fulfillment_mode}><option value="pickup_delivery">Pickup and delivery</option><option value="pickup_only">Pickup only</option></select><small>Customers can choose only the services you offer.</small></label>
          <label>Default preparation time (minutes)<input name="preparationTimeMinutes" type="number" min="5" max="240" step="1" required defaultValue={restaurant.preparation_time_minutes || 20} /><small>Customers see this estimate. The ready-time clock starts when you mark an order as preparing.</small></label>
          <label>Maximum seats per dine-in order<input name="maxSeatsPerOrder" type="number" min="1" max="100" step="1" required defaultValue={restaurant.max_seats_per_order || 1} /><small>Customers, POS, and waiters can reserve up to this many available seats in one order.</small></label>
          <label className="full-span">Store description<textarea name="description" rows="3" maxLength="700" defaultValue={restaurant.description} /></label>
          <label className="full-span">Store promotion<textarea name="promotionText" rows="2" maxLength="300" defaultValue={restaurant.promotion_text || ''} placeholder="Example: Weekend offer · 10% off family meals" /><small>This promotion appears on your customer storefront and premium menu card.</small></label>
        </div>
        <label className="upload-field">Restaurant logo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPreview(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : '')} /><small>JPEG, PNG or WebP; maximum 5 MB.</small>{preview && <img className="logo-preview" src={preview} alt="Restaurant logo preview" />}</label>
        <div className="store-prepayment-settings">
          <label className="checkbox-label"><input type="checkbox" name="prepaymentRequired" value="true" defaultChecked={Boolean(restaurant.prepayment_required)} /> Require customers to pay before placing online orders</label>
          <small>Select this only after adding at least one active receiving account below.</small>
        </div>
        <p className="subtle-copy">The public store is visible only after a platform admin activates your subscription.</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button" disabled={busy}><Check size={16} /> Save store details</button>
      </form>
      <div className="store-payment-account-section">
        <div className="section-heading"><div><h2>Store payment accounts</h2><p>Choose the MFS providers you accept and set the receiving number customers should pay.</p></div></div>
        {paymentMethods.length ? <div className="store-payment-method-list">{paymentMethods.map((method) => (
          <form className="store-payment-method-card" key={method.id} onSubmit={(event) => { event.preventDefault(); onSavePaymentMethod(method.id, event.currentTarget) }}>
            <strong>{method.name}</strong>
            <label>Receiving number<input name="receiveNumber" type="tel" required maxLength="40" defaultValue={method.store_receive_number || ''} placeholder="Your store's wallet/mobile number" /></label>
            <label className="checkbox-label"><input name="isActive" type="checkbox" defaultChecked={Boolean(method.store_is_active)} /> Accept this provider</label>
            <button className="secondary-button small-button" disabled={busy}>Save account</button>
          </form>
        ))}</div> : <div className="empty-state">No MFS providers are enabled by the platform administrator yet.</div>}
      </div>
      <div className="store-qr-section"><div className="section-heading"><div><h2>Branded store QR card</h2><p>Download and display this code so customers can open your store directly.</p></div></div><StoreQrCard restaurant={restaurant} /></div>
    </section>
  )
}

function SubscriptionPage({ restaurant, plans, paymentMethods, payments, onSubmit, busy }) {
  const [selectedPlanId, setSelectedPlanId] = useState(restaurant.plan_id || '')
  const [selectedMonths, setSelectedMonths] = useState(() => Number(new URLSearchParams(window.location.search).get('months')) === 12 ? 12 : 1)
  const [selectedMethodId, setSelectedMethodId] = useState(paymentMethods[0]?.id || '')
  const isActiveSubscription = restaurant.is_active && restaurant.subscription_status === 'active'
  const activeMethodId = paymentMethods.some((method) => method.id === selectedMethodId) ? selectedMethodId : paymentMethods[0]?.id || ''
  const currentPlan = plans.find((plan) => plan.id === restaurant.plan_id)
  const availablePlans = isActiveSubscription
    ? plans.filter((plan) => plan.id === restaurant.plan_id || Number(plan.monthly_price) > Number(restaurant.monthly_price || 0))
    : plans
  const activePlanId = availablePlans.some((plan) => plan.id === selectedPlanId)
    ? selectedPlanId
    : availablePlans.find((plan) => plan.id === restaurant.plan_id)?.id || availablePlans[0]?.id || ''
  const selectedPlan = availablePlans.find((plan) => plan.id === activePlanId)
  const selectedMethod = paymentMethods.find((method) => method.id === activeMethodId)
  const pendingPayment = payments.some((payment) => payment.status === 'pending')
  const monthlyAmount = isActiveSubscription && selectedPlan && selectedPlan.id !== restaurant.plan_id
    ? Number(selectedPlan.monthly_price) - Number(restaurant.monthly_price || 0)
    : Number(selectedPlan?.monthly_price || 0)
  const paidMonths = selectedMonths === 12 ? 10 : selectedMonths
  const amountDue = monthlyAmount * paidMonths
  const quotaDescription = (plan) => `${plan.max_products ? `${plan.max_products} products` : 'Unlimited products'} · ${plan.max_branches ? `${plan.max_branches} branches` : 'Unlimited branches'} · ${plan.max_staff ? `${plan.max_staff} staff` : 'Unlimited staff'} · ${plan.daily_order_limit ? `${Number(plan.daily_order_limit).toLocaleString(getLocale())} orders/day` : 'Unlimited orders'}`
  return (
    <section className="owner-page">
      <div className="section-heading"><div><h2>Subscription and payment</h2><p>Choose the selected plan, send payment to the displayed receiving number, then submit sender number and transaction ID. FoodWell activates paid features after the platform administrator verifies the transaction.</p></div></div>
      <div className="subscription-summary"><span className={`subscription-chip ${restaurant.subscription_status}`}>{restaurant.subscription_status}</span><strong>{currentPlan ? `${currentPlan.name} · ${money(currentPlan.monthly_price)}/month` : 'No plan assigned'}</strong><span>{currentPlan ? quotaDescription(currentPlan) : 'Plan quotas are set by the platform administrator.'}</span><span>{restaurant.subscription_expires_at ? `Expires ${displayDate(restaurant.subscription_expires_at)}` : 'No active subscription period'}</span></div>
      {!isActiveSubscription && <div className="notice-banner success">{restaurant.plan_id && restaurant.plan_id !== 'free'
        ? 'Your selected paid plan is reserved. Complete the payment details below; the store becomes public after payment verification.'
        : 'Your account starts on the Free plan. No trial is required; upgrade any time to increase your daily order capacity.'}</div>}
      {availablePlans.length ? (
        <form className="plan-request-form" onSubmit={onSubmit}>
          <label>Available plan<select name="planId" required value={activePlanId} onChange={(event) => setSelectedPlanId(event.target.value)}><option value="" disabled>Select a plan</option>{availablePlans.map((plan) => <option value={plan.id} key={plan.id}>{plan.name}{isActiveSubscription && plan.id === restaurant.plan_id ? ' · renew current plan' : isActiveSubscription ? ` · upgrade (+${money(Number(plan.monthly_price) - Number(restaurant.monthly_price || 0))}/month)` : ''} — {money(plan.monthly_price)} / month · {quotaDescription(plan)}</option>)}</select></label>
          <label>Subscription period<select name="months" value={selectedMonths} onChange={(event) => setSelectedMonths(Number(event.target.value))}><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months · 2 Month Free</option></select></label>
          {Number(selectedPlan?.monthly_price) === 0 ? <div className="free-plan-action">
            {isActiveSubscription
              ? <div className="info-card"><strong>Your Free plan is active</strong><p>Upgrade to a paid plan when you need more daily orders or menu capacity.</p></div>
              : <><p className="subtle-copy">The Free plan has no subscription payment. Your store will be activated immediately.</p><button className="primary-button" disabled={busy || pendingPayment}><Check size={16} /> {busy ? 'Activating…' : 'Activate Free plan'}</button></>}
          </div> : <>
            <div className="subscription-amount-due" aria-live="polite">
              <span>Total to pay</span>
              <strong>{money(amountDue)}</strong>
            </div>
            {paymentMethods.length ? <>
              <label>Pay with<select name="paymentMethodId" required value={activeMethodId} onChange={(event) => setSelectedMethodId(event.target.value)}>{paymentMethods.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}</select></label>
              {selectedMethod && <div className="subscription-receiving-account"><span>Step 1 · Send exactly {money(amountDue)} to {selectedMethod.name}</span><strong>{selectedMethod.platform_receive_number}</strong><small>Step 2 · Enter the number you paid from and the transaction ID. Step 3 · Wait for admin verification; the selected plan activates after approval.</small></div>}
              <div className="subscription-charge-note">{selectedPlan?.id !== restaurant.plan_id && isActiveSubscription ? `Upgrade charge: (${money(selectedPlan?.monthly_price)} − ${money(restaurant.monthly_price)}) × ${paidMonths} paid month${paidMonths === 1 ? '' : 's'} = ${money(amountDue)}.` : `Subscription charge: ${money(selectedPlan?.monthly_price)}/month × ${paidMonths} paid month${paidMonths === 1 ? '' : 's'} = ${money(amountDue)}.`} {selectedMonths === 12 ? 'Two months are free; service is extended for 12 months.' : ''} Admin verification applies the selected plan.</div>
              <label>Number you paid from<input name="senderNumber" type="tel" required maxLength="40" placeholder="Your MFS sender number" /></label>
              <label>Transaction ID<input name="transactionId" required maxLength="100" placeholder="Enter the payment transaction ID" /></label>
              <label>Payment note (optional)<input name="note" maxLength="300" placeholder="Optional note for the administrator" /></label>
              {pendingPayment && <div className="notice-banner warning">A subscription payment is already waiting for verification.</div>}
              <button className="primary-button" disabled={busy || pendingPayment || !selectedPlan || !selectedMethod}><CreditCard size={16} /> {busy ? 'Sending…' : 'Submit payment for verification'}</button>
            </> : <div className="empty-state">The platform administrator has not configured a payment method yet.</div>}
          </>}
        </form>
      ) : <div className="empty-state">{plans.length ? 'No eligible renewal or upgrade plans are available. Contact the platform administrator.' : 'The platform administrator has not published a subscription plan yet.'}</div>}
      {!!payments.length && <div className="subscription-payment-history"><div className="section-heading"><div><h2>Subscription payment history</h2><p>Payment details and verification status.</p></div></div>{payments.map((payment) => <article className="subscription-payment-row" key={payment.id}><div><strong>{payment.plan_name} · {payment.months} month{payment.months === 1 ? '' : 's'}</strong><small>{payment.provider_name} · transaction {payment.transaction_id}</small><small>From {payment.sender_number} to {payment.receiver_number} · {displayDate(payment.created_at)}</small>{payment.review_note && <small>Admin note: {payment.review_note}</small>}</div><b>{money(payment.amount)}</b><span className={`subscription-chip ${payment.status === 'accepted' ? 'active' : payment.status === 'cancelled' ? 'expired' : ''}`}>{payment.status}</span></article>)}</div>}
    </section>
  )
}

function MenuEditor({ item, categories, onAddCategory, onSubmit, onClose, busy }) {
  const [preview, setPreview] = useState(item.image_path ? `${window.location.origin}${item.image_path}` : '')
  const [category, setCategory] = useState(item.category || categories[0] || '')
  const [newCategory, setNewCategory] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [categoryBusy, setCategoryBusy] = useState(false)
  const saveCategory = async () => {
    const name = newCategory.trim()
    if (!name) return
    setCategoryBusy(true)
    setCategoryError('')
    try {
      await onAddCategory(name)
      setCategory(name)
      setNewCategory('')
    } catch (error) {
      setCategoryError(error.message)
    } finally {
      setCategoryBusy(false)
    }
  }
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="edit-modal" onSubmit={onSubmit} onMouseDown={(event) => event.stopPropagation()}>
        <div className="section-heading"><div><span className="eyebrow">RESTAURANT MENU</span><h2>{item.id ? 'Edit menu item' : 'Add menu item'}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <label>Item name<input name="name" required maxLength="100" defaultValue={item.name} /></label>
        <label>Category<select name="category" required value={category} onChange={(event) => setCategory(event.target.value)}><option value="" disabled>Choose an existing category</option>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
        <div className="menu-category-create"><label>Add a category once<input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} maxLength="50" placeholder="e.g. Burgers, Drinks" /></label><button type="button" className="secondary-button small-button" disabled={categoryBusy || !newCategory.trim()} onClick={saveCategory}>{categoryBusy ? 'Saving…' : 'Save category'}</button>{categoryError && <small className="form-error" role="alert">{categoryError}</small>}</div>
        {!!categories.length && <div className="menu-category-chips" aria-label="Quick category selection">{categories.map((name) => <button key={name} type="button" className={category === name ? 'selected' : ''} onClick={() => setCategory(name)}>{name}</button>)}</div>}
        <label>Description<input name="description" maxLength="300" defaultValue={item.description} /></label>
        <label>Promotion badge (optional)<input name="promotionLabel" maxLength="80" defaultValue={item.promotion_label || ''} placeholder="Best seller · 10% off" /></label>
        <label>Price (৳)<input name="price" type="number" min="1" max="10000000" step="1" required defaultValue={item.price} /></label>
        <label className="upload-field">Product photo<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPreview(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : preview)} /><small>Choose a file from your device. JPEG, PNG or WebP, max 5 MB. No image URL.</small>{preview && <img className="product-preview" src={preview} alt="Selected product preview" />}</label>
        {item.id &&         <label className="checkbox-label"><input type="hidden" name="isAvailable" value={item.is_available ? 'true' : 'false'} /><input type="checkbox" checked={Boolean(item.is_available)} onChange={(event) => { event.currentTarget.form.elements.namedItem('isAvailable').value = String(event.currentTarget.checked) }} /> Available in public store</label>}
        <div className="modal-buttons"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy}><Check size={16} /> Save item</button></div>
      </form>
    </div>
  )
}

function RestaurantLogo({ path }) {
  return <span className="workspace-logo-wrap">
    <BrandLogo className="workspace-logo-fallback-brand" />
    {path && <img className="workspace-logo" src={path} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
  </span>
}

function ImageThumb({ path }) {
  return <span className="menu-thumb menu-thumb-empty"><UtensilsCrossed size={18} />{path && <img src={path} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}</span>
}

function Stat({ label, value, note }) {
  return <article className="stat-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

function TrafficStat({ label, value, note, limited = false }) {
  return <article className={`traffic-stat${limited ? ' limit-reached' : ''}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}
