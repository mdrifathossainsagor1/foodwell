const now = () => new Date().toISOString()
const id = () => `demo-${Math.random().toString(36).slice(2, 10)}`
const localDate = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(date)
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString()

const demoRestaurant = {
  id: 'demo-restaurant',
  name: 'The Green Spoon',
  slug: 'green-spoon-demo',
  phone: '01700-123456',
  division: 'Dhaka',
  district: 'Dhaka',
  detail_location: 'House 12, Road 7, Dhanmondi, Dhaka',
  address: 'House 12, Road 7, Dhanmondi, Dhaka',
  latitude: '',
  longitude: '',
  description: 'Fresh, comforting meals made with local ingredients.',
  promotion_text: 'Demo special: try our signature bowls!',
  logo_path: '',
  tax_rate: 5,
  fulfillment_mode: 'pickup_delivery',
  preparation_time_minutes: 20,
  max_seats_per_order: 4,
  scheduled_orders_enabled: 1,
  prepayment_required: 0,
  scheduled_prepayment_required: 0,
  is_store_open: 1,
  opening_schedule: JSON.stringify({ mode: 'always', weekly: {} }),
  is_active: 1,
  subscription_status: 'active',
  subscription_expires_at: new Date(Date.now() + 45 * 86400_000).toISOString(),
  plan_id: 'growth',
  plan_name: 'Growth',
  monthly_price: 1500,
  plan_max_products: 0,
  plan_max_branches: 3,
  plan_max_staff: 10,
  plan_daily_order_limit: 100,
}

const demoPlans = [
  { id: 'free', name: 'Free', description: 'For a new restaurant getting started.', monthly_price: 0, currency: 'BDT', max_products: 20, max_branches: 1, max_staff: 2, daily_order_limit: 20 },
  { id: 'growth', name: 'Growth', description: 'More room for a growing restaurant team.', monthly_price: 1500, currency: 'BDT', max_products: 0, max_branches: 3, max_staff: 10, daily_order_limit: 100 },
  { id: 'pro', name: 'Professional', description: 'Advanced capacity for established businesses.', monthly_price: 3000, currency: 'BDT', max_products: 0, max_branches: 10, max_staff: 50, daily_order_limit: 0 },
]

const demoMenu = [
  { id: 'item-bowl', name: 'Grilled Chicken Bowl', category: 'Signature bowls', description: 'Chargrilled chicken, fragrant rice, greens and house sauce.', price: 420, image_path: '', promotion_label: 'Bestseller', is_available: 1, stock_quantity: 18 },
  { id: 'item-kacchi', name: 'Beef Kacchi Biryani', category: 'Rice & biryani', description: 'Slow-cooked aromatic basmati rice with tender beef.', price: 380, image_path: '', promotion_label: '', is_available: 1, stock_quantity: 12 },
  { id: 'item-paneer', name: 'Paneer Masala Wrap', category: 'Wraps', description: 'Spiced paneer, crisp vegetables and mint yogurt.', price: 290, image_path: '', promotion_label: 'Veg favorite', is_available: 1, stock_quantity: null },
  { id: 'item-lassi', name: 'Mango Lassi', category: 'Drinks', description: 'Chilled yogurt drink blended with ripe mango.', price: 140, image_path: '', promotion_label: '', is_available: 1, stock_quantity: 25 },
  { id: 'item-brownie', name: 'Chocolate Brownie', category: 'Desserts', description: 'Warm chocolate brownie with a soft center.', price: 180, image_path: '', promotion_label: '', is_available: 1, stock_quantity: null },
]

const branches = [
  { id: 'branch-main', name: 'Dhanmondi', code: 'dhanmondi', address: 'Road 7, Dhanmondi, Dhaka', phone: '01700-123456', is_primary: 1, is_active: 1, orders_today: 12, sales_today: 8450, active_tables: 4, active_staff: 3 },
  { id: 'branch-gulshan', name: 'Gulshan', code: 'gulshan', address: 'Gulshan Avenue, Dhaka', phone: '01700-123457', is_primary: 0, is_active: 1, orders_today: 8, sales_today: 5920, active_tables: 2, active_staff: 2 },
]
const tables = [
  { id: 'table-1', branch_id: 'branch-main', branch_name: 'Dhanmondi', table_number: 'T-01', name: 'Window seat', capacity: 4, is_active: 1, active_orders: 1, reserved_seats: [], qr_token: 'demo-table-01' },
  { id: 'table-2', branch_id: 'branch-main', branch_name: 'Dhanmondi', table_number: 'T-02', name: '', capacity: 2, is_active: 1, active_orders: 0, reserved_seats: [], qr_token: 'demo-table-02' },
  { id: 'table-3', branch_id: 'branch-gulshan', branch_name: 'Gulshan', table_number: 'T-01', name: 'Patio', capacity: 4, is_active: 1, active_orders: 0, reserved_seats: [], qr_token: 'demo-table-03' },
]
const staff = [
  { id: 'staff-1', full_name: 'Nusrat Jahan', email: 'nusrat@example.com', phone: '01711-111111', role: 'manager', branch_id: 'branch-main', is_active: 1, created_at: minutesAgo(60 * 24 * 10) },
  { id: 'staff-2', full_name: 'Rahim Ahmed', email: 'rahim@example.com', phone: '01722-222222', role: 'cashier', branch_id: 'branch-main', is_active: 1, created_at: minutesAgo(60 * 24 * 4) },
  { id: 'staff-3', full_name: 'Maliha Karim', email: 'maliha@example.com', phone: '01733-333333', role: 'waiter', branch_id: 'branch-gulshan', is_active: 1, created_at: minutesAgo(60 * 24 * 2) },
]
const customers = [
  { id: 'customer-1', full_name: 'Sadia Rahman', phone: '01712-345678', created_at: minutesAgo(60 * 24 * 20), order_count: 7, latest_order_at: minutesAgo(45), blocked_reason: null },
  { id: 'customer-2', full_name: 'Tanvir Hasan', phone: '01819-876543', created_at: minutesAgo(60 * 24 * 14), order_count: 4, latest_order_at: minutesAgo(130), blocked_reason: null },
  { id: 'customer-3', full_name: 'Mim Akter', phone: '01911-222333', created_at: minutesAgo(60 * 24 * 7), order_count: 2, latest_order_at: minutesAgo(60 * 24), blocked_reason: null },
]

const orderItems = (entries) => entries.map(([itemId, name, quantity, unitPrice]) => ({
  id: `${itemId}-line`,
  menu_item_id: itemId,
  item_name: name,
  quantity,
  unit_price: unitPrice,
}))
const orders = [
  { id: 'order-101', order_number: 101, daily_serial: 18, order_day: localDate(new Date()), customer_name: 'Sadia Rahman', customer_phone: '01712-345678', fulfillment_type: 'delivery', delivery_address: 'Dhanmondi 27, Dhaka', status: 'pending', payment_status: 'unpaid', payment_method: 'Cash', source: 'store', subtotal: 560, tax: 28, total: 588, created_at: minutesAgo(12), branch_id: 'branch-main', branch_name: 'Dhanmondi', items: orderItems([['item-bowl', 'Grilled Chicken Bowl', 1, 420], ['item-lassi', 'Mango Lassi', 1, 140]]), preparation_time_minutes: 20 },
  { id: 'order-100', order_number: 100, daily_serial: 17, order_day: localDate(new Date()), customer_name: 'Tanvir Hasan', customer_phone: '01819-876543', fulfillment_type: 'pickup', status: 'preparing', payment_status: 'paid', payment_method: 'bKash', source: 'store', subtotal: 560, tax: 28, total: 588, created_at: minutesAgo(34), branch_id: 'branch-main', branch_name: 'Dhanmondi', items: orderItems([['item-kacchi', 'Beef Kacchi Biryani', 1, 380], ['item-brownie', 'Chocolate Brownie', 1, 180]]), preparation_time_minutes: 20 },
  { id: 'order-99', order_number: 99, daily_serial: 16, order_day: localDate(new Date()), customer_name: 'Walk-in customer', customer_phone: '', fulfillment_type: 'dine_in', table_number: 'T-01', seat_numbers: [1, 2], status: 'ready', payment_status: 'paid', payment_method: 'Cash', source: 'pos', subtotal: 710, tax: 36, total: 746, created_at: minutesAgo(55), branch_id: 'branch-main', branch_name: 'Dhanmondi', items: orderItems([['item-bowl', 'Grilled Chicken Bowl', 1, 420], ['item-paneer', 'Paneer Masala Wrap', 1, 290]]), preparation_time_minutes: 20 },
  { id: 'order-98', order_number: 98, daily_serial: 15, order_day: localDate(new Date()), customer_name: 'Mim Akter', customer_phone: '01911-222333', fulfillment_type: 'pickup', status: 'completed', payment_status: 'paid', payment_method: 'Cash', source: 'store', subtotal: 420, tax: 21, total: 441, created_at: minutesAgo(110), branch_id: 'branch-gulshan', branch_name: 'Gulshan', items: orderItems([['item-bowl', 'Grilled Chicken Bowl', 1, 420]]), preparation_time_minutes: 20 },
  { id: 'order-97', order_number: 97, daily_serial: 14, order_day: localDate(new Date()), customer_name: 'Walk-in customer', customer_phone: '', fulfillment_type: 'pickup', status: 'completed', payment_status: 'paid', payment_method: 'Cash', source: 'pos', subtotal: 560, tax: 28, total: 588, created_at: minutesAgo(180), branch_id: 'branch-main', branch_name: 'Dhanmondi', items: orderItems([['item-kacchi', 'Beef Kacchi Biryani', 1, 380], ['item-lassi', 'Mango Lassi', 1, 140]]), preparation_time_minutes: 20 },
]

const paymentMethods = [
  { id: 'bkash', name: 'bKash', platform_receive_number: '01700-000000', store_receive_number: '01700-123456', store_is_active: 1 },
  { id: 'nagad', name: 'Nagad', platform_receive_number: '01800-000000', store_receive_number: '', store_is_active: 0 },
]
const payments = []
let categories = ['Signature bowls', 'Rice & biryani', 'Wraps', 'Drinks', 'Desserts']
let demoCustomer = null
const demoStoreSlug = 'green-spoon-demo'
const demoReviews = [{
  id: 'review-1',
  service_rating: 5,
  note: 'Fresh food and quick delivery!',
  created_at: minutesAgo(60 * 5),
  customer_name: 'Sadia Rahman',
  customer_phone: '01712-345678',
  products: [{ name: 'Grilled Chicken Bowl', rating: 5 }],
}]

function getOverview() {
  const revenue = orders.filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0)
  return {
    restaurant: { ...demoRestaurant },
    summary: { order_count: orders.length, revenue, pending_orders: orders.filter((order) => order.status === 'pending').length },
    menuCount: demoMenu.length,
    publicStorePath: `/store/${demoRestaurant.slug}`,
    analytics: getAnalytics(),
    orderUsage: { usageDay: localDate(new Date()), ordersToday: orders.length, dailyOrderLimit: 100, orderLimitReached: false },
  }
}

function getAnalytics() {
  return { usageDay: localDate(new Date()), ordersToday: orders.length, dailyOrderLimit: 100, orderLimitReached: false, liveVisitors: 3 }
}

function getReport(url) {
  const startDate = url.searchParams.get('startDate') || localDate(new Date(Date.now() - 6 * 86400_000))
  const endDate = url.searchParams.get('endDate') || localDate(new Date())
  const page = Number(url.searchParams.get('page') || 1)
  const reportOrders = orders.filter((order) => {
    const date = localDate(new Date(order.created_at))
    return date >= startDate && date <= endDate
  })
  const revenue = reportOrders.filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled').reduce((sum, order) => sum + order.total, 0)
  const unpaid = reportOrders.filter((order) => order.payment_status === 'unpaid' && order.status !== 'cancelled').reduce((sum, order) => sum + order.total, 0)
  const orderValue = reportOrders.filter((order) => order.status !== 'cancelled').reduce((sum, order) => sum + order.total, 0)
  const total = reportOrders.length
  const statusCounts = [...new Set(reportOrders.map((order) => order.status))].map((status) => {
    const subset = reportOrders.filter((order) => order.status === status)
    return { status, order_count: subset.length, order_value: subset.reduce((sum, order) => sum + order.total, 0) }
  })
  const sourceCounts = ['store', 'pos'].map((source) => {
    const subset = reportOrders.filter((order) => order.source === source)
    return {
      source,
      order_count: subset.length,
      paid_revenue: subset.filter((order) => order.payment_status === 'paid').reduce((sum, order) => sum + order.total, 0),
      unpaid_amount: subset.filter((order) => order.payment_status === 'unpaid').reduce((sum, order) => sum + order.total, 0),
    }
  }).filter((source) => source.order_count)
  const itemTotals = new Map()
  reportOrders.forEach((order) => order.items.forEach((item) => {
    const entry = itemTotals.get(item.item_name) || { menu_item_id: item.menu_item_id, item_name: item.item_name, restaurant_id: demoRestaurant.id, restaurant_name: demoRestaurant.name, quantity_sold: 0, item_value: 0 }
    entry.quantity_sold += item.quantity
    entry.item_value += item.quantity * item.unit_price
    itemTotals.set(item.item_name, entry)
  }))
  const daily = [...new Set(orders.map((order) => localDate(new Date(order.created_at))))].map((date) => {
    const subset = reportOrders.filter((order) => localDate(new Date(order.created_at)) === date)
    return { date, order_count: subset.length, paid_revenue: subset.filter((order) => order.payment_status === 'paid' && order.status !== 'cancelled').reduce((sum, order) => sum + order.total, 0), order_value: subset.filter((order) => order.status !== 'cancelled').reduce((sum, order) => sum + order.total, 0) }
  }).filter((day) => day.date >= startDate && day.date <= endDate)
  return {
    range: { startDate, endDate },
    summary: {
      order_count: total,
      cancelled_orders: reportOrders.filter((order) => order.status === 'cancelled').length,
      completed_orders: reportOrders.filter((order) => order.status === 'completed').length,
      customer_orders: reportOrders.filter((order) => order.source === 'store').length,
      pos_orders: reportOrders.filter((order) => order.source === 'pos').length,
      paid_revenue: revenue,
      unpaid_amount: unpaid,
      refunded_amount: 0,
      subtotal: reportOrders.filter((order) => order.status !== 'cancelled').reduce((sum, order) => sum + order.subtotal, 0),
      tax: reportOrders.filter((order) => order.status !== 'cancelled').reduce((sum, order) => sum + order.tax, 0),
      order_value: orderValue,
      average_order_value: total ? Math.round(orderValue / total) : 0,
    },
    daily,
    statuses: statusCounts,
    sources: sourceCounts,
    topItems: [...itemTotals.values()].sort((a, b) => b.quantity_sold - a.quantity_sold),
    restaurants: [],
    orders: reportOrders.slice((page - 1) * 50, page * 50),
    pagination: { page, pageSize: 50, totalOrders: total, totalPages: Math.ceil(total / 50) },
  }
}

function bodyValue(body, key) {
  return body instanceof FormData ? body.get(key) : body?.[key]
}

function makeOrderItems(entries, online = false) {
  return (entries || []).map((entry) => {
    const item = demoMenu.find((menuItem) => menuItem.id === entry.id && (!online || menuItem.is_available))
    if (!item) throw new Error('This demo menu item is no longer available.')
    if (item.stock_quantity != null && Number(entry.quantity) > item.stock_quantity) {
      throw new Error(`${item.name} does not have enough demo stock for this order.`)
    }
    return { menu_item_id: item.id, item_name: item.name, quantity: Number(entry.quantity), unit_price: item.price }
  })
}

function reduceMenuStock(items) {
  items.forEach((orderedItem) => {
    const item = demoMenu.find((menuItem) => menuItem.id === orderedItem.menu_item_id)
    if (item?.stock_quantity != null) item.stock_quantity = Math.max(0, item.stock_quantity - orderedItem.quantity)
  })
}

function bool(value) {
  return value === true || value === 1 || value === 'true' || value === 'on'
}

export function getDemoStoreData() {
  return { restaurant: { ...demoRestaurant }, menu: demoMenu.filter((item) => item.is_available).map((item) => ({ ...item })) }
}

export async function demoRequest(path, options = {}) {
  const url = new URL(path, window.location.origin)
  const method = options.method || 'GET'
  const body = options.body
  const route = url.pathname.replace(/\/+$/, '')
  const noContent = {}

  if (route === '/api/demo/customer/login' && method === 'POST') {
    demoCustomer = { id: 'demo-customer', name: 'Demo Customer', email: 'customer@example.test', phone: '01700-000001' }
    return { customer: { ...demoCustomer } }
  }
  if (route === '/api/customer/me' && method === 'GET') return { customer: demoCustomer ? { ...demoCustomer } : null }
  if (route === '/api/customer/logout' && method === 'POST') {
    demoCustomer = null
    return { ok: true }
  }

  const storeMatch = route.match(/^\/api\/store\/([^/]+)(?:\/(.*))?$/)
  if (storeMatch && storeMatch[1] === demoStoreSlug) {
    const subroute = storeMatch[2] || ''
    if (!subroute && method === 'GET') {
      const requestedTable = tables.find((table) => table.qr_token === url.searchParams.get('table'))
      const requestedBranch = url.searchParams.get('branch')
      const selectedBranch = branches.find((branch) => branch.id === (requestedTable?.branch_id || requestedBranch)) || branches[0]
      if (url.searchParams.has('table') && !requestedTable) throw new Error('This demo dining table QR code is not available.')
      if (!selectedBranch || !selectedBranch.is_active) throw new Error('Choose an active demo branch.')
      const branchTables = tables.filter((table) => table.branch_id === selectedBranch.id && table.is_active)
        .map((table) => ({ ...table, reserved_seats: [...(table.reserved_seats || [])] }))
      const selectedTable = requestedTable
        ? branchTables.find((table) => table.id === requestedTable.id) || { ...requestedTable, reserved_seats: [] }
        : null
      return {
        restaurant: { ...demoRestaurant },
        menu: demoMenu.filter((item) => item.is_available).map((item) => ({ ...item })),
        paymentMethods: [],
        branches: branches.filter((branch) => branch.is_active).map(({ id: branchId, name, code }) => ({ id: branchId, name, code })),
        selectedBranch: { id: selectedBranch.id, name: selectedBranch.name, code: selectedBranch.code },
        tables: branchTables,
        selectedTable,
        orderUsage: { usageDay: localDate(new Date()), ordersToday: orders.length, dailyOrderLimit: 100, orderLimitReached: false },
      }
    }
    if (subroute === 'seats' && method === 'GET') {
      const branchId = url.searchParams.get('branch')
      return { tables: tables.filter((table) => table.branch_id === branchId && table.is_active).map((table) => ({ ...table, reserved_seats: [...(table.reserved_seats || [])] })) }
    }
    if (subroute === 'presence' && method === 'POST') return { ok: true }
    if (subroute === 'customer/orders' && method === 'GET') {
      if (!demoCustomer) throw new Error('401 Sign in with your demo customer account to view orders.')
      const customerOrders = orders.filter((order) => order.source === 'store' && order.customer_id === demoCustomer.id)
      return {
        orders: customerOrders.map((order) => ({
          id: order.id,
          order_number: order.order_number,
          daily_serial: order.daily_serial,
          status: order.status,
          payment_status: order.payment_status,
          payment_method: order.payment_method,
          fulfillment_type: order.fulfillment_type,
          preparation_time_minutes: order.preparation_time_minutes,
          estimated_ready_at: order.estimated_ready_at,
          total: order.total,
          created_at: order.created_at,
          table_number: order.table_number,
          seat_numbers: [...(order.seat_numbers || [])],
          active_orders_ahead: orders.filter((candidate) => candidate.order_day === order.order_day
            && candidate.daily_serial < order.daily_serial
            && !['completed', 'cancelled'].includes(candidate.status)).length,
          has_review: Boolean(order.has_review),
          items: order.items.map((item) => ({ id: item.menu_item_id, name: item.item_name, quantity: item.quantity })),
        })),
      }
    }
    const reviewMatch = subroute.match(/^customer\/orders\/([^/]+)\/review$/)
    if (reviewMatch && method === 'POST') {
      const order = orders.find((item) => item.id === reviewMatch[1] && item.customer_id === demoCustomer?.id)
      if (!order || order.status !== 'completed') throw new Error('Complete the demo order before leaving feedback.')
      if (order.has_review) throw new Error('Feedback has already been submitted for this demo order.')
      order.has_review = 1
      demoReviews.unshift({
        id: id(),
        service_rating: Number(body.serviceRating) || 5,
        note: body.note || '',
        created_at: now(),
        customer_name: order.customer_name,
        customer_phone: order.customer_phone,
        products: (body.productRatings || []).map((rating) => ({
          name: demoMenu.find((item) => item.id === rating.productId)?.name || 'Menu item',
          rating: Number(rating.rating) || 5,
        })),
      })
      return { ok: true }
    }
    if (subroute === 'orders' && method === 'POST') {
      if (!demoCustomer) throw new Error('Sign in with the demo customer account before placing an order.')
      const items = makeOrderItems(body.items, true)
      if (!items.length) throw new Error('Add at least one menu item before placing a demo order.')
      const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
      const tax = Math.round(subtotal * demoRestaurant.tax_rate / 100)
      const fulfillmentType = body.fulfillmentType || 'pickup'
      const table = fulfillmentType === 'dine_in' ? tables.find((item) => item.id === body.tableId && item.is_active) : null
      if (fulfillmentType === 'dine_in' && !table) throw new Error('Choose an available demo dining table.')
      const seatNumbers = fulfillmentType === 'dine_in' && Array.isArray(body.seatNumbers) ? body.seatNumbers.map(Number) : []
      if (table) {
        const reserved = new Set(table.reserved_seats || [])
        if (!seatNumbers.length || seatNumbers.some((seat) => !Number.isInteger(seat) || seat < 1 || seat > table.capacity || reserved.has(seat))) {
          throw new Error('Choose available seats for your demo table.')
        }
        table.reserved_seats = [...reserved, ...seatNumbers]
      }
      const orderNumber = Math.max(...orders.map((item) => item.order_number), 100) + 1
      const dailySerial = Math.max(...orders.map((item) => item.daily_serial), 18) + 1
      const createdAt = now()
      const order = {
        id: id(),
        order_number: orderNumber,
        daily_serial: dailySerial,
        order_day: localDate(new Date()),
        customer_id: demoCustomer.id,
        customer_name: demoCustomer.name,
        customer_phone: demoCustomer.phone,
        fulfillment_type: fulfillmentType,
        delivery_address: body.deliveryAddress || '',
        status: 'pending',
        payment_status: 'unpaid',
        payment_method: null,
        source: 'store',
        subtotal,
        tax,
        total: subtotal + tax,
        created_at: createdAt,
        branch_id: table?.branch_id || body.branchId || 'branch-main',
        branch_name: branches.find((branch) => branch.id === (table?.branch_id || body.branchId))?.name || 'Dhanmondi',
        table_id: table?.id,
        table_number: table?.table_number,
        seat_numbers: seatNumbers,
        items,
        preparation_time_minutes: demoRestaurant.preparation_time_minutes,
      }
      orders.unshift(order)
      reduceMenuStock(items)
      const existingCustomer = customers.find((customer) => customer.id === demoCustomer.id)
      if (existingCustomer) {
        existingCustomer.order_count += 1
        existingCustomer.latest_order_at = createdAt
      } else {
        customers.unshift({
          id: demoCustomer.id,
          full_name: demoCustomer.name,
          phone: demoCustomer.phone,
          created_at: createdAt,
          order_count: 1,
          latest_order_at: createdAt,
          blocked_reason: null,
        })
      }
      return {
        customer: { ...demoCustomer },
        order: {
          number: order.order_number,
          serial: order.daily_serial,
          orderDay: order.order_day,
          status: order.status,
          paymentStatus: order.payment_status,
          activeOrdersAhead: 0,
          paymentMethod: null,
          preparationTimeMinutes: order.preparation_time_minutes,
          subtotal: order.subtotal,
          tax: order.tax,
          total: order.total,
          seat_numbers: [...seatNumbers],
          table_number: order.table_number,
        },
      }
    }
  }

  if (route === '/api/owner/overview' && method === 'GET') return getOverview()
  if (route === '/api/owner/analytics' && method === 'GET') return { analytics: getAnalytics() }
  if (route === '/api/owner/menu' && method === 'GET') return { menu: demoMenu.map((item) => ({ ...item })), categories: [...categories] }
  if (route === '/api/owner/orders' && method === 'GET') return { orders: orders.map((order) => ({ ...order })) }
  if (route === '/api/owner/plans' && method === 'GET') return { plans: demoPlans.map((plan) => ({ ...plan })), paymentMethods: paymentMethods.map(({ id: methodId, name, platform_receive_number }) => ({ id: methodId, name, platform_receive_number })), storePaymentMethods: paymentMethods.map((item) => ({ ...item })), subscriptionPayments: payments.map((payment) => ({ ...payment })) }
  if (route === '/api/owner/branches' && method === 'GET') return { branches: branches.map((branch) => ({ ...branch })), tables: tables.map((table) => ({ ...table })), staff: staff.map((member) => ({ ...member })), quotas: { activeBranches: branches.filter((branch) => branch.is_active).length, maxBranches: 3, activeStaff: staff.filter((member) => member.is_active).length, maxStaff: 10 } }
  if (route === '/api/owner/customers' && method === 'GET') return { customers: customers.map((customer) => ({ ...customer })) }
  if (route === '/api/owner/reviews' && method === 'GET') return { report: { summary: { average_rating: 4.7, rating_count: 23 + demoReviews.length - 1, service_average: 4.8, review_count: demoReviews.length }, products: [{ product_id: 'item-bowl', product_name: 'Grilled Chicken Bowl', average_rating: 4.9, rating_count: 12 }, { product_id: 'item-kacchi', product_name: 'Beef Kacchi Biryani', average_rating: 4.6, rating_count: 8 }], reviews: demoReviews.map((review) => ({ ...review, products: review.products.map((product) => ({ ...product })) })) } }
  if (route === '/api/owner/reports' && method === 'GET') return getReport(url)
  if (route === '/api/owner/restaurant' && method === 'GET') return { restaurant: { ...demoRestaurant } }

  if (route === '/api/owner/orders' && method === 'POST') {
    const items = makeOrderItems(body.items)
    const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
    const order = {
      id: id(), order_number: Math.max(...orders.map((item) => item.order_number), 100) + 1,
      daily_serial: Math.max(...orders.map((item) => item.daily_serial), 18) + 1,
      order_day: localDate(new Date()), customer_name: body.customerName || 'Demo customer',
      customer_phone: '', fulfillment_type: body.fulfillmentType || 'pickup', status: 'completed',
      payment_status: 'paid', payment_method: body.paymentMethod || 'Cash', source: 'pos',
      subtotal, tax: Math.round(subtotal * demoRestaurant.tax_rate / 100), total: subtotal + Math.round(subtotal * demoRestaurant.tax_rate / 100),
      created_at: now(), branch_id: body.branchId || 'branch-main', branch_name: branches.find((branch) => branch.id === body.branchId)?.name || 'Dhanmondi',
      table_number: tables.find((table) => table.id === body.tableId)?.table_number,
      seat_numbers: body.seatNumbers || [], items, preparation_time_minutes: demoRestaurant.preparation_time_minutes,
    }
    orders.unshift(order)
    reduceMenuStock(items)
    return { order: { ...order } }
  }
  if (route === '/api/demo/store/orders' && method === 'POST') {
    const items = makeOrderItems(body.items, true)
    if (!items.length) throw new Error('Add at least one menu item before placing a demo order.')
    const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
    const tax = Math.round(subtotal * demoRestaurant.tax_rate / 100)
    const order = {
      id: id(), order_number: Math.max(...orders.map((item) => item.order_number), 100) + 1,
      daily_serial: Math.max(...orders.map((item) => item.daily_serial), 18) + 1,
      order_day: localDate(new Date()), customer_name: body.customerName || 'Demo customer',
      customer_phone: body.customerPhone || '', fulfillment_type: body.fulfillmentType || 'pickup',
      status: 'pending', payment_status: 'unpaid', payment_method: null, source: 'store',
      subtotal, tax, total: subtotal + tax, created_at: now(), branch_id: 'branch-main',
      branch_name: 'Dhanmondi', items, preparation_time_minutes: demoRestaurant.preparation_time_minutes,
    }
    orders.unshift(order)
    reduceMenuStock(items)
    const existingCustomer = customers.find((customer) => customer.full_name === order.customer_name)
    if (existingCustomer) {
      existingCustomer.order_count += 1
      existingCustomer.latest_order_at = order.created_at
    } else {
      customers.unshift({ id: id(), full_name: order.customer_name, phone: order.customer_phone, created_at: now(), order_count: 1, latest_order_at: order.created_at, blocked_reason: null })
    }
    return { order: { ...order } }
  }
  if (route === '/api/owner/menu/categories' && method === 'POST') {
    const name = String(body?.name || '').trim()
    if (name && !categories.includes(name)) categories = [...categories, name].sort()
    return { categories: [...categories] }
  }
  if (route === '/api/owner/menu' && method === 'POST') {
    const stock = bodyValue(body, 'stockQuantity')
    const item = { id: id(), name: bodyValue(body, 'name'), category: bodyValue(body, 'category'), description: bodyValue(body, 'description') || '', price: Number(bodyValue(body, 'price')), image_path: '', promotion_label: bodyValue(body, 'promotionLabel') || '', is_available: 1, stock_quantity: stock == null || stock === '' ? null : Number(stock) }
    demoMenu.push(item)
    if (!categories.includes(item.category)) categories.push(item.category)
    return { item: { ...item } }
  }
  const menuMatch = route.match(/^\/api\/owner\/menu\/([^/]+)(?:\/(stock))?$/)
  if (menuMatch) {
    const itemIndex = demoMenu.findIndex((item) => item.id === menuMatch[1])
    if (itemIndex < 0) throw new Error('Demo menu item not found.')
    if (menuMatch[2] === 'stock' && method === 'PATCH') {
      demoMenu[itemIndex].stock_quantity = body.stockQuantity === '' || body.stockQuantity == null ? null : Number(body.stockQuantity)
      return { item: { ...demoMenu[itemIndex] } }
    }
    if (method === 'DELETE') {
      demoMenu.splice(itemIndex, 1)
      return noContent
    }
    if (method === 'PATCH') {
      const item = demoMenu[itemIndex]
      item.name = bodyValue(body, 'name')
      item.category = bodyValue(body, 'category')
      item.description = bodyValue(body, 'description') || ''
      item.price = Number(bodyValue(body, 'price'))
      item.promotion_label = bodyValue(body, 'promotionLabel') || ''
      item.is_available = bodyValue(body, 'isAvailable') === 'false' ? 0 : 1
      const stock = bodyValue(body, 'stockQuantity')
      if (stock !== undefined) item.stock_quantity = stock === '' ? null : Number(stock)
      return { item: { ...item } }
    }
  }
  if (route === '/api/owner/restaurant' && method === 'PATCH') {
    demoRestaurant.name = bodyValue(body, 'name') || demoRestaurant.name
    demoRestaurant.slug = bodyValue(body, 'slug') || demoRestaurant.slug
    demoRestaurant.phone = bodyValue(body, 'phone') || ''
    demoRestaurant.division = bodyValue(body, 'division') || demoRestaurant.division
    demoRestaurant.district = bodyValue(body, 'district') || demoRestaurant.district
    demoRestaurant.detail_location = bodyValue(body, 'detailLocation') || ''
    demoRestaurant.address = demoRestaurant.detail_location
    demoRestaurant.description = bodyValue(body, 'description') || ''
    demoRestaurant.promotion_text = bodyValue(body, 'promotionText') || ''
    demoRestaurant.fulfillment_mode = bodyValue(body, 'fulfillmentMode') || 'pickup_delivery'
    demoRestaurant.preparation_time_minutes = Number(bodyValue(body, 'preparationTimeMinutes')) || 20
    demoRestaurant.max_seats_per_order = Number(bodyValue(body, 'maxSeatsPerOrder')) || 1
    demoRestaurant.scheduled_orders_enabled = bool(bodyValue(body, 'scheduledOrdersEnabled')) ? 1 : 0
    demoRestaurant.prepayment_required = bool(bodyValue(body, 'prepaymentRequired')) ? 1 : 0
    demoRestaurant.scheduled_prepayment_required = bool(bodyValue(body, 'scheduledPrepaymentRequired')) ? 1 : 0
    demoRestaurant.is_store_open = bool(bodyValue(body, 'isStoreOpen')) ? 1 : 0
    demoRestaurant.opening_schedule = bodyValue(body, 'openingSchedule') || demoRestaurant.opening_schedule
    return { restaurant: { ...demoRestaurant } }
  }
  const methodMatch = route.match(/^\/api\/owner\/payment-methods\/([^/]+)$/)
  if (methodMatch && method === 'PUT') {
    const methodEntry = paymentMethods.find((item) => item.id === methodMatch[1])
    if (!methodEntry) throw new Error('Demo payment provider not found.')
    methodEntry.store_receive_number = body.receiveNumber
    methodEntry.store_is_active = body.isActive ? 1 : 0
    return { methods: paymentMethods.map((item) => ({ ...item })) }
  }
  if (route === '/api/owner/subscription/request' && method === 'POST') {
    const selectedPlan = demoPlans.find((plan) => plan.id === body.planId)
    const months = Number(body.months) || 1
    payments.unshift({ id: id(), plan_name: selectedPlan?.name || 'Growth', months, provider_name: 'bKash', transaction_id: body.transactionId || 'DEMO-TRANSACTION', sender_number: body.senderNumber || '01700-000000', receiver_number: '01700-000000', amount: Number(selectedPlan?.monthly_price || 0) * (months === 12 ? 10 : months), status: 'pending', created_at: now() })
    return { ok: true }
  }
  const orderMatch = route.match(/^\/api\/owner\/orders\/([^/]+)$/)
  if (orderMatch && method === 'PATCH') {
    const order = orders.find((item) => item.id === orderMatch[1])
    if (!order) throw new Error('Demo order not found.')
    Object.assign(order, {
      status: body.status || order.status,
      payment_status: body.paymentStatus || order.payment_status,
      payment_method: body.paymentMethod || order.payment_method,
    })
    return { order: { ...order } }
  }
  const customerMatch = route.match(/^\/api\/owner\/customers\/([^/]+)\/block$/)
  if (customerMatch) {
    const customer = customers.find((item) => item.id === customerMatch[1])
    if (!customer) throw new Error('Demo customer not found.')
    customer.blocked_reason = method === 'DELETE' ? null : body.reason
    return noContent
  }
  if (route === '/api/owner/branches' && method === 'POST') {
    const branch = { id: id(), name: body.name, code: body.code, address: body.address || '', phone: body.phone || '', is_primary: 0, is_active: 1, orders_today: 0, sales_today: 0, active_tables: 0, active_staff: 0 }
    branches.push(branch)
    return { branch: { ...branch } }
  }
  const branchTableMatch = route.match(/^\/api\/owner\/branches\/([^/]+)\/tables$/)
  if (branchTableMatch && method === 'POST') {
    const branch = branches.find((item) => item.id === branchTableMatch[1])
    const table = { id: id(), branch_id: branch?.id, branch_name: branch?.name || '', table_number: body.tableNumber, name: body.name || '', capacity: Number(body.capacity) || 2, is_active: 1, active_orders: 0, reserved_seats: [], qr_token: id() }
    tables.push(table)
    return { table: { ...table } }
  }
  const branchMatch = route.match(/^\/api\/owner\/branches\/([^/]+)$/)
  if (branchMatch && method === 'PATCH') {
    const branch = branches.find((item) => item.id === branchMatch[1])
    if (!branch) throw new Error('Demo branch not found.')
    Object.assign(branch, { name: body.name || branch.name, address: body.address || '', phone: body.phone || '', is_active: bool(body.isActive) ? 1 : 0 })
    return { branch: { ...branch } }
  }
  const tableMatch = route.match(/^\/api\/owner\/tables\/([^/]+)$/)
  if (tableMatch && method === 'PATCH') {
    const table = tables.find((item) => item.id === tableMatch[1])
    if (!table) throw new Error('Demo table not found.')
    Object.assign(table, { table_number: body.tableNumber || table.table_number, name: body.name || '', capacity: Number(body.capacity) || table.capacity, is_active: bool(body.isActive) ? 1 : 0 })
    return { table: { ...table } }
  }
  if (route === '/api/owner/staff' && method === 'POST') {
    const member = { id: id(), full_name: body.name, email: body.email, phone: body.phone, role: body.role, branch_id: body.branchId, is_active: 1, created_at: now() }
    staff.push(member)
    return { staff: { ...member } }
  }
  const staffMatch = route.match(/^\/api\/owner\/staff\/([^/]+)$/)
  if (staffMatch && method === 'PATCH') {
    const member = staff.find((item) => item.id === staffMatch[1])
    if (!member) throw new Error('Demo staff member not found.')
    Object.assign(member, { email: body.email, branch_id: body.branchId, role: body.role, is_active: bool(body.isActive) ? 1 : 0 })
    return { staff: { ...member } }
  }

  throw new Error(`This demo action is not available yet (${method} ${route}).`)
}
