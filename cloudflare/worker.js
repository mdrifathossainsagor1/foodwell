import { sendWebPush } from '../shared/webPush.js'

const COOKIE_NAME = 'restaurant.sid'
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
const CUSTOMER_SESSION_TTL_SECONDS = 365 * 24 * 60 * 60
const MAX_UPLOAD_BYTES = 500 * 1024
const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' }

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  })
}

function fail(status, message) {
  throw new HttpError(status, message)
}

function cleanText(value, field, maxLength, { required = false } = {}) {
  if (typeof value !== 'string') fail(400, `${field} is invalid.`)
  const clean = value.trim()
  if (required && !clean) fail(400, `${field} is required.`)
  if (clean.length > maxLength) fail(400, `${field} must be ${maxLength} characters or fewer.`)
  return clean
}

function normalizeYoutubeUrl(value) {
  const rawUrl = cleanText(value, 'YouTube URL', 500, { required: true })
  let url
  try { url = new URL(rawUrl) } catch { fail(400, 'Enter a valid YouTube video URL.') }
  if (!['https:', 'http:'].includes(url.protocol)
    || !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(url.hostname.toLowerCase())) {
    fail(400, 'Tutorial videos must use a YouTube URL.')
  }
  const id = url.hostname.toLowerCase().endsWith('youtu.be')
    ? url.pathname.split('/').filter(Boolean)[0]
    : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]
  if (!id || !/^[\w-]{11}$/.test(id)) fail(400, 'Enter a valid YouTube video link.')
  return `https://www.youtube.com/watch?v=${id}`
}

function cleanLimit(value, field, maximum = 10000000) {
  const validInput = typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))
  const number = Number(value)
  if (!validInput || !Number.isSafeInteger(number) || number < 0 || number > maximum) {
    fail(400, `${field} must be a whole number between 0 and ${maximum.toLocaleString('en-US')}.`)
  }
  return number
}

function normalizePhone(value, { required = true } = {}) {
  const phone = cleanText(value, 'Phone number', 40, { required })
  if (!phone) return ''
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) digits = `880${digits.slice(1)}`
  else if (digits.length === 10) digits = `880${digits}`
  if (digits.length < 7 || digits.length > 15) fail(400, 'Enter a valid phone number.')
  return `+${digits}`
}

function createSlug(value) {
  return value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)
}

function dhakaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type) => parts.find((entry) => entry.type === type).value
  return `${part('year')}-${part('month')}-${part('day')}`
}

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.full_name, role: user.role, restaurantId: user.restaurant_id }
}

function base64UrlEncode(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlDecode(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function randomHex(byteLength) {
  return [...crypto.getRandomValues(new Uint8Array(byteLength))]
    .map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function validateCredentialSalt(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(value)) fail(400, 'Password credential is invalid.')
  return value
}

function validateCredentialProof(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) fail(400, 'Password credential is invalid.')
  return value
}

function storedCredentialSalt(value, prefix) {
  const [scheme, salt] = String(value || '').split('$')
  return scheme === prefix && /^[A-Za-z0-9_-]{22}$/.test(salt || '') ? salt : ''
}

function constantTimeEqual(left, right) {
  const leftBytes = new TextEncoder().encode(left)
  const rightBytes = new TextEncoder().encode(right)
  if (leftBytes.length !== rightBytes.length) return false
  let difference = 0
  for (let index = 0; index < leftBytes.length; index += 1) difference |= leftBytes[index] ^ rightBytes[index]
  return difference === 0
}

async function hmacCredential(env, value) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))
  return base64UrlEncode(new Uint8Array(signature))
}

async function passwordHash(env, userId, salt, proof) {
  const validSalt = validateCredentialSalt(salt)
  const validProof = validateCredentialProof(proof)
  return `p2$${validSalt}$${await hmacCredential(env, `password:v1:${userId}:${validSalt}:${validProof}`)}`
}

async function verifyPassword(env, user, salt, proof) {
  const expectedSalt = storedCredentialSalt(user.password_hash, 'p2')
  if (!expectedSalt || salt !== expectedSalt) return false
  const expectedMac = user.password_hash.split('$')[2]
  const actualMac = await passwordHash(env, user.id, salt, proof)
  return constantTimeEqual(actualMac.split('$')[2], expectedMac)
}

async function signSession(session, secret) {
  const ttlSeconds = session.globalCustomerId ? CUSTOMER_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS
  const payload = base64UrlEncode(new TextEncoder().encode(JSON.stringify({
    ...session,
    expiresAt: Math.floor(Date.now() / 1000) + ttlSeconds,
  })))
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  return `${payload}.${base64UrlEncode(new Uint8Array(signature))}`
}

async function readSession(request, secret) {
  const rawCookie = request.headers.get('cookie') || ''
  const cookie = rawCookie.split(';').map((value) => value.trim()).find((value) => value.startsWith(`${COOKIE_NAME}=`))
  if (!cookie) return {}
  const [payload, signature] = cookie.slice(COOKIE_NAME.length + 1).split('.')
  if (!payload || !signature) return {}
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const valid = await crypto.subtle.verify('HMAC', key, base64UrlDecode(signature), new TextEncoder().encode(payload))
    if (!valid) return {}
    const session = JSON.parse(new TextDecoder().decode(base64UrlDecode(payload)))
    if (!session.expiresAt || session.expiresAt <= Math.floor(Date.now() / 1000)) return {}
    return session
  } catch {
    return {}
  }
}

function setSessionCookie(response, session, token, maxAge = session.globalCustomerId ? CUSTOMER_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS) {
  const headers = new Headers(response.headers)
  headers.append('Set-Cookie', `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

async function readBody(request) {
  const contentType = request.headers.get('content-type') || ''
  if (contentType.includes('multipart/form-data')) {
    return Object.fromEntries(await request.formData())
  }
  if (!contentType.includes('application/json')) return {}
  try {
    return await request.json()
  } catch {
    fail(400, 'Request body must contain valid JSON.')
  }
}

function validateImage(file) {
  if (!(file instanceof File) || file.size === 0) fail(400, 'Choose an image file to upload.')
  if (file.size > MAX_UPLOAD_BYTES) fail(413, 'Image must be 500 KB or smaller.')
  return file.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer)
    const png = bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)
    const jpeg = bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    const webp = bytes.length >= 12
      && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
      && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    if (!png && !jpeg && !webp) fail(400, 'Upload a valid JPEG, PNG, or WebP image.')
    return { buffer, contentType: png ? 'image/png' : webp ? 'image/webp' : 'image/jpeg', extension: png ? 'png' : webp ? 'webp' : 'jpg' }
  })
}

async function uploadImage(env, file, { privateImage = false } = {}) {
  const image = await validateImage(file)
  const key = `${crypto.randomUUID()}.${image.extension}`
  const objectKey = privateImage ? `payment-proofs/${key}` : `store-media/${key}`
  await env.MEDIA.put(objectKey, image.buffer, {
    httpMetadata: { contentType: image.contentType, cacheControl: privateImage ? 'private, no-store' : 'public, max-age=86400' },
  })
  return privateImage ? key : `/uploads/${key}`
}

async function deleteImage(env, imagePath, { privateImage = false } = {}) {
  if (!imagePath) return
  const key = privateImage ? `payment-proofs/${imagePath.split('/').pop()}` : `store-media/${imagePath.split('/').pop()}`
  await env.MEDIA.delete(key)
}

async function dbFirst(env, sql, ...values) {
  return env.DB.prepare(sql).bind(...values).first()
}

async function dbAll(env, sql, ...values) {
  const result = await env.DB.prepare(sql).bind(...values).all()
  return result.results || []
}

async function dbRun(env, sql, ...values) {
  return env.DB.prepare(sql).bind(...values).run()
}

const ORDER_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

function getOrderRetentionCutoff() {
  return new Date(Date.now() - ORDER_RETENTION_MS).toISOString()
}

async function purgeExpiredOrders(env, cutoff = getOrderRetentionCutoff()) {
  let deleted = 0
  while (true) {
    const orders = await dbAll(env, `SELECT id,payment_proof_path FROM orders
      WHERE created_at < ? ORDER BY created_at ASC LIMIT 100`, cutoff)
    if (!orders.length) return deleted

    for (const order of orders) {
      if (order.payment_proof_path) await deleteImage(env, order.payment_proof_path, { privateImage: true })
    }

    const ids = orders.map((order) => order.id)
    const result = await dbRun(env, `DELETE FROM orders
      WHERE created_at < ? AND id IN (${ids.map(() => '?').join(',')})`, cutoff, ...ids)
    if (!result.meta.changes) continue
    deleted += result.meta.changes
  }
}

async function enforceRateLimit(request, env, scope, limit, windowMs, message) {
  const ip = request.headers.get('cf-connecting-ip') || 'local'
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${scope}:${ip}`))
  const bucket = base64UrlEncode(new Uint8Array(signature))
  const now = Date.now()
  const result = await dbFirst(env, `INSERT INTO request_rate_limits (bucket,window_started_at,request_count)
    VALUES (?,?,1) ON CONFLICT (bucket) DO UPDATE SET
    window_started_at=CASE WHEN request_rate_limits.window_started_at<=? THEN excluded.window_started_at ELSE request_rate_limits.window_started_at END,
    request_count=CASE WHEN request_rate_limits.window_started_at<=? THEN 1 ELSE request_rate_limits.request_count+1 END
    RETURNING request_count`, bucket, now, now - windowMs, now - windowMs)
  if (result.request_count > limit) fail(429, message)
}

async function getRestaurant(env, restaurantId) {
  const restaurant = await dbFirst(env, `
    SELECT r.*, p.name AS plan_name, p.monthly_price, p.currency,
      COALESCE(p.max_products, 0) AS plan_max_products,
      COALESCE(p.max_branches, 0) AS plan_max_branches,
      COALESCE(p.max_staff, 0) AS plan_max_staff,
      COALESCE(p.daily_view_limit, 0) AS plan_daily_view_limit,
      COALESCE(p.daily_order_limit, 0) AS plan_daily_order_limit
    FROM restaurants r LEFT JOIN plans p ON p.id = r.plan_id WHERE r.id = ?
  `, restaurantId)
  if (restaurant?.subscription_status === 'active' && restaurant.subscription_expires_at
    && restaurant.subscription_expires_at <= new Date().toISOString()) {
    return { ...restaurant, subscription_status: 'expired' }
  }
  return restaurant
}

async function findAvailableStore(env, slug) {
  const restaurant = await dbFirst(env, `
    SELECT r.*, COALESCE(p.max_products, 0) AS plan_max_products,
      COALESCE(p.daily_view_limit, 0) AS plan_daily_view_limit,
      COALESCE(p.daily_order_limit, 0) AS plan_daily_order_limit
    FROM restaurants r LEFT JOIN plans p ON p.id = r.plan_id
    WHERE r.slug = ? COLLATE NOCASE AND r.is_active = 1 AND r.subscription_status = 'active'
      AND (r.subscription_expires_at IS NULL OR r.subscription_expires_at > ?)
  `, slug, new Date().toISOString())
  if (!restaurant) return null
  return restaurant
}

function isStoreOpenNow(restaurant) {
  if (!restaurant.is_store_open) return false
  let schedule = {}
  try { schedule = JSON.parse(restaurant.opening_schedule || '{}') } catch { schedule = {} }
  if (schedule.mode !== 'weekly') return true
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).reduce((result, part) => ({ ...result, [part.type]: part.value }), {})
  const dayMap = { Sun: '0', Mon: '1', Tue: '2', Wed: '3', Thu: '4', Fri: '5', Sat: '6' }
  const row = schedule.weekly?.[dayMap[parts.weekday]]
  const current = parts.hour + ':' + parts.minute
  if (!row?.enabled || !row.open || !row.close) return false
  return row.close > row.open
    ? current >= row.open && current < row.close
    : current >= row.open || current < row.close
}

async function getDailyOrderUsage(env, restaurantId, dailyOrderLimit = 0) {
  const usageDay = dhakaDate()
  const cached = await dbFirst(env, `SELECT order_count FROM restaurant_daily_order_usage
    WHERE restaurant_id=? AND usage_day=?`, restaurantId, usageDay)
  const count = cached?.order_count ?? (await dbFirst(env, `SELECT COUNT(*) AS count FROM orders
    WHERE restaurant_id=? AND order_day=?`, restaurantId, usageDay))?.count ?? 0
  const limit = Number(dailyOrderLimit) || 0
  return {
    usageDay,
    ordersToday: count,
    dailyOrderLimit: limit,
    orderLimitReached: limit > 0 && count >= limit,
  }
}

async function getAnalytics(env, restaurantId) {
  const plan = await dbFirst(env, `
    SELECT COALESCE(p.daily_view_limit, 0) AS daily_view_limit,
      COALESCE(p.daily_order_limit, 0) AS daily_order_limit
    FROM restaurants r LEFT JOIN plans p ON p.id = r.plan_id WHERE r.id = ?
  `, restaurantId)
  const viewDate = dhakaDate()
  const views = await dbFirst(env, 'SELECT view_count FROM store_daily_views WHERE restaurant_id = ? AND view_date = ?', restaurantId, viewDate)
  const live = await dbFirst(env, 'SELECT COUNT(*) AS count FROM store_live_visitors WHERE restaurant_id = ? AND last_seen_at >= ?', restaurantId, Date.now() - 60000)
  const viewsToday = views?.view_count || 0
  const orderUsage = await getDailyOrderUsage(env, restaurantId, plan?.daily_order_limit)
  return { viewDate, viewsToday, liveVisitors: live?.count || 0, ...orderUsage }
}

async function getPlatformTraffic(env) {
  const viewDate = dhakaDate()
  const stores = await dbAll(env, `
    SELECT r.id, COALESCE(p.daily_order_limit, 0) AS dailyOrderLimit,
      COALESCE(v.view_count, 0) AS viewsToday,
      (SELECT COUNT(*) FROM store_live_visitors lv WHERE lv.restaurant_id = r.id AND lv.last_seen_at >= ?) AS liveVisitors,
      (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id=r.id AND o.order_day = ?) AS ordersToday
    FROM restaurants r LEFT JOIN plans p ON p.id = r.plan_id
    LEFT JOIN store_daily_views v ON v.restaurant_id = r.id AND v.view_date = ?
  `, Date.now() - 60000, viewDate, viewDate)
  return {
    viewsToday: stores.reduce((sum, store) => sum + store.viewsToday, 0),
    liveVisitors: stores.reduce((sum, store) => sum + store.liveVisitors, 0),
    storesAtOrderLimit: stores.filter((store) => store.dailyOrderLimit > 0 && store.ordersToday >= store.dailyOrderLimit).length,
    stores: stores.map((store) => ({
      id: store.id, viewsToday: store.viewsToday, liveVisitors: store.liveVisitors,
      dailyOrderLimit: store.dailyOrderLimit,
      ordersToday: store.ordersToday,
      orderLimitReached: store.dailyOrderLimit > 0 && store.ordersToday >= store.dailyOrderLimit,
    })),
  }
}

function validateReportRange(searchParams) {
  const today = dhakaDate()
  const startDate = searchParams.get('startDate') || `${today.slice(0, 7)}-01`
  const endDate = searchParams.get('endDate') || today
  const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime())
    && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) fail(400, 'Choose a valid report start and end date.')
  const endTomorrow = new Date(`${endDate}T00:00:00.000Z`)
  endTomorrow.setUTCDate(endTomorrow.getUTCDate() + 1)
  return {
    startDate,
    endDate,
    startAt: new Date(`${startDate}T00:00:00.000+06:00`).toISOString(),
    endBefore: new Date(`${endTomorrow.toISOString().slice(0, 10)}T00:00:00.000+06:00`).toISOString(),
  }
}

function reportPage(value) {
  const page = value === null ? 1 : Number(value)
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) fail(400, 'Choose a valid report page.')
  return page
}

async function getReportData(env, { restaurantId = null, range, page }) {
  const conditions = ['o.created_at >= ?', 'o.created_at < ?']
  const params = [range.startAt, range.endBefore]
  if (restaurantId) {
    conditions.push('o.restaurant_id = ?')
    params.push(restaurantId)
  }
  const where = `WHERE ${conditions.join(' AND ')}`
  const summary = await dbFirst(env, `
    SELECT COUNT(*) AS order_count,
      SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders,
      SUM(CASE WHEN o.status = 'completed' THEN 1 ELSE 0 END) AS completed_orders,
      SUM(CASE WHEN o.source = 'store' THEN 1 ELSE 0 END) AS customer_orders,
      SUM(CASE WHEN o.source = 'pos' THEN 1 ELSE 0 END) AS pos_orders,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN o.payment_status = 'unpaid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS unpaid_amount,
      COALESCE(SUM(CASE WHEN o.payment_status = 'refunded' THEN o.total ELSE 0 END), 0) AS refunded_amount,
      COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.subtotal ELSE 0 END), 0) AS subtotal,
      COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.tax ELSE 0 END), 0) AS tax,
      COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS order_value,
      COALESCE(ROUND(AVG(CASE WHEN o.status != 'cancelled' THEN o.total END)), 0) AS average_order_value
    FROM orders o ${where}
  `, ...params)
  const [daily, statuses, sources, topItems, count] = await Promise.all([
    dbAll(env, `SELECT date(o.created_at, '+6 hours') AS date, COUNT(*) AS order_count,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS order_value
      FROM orders o ${where} GROUP BY date(o.created_at, '+6 hours') ORDER BY date`, ...params),
    dbAll(env, `SELECT o.status, COUNT(*) AS order_count, COALESCE(SUM(o.total), 0) AS order_value
      FROM orders o ${where} GROUP BY o.status ORDER BY order_count DESC, o.status`, ...params),
    dbAll(env, `SELECT o.source, COUNT(*) AS order_count,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN o.payment_status = 'unpaid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS unpaid_amount
      FROM orders o ${where} GROUP BY o.source ORDER BY o.source`, ...params),
    dbAll(env, `SELECT oi.menu_item_id, oi.item_name, r.id AS restaurant_id, r.name AS restaurant_name,
      SUM(oi.quantity) AS quantity_sold, COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS item_value
      FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN restaurants r ON r.id = o.restaurant_id
      ${where} AND o.status != 'cancelled'
      GROUP BY oi.menu_item_id, oi.item_name, r.id, r.name
      ORDER BY quantity_sold DESC, item_value DESC LIMIT 20`, ...params),
    dbFirst(env, `SELECT COUNT(*) AS count FROM orders o ${where}`, ...params),
  ])
  const pageSize = 50
  const orderRows = await dbAll(env, `SELECT o.*, r.name AS restaurant_name
    FROM orders o JOIN restaurants r ON r.id = o.restaurant_id ${where}
    ORDER BY o.created_at DESC, o.order_number DESC LIMIT ? OFFSET ?`, ...params, pageSize, (page - 1) * pageSize)
  const itemRows = orderRows.length
    ? await dbAll(env, `SELECT oi.* FROM order_items oi WHERE oi.order_id IN (${orderRows.map(() => '?').join(',')}) ORDER BY oi.item_name`, ...orderRows.map((order) => order.id))
    : []
  const itemsByOrder = new Map()
  for (const item of itemRows) {
    const items = itemsByOrder.get(item.order_id) || []
    items.push(item)
    itemsByOrder.set(item.order_id, items)
  }
  const restaurants = restaurantId ? [] : await dbAll(env, `
    SELECT r.id, r.name, r.slug, r.phone, r.address, r.is_active,
      r.subscription_status, r.subscription_expires_at, u.email AS owner_email, u.full_name AS owner_name,
      p.name AS plan_name, p.monthly_price, COUNT(o.id) AS order_count,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN o.payment_status = 'unpaid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS unpaid_amount
    FROM restaurants r JOIN users u ON u.id = r.owner_user_id
    LEFT JOIN plans p ON p.id = r.plan_id
    LEFT JOIN orders o ON o.restaurant_id = r.id AND o.created_at >= ? AND o.created_at < ?
    GROUP BY r.id ORDER BY paid_revenue DESC, r.name
  `, range.startAt, range.endBefore)
  return {
    range: { startDate: range.startDate, endDate: range.endDate },
    summary: {
      ...summary, cancelled_orders: summary.cancelled_orders || 0, completed_orders: summary.completed_orders || 0,
      customer_orders: summary.customer_orders || 0, pos_orders: summary.pos_orders || 0,
    },
    daily, statuses, sources, topItems, restaurants,
    orders: orderRows.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] })),
    pagination: { page, pageSize, totalOrders: count.count, totalPages: Math.ceil(count.count / pageSize) },
  }
}

async function getOrderList(env, restaurantId, branchId = null) {
  const query = branchId
    ? `SELECT o.*,b.name AS branch_name,t.table_number AS table_number FROM orders o
      LEFT JOIN restaurant_branches b ON b.id=o.branch_id LEFT JOIN dining_tables t ON t.id=o.table_id
      WHERE o.restaurant_id=? AND o.branch_id=? ORDER BY o.created_at DESC LIMIT 300`
    : `SELECT o.*,b.name AS branch_name,t.table_number AS table_number FROM orders o
      LEFT JOIN restaurant_branches b ON b.id=o.branch_id LEFT JOIN dining_tables t ON t.id=o.table_id
      WHERE o.restaurant_id=? ORDER BY o.created_at DESC LIMIT 300`
  const orders = await dbAll(env, query, ...(branchId ? [restaurantId, branchId] : [restaurantId]))
  if (!orders.length) return []
  const itemRows = await dbAll(env, `SELECT * FROM order_items WHERE order_id IN (${orders.map(() => '?').join(',')})`, ...orders.map((order) => order.id))
  const itemsByOrder = new Map()
  for (const item of itemRows) {
    const items = itemsByOrder.get(item.order_id) || []
    items.push(item)
    itemsByOrder.set(item.order_id, items)
  }
  const ordersWithSeats = await addOrderSeats(env, orders)
  return ordersWithSeats.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] }))
}

async function getBranchManagementData(env, restaurantId) {
  const day = dhakaDate()
  const [branches, tables, staff] = await Promise.all([
    dbAll(env, `SELECT b.*,
      (SELECT COUNT(*) FROM orders o WHERE o.branch_id=b.id AND o.order_day=?) AS orders_today,
      (SELECT COALESCE(SUM(o.total),0) FROM orders o WHERE o.branch_id=b.id AND o.order_day=?
        AND o.payment_status='paid' AND o.status!='cancelled') AS sales_today,
      (SELECT COUNT(*) FROM dining_tables t WHERE t.branch_id=b.id AND t.is_active=1) AS active_tables,
      (SELECT COUNT(*) FROM restaurant_staff s WHERE s.branch_id=b.id AND s.is_active=1) AS active_staff
      FROM restaurant_branches b WHERE b.restaurant_id=? ORDER BY b.is_primary DESC,b.name`,
    day, day, restaurantId),
    dbAll(env, `SELECT t.*,b.name AS branch_name,
      (SELECT COUNT(*) FROM orders o WHERE o.table_id=t.id AND o.status NOT IN ('completed','cancelled')) AS active_orders
      FROM dining_tables t JOIN restaurant_branches b ON b.id=t.branch_id
      WHERE t.restaurant_id=? ORDER BY b.is_primary DESC,b.name,t.table_number`, restaurantId),
    dbAll(env, `SELECT s.id,s.branch_id,s.full_name,s.email,s.phone,s.role,s.is_active,s.created_at,b.name AS branch_name
      FROM restaurant_staff s JOIN restaurant_branches b ON b.id=s.branch_id
      WHERE s.restaurant_id=? ORDER BY s.created_at DESC`, restaurantId),
  ])
  const restaurant = await getRestaurant(env, restaurantId)
  const tablesWithSeats = await addTableSeatAvailability(env, restaurantId, tables)
  return {
    branches,
    tables: tablesWithSeats,
    staff,
    quotas: {
      maxBranches: restaurant.plan_max_branches || 0,
      maxStaff: restaurant.plan_max_staff || 0,
      activeBranches: branches.filter((branch) => branch.is_active).length,
      activeStaff: staff.filter((member) => member.is_active).length,
    },
  }
}

async function findGlobalCustomer(env, session) {
  return session.globalCustomerId
    ? dbFirst(env, 'SELECT id,full_name,email,phone,created_at FROM global_customers WHERE id=?', session.globalCustomerId)
    : null
}

async function currentStoreCustomer(env, session, restaurant) {
  const globalCustomer = await findGlobalCustomer(env, session)
  return globalCustomer ? globalStoreProfile(env, restaurant, globalCustomer) : null
}

async function globalStoreProfile(env, restaurant, globalCustomer) {
  if (!globalCustomer) return null
  let customer = await dbFirst(env, `SELECT id,restaurant_id,global_customer_id,full_name,phone
    FROM customers WHERE restaurant_id=? AND global_customer_id=?`, restaurant.id, globalCustomer.id)
  if (!customer) {
    await dbRun(env, `INSERT OR IGNORE INTO customers
      (id,restaurant_id,global_customer_id,full_name,phone,pin_hash,created_at) VALUES (?,?,?,?,?,?,?)`,
    crypto.randomUUID(), restaurant.id, globalCustomer.id, globalCustomer.full_name, globalCustomer.phone,
    '', globalCustomer.created_at)
    customer = await dbFirst(env, `SELECT id,restaurant_id,global_customer_id,full_name,phone
      FROM customers WHERE restaurant_id=? AND global_customer_id=?`, restaurant.id, globalCustomer.id)
    if (!customer) throw new Error('Unable to create the customer profile for this store.')
  }
  const blocked = await dbFirst(env, 'SELECT 1 AS blocked FROM customer_blocks WHERE restaurant_id=? AND customer_id=?',
    restaurant.id, customer.id)
  if (blocked) fail(403, 'This customer cannot place online orders at this store. Contact the restaurant.')
  return customer
}

async function authorizeStaff(env, session) {
  if (!session.staffId || !session.staffGoogleEmail) fail(401, 'Please sign in with your staff account.')
  const staff = await dbFirst(env, `SELECT s.id,s.restaurant_id,s.branch_id,s.full_name,s.email,s.phone,s.role,
    r.slug AS store_slug,b.name AS branch_name
    FROM restaurant_staff s JOIN restaurants r ON r.id=s.restaurant_id
    JOIN restaurant_branches b ON b.id=s.branch_id
    WHERE s.id=? AND s.is_active=1 AND b.is_active=1`, session.staffId)
  if (!staff || staff.email.toLowerCase() !== session.staffGoogleEmail.toLowerCase()) {
    fail(401, 'Your staff access is no longer active. Please contact the restaurant owner.')
  }
  return staff
}

async function authorize(request, env, session, role) {
  if (!session.userId) fail(401, 'Please sign in to continue.')
  const user = await dbFirst(env, 'SELECT id, email, full_name, role, restaurant_id, session_version FROM users WHERE id = ?', session.userId)
  if (!user) fail(401, 'Your account is no longer available. Please sign in again.')
  if (session.sessionVersion !== user.session_version) fail(401, 'Your session has expired. Please sign in again.')
  if (role === 'owner' && (user.role !== 'owner' || !user.restaurant_id)) fail(403, 'Restaurant owner access is required.')
  if (role === 'platform_admin' && user.role !== 'platform_admin') fail(403, 'Platform administrator access is required.')
  return user
}

async function notificationIdentity(env, session) {
  if (session.staffId) {
    try {
      const staff = await authorizeStaff(env, session)
      return { type: 'staff', id: staff.id, restaurantId: staff.restaurant_id }
    } catch (error) {
      if (error instanceof HttpError && error.status === 401) return null
      throw error
    }
  }
  if (session.userId) {
    const user = await dbFirst(env, 'SELECT id,role,restaurant_id,session_version FROM users WHERE id=?', session.userId)
    if (user && session.sessionVersion === user.session_version) {
      return { type: 'user', id: user.id, restaurantId: user.restaurant_id }
    }
  }
  if (session.globalCustomerId) {
    const customer = await findGlobalCustomer(env, session)
    if (customer) return { type: 'customer', id: customer.id, restaurantId: null }
  }
  return null
}

function workerPushConfig(env) {
  return {
    publicKey: env.VAPID_PUBLIC_KEY || '',
    privateKey: env.VAPID_PRIVATE_KEY || '',
    subject: env.VAPID_SUBJECT || 'mailto:notifications@foodwell.website',
  }
}

async function dispatchWorkerPush(env, recipient, notification) {
  const config = workerPushConfig(env)
  if (!config.publicKey || !config.privateKey) return
  const subscriptions = await dbAll(env, `SELECT endpoint,subscription_json FROM push_subscriptions
    WHERE recipient_type=? AND recipient_id=?`, recipient.type, recipient.id)
  await Promise.all(subscriptions.map(async (row) => {
    try {
      const response = await sendWebPush(JSON.parse(row.subscription_json), {
        title: notification.title,
        body: notification.body,
        data: { url: notification.href, notificationId: notification.id },
        tag: notification.id,
      }, config)
      if (response.status === 404 || response.status === 410) {
        await dbRun(env, 'DELETE FROM push_subscriptions WHERE endpoint=?', row.endpoint)
      } else if (!response.ok) {
        console.error(`Web push delivery failed (${response.status}) for notification ${notification.id}.`)
      }
    } catch (error) {
      console.error(`Web push delivery failed for notification ${notification.id}:`, error)
    }
  }))
}

async function createWorkerNotification(env, recipient, notification, ctx) {
  if (!recipient?.id) return
  const entry = {
    id: crypto.randomUUID(),
    type: notification.type,
    title: notification.title,
    body: notification.body || '',
    href: notification.href || '/',
    restaurantId: notification.restaurantId || recipient.restaurantId || null,
    createdAt: new Date().toISOString(),
  }
  await dbRun(env, `INSERT INTO app_notifications
    (id,recipient_type,recipient_id,restaurant_id,type,title,body,href,created_at)
    VALUES (?,?,?,?,?,?,?,?,?)`,
  entry.id, recipient.type, recipient.id, entry.restaurantId, entry.type,
  entry.title, entry.body, entry.href, entry.createdAt)
  const delivery = dispatchWorkerPush(env, recipient, entry)
  if (ctx.executionCtx?.waitUntil) ctx.executionCtx.waitUntil(delivery)
  else delivery.catch((error) => console.error(`Unable to dispatch notification ${entry.id}:`, error))
}

async function notifyWorkerRestaurant(env, restaurantId, branchId, notification, ctx, excludedRecipient = null) {
  const owner = await dbFirst(env, 'SELECT owner_user_id FROM restaurants WHERE id=?', restaurantId)
  if (owner && !(excludedRecipient?.type === 'user' && excludedRecipient.id === owner.owner_user_id)) {
    await createWorkerNotification(env, { type: 'user', id: owner.owner_user_id, restaurantId }, notification, ctx)
  }
  const staff = await dbAll(env, `SELECT id FROM restaurant_staff
    WHERE restaurant_id=? AND is_active=1 AND (? IS NULL OR branch_id=?)`, restaurantId, branchId || null, branchId || null)
  await Promise.all(staff.filter((member) => !(excludedRecipient?.type === 'staff' && excludedRecipient.id === member.id)).map((member) =>
    createWorkerNotification(env, { type: 'staff', id: member.id, restaurantId }, notification, ctx)))
}

async function notifyWorkerAdmins(env, notification, ctx) {
  const admins = await dbAll(env, "SELECT id FROM users WHERE role='platform_admin'")
  await Promise.all(admins.map((admin) => createWorkerNotification(env, { type: 'user', id: admin.id }, notification, ctx)))
}

function assertCsrf(request, session) {
  if (!session.csrfToken || request.headers.get('x-csrf-token') !== session.csrfToken) {
    fail(403, 'Your session expired. Refresh the page and try again.')
  }
}

function googleOAuthConfig(request, env) {
  const requestOrigin = new URL(request.url).origin
  let callback
  let appOrigin
  try {
    callback = new URL(env.GOOGLE_REDIRECT_URI || `${requestOrigin}/api/auth/google/callback`)
    if (callback.pathname !== '/api/auth/google/callback' || callback.search || callback.hash || callback.username || callback.password
      || (callback.protocol !== 'https:' && !(callback.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(callback.hostname)))) {
      return { enabled: false }
    }
    appOrigin = new URL(env.GOOGLE_APP_ORIGIN || requestOrigin)
    if (appOrigin.pathname !== '/' || appOrigin.search || appOrigin.hash || appOrigin.username || appOrigin.password
      || (appOrigin.protocol !== 'https:' && !(appOrigin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(appOrigin.hostname)))) {
      return { enabled: false }
    }
  } catch {
    return { enabled: false }
  }
  return {
    enabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    clientId: env.GOOGLE_CLIENT_ID || '',
    clientSecret: env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: callback.href,
    appOrigin: appOrigin.origin,
  }
}

function safeCustomerReturnTo(value, origin) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return ''
  try {
    const destination = new URL(value, origin)
    const hashDestination = destination.hash.startsWith('#/')
      ? new URL(destination.hash.slice(1), origin)
      : null
    const storeRoute = destination.pathname.startsWith('/store/')
      || (destination.pathname === '/' && hashDestination?.origin === origin && hashDestination.pathname.startsWith('/store/'))
    if (destination.origin !== origin || !storeRoute) return ''
    return `${destination.pathname}${destination.search}${destination.hash}`
  } catch {
    return ''
  }
}

function googleAuthRedirect(request, env, flow, error, returnTo = '') {
  const config = googleOAuthConfig(request, env)
  const route = flow === 'signup' ? '/signup' : flow === 'customer' ? '/customer/profile' : flow === 'staff' ? '/staff' : '/login'
  const origin = config.appOrigin || new URL(request.url).origin
  const destination = new URL(flow === 'customer' ? safeCustomerReturnTo(returnTo, origin) || route : route, origin)
  destination.searchParams.set('oauthError', error)
  return Response.redirect(destination.href, 302)
}

function googleProfileFromUserInfo(profile) {
  if (!profile || profile.email_verified !== true) fail(401, 'Google requires a verified email address.')
  const subject = cleanText(profile.sub, 'Google account', 255, { required: true })
  const email = cleanText(profile.email, 'Email', 254, { required: true }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(401, 'Google returned an invalid email address.')
  const name = cleanText(typeof profile.name === 'string' ? profile.name : email, 'Full name', 100, { required: true })
  return { subject, email, name }
}

async function fetchGoogleProfile(code, config) {
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
    }),
  })
  if (!tokenResponse.ok) fail(502, 'Google sign-in could not be verified.')
  const token = await tokenResponse.json()
  if (typeof token.access_token !== 'string' || !token.access_token) fail(502, 'Google sign-in could not be verified.')
  const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { authorization: `Bearer ${token.access_token}` },
  })
  if (!profileResponse.ok) fail(502, 'Google sign-in could not be verified.')
  return googleProfileFromUserInfo(await profileResponse.json())
}

async function findOrLinkGoogleUser(env, profile) {
  const existingIdentity = await dbFirst(env, `SELECT u.id,u.email,u.full_name,u.role,u.restaurant_id,u.session_version
    FROM oauth_identities i JOIN users u ON u.id=i.user_id
    WHERE i.provider='google' AND i.provider_user_id=?`, profile.subject)
  if (existingIdentity) {
    if (existingIdentity.role !== 'owner' || !existingIdentity.restaurant_id) return { error: 'admin' }
    return { user: existingIdentity }
  }

  const user = await dbFirst(env, `SELECT id,email,full_name,role,restaurant_id,session_version
    FROM users WHERE email=? COLLATE NOCASE`, profile.email)
  if (!user) return { user: null }
  if (user.role !== 'owner' || !user.restaurant_id) return { error: 'admin' }
  const linkedIdentity = await dbFirst(env, `SELECT provider_user_id FROM oauth_identities
    WHERE provider='google' AND user_id=?`, user.id)
  if (linkedIdentity && linkedIdentity.provider_user_id !== profile.subject) return { error: 'already_linked' }
  if (!linkedIdentity) {
    try {
      await dbRun(env, `INSERT INTO oauth_identities (provider,provider_user_id,user_id,created_at)
        VALUES ('google',?,?,?)`, profile.subject, user.id, new Date().toISOString())
    } catch (error) {
      if (!String(error.message).includes('UNIQUE')) throw error
      const racedIdentity = await dbFirst(env, `SELECT user_id FROM oauth_identities
        WHERE provider='google' AND provider_user_id=?`, profile.subject)
      if (racedIdentity?.user_id !== user.id) return { error: 'already_linked' }
    }
  }
  return { user }
}

async function findOrLinkGoogleStaff(env, profile) {
  const existingIdentity = await dbFirst(env, `SELECT s.id,s.restaurant_id,s.branch_id,s.full_name,s.email,s.phone,s.role,s.is_active
    FROM staff_oauth_identities i JOIN restaurant_staff s ON s.id=i.staff_id
    WHERE i.provider='google' AND i.provider_user_id=?`, profile.subject)
  if (existingIdentity) {
    if (!existingIdentity.is_active) return { error: 'staff_inactive' }
    return existingIdentity.email.toLowerCase() === profile.email.toLowerCase()
      ? { staff: existingIdentity }
      : { error: 'staff_not_configured' }
  }

  const staff = await dbFirst(env, `SELECT id,restaurant_id,branch_id,full_name,email,phone,role,is_active
    FROM restaurant_staff WHERE email=? COLLATE NOCASE`, profile.email)
  if (!staff) return { error: 'staff_not_configured' }
  if (!staff.is_active) return { error: 'staff_inactive' }
  try {
    await dbRun(env, `INSERT INTO staff_oauth_identities (provider,provider_user_id,staff_id,created_at)
      VALUES ('google',?,?,?)`, profile.subject, staff.id, new Date().toISOString())
  } catch (error) {
    if (!String(error.message).includes('UNIQUE')) throw error
    const linked = await dbFirst(env, `SELECT staff_id FROM staff_oauth_identities
      WHERE provider='google' AND provider_user_id=?`, profile.subject)
    if (linked?.staff_id !== staff.id) return { error: 'staff_identity_conflict' }
  }
  return { staff }
}

async function findGoogleCustomer(env, subject) {
  return dbFirst(env, `SELECT c.id,c.full_name,c.email,c.phone
    FROM customer_oauth_identities i JOIN global_customers c ON c.id=i.customer_id
    WHERE i.provider='google' AND i.provider_user_id=?`, subject)
}

async function validateOrderItems(env, restaurantId, requestedItems) {
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 50) {
    fail(400, 'Add between 1 and 50 menu items to the order.')
  }
  const quantities = new Map()
  for (const item of requestedItems) {
    const id = typeof item.id === 'string' ? item.id : ''
    const quantity = Number(item.quantity)
    if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) fail(400, 'Each order item needs a valid menu item and quantity.')
    const total = (quantities.get(id) || 0) + quantity
    if (total > 99) fail(400, 'The quantity for an item cannot exceed 99.')
    quantities.set(id, total)
  }
  const items = []
  for (const [id, quantity] of quantities) {
    const item = await dbFirst(env, `SELECT id, name, price, stock_quantity FROM menu_items
      WHERE restaurant_id = ? AND id = ? AND is_available = 1`, restaurantId, id)
    if (!item) fail(400, 'A selected item is unavailable. Refresh the menu and try again.')
    if (item.stock_quantity !== null && quantity > item.stock_quantity) {
      fail(409, `${item.name} has only ${item.stock_quantity} left in stock.`)
    }
    items.push({ ...item, quantity })
  }
  return items
}

function validateSeatNumbers(input, table, restaurant) {
  if (!table) return []
  if (!Array.isArray(input.seatNumbers) || input.seatNumbers.length === 0 || input.seatNumbers.length > 100) {
    fail(400, 'Choose at least one seat for this table order.')
  }
  const seats = input.seatNumbers.map(Number)
  if (seats.some((seat) => !Number.isInteger(seat) || seat < 1 || seat > Number(table.capacity))
    || new Set(seats).size !== seats.length) {
    fail(400, 'Choose valid, unique seats within this table’s capacity.')
  }
  const limit = Math.min(100, Math.max(1, Number(restaurant.max_seats_per_order) || 1))
  if (seats.length > limit) fail(400, `This restaurant allows up to ${limit} seat${limit === 1 ? '' : 's'} per order.`)
  return seats.sort((left, right) => left - right)
}

async function addTableSeatAvailability(env, restaurantId, tables) {
  if (!tables.length) return tables
  const [reservedRows, legacyRows] = await Promise.all([
    dbAll(env, `SELECT s.table_id,s.seat_number FROM order_seats s
      JOIN dining_tables t ON t.id=s.table_id
      WHERE t.restaurant_id=? AND s.is_reserved=1`, restaurantId),
    dbAll(env, `SELECT DISTINCT o.table_id FROM orders o
      WHERE o.restaurant_id=? AND o.fulfillment_type='dine_in'
        AND o.status NOT IN ('completed','cancelled') AND o.table_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM order_seats s WHERE s.order_id=o.id)`, restaurantId),
  ])
  const reservedByTable = new Map()
  for (const row of reservedRows) {
    const seats = reservedByTable.get(row.table_id) || []
    seats.push(row.seat_number)
    reservedByTable.set(row.table_id, seats)
  }
  const legacyTables = new Set(legacyRows.map((row) => row.table_id))
  return tables.map((table) => ({
    ...table,
    reserved_seats: legacyTables.has(table.id)
      ? Array.from({ length: Number(table.capacity) }, (_, index) => index + 1)
      : reservedByTable.get(table.id) || [],
  }))
}

async function addOrderSeats(env, orders) {
  if (!orders.length) return orders
  const rows = await dbAll(env, `SELECT order_id,seat_number FROM order_seats
    WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY seat_number`, ...orders.map((order) => order.id))
  const seatsByOrder = new Map()
  for (const row of rows) {
    const seats = seatsByOrder.get(row.order_id) || []
    seats.push(row.seat_number)
    seatsByOrder.set(row.order_id, seats)
  }
  return orders.map((order) => ({ ...order, seat_numbers: seatsByOrder.get(order.id) || [] }))
}

async function createOrder(env, restaurant, input, source, customerId = null, orderOptions = {}) {
  const name = cleanText(input.customerName || (source === 'pos' ? 'Walk-in customer' : ''), 'Customer name', 100, { required: true })
  const phone = source === 'store' ? normalizePhone(input.customerPhone) : cleanText(input.customerPhone || '', 'Phone number', 40)
  const scheduledAtRaw = source === 'store' ? cleanText(input.scheduledAt || '', 'Scheduled order time', 40) : ''
  let scheduledAt = ''
  if (scheduledAtRaw) {
    if (Number(restaurant.scheduled_orders_enabled) !== 1) fail(400, 'This store is not accepting scheduled orders.')
    const scheduledDate = new Date(scheduledAtRaw)
    if (Number.isNaN(scheduledDate.getTime())) fail(400, 'Choose a valid scheduled order time.')
    const earliest = Date.now() + 30 * 60 * 1000
    const latest = Date.now() + 30 * 24 * 60 * 60 * 1000
    if (scheduledDate.getTime() < earliest || scheduledDate.getTime() > latest) {
      fail(400, 'Scheduled orders must be between 30 minutes and 30 days from now.')
    }
    scheduledAt = scheduledDate.toISOString()
  }
  const fulfillment = input.fulfillmentType
  const validFulfillment = source === 'store'
    ? (restaurant.fulfillment_mode === 'pickup_only' ? ['pickup', 'dine_in'].includes(fulfillment) : ['delivery', 'pickup', 'dine_in'].includes(fulfillment))
    : ['delivery', 'pickup', 'dine_in'].includes(fulfillment)
  if (!validFulfillment) fail(400, 'Choose a valid order type.')
  const address = cleanText(input.deliveryAddress || '', 'Delivery address', 500, { required: source === 'store' && fulfillment === 'delivery' })
  const notes = cleanText(input.notes || '', 'Order note', 500)
  const requestedBranchId = cleanText(input.branchId || '', 'Branch', 80)
  const requestedTableId = fulfillment === 'dine_in'
    ? cleanText(input.tableId || '', 'Dining table', 80)
    : ''
  const requestedTable = requestedTableId
    ? await dbFirst(env, `SELECT t.id,t.branch_id,t.capacity FROM dining_tables t JOIN restaurant_branches b ON b.id=t.branch_id
      WHERE t.id=? AND t.restaurant_id=? AND t.is_active=1 AND b.is_active=1`, requestedTableId, restaurant.id)
    : null
  const branchId = source === 'store' && fulfillment === 'dine_in' && requestedTable
    ? requestedTable.branch_id
    : requestedBranchId
  const branch = branchId
    ? await dbFirst(env, 'SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1', branchId, restaurant.id)
    : await dbFirst(env, 'SELECT id FROM restaurant_branches WHERE restaurant_id=? AND is_primary=1 AND is_active=1', restaurant.id)
  if (!branch) fail(400, 'Choose an active restaurant branch.')
  const table = requestedTable?.branch_id === branch.id ? requestedTable : null
  if (requestedTableId && !table) fail(400, 'Choose an active table at the selected branch.')
  if (fulfillment === 'dine_in' && !table) fail(400, 'Choose a dining table for dine-in orders.')
  const seatNumbers = fulfillment === 'dine_in' ? validateSeatNumbers(input, table, restaurant) : []
  if (seatNumbers.length && await dbFirst(env, `SELECT 1 AS legacy_order FROM orders o
    WHERE o.table_id=? AND o.fulfillment_type='dine_in' AND o.status NOT IN ('completed','cancelled')
      AND NOT EXISTS (SELECT 1 FROM order_seats s WHERE s.order_id=o.id) LIMIT 1`, table.id)) {
    fail(409, 'This table has an ongoing order without a seat assignment. Please choose another table or try again after it is completed.')
  }
  const items = await validateOrderItems(env, restaurant.id, input.items)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tax = Math.round(subtotal * restaurant.tax_rate / 100)
  const total = subtotal + tax
  const orderId = crypto.randomUUID()
  const preparationTimeMinutes = Number(restaurant.preparation_time_minutes) || 20
  const scheduledPrepaymentRequired = Boolean(scheduledAt && restaurant.scheduled_prepayment_required)
  const requiresStorePrepayment = source === 'store' && (restaurant.prepayment_required || scheduledPrepaymentRequired)
  const storePaymentMethod = requiresStorePrepayment
    ? await dbFirst(env, `SELECT p.id,p.name,a.receive_number FROM restaurant_payment_accounts a
      JOIN mfs_providers p ON p.id=a.provider_id
      WHERE a.restaurant_id=? AND a.provider_id=? AND a.is_active=1 AND p.is_active=1`,
    restaurant.id, cleanText(input.paymentMethodId, 'Payment method', 80, { required: true }))
    : null
  if (requiresStorePrepayment && !storePaymentMethod) fail(400, 'Choose an active store payment method.')
  const paymentMethod = source === 'pos' ? cleanText(input.paymentMethod || '', 'Payment method', 30, { required: orderOptions.requirePaymentMethod ?? true })
    : storePaymentMethod?.name || ''
  const paymentReference = requiresStorePrepayment
    ? cleanText(input.paymentReference, 'Payment transaction reference', 100, { required: true }) : ''
  const paymentSenderNumber = requiresStorePrepayment
    ? normalizePhone(input.paymentSenderNumber) : ''
  const paymentReceiverNumber = storePaymentMethod?.receive_number || ''
  const proofPath = requiresStorePrepayment ? input.paymentProofPath || '' : ''
  const requiresPrepayment = requiresStorePrepayment ? 1 : 0
  const day = dhakaDate()
  const usageDay = day
  const dailyOrderLimit = Number(restaurant.plan_daily_order_limit) || 0
  const createdAt = new Date().toISOString()
  const reserveDailyOrder = env.DB.prepare(`INSERT INTO restaurant_daily_order_usage
    (restaurant_id,usage_day,order_count,reservation_id) VALUES (?,?,1,?)
    ON CONFLICT (restaurant_id,usage_day) DO UPDATE SET
      order_count=restaurant_daily_order_usage.order_count+1,reservation_id=excluded.reservation_id
    WHERE ?=0 OR restaurant_daily_order_usage.order_count<?`)
    .bind(restaurant.id, usageDay, orderId, dailyOrderLimit, dailyOrderLimit)
  const orderNumberSequence = env.DB.prepare(`
    INSERT INTO order_number_sequences (restaurant_id, next_number)
      SELECT ?, COALESCE(MAX(order_number), 1000) + 1 FROM orders WHERE restaurant_id = ?
    ON CONFLICT (restaurant_id) DO UPDATE SET next_number = order_number_sequences.next_number + 1
  `).bind(restaurant.id, restaurant.id)
  const dailySequence = env.DB.prepare(`
    INSERT INTO order_daily_sequences (restaurant_id, order_day, last_serial)
      SELECT ?, ?, COALESCE(MAX(daily_serial), -1) + 1 FROM orders WHERE restaurant_id = ? AND order_day = ?
    ON CONFLICT (restaurant_id, order_day) DO UPDATE SET last_serial = order_daily_sequences.last_serial + 1
  `).bind(restaurant.id, day, restaurant.id, day)
  const stockGuards = items.map(() => `AND NOT EXISTS (
    SELECT 1 FROM menu_items WHERE restaurant_id=? AND id=? AND stock_quantity IS NOT NULL AND stock_quantity < ?
  )`).join('\n')
  const orderInsert = env.DB.prepare(`
    INSERT INTO orders (id, restaurant_id, order_number, source, customer_name, customer_phone, customer_id,branch_id,table_id,
      delivery_address, fulfillment_type, notes, status, payment_status, payment_method, payment_reference,
      preparation_time_minutes, estimated_ready_at, payment_proof_path, payment_sender_number,
      payment_receiver_number, requires_prepayment, scheduled_at, order_day, daily_serial, subtotal, tax, total, created_at)
    SELECT ?, ?, nums.next_number,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
    ?, ?, seq.last_serial, ?, ?, ?, ?
    FROM order_number_sequences nums JOIN order_daily_sequences seq ON seq.restaurant_id = nums.restaurant_id
      AND seq.order_day = ? WHERE nums.restaurant_id = ?
      AND EXISTS (SELECT 1 FROM restaurant_daily_order_usage usage
        WHERE usage.restaurant_id=? AND usage.usage_day=? AND usage.reservation_id=?)
      ${stockGuards}
  `).bind(
    orderId, restaurant.id, source, name, phone, customerId, branch.id, table?.id || null, address, fulfillment, notes,
    'pending', orderOptions.paymentStatus || (source === 'pos' ? 'paid' : 'unpaid'),
    paymentMethod, paymentReference, preparationTimeMinutes, '', proofPath, paymentSenderNumber, paymentReceiverNumber,
    requiresPrepayment, scheduledAt,
    day, subtotal, tax, total, createdAt,     day, restaurant.id, restaurant.id, usageDay, orderId,
    ...items.flatMap((item) => [restaurant.id, item.id, item.quantity]),
  )
  const decrementStock = items.map((item) => env.DB.prepare(`UPDATE menu_items SET stock_quantity=stock_quantity-?
    WHERE id=? AND restaurant_id=? AND stock_quantity IS NOT NULL AND EXISTS (SELECT 1 FROM orders WHERE id=?)`)
    .bind(item.quantity, item.id, restaurant.id, orderId))
  const insertItems = items.map((item) => env.DB.prepare(`
    INSERT INTO order_items (id, order_id, menu_item_id, item_name, unit_price, quantity, stock_deducted)
    SELECT ?, ?, ?, ?, ?, ?, CASE WHEN EXISTS (
      SELECT 1 FROM menu_items WHERE id=? AND stock_quantity IS NOT NULL
    ) THEN 1 ELSE 0 END WHERE EXISTS (SELECT 1 FROM orders WHERE id=?)
  `).bind(crypto.randomUUID(), orderId, item.id, item.name, item.price, item.quantity, item.id, orderId))
  const insertSeats = seatNumbers.map((seatNumber) => env.DB.prepare(`INSERT INTO order_seats
    (order_id,table_id,seat_number,is_reserved,created_at)
    SELECT ?,?,?,1,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=?)`)
    .bind(orderId, table.id, seatNumber, createdAt, orderId))
  const statements = [reserveDailyOrder, orderNumberSequence, dailySequence, orderInsert, ...decrementStock, ...insertItems, ...insertSeats]
  if (requiresPrepayment) {
    statements.push(env.DB.prepare(`INSERT INTO store_order_payment_transactions
      (restaurant_id,transaction_id,order_id,created_at)
      SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=?)`)
      .bind(restaurant.id, paymentReference, orderId, createdAt, orderId))
  }
  try {
    const results = await env.DB.batch(statements)
    if (!results[3]?.meta?.changes) {
      for (const item of items) {
        const latest = await dbFirst(env, `SELECT stock_quantity FROM menu_items
          WHERE restaurant_id=? AND id=? AND is_available=1`, restaurant.id, item.id)
        if (latest && latest.stock_quantity !== null && latest.stock_quantity < item.quantity) {
          if (results[0]?.meta?.changes) {
            await dbRun(env, `UPDATE restaurant_daily_order_usage SET order_count=MAX(0,order_count-1)
              WHERE restaurant_id=? AND usage_day=?`, restaurant.id, usageDay)
          }
          fail(409, `${item.name} has only ${latest.stock_quantity} left in stock.`)
        }
      }
      fail(409, 'This restaurant has reached its daily order limit. Please contact the restaurant or try again tomorrow.')
    }
  } catch (error) {
    if (requiresPrepayment && String(error.message).includes('store_order_payment_transactions')) {
      fail(409, 'This payment transaction ID has already been used for an order at this store.')
    }
    if (String(error.message).includes('order_seats.table_id')
      || String(error.message).includes('idx_order_seats_active_table_seat')) {
      fail(409, 'One or more selected seats have just been booked. Refresh the table and choose available seats.')
    }
    throw error
  }
  const order = await dbFirst(env, 'SELECT * FROM orders WHERE id = ?', orderId)
  return {
    ...order,
    seat_numbers: seatNumbers,
    items: items.map((item) => ({ item_name: item.name, unit_price: item.price, quantity: item.quantity })),
  }
}

async function readCustomerOrders(env, restaurant, customer) {
  const orders = await dbAll(env, `
    SELECT o.id, o.order_number, o.daily_serial, o.order_day, o.status, o.payment_status,
      o.payment_reference, o.fulfillment_type, o.preparation_time_minutes, o.estimated_ready_at,
      o.total, o.created_at, t.table_number,
      EXISTS (SELECT 1 FROM store_reviews sr WHERE sr.order_id=o.id AND sr.customer_id=o.customer_id) AS has_review,
      (SELECT COUNT(*) FROM orders prior WHERE prior.restaurant_id = o.restaurant_id
        AND prior.order_day = o.order_day AND prior.daily_serial < o.daily_serial
        AND prior.status NOT IN ('completed', 'cancelled')) AS active_orders_ahead
    FROM orders o LEFT JOIN dining_tables t ON t.id=o.table_id
    WHERE o.restaurant_id = ? AND o.customer_id = ?
    ORDER BY o.created_at DESC LIMIT 100
  `, restaurant.id, customer.id)
  if (!orders.length) return []
  const itemRows = await dbAll(env, `SELECT order_id, menu_item_id, item_name AS name, quantity FROM order_items
    WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY item_name`, ...orders.map((order) => order.id))
  const itemsByOrder = new Map()
  for (const item of itemRows) {
    const items = itemsByOrder.get(item.order_id) || []
    items.push({ id: item.menu_item_id, name: item.name, quantity: item.quantity })
    itemsByOrder.set(item.order_id, items)
  }
  const ordersWithSeats = await addOrderSeats(env, orders)
  return ordersWithSeats.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] }))
}

function matchPath(path, pattern) {
  const expression = new RegExp(`^${pattern.replace(/:[^/]+/g, '([^/]+)')}/?$`)
  const names = [...pattern.matchAll(/:([^/]+)/g)].map((match) => match[1])
  const match = path.match(expression)
  if (!match) return null
  return Object.fromEntries(names.map((name, index) => [name, decodeURIComponent(match[index + 1])]))
}

async function updateSession(session, values, env) {
  const next = { ...session, ...values }
  const token = await signSession(next, env.SESSION_SECRET)
  return { session: next, token }
}

function isSubscriptionActive(restaurant) {
  return Boolean(restaurant?.is_active
    && restaurant.subscription_status === 'active'
    && (!restaurant.subscription_expires_at || restaurant.subscription_expires_at > new Date().toISOString()))
}

async function sendPrivateProof(env, proofPath) {
  const key = String(proofPath).split('/').pop()
  if (!/^[\da-f-]{36}\.(png|jpg|webp)$/i.test(key)) fail(404, 'Payment proof not found.')
  const object = await env.MEDIA.get(`payment-proofs/${key}`)
  if (!object) fail(404, 'Payment proof not found.')
  const headers = new Headers({
    'cache-control': 'private, no-store',
    'content-type': object.httpMetadata?.contentType || 'application/octet-stream',
    'x-content-type-options': 'nosniff',
  })
  return new Response(object.body, { headers })
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sendMetaEvent(env, request, { eventName, eventId, eventSourceUrl, fbp, fbc, email, phone, externalId }) {
  const token = env.META_CAPI_TOKEN
  if (!token) {
    console.error('Meta Conversions API skipped: META_CAPI_TOKEN missing')
    return
  }
  const userData = {
    client_ip_address: request.headers.get('cf-connecting-ip') || undefined,
    client_user_agent: request.headers.get('user-agent') || undefined,
  }
  if (fbp) userData.fbp = fbp
  if (fbc) userData.fbc = fbc
  if (email) userData.em = [await sha256Hex(email.trim().toLowerCase())]
  if (phone) {
    const digits = phone.replace(/\D/g, '')
    if (digits) userData.ph = [await sha256Hex(digits.startsWith('0') ? `880${digits.slice(1)}` : digits)]
  }
  if (externalId) userData.external_id = [await sha256Hex(externalId)]
  try {
    const response = await fetch(`https://graph.facebook.com/v21.0/4685940798311535/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        data: [{
          event_name: eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: eventId || crypto.randomUUID(),
          event_source_url: eventSourceUrl || 'https://foodwell.website/',
          action_source: 'website',
          user_data: userData,
        }],
      }),
    })
    const responseText = await response.text()
    if (!response.ok) console.error('Meta Conversions API event failed:', response.status, responseText)
    else console.log('Meta Conversions API event sent:', eventName, response.status, responseText.slice(0, 300))
  } catch (error) {
    console.error('Meta Conversions API event error:', error)
  }
}

async function handleApi(request, env, ctx) {
  const url = new URL(request.url)
  const method = request.method.toUpperCase()
  const path = url.pathname
  const route = (pattern) => matchPath(path, pattern)
  const authLimited = (method === 'POST' && (
    ['/api/auth/admin/bootstrap', '/api/auth/signup', '/api/auth/login', '/api/staff/login', '/api/customer/register', '/api/customer/login', '/api/customer/google/complete'].includes(path)
  )) || (method === 'GET' && ['/api/auth/google/start', '/api/auth/google/callback'].includes(path))
  if (authLimited) {
    await enforceRateLimit(request, env, 'account', 30, 15 * 60 * 1000, 'Too many account requests. Try again in a few minutes.')
  }
  if (method === 'POST' && /^\/api\/store\/[^/]+\/presence$/.test(path)) {
    await enforceRateLimit(request, env, 'presence', 300, 60 * 1000, 'Live visitor updates are temporarily limited. Try again shortly.')
  }
  if (method === 'GET' && /^\/api\/store\/[^/]+\/seats$/.test(path)) {
    await enforceRateLimit(request, env, 'seatAvailability', 300, 60 * 1000, 'Seat availability is being requested too often. Try again shortly.')
  }
  const body = ['GET', 'HEAD'].includes(method) ? {} : await readBody(request)
  const input = Object.fromEntries(Object.entries(body).map(([key, value]) => [
    key,
    value instanceof File || (value && typeof value === 'object') ? value : String(value),
  ]))
  const setSession = async (values) => {
    const updated = await updateSession(ctx.session, values, env)
    ctx.session = updated.session
    ctx.cookieToken = updated.token
    ctx.sessionChanged = true
  }
  const ensureOwner = () => authorize(request, env, ctx.session, 'owner')
  const ensureAdmin = () => authorize(request, env, ctx.session, 'platform_admin')

  if (path === '/api/health' && method === 'GET') return json({ ok: true, runtime: 'cloudflare-workers' })
  if (path === '/api/meta-event' && method === 'POST') {
    await enforceRateLimit(request, env, 'metaEvent', 120, 60 * 1000, 'Too many tracking events.')
    const eventName = cleanText(input.eventName || '', 'Event name', 60)
    if (!['PageView', 'ViewContent', 'Lead'].includes(eventName)) fail(400, 'Unsupported event.')
    const eventId = cleanText(input.eventId || '', 'Event ID', 100)
    let eventSourceUrl = 'https://foodwell.website/'
    try {
      const parsed = new URL(String(input.eventSourceUrl || ''))
      if (['foodwell.website', 'www.foodwell.website'].includes(parsed.hostname)) eventSourceUrl = parsed.href
    } catch {}
    ctx.executionCtx.waitUntil(sendMetaEvent(env, request, {
      eventName,
      eventId,
      eventSourceUrl,
      fbp: cleanText(input.fbp || '', 'fbp', 200),
      fbc: cleanText(input.fbc || '', 'fbc', 300),
    }))
    return json({ ok: true })
  }
  if (path === '/api/auth/google/status' && method === 'GET') {
    return json({ enabled: googleOAuthConfig(request, env).enabled })
  }
  if (path === '/api/auth/google/start' && method === 'GET') {
    const config = googleOAuthConfig(request, env)
    const flowValue = url.searchParams.get('flow')
    const flow = ['signup', 'customer', 'staff'].includes(flowValue) ? flowValue : 'login'
    const returnTo = flow === 'customer' ? safeCustomerReturnTo(url.searchParams.get('returnTo'), config.appOrigin) : ''
    if (!config.enabled) return googleAuthRedirect(request, env, flow, 'not_configured', returnTo)
    if (url.origin !== config.appOrigin) {
      const canonicalStart = new URL('/api/auth/google/start', config.appOrigin)
      canonicalStart.search = url.search
      return Response.redirect(canonicalStart.href, 302)
    }
    const state = randomHex(32)
    const billing = url.searchParams.get('billing') === 'yearly' ? 'yearly' : 'monthly'
    const planId = flow === 'signup'
      ? cleanText(url.searchParams.get('plan') || 'free', 'Subscription plan', 80)
      : ''
    await setSession({
      googleOAuth: { state, flow, planId, billing, returnTo, createdAt: Date.now() },
      googleSignupProfile: null,
      googleCustomerSignupProfile: null,
    })
    const authorizationUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    authorizationUrl.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
    }).toString()
    return Response.redirect(authorizationUrl.href, 302)
  }
  if (path === '/api/auth/google/callback' && method === 'GET') {
    const config = googleOAuthConfig(request, env)
    const pending = ctx.session.googleOAuth
    const flow = ['signup', 'customer', 'staff'].includes(pending?.flow) ? pending.flow : 'login'
    const returnTo = flow === 'customer' ? safeCustomerReturnTo(pending?.returnTo, config.appOrigin) : ''
    const state = url.searchParams.get('state') || ''
    const validState = typeof pending?.state === 'string'
      && constantTimeEqual(pending.state, state)
      && Date.now() - pending.createdAt <= 10 * 60 * 1000
    if (!validState) {
      await setSession({ googleOAuth: null, googleSignupProfile: null })
      return googleAuthRedirect(request, env, flow, 'invalid_state', returnTo)
    }
    if (url.searchParams.has('error')) {
      await setSession({ googleOAuth: null })
      return googleAuthRedirect(request, env, flow, 'cancelled', returnTo)
    }
    const code = url.searchParams.get('code')
    if (!code || !config.enabled) {
      await setSession({ googleOAuth: null })
      return googleAuthRedirect(request, env, flow, config.enabled ? 'failed' : 'not_configured', returnTo)
    }
    try {
      const profile = await fetchGoogleProfile(code, config)
      if (flow === 'customer') {
        const customer = await findGoogleCustomer(env, profile.subject)
        if (customer) {
          const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
          await setSession({
            userId: null,
            sessionVersion: 0,
            staffId: null,
            globalCustomerId: customer.id,
            googleOAuth: null,
            googleCustomerSignupProfile: null,
            csrfToken,
          })
          return Response.redirect(new URL(returnTo || '/customer/profile', config.appOrigin).href, 302)
        }
        const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
        await setSession({
          userId: null,
          sessionVersion: 0,
          staffId: null,
          globalCustomerId: null,
          googleOAuth: null,
          googleCustomerSignupProfile: profile,
          csrfToken,
        })
        const destination = new URL('/customer/profile', config.appOrigin)
        destination.searchParams.set('google', 'complete')
        if (returnTo) destination.searchParams.set('returnTo', returnTo)
        return Response.redirect(destination.href, 302)
      }
      if (flow === 'staff') {
        const result = await findOrLinkGoogleStaff(env, profile)
        if (result.error) {
          await setSession({ googleOAuth: null, googleSignupProfile: null, googleCustomerSignupProfile: null })
          return googleAuthRedirect(request, env, flow, result.error)
        }
        const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
        await setSession({
          userId: null,
          sessionVersion: 0,
          staffId: result.staff.id,
          staffGoogleEmail: result.staff.email,
          globalCustomerId: null,
          googleOAuth: null,
          googleSignupProfile: null,
          googleCustomerSignupProfile: null,
          csrfToken,
        })
        return Response.redirect(new URL('/staff', config.appOrigin).href, 302)
      }
      const result = await findOrLinkGoogleUser(env, profile)
      if (result.error) {
        await setSession({ googleOAuth: null, googleSignupProfile: null })
        return googleAuthRedirect(request, env, flow, result.error)
      }
      if (result.user) {
        const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
        await setSession({
          userId: result.user.id,
          sessionVersion: result.user.session_version,
          staffId: null,
          globalCustomerId: null,
          googleOAuth: null,
          googleSignupProfile: null,
          csrfToken,
        })
        return Response.redirect(new URL('/owner', config.appOrigin).href, 302)
      }
      if (flow !== 'signup') {
        await setSession({ googleOAuth: null, googleSignupProfile: null })
        return googleAuthRedirect(request, env, flow, 'not_registered')
      }
      const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
      await setSession({
        userId: null,
        sessionVersion: 0,
        staffId: null,
        globalCustomerId: null,
        googleOAuth: null,
        googleSignupProfile: profile,
        csrfToken,
      })
      const destination = new URL('/signup', config.appOrigin)
      destination.searchParams.set('google', 'complete')
      if (pending.planId) destination.searchParams.set('plan', pending.planId)
      destination.searchParams.set('billing', pending.billing)
      return Response.redirect(destination.href, 302)
    } catch (error) {
      await setSession({ googleOAuth: null, googleSignupProfile: null })
      if (!(error instanceof HttpError && error.status === 401)) console.error('Google OAuth callback failed:', error.message)
      const oauthError = error instanceof HttpError && error.status === 401 ? 'unverified_email' : 'failed'
      return googleAuthRedirect(request, env, flow, oauthError, returnTo)
    }
  }
  if (path === '/api/auth/google/pending' && method === 'GET') {
    const profile = ctx.session.googleSignupProfile
    if (!profile) fail(401, 'Google signup session has expired. Start again.')
    return json({ profile: { email: profile.email, name: profile.name } })
  }
  if (path === '/api/customer/google/pending' && method === 'GET') {
    const profile = ctx.session.googleCustomerSignupProfile
    if (!profile) fail(401, 'Google customer setup has expired. Start again.')
    const existing = await dbFirst(env, 'SELECT phone FROM global_customers WHERE email=? COLLATE NOCASE', profile.email)
    return json({ profile: { email: profile.email, name: profile.name, phone: existing?.phone || '' } })
  }
  if (path === '/api/public/plans' && method === 'GET') {
    return json({ plans: await dbAll(env, `SELECT id,name,description,monthly_price,max_products,daily_order_limit,max_branches,max_staff
      FROM plans WHERE is_active=1 ORDER BY monthly_price,name`) })
  }
  if (path === '/api/public/tutorials' && method === 'GET') {
    return json({ tutorials: await dbAll(env, `SELECT id,title,description,video_url,sort_order
      FROM tutorial_articles WHERE is_published=1 ORDER BY sort_order,title`) })
  }
  if (path === '/api/public/stores' && method === 'GET') {
    const division = cleanText(url.searchParams.get('division') || '', 'Division', 80)
    const district = cleanText(url.searchParams.get('district') || '', 'District', 80)
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 24, 1), 60)
    const offset = Math.max(Number(url.searchParams.get('offset')) || 0, 0)
    if (!Number.isInteger(limit) || !Number.isInteger(offset)) fail(400, 'Store page is invalid.')
    let sql = `SELECT r.id,r.name,r.slug,r.phone,r.address,r.description,r.logo_path,r.division,r.district,r.area,r.detail_location,
      r.fulfillment_mode,r.preparation_time_minutes,
      COALESCE((SELECT ROUND(AVG(service_rating),1) FROM store_reviews WHERE restaurant_id=r.id),0) AS average_rating,
      (SELECT COUNT(*) FROM store_reviews WHERE restaurant_id=r.id) AS review_count
      FROM restaurants r WHERE r.is_active=1 AND r.subscription_status='active'`
    const params = []
    if (division) { sql += ' AND LOWER(r.division)=LOWER(?)'; params.push(division) }
    if (district) { sql += ' AND LOWER(r.district)=LOWER(?)'; params.push(district) }
    sql += ' ORDER BY average_rating DESC,r.name ASC LIMIT ? OFFSET ?'
    params.push(limit, offset)
    const stores = await dbAll(env, sql, ...params)
    if (!stores.length) return json({ stores, hasMore: false })
    const ids = stores.map((store) => store.id)
    const marks = ids.map(() => '?').join(',')
    const foodRatings = await dbAll(env, `SELECT restaurant_id,product_name,ROUND(AVG(rating),1) AS average_rating,COUNT(*) AS rating_count
      FROM product_reviews WHERE restaurant_id IN (${marks})
      GROUP BY restaurant_id,product_id,product_name ORDER BY average_rating DESC,product_name`, ...ids)
    const recentReviews = await dbAll(env, `SELECT id,restaurant_id,service_rating,note,created_at FROM (
      SELECT sr.*,ROW_NUMBER() OVER (PARTITION BY restaurant_id ORDER BY created_at DESC) AS review_rank
      FROM store_reviews sr WHERE restaurant_id IN (${marks})
    ) WHERE review_rank<=3`, ...ids)
    const reviewIds = recentReviews.map((review) => review.id)
    const foodByReview = new Map()
    if (reviewIds.length) {
      const reviewMarks = reviewIds.map(() => '?').join(',')
      for (const food of await dbAll(env, `SELECT review_id,product_name,rating FROM product_reviews
        WHERE review_id IN (${reviewMarks})`, ...reviewIds)) {
        const current = foodByReview.get(food.review_id) || []
        current.push({ name: food.product_name, rating: food.rating })
        foodByReview.set(food.review_id, current)
      }
    }
    const ratingsByStore = new Map()
    for (const rating of foodRatings) {
      const current = ratingsByStore.get(rating.restaurant_id) || []
      current.push(rating)
      ratingsByStore.set(rating.restaurant_id, current)
    }
    const reviewsByStore = new Map()
    for (const review of recentReviews) {
      const current = reviewsByStore.get(review.restaurant_id) || []
      current.push({ ...review, foods: foodByReview.get(review.id) || [] })
      reviewsByStore.set(review.restaurant_id, current)
    }
    return json({
      stores: stores.map((store) => ({
        ...store,
        food_ratings: ratingsByStore.get(store.id) || [],
        recent_reviews: reviewsByStore.get(store.id) || [],
      })),
      hasMore: stores.length === limit,
    })
  }
  if (path === '/api/auth/csrf' && method === 'GET') {
    if (!ctx.session.csrfToken) {
      const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
      await setSession({ csrfToken })
    }
    return json({ csrfToken: ctx.session.csrfToken })
  }
  const isPublicStorePresence = method === 'POST' && /^\/api\/store\/[^/]+\/presence$/.test(path)
  if (path.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(method) && !isPublicStorePresence) {
    assertCsrf(request, ctx.session)
  }

  if (path === '/api/notifications/config' && method === 'GET') {
    return json({ publicKey: env.VAPID_PUBLIC_KEY || '' }, 200, { 'cache-control': 'no-store' })
  }
  if (path === '/api/notifications' && method === 'GET') {
    const recipient = await notificationIdentity(env, ctx.session)
    if (!recipient) return json({ notifications: [], unreadCount: 0, available: false })
    const [notifications, unread] = await Promise.all([
      dbAll(env, `SELECT id,type,title,body,href,created_at,read_at FROM app_notifications
        WHERE recipient_type=? AND recipient_id=? ORDER BY created_at DESC LIMIT 50`, recipient.type, recipient.id),
      dbFirst(env, `SELECT COUNT(*) AS count FROM app_notifications
        WHERE recipient_type=? AND recipient_id=? AND read_at IS NULL`, recipient.type, recipient.id),
    ])
    return json({ notifications, unreadCount: unread.count, available: true }, 200, { 'cache-control': 'no-store' })
  }
  if (path === '/api/notifications/subscribe' && method === 'POST') {
    const recipient = await notificationIdentity(env, ctx.session)
    if (!recipient) fail(401, 'Sign in before enabling notifications.')
    const subscription = input.subscription
    if (!subscription || typeof subscription.endpoint !== 'string' || subscription.endpoint.length > 2048
      || !subscription.keys || typeof subscription.keys.p256dh !== 'string'
      || typeof subscription.keys.auth !== 'string') {
      fail(400, 'The browser notification subscription is invalid.')
    }
    let endpoint
    try { endpoint = new URL(subscription.endpoint) } catch { fail(400, 'The browser notification endpoint is invalid.') }
    if (endpoint.protocol !== 'https:' || subscription.keys.p256dh.length > 256 || subscription.keys.auth.length > 128) {
      fail(400, 'The browser notification subscription is invalid.')
    }
    const timestamp = new Date().toISOString()
    await dbRun(env, `INSERT INTO push_subscriptions
      (endpoint,recipient_type,recipient_id,subscription_json,created_at,updated_at)
      VALUES (?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET
      recipient_type=excluded.recipient_type,recipient_id=excluded.recipient_id,
      subscription_json=excluded.subscription_json,updated_at=excluded.updated_at`,
    endpoint.href, recipient.type, recipient.id, JSON.stringify(subscription), timestamp, timestamp)
    return json({ ok: true }, 201)
  }
  if (path === '/api/notifications/subscribe' && method === 'DELETE') {
    const recipient = await notificationIdentity(env, ctx.session)
    if (!recipient) fail(401, 'Sign in before managing notifications.')
    if (typeof input.endpoint !== 'string' || input.endpoint.length > 2048) fail(400, 'The browser notification endpoint is invalid.')
    await dbRun(env, `DELETE FROM push_subscriptions
      WHERE endpoint=? AND recipient_type=? AND recipient_id=?`, input.endpoint, recipient.type, recipient.id)
    return new Response(null, { status: 204 })
  }
  if (path === '/api/notifications/read-all' && method === 'POST') {
    const recipient = await notificationIdentity(env, ctx.session)
    if (!recipient) fail(401, 'Sign in to update notifications.')
    await dbRun(env, `UPDATE app_notifications SET read_at=?
      WHERE recipient_type=? AND recipient_id=? AND read_at IS NULL`,
    new Date().toISOString(), recipient.type, recipient.id)
    return json({ ok: true })
  }
  const notificationReadRoute = route('/api/notifications/:id/read')
  if (notificationReadRoute && method === 'POST') {
    const recipient = await notificationIdentity(env, ctx.session)
    if (!recipient) fail(401, 'Sign in to update notifications.')
    await dbRun(env, `UPDATE app_notifications SET read_at=?
      WHERE id=? AND recipient_type=? AND recipient_id=? AND read_at IS NULL`,
    new Date().toISOString(), notificationReadRoute.id, recipient.type, recipient.id)
    return json({ ok: true })
  }

  if (path === '/api/customer/me' && method === 'GET') {
    const customer = await findGlobalCustomer(env, ctx.session)
    return json({ customer: customer ? { id: customer.id, name: customer.full_name, email: customer.email, phone: customer.phone } : null })
  }
  if (path === '/api/customer/active-orders' && method === 'GET') {
    const customer = await findGlobalCustomer(env, ctx.session)
    if (!customer) return json({ orders: [] })
    const orders = await dbAll(env, `SELECT o.id,o.order_number,o.daily_serial,o.order_day,o.status,o.payment_status,
        o.fulfillment_type,o.preparation_time_minutes,o.estimated_ready_at,o.total,o.created_at,
        r.id AS restaurant_id,r.name AS restaurant_name,r.slug AS restaurant_slug,
        COALESCE(r.detail_location,r.address,'') AS restaurant_address,r.district,r.division,
        b.name AS branch_name,
        (SELECT COUNT(*) FROM orders prior WHERE prior.restaurant_id=o.restaurant_id
          AND prior.order_day=o.order_day AND prior.daily_serial<o.daily_serial
          AND prior.status NOT IN ('completed','cancelled')) AS active_orders_ahead
      FROM orders o JOIN customers c ON c.id=o.customer_id
      JOIN restaurants r ON r.id=o.restaurant_id
      LEFT JOIN restaurant_branches b ON b.id=o.branch_id
      WHERE c.global_customer_id=? AND o.status NOT IN ('completed','cancelled')
      ORDER BY o.created_at DESC LIMIT 50`, customer.id)
    return json({ orders })
  }
  if (path === '/api/customer/history' && method === 'GET') {
    const customer = await findGlobalCustomer(env, ctx.session)
    if (!customer) fail(401, 'Sign in with Google to view your customer profile.')
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const orders = await dbAll(env, `SELECT o.id,o.order_number,o.daily_serial,o.status,o.payment_status,o.fulfillment_type,
        o.preparation_time_minutes,o.estimated_ready_at,o.order_day,o.total,o.created_at,r.id AS restaurant_id,r.name AS restaurant_name,r.slug AS restaurant_slug,
        (SELECT COUNT(*) FROM orders prior WHERE prior.restaurant_id=r.id AND prior.order_day=o.order_day
          AND prior.daily_serial<o.daily_serial AND prior.status NOT IN ('completed','cancelled')) AS active_orders_ahead,
        COALESCE(r.detail_location,r.address,'') AS restaurant_address,r.district,r.division,b.name AS branch_name
      FROM orders o JOIN customers c ON c.id=o.customer_id
      JOIN restaurants r ON r.id=o.restaurant_id
      LEFT JOIN restaurant_branches b ON b.id=o.branch_id
      WHERE c.global_customer_id=? AND o.created_at>=?
      ORDER BY o.created_at DESC LIMIT 500`, customer.id, since)
    const itemRows = orders.length
      ? await dbAll(env, `SELECT order_id,item_name,quantity FROM order_items
        WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY item_name`, ...orders.map((order) => order.id))
      : []
    const itemsByOrder = new Map()
    for (const item of itemRows) {
      const items = itemsByOrder.get(item.order_id) || []
      items.push({ name: item.item_name, quantity: item.quantity })
      itemsByOrder.set(item.order_id, items)
    }
    return json({ orders: orders.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] })) })
  }
  if (path === '/api/customer/google/pending' && method === 'GET') {
    const profile = ctx.session.googleCustomerSignupProfile
    if (!profile) fail(401, 'Google customer setup has expired. Start again.')
    const existing = await dbFirst(env, 'SELECT phone FROM global_customers WHERE email=? COLLATE NOCASE', profile.email)
    return json({ profile: { email: profile.email, name: profile.name, phone: existing?.phone || '' } })
  }
  if (path === '/api/customer/google/complete' && method === 'POST') {
    const profile = ctx.session.googleCustomerSignupProfile
    if (!profile) fail(401, 'Google customer setup has expired. Sign in with Google again.')
    const existingByEmail = await dbFirst(env, `SELECT id,full_name,email,phone FROM global_customers
      WHERE email=? COLLATE NOCASE`, profile.email)
    const submittedPhone = cleanText(input.phone || '', 'Phone number', 40)
    const phone = submittedPhone ? normalizePhone(submittedPhone) : existingByEmail?.phone || ''
    if (!phone) fail(400, 'Enter a phone number to finish setting up your customer profile.')
    if (existingByEmail && phone !== existingByEmail.phone) fail(403, 'The phone number must match the existing customer profile.')
    const name = cleanText(input.name || profile.name, 'Customer name', 100, { required: true })
    let customer = existingByEmail
    const statements = []
    if (!customer) {
      customer = await dbFirst(env, 'SELECT id,full_name,email,phone FROM global_customers WHERE phone=?', phone)
      if (customer) {
        if (customer.email && customer.email.toLowerCase() !== profile.email) {
          fail(409, 'That phone number is linked to a different Google account.')
        }
        fail(409, 'That phone number belongs to an older customer profile. To protect its order history, contact FoodWell support to recover it.')
      } else {
        const id = crypto.randomUUID()
        statements.push(env.DB.prepare(`INSERT INTO global_customers
          (id,full_name,email,phone,pin_hash,created_at) VALUES (?,?,?,?,?,?)`)
          .bind(id, name, profile.email, phone, '', new Date().toISOString()))
        customer = { id, full_name: name, email: profile.email, phone }
      }
    }
    statements.push(env.DB.prepare(`INSERT INTO customer_oauth_identities
      (provider,provider_user_id,customer_id,created_at) VALUES ('google',?,?,?)`)
      .bind(profile.subject, customer.id, new Date().toISOString()))
    try {
      await env.DB.batch(statements)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That email, phone, or Google account is already linked to another customer.')
      throw error
    }
    const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
    await setSession({
      userId: null,
      sessionVersion: 0,
      staffId: null,
      globalCustomerId: customer.id,
      googleOAuth: null,
      googleCustomerSignupProfile: null,
      csrfToken,
    })
    return json({
      customer: { id: customer.id, name: customer.full_name, email: customer.email, phone: customer.phone },
      csrfToken,
    }, 201)
  }
  if (path === '/api/customer/register' && method === 'POST') {
    fail(403, 'Customer accounts must sign up with Google.')
  }
  if (path === '/api/customer/login' && method === 'POST') {
    fail(403, 'Customer accounts must sign in with Google.')
  }
  if (path === '/api/customer/logout' && method === 'POST') {
    await setSession({ globalCustomerId: null })
    return json({ ok: true })
  }

  if (path === '/api/auth/credential' && method === 'GET') {
    const email = url.searchParams.get('email')
    const user = email === null
      ? await dbFirst(env, "SELECT id,password_hash FROM users WHERE id=? AND role='platform_admin'",
        (await authorize(request, env, ctx.session, 'platform_admin')).id)
      : await dbFirst(env, "SELECT id,password_hash FROM users WHERE email=? COLLATE NOCASE AND role='platform_admin'",
        cleanText(email, 'Email', 254, { required: true }).toLowerCase())
    return json({ salt: storedCredentialSalt(user?.password_hash, 'p2') || base64UrlEncode(crypto.getRandomValues(new Uint8Array(16))) })
  }
  if (path === '/api/auth/admin-status' && method === 'GET') {
    const admin = await dbFirst(env, "SELECT id FROM users WHERE role = 'platform_admin' LIMIT 1")
    return json({ adminExists: Boolean(admin) })
  }
  if (path === '/api/auth/admin/bootstrap' && method === 'POST') {
    const adminExists = await dbFirst(env, "SELECT id FROM users WHERE role = 'platform_admin' LIMIT 1")
    if (adminExists) fail(409, 'The first platform administrator has already been created.')
    const fullName = cleanText(input.fullName, 'Full name', 100, { required: true })
    const email = cleanText(input.email, 'Email', 254, { required: true }).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.')
    const passwordLength = Number(input.passwordLength)
    if (!Number.isInteger(passwordLength) || passwordLength < 16 || passwordLength > 128) fail(400, 'Administrator password must be between 16 and 128 characters.')
    const passwordSalt = validateCredentialSalt(input.passwordSalt)
    const id = crypto.randomUUID()
    const passwordHashValue = await passwordHash(env, id, passwordSalt, input.passwordProof)
    try {
      await dbRun(env, `INSERT INTO users (id, email, full_name, password_hash, role, restaurant_id, created_at)
        VALUES (?, ?, ?, ?, 'platform_admin', NULL, ?)`, id, email, fullName, passwordHashValue, new Date().toISOString())
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'The administrator email is already in use, or the first admin has already been created.')
      throw error
    }
    const user = { id, email, full_name: fullName, role: 'platform_admin', restaurant_id: null }
    const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
    await setSession({ userId: id, sessionVersion: 0, csrfToken })
    return json({ user: publicUser(user), csrfToken }, 201)
  }
  if (path === '/api/auth/signup' && method === 'POST') {
    const googleProfile = ctx.session.googleSignupProfile
    if (!googleProfile) fail(403, 'Restaurant owner accounts must sign up with Google.')
    const fullName = cleanText(input.fullName, 'Full name', 100, { required: true })
    const restaurantName = cleanText(input.restaurantName, 'Restaurant name', 100, { required: true })
    const submittedEmail = cleanText(input.email, 'Email', 254, { required: true }).toLowerCase()
    if (googleProfile && submittedEmail !== googleProfile.email) fail(403, 'The signup email must match the verified Google account.')
    const email = googleProfile.email
    const phone = cleanText(input.phone || '', 'Phone number', 40)
    const address = cleanText(input.address || '', 'Address', 500)
    const division = cleanText(input.division || '', 'Division', 80)
    const district = cleanText(input.district || '', 'District', 80)
    const area = ''
    const detailLocation = cleanText(input.detailLocation || '', 'Detailed location', 500)
    const latitude = input.latitude === '' || input.latitude == null ? null : Number(input.latitude)
    const longitude = input.longitude === '' || input.longitude == null ? null : Number(input.longitude)
    const termsAccepted = input.termsAccepted === true || input.termsAccepted === 'true'
    const selectedPlanId = cleanText(input.planId || 'free', 'Subscription plan', 80)
    const selectedPlan = await dbFirst(env, 'SELECT id,monthly_price,is_active FROM plans WHERE id=?', selectedPlanId)
    const billingCycle = cleanText(input.billingCycle || 'monthly', 'Billing cycle', 20)
    if (!['monthly', 'yearly'].includes(billingCycle)) fail(400, 'Choose a monthly or yearly billing cycle.')
    const referralCode = cleanText(input.referralCode || '', 'Referral code', 32).toUpperCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.')
    if (!termsAccepted) fail(400, 'Accept the Terms and Conditions to create a store.')
    if (!division || !district) fail(400, 'Select division and district.')
    if (!selectedPlan || !selectedPlan.is_active) fail(400, 'That subscription plan is unavailable.')
    const referral = referralCode
      ? await dbFirst(env, 'SELECT id,monthly_commission FROM referral_codes WHERE code=? COLLATE NOCASE AND is_active=1', referralCode)
      : null
    if (referralCode && !referral) fail(400, 'That referral code is invalid or inactive.')
    const userId = crypto.randomUUID()
    const restaurantId = crypto.randomUUID()
    const mainBranchId = crypto.randomUUID()
    const baseSlug = createSlug(restaurantName) || `restaurant-${randomHex(3)}`
    const slug = await dbFirst(env, 'SELECT id FROM restaurants WHERE slug = ? COLLATE NOCASE', baseSlug)
      ? `${baseSlug.slice(0, 42)}-${randomHex(3)}` : baseSlug
    const createdAt = new Date().toISOString()
    try {
      const signupStatements = [
        env.DB.prepare(`INSERT INTO users (id, email, full_name, password_hash, role, restaurant_id, created_at)
          VALUES (?, ?, ?, ?, 'owner', ?, ?)`).bind(userId, email, fullName, '', restaurantId, createdAt),
        env.DB.prepare(`INSERT INTO restaurants
          (id,owner_user_id,name,slug,phone,address,division,district,area,detail_location,latitude,longitude,
           plan_id,subscription_status,is_active,subscription_started_at,subscription_requested_at,created_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, ?,?,?)`).bind(
            restaurantId, userId, restaurantName, slug, phone, detailLocation || address,
            division, district, area, detailLocation,
            Number.isFinite(latitude) ? latitude : null, Number.isFinite(longitude) ? longitude : null,
            selectedPlanId,
            selectedPlan.monthly_price === 0 ? 'active' : 'pending',
            selectedPlan.monthly_price === 0 ? 1 : 0,
            selectedPlan.monthly_price === 0 ? createdAt : null,
            selectedPlan.monthly_price === 0 ? null : createdAt,
            createdAt),
        env.DB.prepare(`INSERT INTO restaurant_branches
          (id,restaurant_id,name,code,is_primary,is_active,created_at) VALUES (?,?,'Main branch','main',1,1,?)`)
          .bind(mainBranchId, restaurantId, createdAt),
      ]
      if (referral) {
        signupStatements.push(env.DB.prepare(`INSERT INTO restaurant_referrals
          (restaurant_id,referral_code_id,commission_per_month,created_at) VALUES (?,?,?,?)`)
          .bind(restaurantId, referral.id, referral.monthly_commission, createdAt))
      }
      if (googleProfile) {
        signupStatements.push(env.DB.prepare(`INSERT INTO oauth_identities
          (provider,provider_user_id,user_id,created_at) VALUES ('google',?,?,?)`)
          .bind(googleProfile.subject, userId, createdAt))
      }
      await env.DB.batch(signupStatements)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'An account with that email or store address already exists.')
      throw error
    }
    ctx.executionCtx.waitUntil(sendMetaEvent(env, request, {
      eventName: 'CompleteRegistration',
      eventSourceUrl: 'https://foodwell.website/signup',
      email,
      phone,
      externalId: userId,
    }))
    const user = { id: userId, email, full_name: fullName, role: 'owner', restaurant_id: restaurantId }
    const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
    await setSession({ userId, sessionVersion: 0, googleSignupProfile: null, googleOAuth: null, csrfToken })
    return json({
      user: publicUser(user),
      csrfToken,
      requiresPayment: selectedPlan.monthly_price > 0,
      selectedPlanId,
      billingMonths: billingCycle === 'yearly' ? 12 : 1,
    }, 201)
  }
  if (path === '/api/auth/login' && method === 'POST') {
    const email = cleanText(input.email, 'Email', 254, { required: true }).toLowerCase()
    const user = await dbFirst(env, 'SELECT * FROM users WHERE email = ? COLLATE NOCASE', email)
    if (user?.role === 'owner') fail(403, 'Restaurant owner accounts must sign in with Google.')
    if (!user || !(await verifyPassword(env, user, input.passwordSalt, input.passwordProof))) fail(401, 'Invalid email or password.')
    const csrfToken = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)))
    await setSession({ userId: user.id, sessionVersion: user.session_version, csrfToken })
    return json({ user: publicUser(user), csrfToken })
  }
  if (path === '/api/auth/me' && method === 'GET') {
    if (!ctx.session.userId) return json({ user: null })
    const user = await dbFirst(env, 'SELECT id,email,full_name,role,restaurant_id,session_version FROM users WHERE id=?', ctx.session.userId)
    if (!user || ctx.session.sessionVersion !== user.session_version) {
      ctx.session = {}
      ctx.cookieToken = ''
      ctx.sessionChanged = true
      ctx.expireCookie = true
      return json({ user: null })
    }
    return json({ user: publicUser(user) })
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    await authorize(request, env, ctx.session)
    ctx.session = {}
    ctx.cookieToken = ''
    ctx.sessionChanged = true
    ctx.expireCookie = true
    return new Response(null, { status: 204 })
  }

  if (path === '/api/staff/login' && method === 'POST') {
    fail(403, 'Staff accounts must sign in with Google.')
  }
  if (path === '/api/staff/me' && method === 'GET') {
    const staff = await authorizeStaff(env, ctx.session)
    return json({ staff: { id: staff.id, name: staff.full_name, phone: staff.phone, role: staff.role, branchId: staff.branch_id } })
  }
  if (path === '/api/staff/logout' && method === 'POST') {
    await authorizeStaff(env, ctx.session)
    ctx.session = {}
    ctx.cookieToken = ''
    ctx.sessionChanged = true
    ctx.expireCookie = true
    return new Response(null, { status: 204 })
  }
  if (path === '/api/staff/orders' && method === 'GET') {
    const staff = await authorizeStaff(env, ctx.session)
    return json({ orders: await getOrderList(env, staff.restaurant_id, staff.branch_id) })
  }
  if (path === '/api/staff/service-data' && method === 'GET') {
    const staff = await authorizeStaff(env, ctx.session)
    if (staff.role !== 'waiter') fail(403, 'Waiter access is required to load table service data.')
    const [restaurant, tables, menuItems] = await Promise.all([
      getRestaurant(env, staff.restaurant_id),
      dbAll(env, `SELECT id,table_number,name,capacity FROM dining_tables
        WHERE restaurant_id=? AND branch_id=? AND is_active=1 ORDER BY table_number`,
      staff.restaurant_id, staff.branch_id),
      dbAll(env, `SELECT id,name,category,price FROM menu_items
        WHERE restaurant_id=? AND is_available=1 ORDER BY category,name`, staff.restaurant_id),
    ])
    return json({
      tables: await addTableSeatAvailability(env, staff.restaurant_id, tables),
      menuItems,
      taxRate: Number(restaurant.tax_rate) || 0,
      maxSeatsPerOrder: Number(restaurant.max_seats_per_order) || 1,
    })
  }
  if (path === '/api/staff/orders' && method === 'POST') {
    const staff = await authorizeStaff(env, ctx.session)
    let orderOptions
    if (staff.role === 'waiter') {
      if (input.fulfillmentType !== 'dine_in' || !input.tableId) {
        fail(400, 'Waiters can only create dine-in orders for an active table.')
      }
      orderOptions = { paymentStatus: 'unpaid', requirePaymentMethod: false }
    } else if (!['manager', 'cashier'].includes(staff.role)) {
      fail(403, 'This staff role cannot create counter orders.')
    }
    const restaurant = await getRestaurant(env, staff.restaurant_id)
    if (!restaurant.is_active || restaurant.subscription_status !== 'active') fail(403, 'An active subscription is required to create orders.')
    const order = await createOrder(env, restaurant, { ...input, branchId: staff.branch_id }, 'pos', null, orderOptions)
    await notifyWorkerRestaurant(env, staff.restaurant_id, staff.branch_id, {
      type: 'new_order',
      title: `New table order #${order.order_number}`,
      body: `${order.customer_name || 'A customer'} placed a dine-in order for ৳${order.total}.`,
      href: '/staff',
    }, ctx, { type: 'staff', id: staff.id })
    return json({ order }, 201)
  }
  const staffOrderRoute = route('/api/staff/orders/:id')
  if (staffOrderRoute && method === 'PATCH') {
    const staff = await authorizeStaff(env, ctx.session)
    const order = await dbFirst(env, 'SELECT * FROM orders WHERE id=? AND restaurant_id=? AND branch_id=?',
      staffOrderRoute.id, staff.restaurant_id, staff.branch_id)
    if (!order) fail(404, 'Order not found.')
    const nextStatus = cleanText(input.status, 'Order status', 20, { required: true })
    const roleStatuses = staff.role === 'kitchen'
      ? { preparing: ['ready'], ready: ['completed'] }
      : staff.role === 'manager'
        ? { pending: ['confirmed', 'cancelled'], confirmed: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['completed', 'cancelled'] }
        : {}
    if (!roleStatuses[order.status]?.includes(nextStatus)) fail(403, 'This staff role cannot make that order status change.')
    if (nextStatus === 'completed' && order.source === 'store' && order.requires_prepayment && order.payment_status !== 'paid') {
      fail(409, 'Verify the customer payment before completing this order.')
    }
    const estimatedReadyAt = nextStatus === 'preparing'
      ? new Date(Date.now() + Number(order.preparation_time_minutes || 20) * 60000).toISOString()
      : order.estimated_ready_at
    const paymentStatus = nextStatus === 'completed' ? 'paid' : order.payment_status
    const paymentMethod = nextStatus === 'completed'
      ? order.payment_status === 'paid' && order.payment_method ? order.payment_method : 'Cash'
      : order.payment_method
    try {
      const statements = []
      if (nextStatus === 'cancelled') statements.push(env.DB.prepare(`UPDATE menu_items SET stock_quantity=stock_quantity+(
        SELECT COALESCE(SUM(quantity),0) FROM order_items WHERE order_id=? AND menu_item_id=menu_items.id AND stock_deducted=1
      ) WHERE stock_quantity IS NOT NULL AND id IN (
        SELECT menu_item_id FROM order_items WHERE order_id=? AND stock_deducted=1
      ) AND EXISTS (SELECT 1 FROM orders WHERE id=? AND status!='cancelled')`)
        .bind(order.id, order.id, order.id))
      statements.push(
        env.DB.prepare('UPDATE orders SET status=?,estimated_ready_at=?,payment_status=?,payment_method=? WHERE id=? AND restaurant_id=? AND branch_id=?')
          .bind(nextStatus, estimatedReadyAt, paymentStatus, paymentMethod, order.id, staff.restaurant_id, staff.branch_id),
        env.DB.prepare('UPDATE order_seats SET is_reserved=? WHERE order_id=?')
          .bind(['completed', 'cancelled'].includes(nextStatus) ? 0 : 1, order.id),
      )
      await env.DB.batch(statements)
    } catch (error) {
      if (String(error.message).includes('order_seats.table_id')
        || String(error.message).includes('idx_order_seats_active_table_seat')) {
        fail(409, 'One or more seats have been booked by another order. The order status was not changed.')
      }
      throw error
    }
    if (nextStatus !== order.status || paymentStatus !== order.payment_status) {
      const customer = order.customer_id
        ? await dbFirst(env, 'SELECT global_customer_id FROM customers WHERE id=? AND restaurant_id=?', order.customer_id, staff.restaurant_id)
        : null
      if (customer?.global_customer_id) {
        await createWorkerNotification(env, { type: 'customer', id: customer.global_customer_id, restaurantId: staff.restaurant_id }, {
          type: 'order_status',
          title: `Order #${order.order_number} updated`,
          body: `Your order status is now ${nextStatus.replaceAll('_', ' ')}${paymentStatus !== order.payment_status ? ` · Payment ${paymentStatus}` : ''}.`,
          href: '/customer/profile',
        }, ctx)
      }
    }
    return json({ order: await dbFirst(env, 'SELECT * FROM orders WHERE id=?', order.id) })
  }

  const ownerOverview = path === '/api/owner/overview' && method === 'GET'
  if (ownerOverview) {
    const user = await ensureOwner()
    const restaurant = await getRestaurant(env, user.restaurant_id)
    const summary = await dbFirst(env, `SELECT COUNT(*) AS order_count,
      COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status != 'cancelled' THEN total ELSE 0 END), 0) AS revenue,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders
      FROM orders WHERE restaurant_id = ?`, user.restaurant_id)
    const menuCount = await dbFirst(env, 'SELECT COUNT(*) AS count FROM menu_items WHERE restaurant_id = ?', user.restaurant_id)
    return json({
      restaurant,
      summary: { ...summary, pending_orders: summary.pending_orders || 0 },
      menuCount: menuCount.count,
      publicStorePath: `/store/${restaurant.slug}`,
      analytics: await getAnalytics(env, user.restaurant_id),
      orderUsage: await getDailyOrderUsage(env, user.restaurant_id, restaurant.plan_daily_order_limit),
    })
  }
  if (path === '/api/owner/analytics' && method === 'GET') {
    const user = await ensureOwner()
    return json({ analytics: await getAnalytics(env, user.restaurant_id) })
  }
  if (path === '/api/owner/reports' && method === 'GET') {
    const user = await ensureOwner()
    return json(await getReportData(env, { restaurantId: user.restaurant_id, range: validateReportRange(url.searchParams), page: reportPage(url.searchParams.get('page')) }))
  }
  if (path === '/api/owner/restaurant' && method === 'GET') {
    const user = await ensureOwner()
    return json({ restaurant: await getRestaurant(env, user.restaurant_id) })
  }
  if (path === '/api/owner/branches' && method === 'GET') {
    const user = await ensureOwner()
    return json(await getBranchManagementData(env, user.restaurant_id))
  }
  if (path === '/api/owner/branches' && method === 'POST') {
    const user = await ensureOwner()
    const restaurant = await getRestaurant(env, user.restaurant_id)
    const activeBranches = await dbFirst(env, 'SELECT COUNT(*) AS count FROM restaurant_branches WHERE restaurant_id=? AND is_active=1', user.restaurant_id)
    if (restaurant.plan_max_branches > 0 && activeBranches.count >= restaurant.plan_max_branches) {
      fail(403, `Your subscription plan allows up to ${restaurant.plan_max_branches} active branches. Contact the platform administrator to change your plan.`)
    }
    const name = cleanText(input.name, 'Branch name', 80, { required: true })
    const codeInput = cleanText(input.code, 'Branch code', 32, { required: true }).toLowerCase()
    const code = createSlug(codeInput)
    if (!code || code !== codeInput) fail(400, 'Branch code must use lowercase letters, numbers, and hyphens.')
    const address = cleanText(input.address || '', 'Branch address', 500)
    const phone = cleanText(input.phone || '', 'Branch phone', 40)
    try {
      await dbRun(env, `INSERT INTO restaurant_branches
        (id,restaurant_id,name,code,address,phone,created_at) VALUES (?,?,?,?,?,?,?)`,
      crypto.randomUUID(), user.restaurant_id, name, code, address, phone, new Date().toISOString())
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That branch code is already in use.')
      throw error
    }
    return json(await getBranchManagementData(env, user.restaurant_id), 201)
  }
  const ownerBranchRoute = route('/api/owner/branches/:id')
  if (ownerBranchRoute && method === 'PATCH') {
    const user = await ensureOwner()
    const branch = await dbFirst(env, 'SELECT * FROM restaurant_branches WHERE id=? AND restaurant_id=?', ownerBranchRoute.id, user.restaurant_id)
    if (!branch) fail(404, 'Restaurant branch not found.')
    const name = cleanText(input.name, 'Branch name', 80, { required: true })
    const address = cleanText(input.address || '', 'Branch address', 500)
    const phone = cleanText(input.phone || '', 'Branch phone', 40)
    if (input.isActive !== undefined && ![true, false, 0, 1, 'true', 'false'].includes(input.isActive)) fail(400, 'Choose whether this branch is active.')
    const isActive = input.isActive === undefined || [true, 1, 'true'].includes(input.isActive) ? 1 : 0
    if (branch.is_primary && !isActive) fail(409, 'The main branch must remain active.')
    if (!branch.is_active && isActive) {
      const restaurant = await getRestaurant(env, user.restaurant_id)
      const activeBranches = await dbFirst(env, 'SELECT COUNT(*) AS count FROM restaurant_branches WHERE restaurant_id=? AND is_active=1', user.restaurant_id)
      if (restaurant.plan_max_branches > 0 && activeBranches.count >= restaurant.plan_max_branches) {
        fail(403, `Your subscription plan allows up to ${restaurant.plan_max_branches} active branches. Contact the platform administrator to change your plan.`)
      }
    }
    await dbRun(env, 'UPDATE restaurant_branches SET name=?,address=?,phone=?,is_active=? WHERE id=? AND restaurant_id=?',
      name, address, phone, isActive, branch.id, user.restaurant_id)
    return json({ branch: await dbFirst(env, 'SELECT * FROM restaurant_branches WHERE id=?', branch.id) })
  }
  const branchTablesRoute = route('/api/owner/branches/:branchId/tables')
  if (branchTablesRoute && method === 'POST') {
    const user = await ensureOwner()
    const branch = await dbFirst(env, 'SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1',
      branchTablesRoute.branchId, user.restaurant_id)
    if (!branch) fail(404, 'Restaurant branch not found.')
    const tableNumber = cleanText(input.tableNumber, 'Table number', 20, { required: true })
    const name = cleanText(input.name || '', 'Table name', 50)
    const capacity = cleanLimit(input.capacity ?? 2, 'Table capacity', 100)
    if (capacity < 1) fail(400, 'Table capacity must be between 1 and 100.')
    try {
      const id = crypto.randomUUID()
      await dbRun(env, `INSERT INTO dining_tables
        (id,restaurant_id,branch_id,table_number,name,capacity,qr_token,is_active,created_at)
        VALUES (?,?,?,?,?,?,?,?,?)`, id, user.restaurant_id, branch.id, tableNumber, name, capacity, crypto.randomUUID(), 1, new Date().toISOString())
      return json({ table: await dbFirst(env, 'SELECT * FROM dining_tables WHERE id=?', id) }, 201)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That table number already exists at this branch.')
      throw error
    }
  }
  const ownerTableRoute = route('/api/owner/tables/:id')
  if (ownerTableRoute && method === 'PATCH') {
    const user = await ensureOwner()
    const table = await dbFirst(env, 'SELECT * FROM dining_tables WHERE id=? AND restaurant_id=?', ownerTableRoute.id, user.restaurant_id)
    if (!table) fail(404, 'Dining table not found.')
    const tableNumber = cleanText(input.tableNumber, 'Table number', 20, { required: true })
    const name = cleanText(input.name || '', 'Table name', 50)
    const capacity = cleanLimit(input.capacity ?? table.capacity, 'Table capacity', 100)
    if (capacity < 1) fail(400, 'Table capacity must be between 1 and 100.')
    if (await dbFirst(env, 'SELECT 1 AS reserved FROM order_seats WHERE table_id=? AND is_reserved=1 AND seat_number>? LIMIT 1', table.id, capacity)) {
      fail(409, 'Release active seat reservations before reducing this table’s capacity.')
    }
    const isActive = input.isActive === false || input.isActive === 'false' ? 0 : 1
    if (!isActive && await dbFirst(env, `SELECT 1 AS active FROM orders
      WHERE table_id=? AND status NOT IN ('completed','cancelled') LIMIT 1`, table.id)) {
      fail(409, 'Complete or cancel active table orders before disabling this table.')
    }
    try {
      await dbRun(env, 'UPDATE dining_tables SET table_number=?,name=?,capacity=?,is_active=? WHERE id=? AND restaurant_id=?',
        tableNumber, name, capacity, isActive, table.id, user.restaurant_id)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That table number already exists at this branch.')
      throw error
    }
    return json({ table: await dbFirst(env, 'SELECT * FROM dining_tables WHERE id=?', table.id) })
  }
  if (path === '/api/owner/staff' && method === 'GET') {
    const user = await ensureOwner()
    return json({ staff: (await getBranchManagementData(env, user.restaurant_id)).staff })
  }
  if (path === '/api/owner/staff' && method === 'POST') {
    const user = await ensureOwner()
    const restaurant = await getRestaurant(env, user.restaurant_id)
    const activeStaff = await dbFirst(env, 'SELECT COUNT(*) AS count FROM restaurant_staff WHERE restaurant_id=? AND is_active=1', user.restaurant_id)
    if (restaurant.plan_max_staff > 0 && activeStaff.count >= restaurant.plan_max_staff) {
      fail(403, `Your subscription plan allows up to ${restaurant.plan_max_staff} active staff members. Contact the platform administrator to change your plan.`)
    }
    const name = cleanText(input.name, 'Staff name', 100, { required: true })
    const email = cleanText(input.email, 'Staff email', 254, { required: true }).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid staff email address.')
    const phone = normalizePhone(input.phone)
    const role = cleanText(input.role, 'Staff role', 20, { required: true })
    if (!['manager','cashier','kitchen','waiter'].includes(role)) fail(400, 'Choose a valid staff role.')
    const branch = await dbFirst(env, 'SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1',
      input.branchId, user.restaurant_id)
    if (!branch) fail(400, 'Choose an active branch for this staff member.')
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    try {
      await dbRun(env, `INSERT INTO restaurant_staff
        (id,restaurant_id,branch_id,full_name,email,phone,pin_hash,role,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)`, id, user.restaurant_id, branch.id, name, email, phone, '', role, now, now)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That staff email or phone number is already in use.')
      throw error
    }
    return json({ staff: await dbFirst(env, `SELECT id,branch_id,full_name,email,phone,role,is_active,created_at
      FROM restaurant_staff WHERE id=?`, id) }, 201)
  }
  const ownerStaffRoute = route('/api/owner/staff/:id')
  if (ownerStaffRoute && method === 'PATCH') {
    const user = await ensureOwner()
    const staff = await dbFirst(env, 'SELECT * FROM restaurant_staff WHERE id=? AND restaurant_id=?', ownerStaffRoute.id, user.restaurant_id)
    if (!staff) fail(404, 'Staff account not found.')
    const email = cleanText(input.email || staff.email, 'Staff email', 254, { required: true }).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid staff email address.')
    const branch = await dbFirst(env, 'SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1',
      input.branchId || staff.branch_id, user.restaurant_id)
    if (!branch) fail(400, 'Choose an active branch for this staff member.')
    const role = cleanText(input.role || staff.role, 'Staff role', 20, { required: true })
    if (!['manager','cashier','kitchen','waiter'].includes(role)) fail(400, 'Choose a valid staff role.')
    const isActive = input.isActive === false || input.isActive === 'false' ? 0 : 1
    if (!staff.is_active && isActive) {
      const restaurant = await getRestaurant(env, user.restaurant_id)
      const activeStaff = await dbFirst(env, 'SELECT COUNT(*) AS count FROM restaurant_staff WHERE restaurant_id=? AND is_active=1', user.restaurant_id)
      if (restaurant.plan_max_staff > 0 && activeStaff.count >= restaurant.plan_max_staff) {
        fail(403, `Your subscription plan allows up to ${restaurant.plan_max_staff} active staff members. Contact the platform administrator to change your plan.`)
      }
    }
    try {
      const statements = []
      if (email !== staff.email.toLowerCase()) {
        statements.push(env.DB.prepare('DELETE FROM staff_oauth_identities WHERE staff_id=?').bind(staff.id))
      }
      statements.push(env.DB.prepare('UPDATE restaurant_staff SET email=?,branch_id=?,role=?,is_active=?,updated_at=? WHERE id=? AND restaurant_id=?')
        .bind(email, branch.id, role, isActive, new Date().toISOString(), staff.id, user.restaurant_id))
      await env.DB.batch(statements)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'Another staff account already uses that email.')
      throw error
    }
    return json({ staff: await dbFirst(env, `SELECT id,branch_id,full_name,email,phone,role,is_active,created_at
      FROM restaurant_staff WHERE id=?`, staff.id) })
  }
  if (path === '/api/owner/restaurant' && method === 'PATCH') {
    const user = await ensureOwner()
    const current = await getRestaurant(env, user.restaurant_id)
    const name = cleanText(input.name, 'Restaurant name', 100, { required: true })
    const slugInput = cleanText(input.slug, 'Store address', 50, { required: true }).toLowerCase()
    const slug = createSlug(slugInput)
    if (!slug || slug !== slugInput) fail(400, 'Store address can use only lowercase letters, numbers, and hyphens.')
    const phone = cleanText(input.phone || '', 'Phone number', 40)
    const division = cleanText(input.division ?? current.division ?? '', 'Division', 80)
    const district = cleanText(input.district ?? current.district ?? '', 'District', 80)
    const area = cleanText(input.area ?? current.area ?? '', 'Area', 120)
    const detailLocation = cleanText(input.detailLocation ?? current.detail_location ?? input.address ?? '', 'Detailed location', 500)
    const latitudeValue = input.latitude === undefined ? current.latitude : input.latitude === '' ? null : Number(input.latitude)
    const longitudeValue = input.longitude === undefined ? current.longitude : input.longitude === '' ? null : Number(input.longitude)
    if (!division || !district) fail(400, 'Select division and district.')
    if ((latitudeValue !== null && latitudeValue !== undefined && (!Number.isFinite(latitudeValue) || latitudeValue < -90 || latitudeValue > 90))
      || (longitudeValue !== null && longitudeValue !== undefined && (!Number.isFinite(longitudeValue) || longitudeValue < -180 || longitudeValue > 180))) {
      fail(400, 'Store coordinates are invalid.')
    }
    const address = detailLocation
    const description = cleanText(input.description || '', 'Store description', 700)
    const promotionText = cleanText(input.promotionText || '', 'Store promotion', 300)
    const preparationTimeMinutes = input.preparationTimeMinutes === undefined
      ? Number(current.preparation_time_minutes) || 20
      : Number(input.preparationTimeMinutes)
    if (!Number.isInteger(preparationTimeMinutes) || preparationTimeMinutes < 5 || preparationTimeMinutes > 240) {
      fail(400, 'Preparation time must be a whole number between 5 and 240 minutes.')
    }
    const maxSeatsPerOrder = input.maxSeatsPerOrder === undefined
      ? Number(current.max_seats_per_order) || 1
      : Number(input.maxSeatsPerOrder)
    if (!Number.isInteger(maxSeatsPerOrder) || maxSeatsPerOrder < 1 || maxSeatsPerOrder > 100) {
      fail(400, 'Maximum seats per order must be a whole number between 1 and 100.')
    }
    const fulfillmentMode = cleanText(input.fulfillmentMode, 'Order fulfillment mode', 30, { required: true })
    if (!['pickup_only', 'pickup_delivery'].includes(fulfillmentMode)) fail(400, 'Choose pickup only or pickup and delivery.')
    const prepaymentRequired = input.prepaymentRequired === 'true' ? 1 : 0
    const scheduledOrdersEnabled = input.scheduledOrdersEnabled === 'true' ? 1 : 0
    const scheduledPrepaymentRequired = input.scheduledPrepaymentRequired === 'true' ? 1 : 0
    const isStoreOpen = input.isStoreOpen === 'true' ? 1 : 0
    let openingSchedule = {}
    try { openingSchedule = JSON.parse(cleanText(input.openingSchedule || '{}', 'Opening schedule', 5000)) } catch { fail(400, 'Opening schedule is invalid.') }
    if (!['always', 'weekly'].includes(openingSchedule.mode)) fail(400, 'Choose a valid store opening schedule.')
    const paymentInstructions = cleanText(input.paymentInstructions || '', 'Payment instructions', 1000)
    if (prepaymentRequired) {
      const methods = await dbFirst(env, `SELECT COUNT(*) AS count FROM restaurant_payment_accounts a
        JOIN mfs_providers p ON p.id=a.provider_id WHERE a.restaurant_id=? AND a.is_active=1 AND p.is_active=1`,
      user.restaurant_id)
      if (!methods.count) fail(400, 'Configure at least one active MFS payment method before requiring prepayment.')
    }
    const existing = await dbFirst(env, 'SELECT id FROM restaurants WHERE slug = ? COLLATE NOCASE AND id != ?', slug, user.restaurant_id)
    if (existing) fail(409, 'That store address is already in use.')
    const logo = input.logo instanceof File && input.logo.size ? await uploadImage(env, input.logo) : current.logo_path
    let paymentQr = current.payment_qr_path
    try {
      paymentQr = input.paymentQr instanceof File && input.paymentQr.size ? await uploadImage(env, input.paymentQr) : current.payment_qr_path
      await dbRun(env, `UPDATE restaurants SET name=?,slug=?,phone=?,address=?,division=?,district=?,area=?,detail_location=?,
        latitude=?,longitude=?,description=?,promotion_text=?,logo_path=?,fulfillment_mode=?,preparation_time_minutes=?,
        max_seats_per_order=?,prepayment_required=?,scheduled_orders_enabled=?,scheduled_prepayment_required=?,is_store_open=?,opening_schedule=?,
        payment_instructions=?,payment_qr_path=? WHERE id=?`,
      name, slug, phone, address, division, district, area, detailLocation, latitudeValue, longitudeValue, description,
      promotionText, logo, fulfillmentMode, preparationTimeMinutes, maxSeatsPerOrder, prepaymentRequired,
      scheduledOrdersEnabled, scheduledPrepaymentRequired, isStoreOpen, JSON.stringify(openingSchedule), paymentInstructions, paymentQr, user.restaurant_id)
    } catch (error) {
      if (logo !== current.logo_path) await deleteImage(env, logo)
      if (paymentQr !== current.payment_qr_path) await deleteImage(env, paymentQr)
      throw error
    }
    if (logo !== current.logo_path && current.logo_path) await deleteImage(env, current.logo_path)
    if (paymentQr !== current.payment_qr_path && current.payment_qr_path) await deleteImage(env, current.payment_qr_path)
    return json({ restaurant: await getRestaurant(env, user.restaurant_id) })
  }
  if (path === '/api/owner/payment-methods' && method === 'GET') {
    const user = await ensureOwner()
    const methods = await dbAll(env, `SELECT p.id,p.name,p.platform_receive_number,a.receive_number AS store_receive_number,
      COALESCE(a.is_active,0) AS store_is_active
      FROM mfs_providers p LEFT JOIN restaurant_payment_accounts a
      ON a.provider_id=p.id AND a.restaurant_id=? WHERE p.is_active=1 ORDER BY p.name`, user.restaurant_id)
    return json({ methods })
  }
  if (path === '/api/owner/plans' && method === 'GET') {
    const user = await ensureOwner()
    const [plans, paymentMethods, payments, storePaymentMethods] = await Promise.all([
      dbAll(env, `SELECT id,name,description,monthly_price,currency,trial_days,max_products,max_branches,max_staff,daily_view_limit,daily_order_limit
        FROM plans WHERE is_active=1 ORDER BY monthly_price ASC,name ASC`),
      dbAll(env, `SELECT id,name,platform_receive_number FROM mfs_providers
        WHERE is_active=1 ORDER BY name`),
      dbAll(env, `SELECT sp.id,sp.provider_name,sp.receiver_number,sp.sender_number,sp.transaction_id,sp.months,
        sp.paid_months,sp.amount,sp.status,sp.owner_note,sp.review_note,sp.created_at,sp.reviewed_at,p.name AS plan_name
        FROM subscription_payments sp JOIN plans p ON p.id=sp.plan_id
        WHERE sp.restaurant_id=? ORDER BY sp.created_at DESC LIMIT 10`, user.restaurant_id),
      dbAll(env, `SELECT p.id,p.name,a.receive_number AS store_receive_number,COALESCE(a.is_active,0) AS store_is_active
        FROM mfs_providers p LEFT JOIN restaurant_payment_accounts a
        ON a.provider_id=p.id AND a.restaurant_id=? WHERE p.is_active=1 ORDER BY p.name`, user.restaurant_id),
    ])
    return json({ plans, paymentMethods, subscriptionPayments: payments, storePaymentMethods })
  }
  if (path === '/api/owner/subscription/request' && method === 'POST') {
    const user = await ensureOwner()
    const planId = cleanText(input.planId, 'Subscription plan', 80, { required: true })
    const plan = await dbFirst(env, 'SELECT id,monthly_price FROM plans WHERE id = ? AND is_active = 1', planId)
    if (!plan) fail(404, 'That subscription plan is unavailable.')
    const restaurant = await getRestaurant(env, user.restaurant_id)
    if (restaurant.subscription_status === 'suspended') fail(409, 'Contact the platform administrator before renewing a suspended store.')
    const activeSubscription = restaurant.is_active && restaurant.subscription_status === 'active'
      && (!restaurant.subscription_expires_at || new Date(restaurant.subscription_expires_at).getTime() > Date.now())
    const currentMonthlyPrice = Number(restaurant.monthly_price || 0)
    if (activeSubscription && plan.id !== restaurant.plan_id && plan.monthly_price <= currentMonthlyPrice) {
      fail(400, 'While your subscription is active, choose your current plan or a higher-priced plan.')
    }
    if (Number(plan.monthly_price) === 0) {
      if (activeSubscription && plan.id !== restaurant.plan_id) fail(400, 'Your active paid plan cannot be changed to Free.')
      await dbRun(env, `UPDATE restaurants SET plan_id=?,subscription_status='active',is_active=1,
        subscription_started_at=COALESCE(subscription_started_at,?),subscription_expires_at=NULL,
        subscription_requested_at=NULL,subscription_note='Free plan' WHERE id=?`,
      planId, new Date().toISOString(), user.restaurant_id)
      return json({ restaurant: await getRestaurant(env, user.restaurant_id), freePlanActivated: true })
    }
    const pending = await dbFirst(env, "SELECT id FROM subscription_payments WHERE restaurant_id=? AND status='pending' LIMIT 1", user.restaurant_id)
    if (pending) fail(409, 'A subscription payment is already waiting for verification.')
    const months = Number(input.months)
    if (![1, 3, 6, 12].includes(months)) fail(400, 'Choose a subscription period of 1, 3, 6, or 12 months.')
    const providerId = cleanText(input.paymentMethodId, 'Mobile payment provider', 80, { required: true })
    const provider = await dbFirst(env, 'SELECT id,name,platform_receive_number FROM mfs_providers WHERE id=? AND is_active=1', providerId)
    if (!provider?.platform_receive_number) fail(400, 'Choose an active platform payment method.')
    const senderNumber = normalizePhone(input.senderNumber)
    const transactionId = cleanText(input.transactionId, 'Transaction ID', 100, { required: true })
    const ownerNote = cleanText(input.note || '', 'Payment note', 300)
    const monthlyAmount = activeSubscription && plan.id !== restaurant.plan_id
      ? plan.monthly_price - currentMonthlyPrice
      : plan.monthly_price
    const paidMonths = months === 12 ? 10 : months
    const amount = monthlyAmount * paidMonths
    if (!Number.isSafeInteger(amount)) fail(400, 'Subscription amount is invalid.')
    const id = crypto.randomUUID()
    const createdAt = new Date().toISOString()
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO subscription_payments
          (id,restaurant_id,plan_id,provider_id,provider_name,receiver_number,sender_number,transaction_id,months,paid_months,amount,owner_note,created_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
          id, user.restaurant_id, planId, provider.id, provider.name, provider.platform_receive_number,
          senderNumber, transactionId, months, paidMonths, amount, ownerNote, createdAt,
        ),
        env.DB.prepare(`UPDATE restaurants SET subscription_status=?,subscription_requested_at=?,subscription_note=?
          WHERE id=?`).bind(activeSubscription ? 'active' : 'pending', createdAt, ownerNote, user.restaurant_id),
      ])
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'This transaction ID has already been submitted for this payment method.')
      throw error
    }
    await notifyWorkerAdmins(env, {
      type: 'subscription_payment',
      title: 'Subscription payment needs review',
      body: `${restaurant.name} submitted a ${provider.name} payment for ৳${amount}.`,
      href: '/admin?section=payments',
    }, ctx)
    return json({ restaurant: await getRestaurant(env, user.restaurant_id), payment: await dbFirst(env, 'SELECT * FROM subscription_payments WHERE id=?', id) }, 201)
  }
  const ownerPaymentMethodRoute = route('/api/owner/payment-methods/:providerId')
  if (ownerPaymentMethodRoute && method === 'PUT') {
    const user = await ensureOwner()
    const provider = await dbFirst(env, 'SELECT id FROM mfs_providers WHERE id=? AND is_active=1', ownerPaymentMethodRoute.providerId)
    if (!provider) fail(404, 'Payment provider not found or inactive.')
    if (input.isActive !== undefined && ![true, false, 0, 1, 'true', 'false'].includes(input.isActive)) {
      fail(400, 'Choose whether this MFS provider is active for your store.')
    }
    const isActive = input.isActive === undefined || [true, 1, 'true'].includes(input.isActive)
    const existing = await dbFirst(env, 'SELECT receive_number FROM restaurant_payment_accounts WHERE restaurant_id=? AND provider_id=?',
      user.restaurant_id, provider.id)
    const rawReceiveNumber = input.receiveNumber || existing?.receive_number || ''
    const receiveNumber = isActive || rawReceiveNumber ? normalizePhone(rawReceiveNumber, { required: isActive }) : ''
    if (!isActive) {
      const restaurant = await getRestaurant(env, user.restaurant_id)
      if (restaurant.prepayment_required || (input.scheduledAt && restaurant.scheduled_prepayment_required)) {
        const remaining = await dbFirst(env, `SELECT COUNT(*) AS count FROM restaurant_payment_accounts a
          JOIN mfs_providers p ON p.id=a.provider_id AND p.is_active=1
          WHERE a.restaurant_id=? AND a.is_active=1 AND a.provider_id!=?`, user.restaurant_id, provider.id)
        if (!remaining.count) fail(409, 'Keep at least one active payment account while customer prepayment is enabled.')
      }
    }
    const now = new Date().toISOString()
    await dbRun(env, `INSERT INTO restaurant_payment_accounts
      (restaurant_id,provider_id,receive_number,is_active,created_at,updated_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT (restaurant_id,provider_id) DO UPDATE SET receive_number=excluded.receive_number,
      is_active=excluded.is_active,updated_at=excluded.updated_at`,
    user.restaurant_id, provider.id, receiveNumber, isActive ? 1 : 0, now, now)
    return json({ methods: await dbAll(env, `SELECT p.id,p.name,p.platform_receive_number,a.receive_number AS store_receive_number,
      COALESCE(a.is_active,0) AS store_is_active FROM mfs_providers p LEFT JOIN restaurant_payment_accounts a
      ON a.provider_id=p.id AND a.restaurant_id=? WHERE p.is_active=1 ORDER BY p.name`, user.restaurant_id) })
  }
  const menuPath = route('/api/owner/menu')
  if (menuPath && method === 'GET') {
    const user = await ensureOwner()
    const [menu, savedCategories, itemCategories] = await Promise.all([
      dbAll(env, 'SELECT * FROM menu_items WHERE restaurant_id=? ORDER BY category,name', user.restaurant_id),
      dbAll(env, 'SELECT name FROM restaurant_menu_categories WHERE restaurant_id=?', user.restaurant_id),
      dbAll(env, 'SELECT DISTINCT category AS name FROM menu_items WHERE restaurant_id=?', user.restaurant_id),
    ])
    const categories = [...new Set([...savedCategories, ...itemCategories].map((item) => item.name))]
      .sort((left, right) => left.localeCompare(right))
    return json({ menu, categories })
  }
  if (path === '/api/owner/menu/categories' && method === 'POST') {
    const user = await ensureOwner()
    const name = cleanText(input.name, 'Category', 50, { required: true })
    await dbRun(env, `INSERT OR IGNORE INTO restaurant_menu_categories (id,restaurant_id,name,created_at)
      VALUES (?,?,?,?)`, crypto.randomUUID(), user.restaurant_id, name, new Date().toISOString())
    const categories = await dbAll(env, `SELECT name FROM restaurant_menu_categories WHERE restaurant_id=?
      UNION SELECT DISTINCT category AS name FROM menu_items WHERE restaurant_id=? ORDER BY name COLLATE NOCASE`,
    user.restaurant_id, user.restaurant_id)
    return json({ categories: categories.map((item) => item.name) }, 201)
  }
  if (menuPath && method === 'POST') {
    const user = await ensureOwner()
    const name = cleanText(input.name, 'Item name', 100, { required: true })
    const category = cleanText(input.category, 'Category', 50, { required: true })
    const description = cleanText(input.description || '', 'Item description', 300)
    const promotionLabel = cleanText(input.promotionLabel || '', 'Promotion label', 80)
    const price = Number(input.price)
    const stockQuantity = input.stockQuantity === '' || input.stockQuantity === 'null' || input.stockQuantity === undefined
      ? null
      : Number(input.stockQuantity)
    if (!Number.isSafeInteger(price) || price < 1 || price > 10000000) fail(400, 'Enter a valid price greater than zero.')
    if (stockQuantity !== null && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000)) {
      fail(400, 'Enter a valid stock quantity between 0 and 1,000,000, or leave it blank for unlimited stock.')
    }
    const restaurant = await getRestaurant(env, user.restaurant_id)
    const imagePath = input.image instanceof File && input.image.size ? await uploadImage(env, input.image) : ''
    const id = crypto.randomUUID()
    try {
      const count = await dbFirst(env, 'SELECT COUNT(*) AS count FROM menu_items WHERE restaurant_id=?', user.restaurant_id)
      if (restaurant.plan_max_products > 0 && count.count >= restaurant.plan_max_products) fail(403, `Your subscription plan allows up to ${restaurant.plan_max_products} menu products. Contact the platform administrator to change your plan.`)
      await dbRun(env, `INSERT OR IGNORE INTO restaurant_menu_categories (id,restaurant_id,name,created_at)
        VALUES (?,?,?,?)`, crypto.randomUUID(), user.restaurant_id, category, new Date().toISOString())
      await dbRun(env, `INSERT INTO menu_items (id,restaurant_id,name,category,description,price,image_path,promotion_label,stock_quantity,created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)`, id, user.restaurant_id, name, category, description, price, imagePath, promotionLabel, stockQuantity, new Date().toISOString())
      return json({ item: await dbFirst(env, 'SELECT * FROM menu_items WHERE id=? AND restaurant_id=?', id, user.restaurant_id) }, 201)
    } catch (error) {
      await deleteImage(env, imagePath)
      throw error
    }
  }
  const menuItemRoute = route('/api/owner/menu/:id')
  const menuItemStockRoute = route('/api/owner/menu/:id/stock')
  if (menuItemStockRoute && method === 'PATCH') {
    const user = await ensureOwner()
    const stockQuantity = input.stockQuantity === null || input.stockQuantity === '' || input.stockQuantity === 'null'
      ? null
      : Number(input.stockQuantity)
    if (stockQuantity !== null && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000)) {
      fail(400, 'Enter a valid stock quantity between 0 and 1,000,000, or leave it blank for unlimited stock.')
    }
    const result = await dbRun(env, 'UPDATE menu_items SET stock_quantity=? WHERE id=? AND restaurant_id=?',
      stockQuantity, menuItemStockRoute.id, user.restaurant_id)
    if (!result.meta.changes) fail(404, 'Menu item not found.')
    return json({ item: await dbFirst(env, 'SELECT * FROM menu_items WHERE id=? AND restaurant_id=?',
      menuItemStockRoute.id, user.restaurant_id) })
  }
  if (menuItemRoute && method === 'PATCH') {
    const user = await ensureOwner()
    const current = await dbFirst(env, 'SELECT * FROM menu_items WHERE id=? AND restaurant_id=?', menuItemRoute.id, user.restaurant_id)
    if (!current) fail(404, 'Menu item not found.')
    const name = cleanText(input.name, 'Item name', 100, { required: true })
    const category = cleanText(input.category, 'Category', 50, { required: true })
    const description = cleanText(input.description || '', 'Item description', 300)
    const promotionLabel = cleanText(input.promotionLabel || '', 'Promotion label', 80)
    const price = Number(input.price)
    if (!Number.isSafeInteger(price) || price < 1 || price > 10000000) fail(400, 'Enter a valid price greater than zero.')
    const stockQuantity = input.stockQuantity === undefined
      ? current.stock_quantity
      : input.stockQuantity === '' || input.stockQuantity === null || input.stockQuantity === 'null' ? null : Number(input.stockQuantity)
    if (stockQuantity !== null && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000)) {
      fail(400, 'Enter a valid stock quantity between 0 and 1,000,000, or leave it blank for unlimited stock.')
    }
    const imagePath = input.image instanceof File && input.image.size ? await uploadImage(env, input.image) : current.image_path
    const isAvailable = input.isAvailable === 'false' ? 0 : 1
    await dbRun(env, `UPDATE menu_items SET name=?,category=?,description=?,price=?,image_path=?,promotion_label=?,is_available=?,stock_quantity=?
      WHERE id=? AND restaurant_id=?`, name, category, description, price, imagePath, promotionLabel, isAvailable, stockQuantity, menuItemRoute.id, user.restaurant_id)
    await dbRun(env, `INSERT OR IGNORE INTO restaurant_menu_categories (id,restaurant_id,name,created_at)
      VALUES (?,?,?,?)`, crypto.randomUUID(), user.restaurant_id, category, new Date().toISOString())
    if (imagePath !== current.image_path) await deleteImage(env, current.image_path)
    return json({ item: await dbFirst(env, 'SELECT * FROM menu_items WHERE id=? AND restaurant_id=?', menuItemRoute.id, user.restaurant_id) })
  }
  if (menuItemRoute && method === 'DELETE') {
    const user = await ensureOwner()
    const current = await dbFirst(env, 'SELECT image_path FROM menu_items WHERE id=? AND restaurant_id=?', menuItemRoute.id, user.restaurant_id)
    if (!current) fail(404, 'Menu item not found.')
    await dbRun(env, 'DELETE FROM menu_items WHERE id=? AND restaurant_id=?', menuItemRoute.id, user.restaurant_id)
    await deleteImage(env, current.image_path)
    return new Response(null, { status: 204 })
  }

  if (path === '/api/owner/orders' && method === 'GET') {
    const user = await ensureOwner()
    return json({ orders: await getOrderList(env, user.restaurant_id) })
  }
  if (path === '/api/owner/reviews' && method === 'GET') {
    const user = await ensureOwner()
    const restaurantId = user.restaurant_id
    const summary = await dbFirst(env, `SELECT
      (SELECT COUNT(*) FROM store_reviews WHERE restaurant_id=?) AS review_count,
      (SELECT ROUND(AVG(service_rating),2) FROM store_reviews WHERE restaurant_id=?) AS service_average,
      (SELECT ROUND(AVG(rating),2) FROM (
        SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=?
        UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=?
      )) AS average_rating,
      (SELECT COUNT(*) FROM (
        SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=?
        UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=?
      )) AS rating_count`,
    restaurantId, restaurantId, restaurantId, restaurantId, restaurantId, restaurantId)
    const products = await dbAll(env, `SELECT product_id,product_name,ROUND(AVG(rating),2) AS average_rating,
      COUNT(*) AS rating_count FROM product_reviews WHERE restaurant_id=?
      GROUP BY product_id,product_name ORDER BY average_rating DESC,product_name`, restaurantId)
    const reviews = await dbAll(env, `SELECT sr.id,sr.service_rating,sr.note,sr.created_at,
      c.full_name AS customer_name,c.phone AS customer_phone FROM store_reviews sr
      JOIN customers c ON c.id=sr.customer_id WHERE sr.restaurant_id=? ORDER BY sr.created_at DESC LIMIT 100`,
    restaurantId)
    const productReviews = reviews.length
      ? await dbAll(env, `SELECT review_id,product_name,rating FROM product_reviews
        WHERE review_id IN (${reviews.map(() => '?').join(',')}) ORDER BY product_name`,
      ...reviews.map((review) => review.id))
      : []
    const productsByReview = new Map()
    for (const product of productReviews) {
      const list = productsByReview.get(product.review_id) || []
      list.push({ name: product.product_name, rating: product.rating })
      productsByReview.set(product.review_id, list)
    }
    return json({
      report: {
        summary,
        products,
        reviews: reviews.map((review) => ({ ...review, products: productsByReview.get(review.id) || [] })),
      },
    })
  }
  const ownerProofRoute = route('/api/owner/orders/:id/payment-proof')
  if (ownerProofRoute && method === 'GET') {
    const user = await ensureOwner()
    const order = await dbFirst(env, 'SELECT payment_proof_path FROM orders WHERE id=? AND restaurant_id=?', ownerProofRoute.id, user.restaurant_id)
    if (!order?.payment_proof_path) fail(404, 'Payment proof not found.')
    return sendPrivateProof(env, order.payment_proof_path)
  }
  if (path === '/api/owner/customers' && method === 'GET') {
    const user = await ensureOwner()
    const customers = await dbAll(env, `SELECT c.id,c.full_name,c.phone,c.created_at,
      COUNT(o.id) AS order_count,MAX(o.created_at) AS latest_order_at,
      b.reason AS blocked_reason,b.created_at AS blocked_at
      FROM customers c LEFT JOIN orders o ON o.restaurant_id=c.restaurant_id AND o.customer_id=c.id
      LEFT JOIN customer_blocks b ON b.restaurant_id=c.restaurant_id AND b.customer_id=c.id
      WHERE c.restaurant_id=? GROUP BY c.id ORDER BY latest_order_at DESC,c.full_name`, user.restaurant_id)
    return json({ customers })
  }
  const ownerCustomerBlock = route('/api/owner/customers/:id/block')
  if (ownerCustomerBlock && method === 'POST') {
    const user = await ensureOwner()
    const customer = await dbFirst(env, 'SELECT id FROM customers WHERE id=? AND restaurant_id=?', ownerCustomerBlock.id, user.restaurant_id)
    if (!customer) fail(404, 'Customer not found.')
    const reason = cleanText(input.reason, 'Block reason', 300, { required: true })
    await dbRun(env, `INSERT INTO customer_blocks (restaurant_id,customer_id,reason,created_at) VALUES (?,?,?,?)
      ON CONFLICT (restaurant_id,customer_id) DO UPDATE SET reason=excluded.reason,created_at=excluded.created_at`,
    user.restaurant_id, customer.id, reason, new Date().toISOString())
    return json({ ok: true })
  }
  if (ownerCustomerBlock && method === 'DELETE') {
    const user = await ensureOwner()
    const result = await dbRun(env, 'DELETE FROM customer_blocks WHERE restaurant_id=? AND customer_id=?', user.restaurant_id, ownerCustomerBlock.id)
    if (!result.meta.changes) fail(404, 'Customer block not found.')
    return new Response(null, { status: 204 })
  }
  if (path === '/api/owner/orders' && method === 'POST') {
    const user = await ensureOwner()
    const restaurant = await getRestaurant(env, user.restaurant_id)
    if (!isSubscriptionActive(restaurant)) fail(403, 'An active subscription is required to create POS orders.')
    const order = await createOrder(env, restaurant, input, 'pos')
    await notifyWorkerRestaurant(env, user.restaurant_id, order.branch_id, {
      type: 'new_order',
      title: `POS order #${order.order_number} recorded`,
      body: `A new ${order.fulfillment_type.replaceAll('_', ' ')} order was recorded for ৳${order.total}.`,
      href: '/owner?section=orders',
    }, ctx, { type: 'user', id: user.id })
    return json({ order }, 201)
  }
  const ownerOrderRoute = route('/api/owner/orders/:id')
  if (ownerOrderRoute && method === 'PATCH') {
    const user = await ensureOwner()
    const order = await dbFirst(env, 'SELECT * FROM orders WHERE id=? AND restaurant_id=?', ownerOrderRoute.id, user.restaurant_id)
    if (!order) fail(404, 'Order not found.')
    const status = cleanText(input.status, 'Order status', 20, { required: true })
    if (!['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'].includes(status)) fail(400, 'Choose a valid order status.')
    const requestedPaymentStatus = input.paymentStatus === undefined ? order.payment_status : cleanText(input.paymentStatus, 'Payment status', 20)
    if (!['unpaid', 'paid', 'refunded'].includes(requestedPaymentStatus)) fail(400, 'Choose a valid payment status.')
    const requestedPaymentMethod = input.paymentMethod === undefined ? order.payment_method : cleanText(input.paymentMethod, 'Payment method', 30)
    const autoCashCompletion = status === 'completed' && !order.requires_prepayment && order.payment_status !== 'paid'
    const paymentStatus = autoCashCompletion || status === 'completed' && order.payment_status === 'paid'
      ? 'paid'
      : requestedPaymentStatus
    const paymentMethod = autoCashCompletion
      ? 'Cash'
      : status === 'completed' && order.payment_status === 'paid'
        ? order.payment_method || 'Cash'
        : requestedPaymentMethod
    if (paymentStatus === 'paid' && !paymentMethod) fail(400, 'Choose how the payment was received.')
    if (order.source === 'store' && order.requires_prepayment && paymentStatus !== 'paid' && !['pending', 'cancelled'].includes(status)) {
      fail(409, 'Verify the customer payment before confirming or preparing this order.')
    }
    const estimatedReadyAt = status === 'preparing' && status !== order.status
      ? new Date(Date.now() + Number(order.preparation_time_minutes || 20) * 60_000).toISOString()
      : order.estimated_ready_at
    try {
      const statements = []
      if (status === 'cancelled') statements.push(env.DB.prepare(`UPDATE menu_items SET stock_quantity=stock_quantity+(
        SELECT COALESCE(SUM(quantity),0) FROM order_items WHERE order_id=? AND menu_item_id=menu_items.id AND stock_deducted=1
      ) WHERE stock_quantity IS NOT NULL AND id IN (
        SELECT menu_item_id FROM order_items WHERE order_id=? AND stock_deducted=1
      ) AND EXISTS (SELECT 1 FROM orders WHERE id=? AND status!='cancelled')`)
        .bind(order.id, order.id, order.id))
      statements.push(
        env.DB.prepare('UPDATE orders SET status=?,payment_status=?,payment_method=?,estimated_ready_at=? WHERE id=? AND restaurant_id=?')
          .bind(status, paymentStatus, paymentMethod, estimatedReadyAt, ownerOrderRoute.id, user.restaurant_id),
        env.DB.prepare('UPDATE order_seats SET is_reserved=? WHERE order_id=?')
          .bind(['completed', 'cancelled'].includes(status) ? 0 : 1, order.id),
      )
      await env.DB.batch(statements)
    } catch (error) {
      if (String(error.message).includes('order_seats.table_id')
        || String(error.message).includes('idx_order_seats_active_table_seat')) {
        fail(409, 'One or more seats have been booked by another order. The order status was not changed.')
      }
      throw error
    }
    if (status !== order.status || paymentStatus !== order.payment_status) {
      const customer = order.customer_id
        ? await dbFirst(env, 'SELECT global_customer_id FROM customers WHERE id=? AND restaurant_id=?', order.customer_id, user.restaurant_id)
        : null
      if (customer?.global_customer_id) {
        await createWorkerNotification(env, { type: 'customer', id: customer.global_customer_id, restaurantId: user.restaurant_id }, {
          type: 'order_status',
          title: `Order #${order.order_number} updated`,
          body: `Your order status is now ${status.replaceAll('_', ' ')}${paymentStatus !== order.payment_status ? ` · Payment ${paymentStatus}` : ''}.`,
          href: '/customer/profile',
        }, ctx)
      }
    }
    return json({ order: await dbFirst(env, 'SELECT * FROM orders WHERE id=? AND restaurant_id=?', ownerOrderRoute.id, user.restaurant_id) })
  }

  const storeSeatsRoute = route('/api/store/:slug/seats')
  if (storeSeatsRoute && method === 'GET') {
    const restaurant = await findAvailableStore(env, storeSeatsRoute.slug)
    if (!restaurant) fail(404, 'This restaurant store is not available.')
    const branchId = cleanText(url.searchParams.get('branch') || '', 'Branch', 80, { required: true })
    const branch = await dbFirst(env, 'SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1',
      branchId, restaurant.id)
    if (!branch) fail(404, 'Choose an active restaurant branch.')
    const tables = await dbAll(env, `SELECT id,branch_id,table_number,name,capacity FROM dining_tables
      WHERE restaurant_id=? AND branch_id=? AND is_active=1 ORDER BY table_number`, restaurant.id, branch.id)
    return json({ tables: await addTableSeatAvailability(env, restaurant.id, tables) })
  }
  const storeRoute = route('/api/store/:slug')
  if (storeRoute && method === 'GET') {
    const restaurant = await findAvailableStore(env, storeRoute.slug)
    if (!restaurant) fail(404, 'This restaurant store is not available.')
    const requestedTableToken = cleanText(url.searchParams.get('table') || '', 'Table QR token', 100)
    const requestedBranchId = cleanText(url.searchParams.get('branch') || '', 'Branch', 80)
    const qrTable = requestedTableToken
      ? await dbFirst(env, `SELECT t.id,t.branch_id,t.table_number,t.name,b.name AS branch_name
        FROM dining_tables t JOIN restaurant_branches b ON b.id=t.branch_id
        WHERE t.restaurant_id=? AND t.qr_token=? AND t.is_active=1 AND b.is_active=1`, restaurant.id, requestedTableToken)
      : null
    if (requestedTableToken && !qrTable) fail(404, 'This dining table QR code is not available.')
    if (qrTable && requestedBranchId && requestedBranchId !== qrTable.branch_id) fail(400, 'The selected branch does not match this table QR code.')
    const selectedBranchId = qrTable?.branch_id || requestedBranchId
    const selectedBranch = selectedBranchId
      ? await dbFirst(env, 'SELECT id,name,code FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1', selectedBranchId, restaurant.id)
      : await dbFirst(env, 'SELECT id,name,code FROM restaurant_branches WHERE restaurant_id=? AND is_primary=1 AND is_active=1', restaurant.id)
    if (!selectedBranch) fail(404, 'Choose an active restaurant branch.')
    const branches = await dbAll(env, `SELECT id,name,code FROM restaurant_branches
      WHERE restaurant_id=? AND is_active=1 ORDER BY is_primary DESC,name`, restaurant.id)
    const rawTables = await dbAll(env, `SELECT id,branch_id,table_number,name,capacity FROM dining_tables
      WHERE restaurant_id=? AND branch_id=? AND is_active=1 ORDER BY table_number`, restaurant.id, selectedBranch.id)
    const tables = await addTableSeatAvailability(env, restaurant.id, rawTables)
    const date = dhakaDate()
    await dbRun(env, `INSERT INTO store_daily_views (restaurant_id,view_date,view_count)
      VALUES (?,?,1) ON CONFLICT (restaurant_id,view_date) DO UPDATE SET view_count=view_count+1
      `, restaurant.id, date)
    const menu = await dbAll(env, `SELECT id,name,category,description,price,image_path,promotion_label,stock_quantity FROM menu_items
      WHERE restaurant_id=? AND is_available=1 ORDER BY category,name`, restaurant.id)
    const paymentMethods = (restaurant.prepayment_required || restaurant.scheduled_prepayment_required)
      ? await dbAll(env, `SELECT p.id,p.name,a.receive_number FROM restaurant_payment_accounts a
        JOIN mfs_providers p ON p.id=a.provider_id WHERE a.restaurant_id=? AND a.is_active=1 AND p.is_active=1 ORDER BY p.name`, restaurant.id)
      : []
    return json({
      restaurant: {
        id: restaurant.id, name: restaurant.name, slug: restaurant.slug, phone: restaurant.phone,
        address: restaurant.address, division: restaurant.division, district: restaurant.district, area: restaurant.area,
        detail_location: restaurant.detail_location, description: restaurant.description, logo_path: restaurant.logo_path,
        promotion_text: restaurant.promotion_text,
        tax_rate: restaurant.tax_rate, fulfillment_mode: restaurant.fulfillment_mode,
        preparation_time_minutes: restaurant.preparation_time_minutes,
        prepayment_required: restaurant.prepayment_required, payment_instructions: restaurant.payment_instructions,
        scheduled_orders_enabled: restaurant.scheduled_orders_enabled,
        scheduled_prepayment_required: restaurant.scheduled_prepayment_required,
        is_store_open: isStoreOpenNow(restaurant),
        opening_schedule: restaurant.opening_schedule,
        payment_qr_path: restaurant.payment_qr_path,
        daily_order_limit: restaurant.plan_daily_order_limit,
        max_seats_per_order: restaurant.max_seats_per_order,
      },
      menu,
      paymentMethods,
      branches,
      selectedBranch,
      tables,
      selectedTable: qrTable ? tables.find((table) => table.id === qrTable.id) || { ...qrTable, reserved_seats: [] } : null,
      orderUsage: await getDailyOrderUsage(env, restaurant.id, restaurant.plan_daily_order_limit),
    }, 200, { 'cache-control': 'no-store' })
  }
  const storePresenceRoute = route('/api/store/:slug/presence')
  if (storePresenceRoute && method === 'POST') {
    const restaurant = await findAvailableStore(env, storePresenceRoute.slug)
    if (!restaurant) fail(404, 'This restaurant store is not available.')
    const visitorId = cleanText(input.visitorId, 'Visitor id', 36, { required: true })
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(visitorId)) fail(400, 'Visitor id is invalid.')
    await dbRun(env, `INSERT INTO store_live_visitors (restaurant_id,visitor_id,last_seen_at) VALUES (?,?,?)
      ON CONFLICT (restaurant_id,visitor_id) DO UPDATE SET last_seen_at=excluded.last_seen_at`,
    restaurant.id, visitorId, Date.now())
    return json({ ok: true })
  }
  const customerOrdersRoute = route('/api/store/:slug/customer/orders')
  if (customerOrdersRoute && method === 'GET') {
    const restaurant = await findAvailableStore(env, customerOrdersRoute.slug)
    if (!restaurant) fail(404, 'This restaurant store is not available.')
    const customer = await currentStoreCustomer(env, ctx.session, restaurant)
    if (!customer) fail(401, 'Sign in with your Google account to view orders.')
    return json({ orders: await readCustomerOrders(env, restaurant, customer) })
  }
  const customerReviewRoute = route('/api/store/:slug/customer/orders/:orderId/review')
  if (customerReviewRoute && method === 'POST') {
    const restaurant = await findAvailableStore(env, customerReviewRoute.slug)
    if (!restaurant) fail(404, 'This restaurant store is not available.')
    const customer = await currentStoreCustomer(env, ctx.session, restaurant)
    if (!customer) fail(401, 'Sign in with your Google account to leave feedback.')
    const order = await dbFirst(env, `SELECT id FROM orders WHERE id=? AND restaurant_id=? AND customer_id=?
      AND source='store' AND status='completed'`, customerReviewRoute.orderId, restaurant.id, customer.id)
    if (!order) fail(409, 'Feedback is available after this customer order is completed.')
    if (await dbFirst(env, 'SELECT id FROM store_reviews WHERE order_id=?', order.id)) {
      fail(409, 'Feedback has already been submitted for this order.')
    }
    const serviceRating = Number(input.serviceRating)
    if (!Number.isInteger(serviceRating) || serviceRating < 1 || serviceRating > 5) fail(400, 'Rate the restaurant service from 1 to 5.')
    const note = cleanText(input.note || '', 'Feedback note', 1000)
    const purchasedProducts = await dbAll(env, `SELECT menu_item_id,MAX(item_name) AS item_name
      FROM order_items WHERE order_id=? AND menu_item_id IS NOT NULL GROUP BY menu_item_id`, order.id)
    const productRatings = input.productRatings
    if (!Array.isArray(productRatings) || productRatings.length !== purchasedProducts.length) {
      fail(400, 'Rate each food item included in this order.')
    }
    const ratingsByProduct = new Map()
    for (const productRating of productRatings) {
      if (!productRating || typeof productRating.productId !== 'string' || ratingsByProduct.has(productRating.productId)) {
        fail(400, 'Product ratings are invalid.')
      }
      const rating = Number(productRating.rating)
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, 'Rate each food item from 1 to 5.')
      ratingsByProduct.set(productRating.productId, rating)
    }
    if (purchasedProducts.some((product) => !ratingsByProduct.has(product.menu_item_id))) {
      fail(400, 'Rate each food item included in this order.')
    }
    const reviewId = crypto.randomUUID()
    const createdAt = new Date().toISOString()
    const statements = [
      env.DB.prepare(`INSERT INTO store_reviews
        (id,restaurant_id,customer_id,order_id,service_rating,note,created_at) VALUES (?,?,?,?,?,?,?)`)
        .bind(reviewId, restaurant.id, customer.id, order.id, serviceRating, note, createdAt),
      ...purchasedProducts.map((product) => env.DB.prepare(`INSERT INTO product_reviews
        (id,restaurant_id,review_id,product_id,product_name,rating,created_at) VALUES (?,?,?,?,?,?,?)`)
        .bind(crypto.randomUUID(), restaurant.id, reviewId, product.menu_item_id, product.item_name,
          ratingsByProduct.get(product.menu_item_id), createdAt)),
    ]
    await env.DB.batch(statements)
    await notifyWorkerRestaurant(env, restaurant.id, null, {
      type: 'customer_review',
      title: 'New customer review',
      body: `${customer.full_name} left feedback for a recent order.`,
      href: '/owner?section=reviews',
    }, ctx)
    return json({ ok: true }, 201)
  }
  const storeOrderRoute = route('/api/store/:slug/orders')
  if (storeOrderRoute && method === 'POST') {
    const restaurant = await findAvailableStore(env, storeOrderRoute.slug)
    if (!restaurant) fail(404, 'This restaurant store is not available.')
    if (!isStoreOpenNow(restaurant)) fail(409, 'This store is currently closed and cannot accept orders.')
    if (typeof input.items === 'string') {
      try { input.items = JSON.parse(input.items) } catch { fail(400, 'Order items are invalid.') }
    }
    const validFulfillment = restaurant.fulfillment_mode === 'pickup_only'
      ? ['pickup', 'dine_in'].includes(input.fulfillmentType) : ['delivery', 'pickup', 'dine_in'].includes(input.fulfillmentType)
    if (!validFulfillment) fail(400, 'Choose a valid order type.')
    cleanText(input.deliveryAddress || '', 'Delivery address', 500, { required: input.fulfillmentType === 'delivery' })
    cleanText(input.notes || '', 'Order note', 500)
    await validateOrderItems(env, restaurant.id, input.items)
    if (restaurant.prepayment_required || (input.scheduledAt && restaurant.scheduled_prepayment_required)) {
      cleanText(input.paymentReference, 'Payment transaction reference', 100, { required: true })
      cleanText(input.paymentSenderNumber, 'Sender mobile number', 40, { required: true })
      cleanText(input.paymentMethodId, 'Payment method', 80, { required: true })
    }
    const globalCustomer = await findGlobalCustomer(env, ctx.session)
    if (!globalCustomer) fail(401, 'Sign in with your FoodWell customer account to place an order.')
    const customer = await globalStoreProfile(env, restaurant, globalCustomer)
    const order = await createOrder(env, restaurant, { ...input, customerName: customer.full_name, customerPhone: customer.phone }, 'store', customer.id)
    const ahead = await dbFirst(env, `SELECT COUNT(*) AS count FROM orders WHERE restaurant_id=? AND order_day=?
      AND daily_serial<? AND status NOT IN ('completed','cancelled')`, restaurant.id, order.order_day, order.daily_serial)
    await notifyWorkerRestaurant(env, restaurant.id, order.branch_id, {
      type: 'new_order',
      title: `New online order #${order.order_number}`,
      body: `${customer.full_name} placed a ${order.fulfillment_type.replaceAll('_', ' ')} order for ৳${order.total}.`,
      href: '/owner?section=orders',
    }, ctx)
    await createWorkerNotification(env, { type: 'customer', id: globalCustomer.id, restaurantId: restaurant.id }, {
      type: 'order_received',
      title: `Order #${order.order_number} received`,
      body: `${restaurant.name} received your order for ৳${order.total}.`,
      href: '/customer/profile',
    }, ctx)
    return json({
      customer: { id: customer.id, name: customer.full_name, phone: customer.phone },
      order: {
        number: order.order_number, serial: order.daily_serial, orderDay: order.order_day, status: order.status,
        paymentStatus: order.payment_status, activeOrdersAhead: ahead.count,
        paymentMethod: order.payment_method, paymentReference: order.payment_reference,
        paymentSenderNumber: order.payment_sender_number,
        paymentReceiverNumber: order.payment_receiver_number,
        preparationTimeMinutes: order.preparation_time_minutes,
        paymentInstructions: (restaurant.prepayment_required || (order.scheduled_at && restaurant.scheduled_prepayment_required)) ? restaurant.payment_instructions : '',
        paymentQrPath: (restaurant.prepayment_required || (order.scheduled_at && restaurant.scheduled_prepayment_required)) ? restaurant.payment_qr_path : '',
        subtotal: order.subtotal, tax: order.tax, total: order.total,
      },
    }, 201)
  }

  if (path === '/api/admin/payments' && method === 'GET') {
    await ensureAdmin()
    const [methods, subscriptionPayments] = await Promise.all([
      dbAll(env, 'SELECT * FROM mfs_providers ORDER BY name'),
      dbAll(env, `SELECT sp.*,r.name AS restaurant_name,r.slug,u.full_name AS owner_name,u.email AS owner_email,
        p.name AS plan_name,p.monthly_price
        FROM subscription_payments sp JOIN restaurants r ON r.id=sp.restaurant_id
        JOIN users u ON u.id=r.owner_user_id JOIN plans p ON p.id=sp.plan_id
        ORDER BY CASE sp.status WHEN 'pending' THEN 0 WHEN 'cancelled' THEN 1 ELSE 2 END,sp.created_at DESC`),
    ])
    return json({ methods, subscriptionPayments })
  }
  if (path === '/api/admin/payment-methods' && method === 'POST') {
    await ensureAdmin()
    const name = cleanText(input.name, 'MFS provider name', 40, { required: true })
    const receiveNumber = normalizePhone(input.receiveNumber)
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    try {
      await dbRun(env, 'INSERT INTO mfs_providers (id,name,platform_receive_number,created_at,updated_at) VALUES (?,?,?,?,?)',
        id, name, receiveNumber, now, now)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That MFS provider already exists.')
      throw error
    }
    return json({ method: await dbFirst(env, 'SELECT * FROM mfs_providers WHERE id=?', id) }, 201)
  }
  const adminPaymentMethodRoute = route('/api/admin/payment-methods/:id')
  if (adminPaymentMethodRoute && method === 'PATCH') {
    await ensureAdmin()
    const existing = await dbFirst(env, 'SELECT * FROM mfs_providers WHERE id=?', adminPaymentMethodRoute.id)
    if (!existing) fail(404, 'MFS provider not found.')
    const name = cleanText(input.name ?? existing.name, 'MFS provider name', 40, { required: true })
    const receiveNumber = normalizePhone(input.receiveNumber ?? existing.platform_receive_number)
    let isActive = existing.is_active
    if (input.isActive !== undefined) {
      if (![true, false, 0, 1, 'true', 'false'].includes(input.isActive)) fail(400, 'Choose whether this MFS provider is active.')
      isActive = [true, 1, 'true'].includes(input.isActive) ? 1 : 0
    }
    if (!isActive) {
      const dependentStore = await dbFirst(env, `SELECT r.name FROM restaurants r
        JOIN restaurant_payment_accounts a ON a.restaurant_id=r.id AND a.provider_id=? AND a.is_active=1
        WHERE r.prepayment_required=1 AND NOT EXISTS (
          SELECT 1 FROM restaurant_payment_accounts other JOIN mfs_providers active ON active.id=other.provider_id AND active.is_active=1
          WHERE other.restaurant_id=r.id AND other.is_active=1 AND other.provider_id!=?
        ) LIMIT 1`, existing.id, existing.id)
      if (dependentStore) fail(409, `Add another active store payment account for ${dependentStore.name} or turn off customer prepayment before disabling this provider.`)
    }
    try {
      await dbRun(env, 'UPDATE mfs_providers SET name=?,platform_receive_number=?,is_active=?,updated_at=? WHERE id=?',
        name, receiveNumber, isActive, new Date().toISOString(), adminPaymentMethodRoute.id)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That MFS provider already exists.')
      throw error
    }
    return json({ method: await dbFirst(env, 'SELECT * FROM mfs_providers WHERE id=?', adminPaymentMethodRoute.id) })
  }
  const subscriptionPaymentRoute = route('/api/admin/subscription-payments/:id')
  if (subscriptionPaymentRoute && method === 'PATCH') {
    const admin = await ensureAdmin()
    const payment = await dbFirst(env, 'SELECT * FROM subscription_payments WHERE id=?', subscriptionPaymentRoute.id)
    if (!payment) fail(404, 'Subscription payment not found.')
    if (payment.status !== 'pending') fail(409, 'This subscription payment has already been reviewed.')
    const action = cleanText(input.action, 'Payment review action', 20, { required: true })
    const reviewNote = cleanText(input.reviewNote || '', 'Review note', 300)
    const reviewedAt = new Date().toISOString()
    if (action === 'cancel') {
      const results = await env.DB.batch([
        env.DB.prepare(`UPDATE subscription_payments SET status='cancelled',review_note=?,reviewed_at=?,reviewed_by=?
          WHERE id=? AND status='pending'`).bind(reviewNote, reviewedAt, admin.id, payment.id),
        env.DB.prepare(`UPDATE restaurants SET subscription_status=CASE
          WHEN subscription_expires_at IS NOT NULL AND subscription_expires_at>? THEN 'active' ELSE 'expired' END,
          subscription_requested_at=NULL,subscription_note=?
          WHERE id=? AND EXISTS (SELECT 1 FROM subscription_payments WHERE id=? AND status='cancelled' AND reviewed_at=?)`)
          .bind(reviewedAt, reviewNote || 'Subscription payment cancelled', payment.restaurant_id, payment.id, reviewedAt),
      ])
      if (!results[0].meta.changes) fail(409, 'This subscription payment has already been reviewed.')
      const owner = await dbFirst(env, 'SELECT owner_user_id FROM restaurants WHERE id=?', payment.restaurant_id)
      if (owner) await createWorkerNotification(env, { type: 'user', id: owner.owner_user_id, restaurantId: payment.restaurant_id }, {
        type: 'subscription_payment',
        title: 'Subscription payment cancelled',
        body: reviewNote || 'Your subscription payment was cancelled. Contact support if you need help.',
        href: '/owner?section=subscription',
      }, ctx)
      return json({ payment: await dbFirst(env, 'SELECT * FROM subscription_payments WHERE id=?', payment.id) })
    }
    if (action !== 'accept') fail(400, 'Choose accept or cancel.')
    const restaurant = await getRestaurant(env, payment.restaurant_id)
    if (restaurant.subscription_status === 'suspended' || !restaurant.is_active) {
      fail(409, 'This store is suspended. Restore eligibility before verifying its subscription payment.')
    }
    const start = restaurant.subscription_expires_at && new Date(restaurant.subscription_expires_at) > new Date()
      ? new Date(restaurant.subscription_expires_at) : new Date()
    const end = new Date(start)
    end.setUTCMonth(end.getUTCMonth() + payment.months)
    const startedAt = restaurant.subscription_started_at || reviewedAt
    const eventId = crypto.randomUUID()
    const eventNote = `Verified ${payment.provider_name} transaction ${payment.transaction_id}${reviewNote ? ` · ${reviewNote}` : ''}`
    const referral = await dbFirst(env, 'SELECT referral_code_id,commission_per_month FROM restaurant_referrals WHERE restaurant_id=?', payment.restaurant_id)
    const paidMonths = Number(payment.paid_months) || payment.months
    const commissionAmount = referral ? referral.commission_per_month * paidMonths : 0
    if (referral && !Number.isSafeInteger(commissionAmount)) fail(400, 'Referral commission amount is invalid.')
    const statements = [
      env.DB.prepare(`INSERT INTO subscription_events (id,restaurant_id,admin_user_id,action,plan_id,note,created_at)
        SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM subscription_payments WHERE id=? AND status='pending')`)
        .bind(eventId, payment.restaurant_id, admin.id, 'approve', payment.plan_id, eventNote, reviewedAt, payment.id),
      env.DB.prepare(`UPDATE subscription_payments SET status='accepted',review_note=?,reviewed_at=?,reviewed_by=?,subscription_event_id=?
        WHERE id=? AND status='pending' AND EXISTS (SELECT 1 FROM subscription_events WHERE id=?)`)
        .bind(reviewNote, reviewedAt, admin.id, eventId, payment.id, eventId),
      env.DB.prepare(`UPDATE restaurants SET subscription_status='active',plan_id=?,is_active=1,
        subscription_started_at=?,subscription_expires_at=?,subscription_requested_at=NULL,subscription_note=?
        WHERE id=? AND EXISTS (SELECT 1 FROM subscription_payments WHERE id=? AND status='accepted' AND subscription_event_id=?)`)
        .bind(payment.plan_id, startedAt, end.toISOString(), eventNote, payment.restaurant_id, payment.id, eventId),
    ]
    if (referral) {
      statements.push(env.DB.prepare(`INSERT INTO referral_commissions
        (id,subscription_event_id,restaurant_id,referral_code_id,months,commission_per_month,amount,created_at)
        SELECT ?,?,?,?,?,?,?,? WHERE EXISTS
          (SELECT 1 FROM subscription_payments WHERE id=? AND status='accepted' AND subscription_event_id=?)`)
        .bind(crypto.randomUUID(), eventId, payment.restaurant_id, referral.referral_code_id, paidMonths,
          referral.commission_per_month, commissionAmount, reviewedAt, payment.id, eventId))
    }
    const results = await env.DB.batch(statements)
    if (!results[0].meta.changes) fail(409, 'This subscription payment has already been reviewed.')
    const owner = await dbFirst(env, 'SELECT owner_user_id FROM restaurants WHERE id=?', payment.restaurant_id)
    if (owner) await createWorkerNotification(env, { type: 'user', id: owner.owner_user_id, restaurantId: payment.restaurant_id }, {
      type: 'subscription_payment',
      title: 'Subscription payment approved',
      body: 'Your subscription payment was verified. Your store plan is active.',
      href: '/owner?section=subscription',
    }, ctx)
    return json({ payment: await dbFirst(env, 'SELECT * FROM subscription_payments WHERE id=?', payment.id) })
  }

  if (path === '/api/admin/overview' && method === 'GET') {
    await ensureAdmin()
    const traffic = await getPlatformTraffic(env)
    const [restaurants, activeRestaurants, pendingSubscriptions, orders, revenue] = await Promise.all([
      dbFirst(env, 'SELECT COUNT(*) AS count FROM restaurants'),
      dbFirst(env, "SELECT COUNT(*) AS count FROM restaurants WHERE is_active=1 AND subscription_status='active'"),
      dbFirst(env, "SELECT COUNT(*) AS count FROM restaurants WHERE subscription_status='pending'"),
      dbFirst(env, 'SELECT COUNT(*) AS count FROM orders'),
      dbFirst(env, "SELECT COALESCE(SUM(total),0) AS amount FROM orders WHERE payment_status='paid' AND status!='cancelled'"),
    ])
    return json({ overview: { restaurants: restaurants.count, activeRestaurants: activeRestaurants.count, pendingSubscriptions: pendingSubscriptions.count, orders: orders.count, revenue: revenue.amount, viewsToday: traffic.viewsToday, liveVisitors: traffic.liveVisitors, storesAtOrderLimit: traffic.storesAtOrderLimit } })
  }
  if (path === '/api/admin/traffic' && method === 'GET') {
    await ensureAdmin()
    return json({ traffic: await getPlatformTraffic(env) })
  }
  if (path === '/api/admin/old-orders' && method === 'GET') {
    await ensureAdmin()
    const cutoff = getOrderRetentionCutoff()
    const [total, orders] = await Promise.all([
      dbFirst(env, 'SELECT COUNT(*) AS count FROM orders WHERE created_at < ?', cutoff),
      dbAll(env, `SELECT o.id,o.restaurant_id,o.order_number,o.daily_serial,o.customer_name,o.customer_phone,
        o.status,o.payment_status,o.total,o.created_at,r.name AS restaurant_name
        FROM orders o LEFT JOIN restaurants r ON r.id=o.restaurant_id
        WHERE o.created_at < ? ORDER BY o.created_at ASC LIMIT 100`, cutoff),
    ])
    return json({ cutoff, count: total.count, orders, hasMore: total.count > orders.length })
  }
  if (path === '/api/admin/old-orders/purge' && method === 'POST') {
    await ensureAdmin()
    return json({ deleted: await purgeExpiredOrders(env) })
  }
  const oldOrderRoute = route('/api/admin/old-orders/:id')
  if (oldOrderRoute && method === 'DELETE') {
    await ensureAdmin()
    const cutoff = getOrderRetentionCutoff()
    const order = await dbFirst(env, 'SELECT id,payment_proof_path,created_at FROM orders WHERE id=?', oldOrderRoute.id)
    if (!order) fail(404, 'Order history not found.')
    if (order.created_at >= cutoff) fail(409, 'Only order history older than 30 days can be permanently deleted.')
    if (order.payment_proof_path) await deleteImage(env, order.payment_proof_path, { privateImage: true })
    const result = await dbRun(env, 'DELETE FROM orders WHERE id=? AND created_at < ?', order.id, cutoff)
    if (!result.meta.changes) fail(409, 'This order history was already deleted or is not eligible for cleanup.')
    return json({ deleted: 1 })
  }
  if (path === '/api/admin/reports' && method === 'GET') {
    await ensureAdmin()
    return json(await getReportData(env, { range: validateReportRange(url.searchParams), page: reportPage(url.searchParams.get('page')) }))
  }
  if (path === '/api/admin/account/password' && method === 'PATCH') {
    const user = await ensureAdmin()
    const newPasswordLength = Number(input.newPasswordLength)
    if (!Number.isInteger(newPasswordLength) || newPasswordLength < 16 || newPasswordLength > 128) fail(400, 'New password must be between 16 and 128 characters.')
    const account = await dbFirst(env, 'SELECT password_hash FROM users WHERE id=? AND role=?', user.id, 'platform_admin')
    if (!account || !(await verifyPassword(env, { ...account, id: user.id }, input.currentPasswordSalt, input.currentPasswordProof))) fail(400, 'Current password is incorrect.')
    const newHash = await passwordHash(env, user.id, input.newPasswordSalt, input.newPasswordProof)
    await dbRun(env, 'UPDATE users SET password_hash=?,session_version=session_version+1 WHERE id=?', newHash, user.id)
    await setSession({ sessionVersion: user.session_version + 1 })
    return json({ ok: true })
  }
  if (path === '/api/admin/restaurants' && method === 'GET') {
    await ensureAdmin()
    const viewDate = dhakaDate()
    const restaurants = await dbAll(env, `SELECT r.id,r.name,r.slug,r.phone,r.address,r.description,r.logo_path,
      r.fulfillment_mode,r.tax_rate,r.prepayment_required,r.payment_instructions,r.payment_qr_path,r.is_active,
      COALESCE(p.max_products,0) AS max_products,COALESCE(p.daily_order_limit,0) AS daily_order_limit,
      (SELECT COUNT(*) FROM orders mo WHERE mo.restaurant_id=r.id AND mo.order_day=?) AS orders_today,
      CASE WHEN COALESCE(p.daily_order_limit,0)>0 AND
        (SELECT COUNT(*) FROM orders mo WHERE mo.restaurant_id=r.id AND mo.order_day=?)>=p.daily_order_limit THEN 1 ELSE 0 END AS order_limit_reached,
      (SELECT COUNT(*) FROM menu_items mi WHERE mi.restaurant_id=r.id) AS menu_count,
      COALESCE(v.view_count,0) AS views_today,
      (SELECT COUNT(*) FROM store_live_visitors lv WHERE lv.restaurant_id=r.id AND lv.last_seen_at>=?) AS live_visitors,
      CASE WHEN r.subscription_status='active' AND r.subscription_expires_at IS NOT NULL AND r.subscription_expires_at<=? THEN 'expired' ELSE r.subscription_status END AS subscription_status,
      r.subscription_requested_at,r.subscription_started_at,r.subscription_expires_at,r.trial_started_at,r.subscription_note,r.created_at,
      u.email AS owner_email,u.full_name AS owner_name,p.id AS plan_id,p.name AS plan_name,p.monthly_price,
      p.currency,rc.code AS referral_code,rc.referrer_name,
      rr.commission_per_month AS referral_commission_per_month,COUNT(DISTINCT o.id) AS order_count,
      (SELECT ROUND(AVG(rating),2) FROM (
        SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=r.id
        UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=r.id
      )) AS average_rating,
      (SELECT COUNT(*) FROM store_reviews WHERE restaurant_id=r.id) AS review_count,
      COALESCE(SUM(CASE WHEN o.payment_status='paid' AND o.status!='cancelled' THEN o.total ELSE 0 END),0) AS revenue
      FROM restaurants r JOIN users u ON u.id=r.owner_user_id LEFT JOIN plans p ON p.id=r.plan_id
      LEFT JOIN restaurant_referrals rr ON rr.restaurant_id=r.id LEFT JOIN referral_codes rc ON rc.id=rr.referral_code_id
      LEFT JOIN store_daily_views v ON v.restaurant_id=r.id AND v.view_date=?
      LEFT JOIN orders o ON o.restaurant_id=r.id GROUP BY r.id ORDER BY r.created_at DESC`,
    viewDate, viewDate, Date.now() - 60000, new Date().toISOString(), viewDate)
    return json({ restaurants })
  }
  if (path === '/api/admin/reviews' && method === 'GET') {
    await ensureAdmin()
    const stores = await dbAll(env, `SELECT r.id,r.name,r.slug,u.full_name AS owner_name,
      (SELECT ROUND(AVG(rating),2) FROM (
        SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=r.id
        UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=r.id
      )) AS average_rating,
      (SELECT COUNT(*) FROM store_reviews WHERE restaurant_id=r.id) AS review_count
      FROM restaurants r JOIN users u ON u.id=r.owner_user_id ORDER BY average_rating DESC,r.name`)
    const reviews = await dbAll(env, `SELECT sr.id,sr.restaurant_id,r.name AS restaurant_name,
      sr.service_rating,sr.note,sr.created_at,c.full_name AS customer_name
      FROM store_reviews sr JOIN restaurants r ON r.id=sr.restaurant_id
      JOIN customers c ON c.id=sr.customer_id ORDER BY sr.created_at DESC LIMIT 200`)
    return json({ stores, reviews })
  }
  const deleteRestaurantRoute = route('/api/admin/restaurants/:id')
  if (deleteRestaurantRoute && method === 'DELETE') {
    await ensureAdmin()
    const restaurant = await dbFirst(env, 'SELECT id,owner_user_id,logo_path,payment_qr_path FROM restaurants WHERE id=?', deleteRestaurantRoute.id)
    if (!restaurant) fail(404, 'Restaurant not found.')
    const menuImages = await dbAll(env, 'SELECT image_path FROM menu_items WHERE restaurant_id=?', restaurant.id)
    const paymentProofs = await dbAll(env, 'SELECT payment_proof_path FROM orders WHERE restaurant_id=?', restaurant.id)
    const globalCustomerIds = [...new Set((await dbAll(env,
      'SELECT global_customer_id FROM customers WHERE restaurant_id=? AND global_customer_id IS NOT NULL',
      restaurant.id,
    )).map((customer) => customer.global_customer_id))]
    const publicPaths = [restaurant.logo_path, restaurant.payment_qr_path, ...menuImages.map((item) => item.image_path)].filter(Boolean)
    const privatePaths = paymentProofs.map((order) => order.payment_proof_path).filter(Boolean)
    const publicKeys = publicPaths.map((imagePath) => {
      const match = imagePath.match(/^\/uploads\/([\da-f-]{36}\.(?:png|jpg|webp))$/i)
      if (!match) fail(500, 'Restaurant media contains an invalid stored file path.')
      return `store-media/${match[1]}`
    })
    const privateKeys = privatePaths.map((imagePath) => {
      if (!/^[\da-f-]{36}\.(?:png|jpg|webp)$/i.test(imagePath)) {
        fail(500, 'Restaurant payment proofs contain an invalid stored file path.')
      }
      return `payment-proofs/${imagePath}`
    })
    await env.DB.batch([
      env.DB.prepare('DELETE FROM referral_commissions WHERE restaurant_id=?').bind(restaurant.id),
      env.DB.prepare('DELETE FROM subscription_payments WHERE restaurant_id=?').bind(restaurant.id),
      env.DB.prepare('DELETE FROM subscription_events WHERE restaurant_id=?').bind(restaurant.id),
      env.DB.prepare('DELETE FROM restaurants WHERE id=?').bind(restaurant.id),
      env.DB.prepare(`DELETE FROM users WHERE id=? AND role='owner'
        AND NOT EXISTS (SELECT 1 FROM restaurants WHERE owner_user_id=?)`)
        .bind(restaurant.owner_user_id, restaurant.owner_user_id),
      ...globalCustomerIds.map((id) => env.DB.prepare(`DELETE FROM global_customers
        WHERE id=? AND NOT EXISTS (SELECT 1 FROM customers WHERE global_customer_id=?)`).bind(id, id)),
    ])
    try {
      const mediaKeys = [...new Set([...publicKeys, ...privateKeys])]
      for (let index = 0; index < mediaKeys.length; index += 1000) {
        await env.MEDIA.delete(mediaKeys.slice(index, index + 1000))
      }
    } catch (error) {
      console.error(`Restaurant ${restaurant.id} was deleted, but media cleanup failed:`, error)
      fail(500, 'Restaurant data was deleted, but uploaded files could not all be removed.')
    }
    return json({ deleted: true })
  }
  if (path === '/api/admin/tutorials' && method === 'GET') {
    await ensureAdmin()
    return json({ tutorials: await dbAll(env, 'SELECT * FROM tutorial_articles ORDER BY sort_order,title') })
  }
  if (path === '/api/admin/tutorials' && method === 'POST') {
    await ensureAdmin()
    const title = cleanText(input.title, 'Tutorial title', 120, { required: true })
    const description = cleanText(input.description || '', 'Tutorial description', 1000)
    const videoUrl = normalizeYoutubeUrl(input.videoUrl)
    const sortOrder = cleanLimit(input.sortOrder ?? 0, 'Sort order')
    const isPublished = input.isPublished === false || input.isPublished === 'false' ? 0 : 1
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await dbRun(env, `INSERT INTO tutorial_articles (id,title,description,video_url,is_published,sort_order,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?)`, id, title, description, videoUrl, isPublished, sortOrder, now, now)
    return json({ tutorial: await dbFirst(env, 'SELECT * FROM tutorial_articles WHERE id=?', id) }, 201)
  }
  const tutorialRoute = route('/api/admin/tutorials/:id')
  if (tutorialRoute && method === 'PATCH') {
    await ensureAdmin()
    const current = await dbFirst(env, 'SELECT * FROM tutorial_articles WHERE id=?', tutorialRoute.id)
    if (!current) fail(404, 'Tutorial not found.')
    const title = input.title === undefined ? current.title : cleanText(input.title, 'Tutorial title', 120, { required: true })
    const description = input.description === undefined ? current.description : cleanText(input.description, 'Tutorial description', 1000)
    const videoUrl = input.videoUrl === undefined ? current.video_url : normalizeYoutubeUrl(input.videoUrl)
    const sortOrder = input.sortOrder === undefined ? current.sort_order : cleanLimit(input.sortOrder, 'Sort order')
    const isPublished = input.isPublished === undefined ? current.is_published
      : input.isPublished === false || input.isPublished === 'false' ? 0 : 1
    await dbRun(env, `UPDATE tutorial_articles SET title=?,description=?,video_url=?,is_published=?,sort_order=?,updated_at=? WHERE id=?`,
      title, description, videoUrl, isPublished, sortOrder, new Date().toISOString(), current.id)
    return json({ tutorial: await dbFirst(env, 'SELECT * FROM tutorial_articles WHERE id=?', current.id) })
  }
  if (tutorialRoute && method === 'DELETE') {
    await ensureAdmin()
    const result = await dbRun(env, 'DELETE FROM tutorial_articles WHERE id=?', tutorialRoute.id)
    if (!result.changes) fail(404, 'Tutorial not found.')
    return json({ deleted: true })
  }
  if (path === '/api/admin/plans' && method === 'GET') {
    await ensureAdmin()
    return json({ plans: await dbAll(env, 'SELECT * FROM plans ORDER BY monthly_price,name') })
  }
  if (path === '/api/admin/plans' && method === 'POST') {
    await ensureAdmin()
    const name = cleanText(input.name, 'Plan name', 60, { required: true })
    const description = cleanText(input.description || '', 'Plan description', 250)
    const monthlyPrice = Number(input.monthlyPrice)
    if (!Number.isSafeInteger(monthlyPrice) || monthlyPrice < 0 || monthlyPrice > 10000000) fail(400, 'Enter a valid monthly price in BDT.')
    const maxProducts = cleanLimit(input.maxProducts ?? 0, 'Maximum products')
    const maxBranches = cleanLimit(input.maxBranches ?? 0, 'Maximum branches')
    const maxStaff = cleanLimit(input.maxStaff ?? 0, 'Maximum staff')
    const dailyOrderLimit = cleanLimit(input.dailyOrderLimit ?? 0, 'Daily order limit')
    const id = crypto.randomUUID()
    await dbRun(env, `INSERT INTO plans (id,name,description,monthly_price,trial_days,max_products,max_branches,max_staff,daily_view_limit,monthly_order_limit,daily_order_limit,created_at)
      VALUES (?,?,?, ?,0,?,?,?,0,0,?,?)`, id, name, description, monthlyPrice, maxProducts, maxBranches, maxStaff, dailyOrderLimit, new Date().toISOString())
    return json({ plan: await dbFirst(env, 'SELECT * FROM plans WHERE id=?', id) }, 201)
  }
  const planRoute = route('/api/admin/plans/:id')
  if (planRoute && method === 'PATCH') {
    await ensureAdmin()
    const existing = await dbFirst(env, 'SELECT * FROM plans WHERE id=?', planRoute.id)
    if (!existing) fail(404, 'Subscription plan not found.')
    const name = cleanText(input.name, 'Plan name', 60, { required: true })
    const description = cleanText(input.description || '', 'Plan description', 250)
    const monthlyPrice = Number(input.monthlyPrice)
    if (!Number.isSafeInteger(monthlyPrice) || monthlyPrice < 0 || monthlyPrice > 10000000) fail(400, 'Enter a valid monthly price in BDT.')
    const maxProducts = input.maxProducts === undefined ? existing.max_products : cleanLimit(input.maxProducts, 'Maximum products')
    const maxBranches = input.maxBranches === undefined ? existing.max_branches : cleanLimit(input.maxBranches, 'Maximum branches')
    const maxStaff = input.maxStaff === undefined ? existing.max_staff : cleanLimit(input.maxStaff, 'Maximum staff')
    const dailyOrderLimit = input.dailyOrderLimit === undefined ? existing.daily_order_limit : cleanLimit(input.dailyOrderLimit, 'Daily order limit')
    const isActive = input.isActive === false || input.isActive === 'false' ? 0 : 1
    if (existing.id === 'free' && monthlyPrice !== 0) fail(400, 'The Free plan price must remain zero.')
    await dbRun(env, 'UPDATE plans SET name=?,description=?,monthly_price=?,trial_days=0,max_products=?,max_branches=?,max_staff=?,daily_view_limit=0,daily_order_limit=?,is_active=? WHERE id=?',
      name, description, monthlyPrice, maxProducts, maxBranches, maxStaff, dailyOrderLimit, isActive, planRoute.id)
    return json({ plan: await dbFirst(env, 'SELECT * FROM plans WHERE id=?', planRoute.id) })
  }
  if (path === '/api/admin/referrals' && method === 'GET') {
    await ensureAdmin()
    const [referralCodes, referredStores, commissions] = await Promise.all([
      dbAll(env, `SELECT c.id,c.code,c.referrer_name,c.referrer_contact,c.monthly_commission,c.is_active,c.created_at,c.updated_at,
        COUNT(DISTINCT rr.restaurant_id) AS referred_store_count,COALESCE(SUM(rc.months),0) AS approved_months,
        COALESCE(SUM(rc.amount),0) AS accrued_amount,
        COALESCE(SUM(CASE WHEN rc.status='unpaid' THEN rc.amount ELSE 0 END),0) AS unpaid_amount,
        COALESCE(SUM(CASE WHEN rc.status='paid' THEN rc.amount ELSE 0 END),0) AS paid_amount
        FROM referral_codes c LEFT JOIN restaurant_referrals rr ON rr.referral_code_id=c.id
        LEFT JOIN referral_commissions rc ON rc.referral_code_id=c.id
        GROUP BY c.id ORDER BY c.created_at DESC`),
      dbAll(env, `SELECT rr.restaurant_id,r.name AS restaurant_name,r.slug,r.created_at AS restaurant_created_at,
        u.full_name AS owner_name,u.email AS owner_email,c.id AS referral_code_id,c.code,c.referrer_name,
        rr.commission_per_month,rr.created_at AS referred_at,COALESCE(SUM(rc.months),0) AS approved_months,
        COALESCE(SUM(rc.amount),0) AS accrued_amount,
        COALESCE(SUM(CASE WHEN rc.status='unpaid' THEN rc.amount ELSE 0 END),0) AS unpaid_amount,
        COALESCE(SUM(CASE WHEN rc.status='paid' THEN rc.amount ELSE 0 END),0) AS paid_amount
        FROM restaurant_referrals rr JOIN restaurants r ON r.id=rr.restaurant_id
        JOIN users u ON u.id=r.owner_user_id JOIN referral_codes c ON c.id=rr.referral_code_id
        LEFT JOIN referral_commissions rc ON rc.restaurant_id=r.id
        GROUP BY rr.restaurant_id ORDER BY rr.created_at DESC`),
      dbAll(env, `SELECT rc.id,rc.restaurant_id,r.name AS restaurant_name,rc.referral_code_id,c.code,c.referrer_name,
        rc.months,rc.commission_per_month,rc.amount,rc.status,rc.payout_note,rc.created_at,rc.paid_at
        FROM referral_commissions rc JOIN referral_codes c ON c.id=rc.referral_code_id
        JOIN restaurants r ON r.id=rc.restaurant_id ORDER BY rc.created_at DESC`),
    ])
    return json({ referralCodes, referredStores, commissions })
  }
  if (path === '/api/admin/referrals' && method === 'POST') {
    await ensureAdmin()
    const code = cleanText(input.code, 'Referral code', 32, { required: true }).toUpperCase()
    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) fail(400, 'Use 3 to 32 letters, numbers, hyphens, or underscores for the referral code.')
    const referrerName = cleanText(input.referrerName, 'Referrer name', 100, { required: true })
    const referrerContact = cleanText(input.referrerContact || '', 'Referrer contact', 120)
    const monthlyCommission = Number(input.monthlyCommission)
    if (!Number.isSafeInteger(monthlyCommission) || monthlyCommission < 0 || monthlyCommission > 10000000) fail(400, 'Enter a valid monthly commission in BDT.')
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    try {
      await dbRun(env, `INSERT INTO referral_codes
        (id,code,referrer_name,referrer_contact,monthly_commission,created_at,updated_at) VALUES (?,?,?,?,?,?,?)`,
      id, code, referrerName, referrerContact, monthlyCommission, now, now)
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) fail(409, 'That referral code already exists.')
      throw error
    }
    return json({ referralCode: await dbFirst(env, 'SELECT * FROM referral_codes WHERE id=?', id) }, 201)
  }
  const referralRoute = route('/api/admin/referrals/:id')
  if (referralRoute && method === 'PATCH') {
    await ensureAdmin()
    const existing = await dbFirst(env, 'SELECT * FROM referral_codes WHERE id=?', referralRoute.id)
    if (!existing) fail(404, 'Referral code not found.')
    const referrerName = cleanText(input.referrerName ?? existing.referrer_name, 'Referrer name', 100, { required: true })
    const referrerContact = cleanText(input.referrerContact ?? existing.referrer_contact, 'Referrer contact', 120)
    const monthlyCommission = input.monthlyCommission === undefined
      ? existing.monthly_commission : Number(input.monthlyCommission)
    if (!Number.isSafeInteger(monthlyCommission) || monthlyCommission < 0 || monthlyCommission > 10000000) fail(400, 'Enter a valid monthly commission in BDT.')
    let isActive = existing.is_active
    if (input.isActive !== undefined) {
      if (![true, false, 0, 1, 'true', 'false'].includes(input.isActive)) fail(400, 'Choose whether the referral code is active.')
      isActive = [true, 1, 'true'].includes(input.isActive) ? 1 : 0
    }
    await dbRun(env, `UPDATE referral_codes SET referrer_name=?,referrer_contact=?,monthly_commission=?,is_active=?,updated_at=? WHERE id=?`,
      referrerName, referrerContact, monthlyCommission, isActive, new Date().toISOString(), referralRoute.id)
    return json({ referralCode: await dbFirst(env, 'SELECT * FROM referral_codes WHERE id=?', referralRoute.id) })
  }
  const commissionRoute = route('/api/admin/referral-commissions/:id')
  if (commissionRoute && method === 'PATCH') {
    await ensureAdmin()
    const existing = await dbFirst(env, 'SELECT * FROM referral_commissions WHERE id=?', commissionRoute.id)
    if (!existing) fail(404, 'Referral commission not found.')
    const status = cleanText(input.status, 'Commission status', 10, { required: true })
    if (!['paid', 'unpaid'].includes(status)) fail(400, 'Choose paid or unpaid.')
    const payoutNote = cleanText(input.payoutNote ?? existing.payout_note, 'Payout note', 200)
    const paidAt = status === 'paid' ? existing.paid_at || new Date().toISOString() : null
    await dbRun(env, 'UPDATE referral_commissions SET status=?,payout_note=?,paid_at=? WHERE id=?',
      status, payoutNote, paidAt, commissionRoute.id)
    return json({ commission: await dbFirst(env, 'SELECT * FROM referral_commissions WHERE id=?', commissionRoute.id) })
  }
  const subscriptionRoute = route('/api/admin/restaurants/:id/subscription')
  if (subscriptionRoute && method === 'PATCH') {
    const admin = await ensureAdmin()
    const restaurant = await dbFirst(env, 'SELECT * FROM restaurants WHERE id=?', subscriptionRoute.id)
    if (!restaurant) fail(404, 'Restaurant not found.')
    const action = cleanText(input.action, 'Subscription action', 20, { required: true })
    const note = cleanText(input.note || '', 'Admin note', 300)
    let nextStatus = restaurant.subscription_status
    let expiresAt = restaurant.subscription_expires_at
    if (action === 'suspend') nextStatus = 'suspended'
    else if (action === 'reject' || action === 'expire') { nextStatus = 'expired'; expiresAt = new Date().toISOString() }
    else if (action === 'restore') {
      if (!restaurant.subscription_expires_at || restaurant.subscription_expires_at <= new Date().toISOString()) fail(400, 'Renew or approve the subscription before restoring the store.')
      nextStatus = 'active'
    } else fail(400, 'Choose suspend, reject, expire, or restore. Verify a subscription payment to activate a plan.')
    const eventId = crypto.randomUUID()
    const createdAt = new Date().toISOString()
    const statements = [
      env.DB.prepare(`UPDATE restaurants SET subscription_status=?,
        subscription_expires_at=?,is_active=?,subscription_note=? WHERE id=?`)
        .bind(nextStatus, expiresAt, action === 'suspend' ? 0 : 1, note, restaurant.id),
      env.DB.prepare(`INSERT INTO subscription_events (id,restaurant_id,admin_user_id,action,plan_id,note,created_at)
        VALUES (?,?,?,?,?,?,?)`).bind(eventId, restaurant.id, admin.id, action, restaurant.plan_id, note, createdAt),
    ]
    if (['suspend', 'reject', 'expire'].includes(action)) {
      statements.push(env.DB.prepare(`UPDATE subscription_payments
        SET status='cancelled',review_note=?,reviewed_at=?,reviewed_by=?
        WHERE restaurant_id=? AND status='pending'`)
        .bind(note || `Cancelled after subscription ${action}`, createdAt, admin.id, restaurant.id))
    }
    await env.DB.batch(statements)
    const owner = await dbFirst(env, 'SELECT owner_user_id FROM restaurants WHERE id=?', restaurant.id)
    if (owner) await createWorkerNotification(env, { type: 'user', id: owner.owner_user_id, restaurantId: restaurant.id }, {
      type: 'subscription_update',
      title: `Subscription ${nextStatus}`,
      body: note || `The platform administrator updated your subscription to ${nextStatus}.`,
      href: '/owner?section=subscription',
    }, ctx)
    return json({ restaurant: await getRestaurant(env, restaurant.id) })
  }
  const adminOrdersRoute = route('/api/admin/restaurants/:id/orders')
  if (adminOrdersRoute && method === 'GET') {
    await ensureAdmin()
    if (!await dbFirst(env, 'SELECT id FROM restaurants WHERE id=?', adminOrdersRoute.id)) fail(404, 'Restaurant not found.')
    return json({ orders: await getOrderList(env, adminOrdersRoute.id) })
  }
  const adminProofRoute = route('/api/admin/restaurants/:id/orders/:orderId/payment-proof')
  if (adminProofRoute && method === 'GET') {
    await ensureAdmin()
    const order = await dbFirst(env, 'SELECT payment_proof_path FROM orders WHERE id=? AND restaurant_id=?', adminProofRoute.orderId, adminProofRoute.id)
    if (!order?.payment_proof_path) fail(404, 'Payment proof not found.')
    return sendPrivateProof(env, order.payment_proof_path)
  }

  return null
}

async function serveUpload(path, env) {
  const match = path.match(/^\/uploads\/([\da-f-]{36}\.(?:png|jpg|webp))$/i)
  if (!match) return json({ error: 'File not found.' }, 404)
  const object = await env.MEDIA.get(`store-media/${match[1]}`)
  if (!object) return json({ error: 'File not found.' }, 404)
  return new Response(object.body, {
    headers: {
      'cache-control': object.httpMetadata?.cacheControl || 'public, max-age=86400',
      'content-type': object.httpMetadata?.contentType || 'application/octet-stream',
      'x-content-type-options': 'nosniff',
    },
  })
}

export default {
  async fetch(request, env, executionCtx) {
    if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
      return json({ error: 'The Worker SESSION_SECRET must be configured with at least 32 characters.' }, 500)
    }
    const url = new URL(request.url)
    if (url.pathname === '/sitemap.xml' && request.method === 'GET') {
      try {
        const origin = new URL(env.PUBLIC_SITE_ORIGIN || env.GOOGLE_APP_ORIGIN || url.origin).origin
        const paths = ['/', '/for-store-owners', '/plans', '/contact', '/faq', '/tutorial', '/terms', '/privacy', '/refund']
        const stores = await dbAll(env, `SELECT slug FROM restaurants
          WHERE is_active=1 AND subscription_status='active' ORDER BY created_at DESC`)
        const urls = [
          ...paths.map((path) => new URL(path, origin).href),
          ...stores.map((store) => new URL(`/store/${encodeURIComponent(store.slug)}`, origin).href),
        ]
        const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
          .map((pageUrl) => `<url><loc>${pageUrl.replace(/&/g, '&amp;')}</loc></url>`).join('')}</urlset>`
        return new Response(xml, {
          headers: { 'cache-control': 'public, max-age=3600', 'content-type': 'application/xml; charset=utf-8' },
        })
      } catch (error) {
        console.error('Unable to generate sitemap:', error)
        return json({ error: 'Unable to generate the sitemap.' }, 500)
      }
    }
    if (url.pathname.startsWith('/api/')) {
      const ctx = { session: await readSession(request, env.SESSION_SECRET), sessionChanged: false, executionCtx }
      let response
      try {
        response = await handleApi(request, env, ctx)
        if (!response) response = json({ error: 'API endpoint not found.' }, 404)
      } catch (error) {
        if (error instanceof HttpError) response = json({ error: error.message }, error.status)
        else {
          console.error('Unhandled Worker request error:', error)
          response = json({ error: 'Something went wrong. Please try again.' }, 500)
        }
      }
      if (ctx.sessionChanged) {
        response = setSessionCookie(response, ctx.session, ctx.cookieToken || '', ctx.expireCookie ? 0 : undefined)
      } else if (ctx.session.globalCustomerId && response.status < 400) {
        const refreshedToken = await signSession(ctx.session, env.SESSION_SECRET)
        response = setSessionCookie(response, ctx.session, refreshedToken)
      }
      return response
    }
    if (url.pathname.startsWith('/uploads/')) {
      try {
        return await serveUpload(url.pathname, env)
      } catch (error) {
        console.error('Unable to read public media from R2:', error)
        return json({ error: 'Unable to load this file.' }, 500)
      }
    }
    if (!env.ASSETS) return json({ error: 'The frontend asset binding is not configured.' }, 500)
    let response = await env.ASSETS.fetch(request)
    if (response.status === 404 && request.method === 'GET') {
      const fallbackUrl = new URL('/index.html', request.url)
      response = await env.ASSETS.fetch(new Request(fallbackUrl, request))
    }
    return response
  },
  async scheduled(_controller, env) {
    await dbRun(env, 'DELETE FROM store_live_visitors WHERE last_seen_at < ?', Date.now() - 24 * 60 * 60 * 1000)
    await dbRun(env, 'DELETE FROM request_rate_limits WHERE window_started_at < ?', Date.now() - 60 * 60 * 1000)
    const deletedOrders = await purgeExpiredOrders(env)
    if (deletedOrders) console.log(`Deleted ${deletedOrders} order records older than 30 days.`)
  },
}
