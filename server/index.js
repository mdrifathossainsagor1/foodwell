import 'dotenv/config'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import express from 'express'
import rateLimit from 'express-rate-limit'
import session from 'express-session'
import helmet from 'helmet'
import multer from 'multer'
import { fileTypeFromBuffer } from 'file-type'
import { db } from './db.js'
import { sendWebPush } from '../shared/webPush.js'

const app = express()
const port = Number(process.env.PORT) || 3001
const isProduction = process.env.NODE_ENV === 'production'
const CUSTOMER_SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000
const appDirectory = path.dirname(fileURLToPath(import.meta.url))
const uploadDirectory = path.resolve(process.env.UPLOAD_DIR || path.join(appDirectory, 'uploads'))
const paymentProofDirectory = path.resolve(process.env.PAYMENT_PROOF_DIR || path.join(appDirectory, 'private-payment-proofs'))
fs.mkdirSync(uploadDirectory, { recursive: true })
fs.mkdirSync(paymentProofDirectory, { recursive: true })

if (isProduction && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
  throw new Error('SESSION_SECRET must contain at least 32 characters in production.')
}

app.disable('x-powered-by')
app.set('trust proxy', isProduction ? 1 : false)
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'same-site' },
}))
app.use(express.json({ limit: '256kb' }))
app.use('/uploads', express.static(uploadDirectory, { fallthrough: false, maxAge: isProduction ? '1d' : 0 }))

class SQLiteSessionStore extends session.Store {
  constructor(database) {
    super()
    this.database = database
    this.readSession = database.prepare('SELECT data, expires_at FROM sessions WHERE sid = ?')
    this.writeSession = database.prepare('INSERT OR REPLACE INTO sessions (sid, expires_at, data) VALUES (?, ?, ?)')
    this.deleteSession = database.prepare('DELETE FROM sessions WHERE sid = ?')
    this.touchSession = database.prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?')
    this.cleanup = database.prepare('DELETE FROM sessions WHERE expires_at <= ?')
  }

  get(sid, callback) {
    try {
      const row = this.readSession.get(sid)
      if (!row) return callback(null, null)
      if (row.expires_at <= Date.now()) {
        this.deleteSession.run(sid)
        return callback(null, null)
      }
      return callback(null, JSON.parse(row.data))
    } catch (error) {
      return callback(error)
    }
  }

  set(sid, sessionData, callback = () => {}) {
    try {
      const expiry = sessionData.cookie?.expires
        ? new Date(sessionData.cookie.expires).getTime()
        : Date.now() + 7 * 24 * 60 * 60 * 1000
      this.writeSession.run(sid, expiry, JSON.stringify(sessionData))
      callback(null)
    } catch (error) {
      callback(error)
    }
  }

  destroy(sid, callback = () => {}) {
    try {
      this.deleteSession.run(sid)
      callback(null)
    } catch (error) {
      callback(error)
    }
  }

  touch(sid, sessionData, callback = () => {}) {
    try {
      const expiry = sessionData.cookie?.expires
        ? new Date(sessionData.cookie.expires).getTime()
        : Date.now() + 7 * 24 * 60 * 60 * 1000
      this.touchSession.run(expiry, sid)
      callback(null)
    } catch (error) {
      callback(error)
    }
  }
}

const sessionStore = new SQLiteSessionStore(db)
app.use(session({
  name: 'restaurant.sid',
  secret: process.env.SESSION_SECRET || 'development-only-secret-change-before-deploying',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
}))
app.use((req, _res, next) => {
  if (req.session.globalCustomerId) req.session.cookie.maxAge = CUSTOMER_SESSION_TTL_MS
  next()
})

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS'])
app.use('/api', (req, res, next) => {
  const isPublicStorePresence = req.method === 'POST'
    && /^\/api\/store\/[^/]+\/presence(?:\?.*)?$/.test(req.originalUrl)
  if (safeMethods.has(req.method) || isPublicStorePresence) return next()
  if (!req.session.csrfToken || req.get('x-csrf-token') !== req.session.csrfToken) {
    return res.status(403).json({ error: 'Your session expired. Refresh the page and try again.' })
  }
  return next()
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many account requests. Try again in a few minutes.' },
})
const presenceLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Live visitor updates are temporarily limited. Try again shortly.' },
})
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024, files: 1 },
})

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function cleanText(value, field, maxLength, { required = false } = {}) {
  if (typeof value !== 'string') throw httpError(400, `${field} is invalid.`)
  const clean = value.trim()
  if (required && !clean) throw httpError(400, `${field} is required.`)
  if (clean.length > maxLength) throw httpError(400, `${field} must be ${maxLength} characters or fewer.`)
  return clean
}

function normalizeYoutubeUrl(value) {
  const rawUrl = cleanText(value, 'YouTube URL', 500, { required: true })
  let url
  try { url = new URL(rawUrl) } catch { throw httpError(400, 'Enter a valid YouTube video URL.') }
  if (!['https:', 'http:'].includes(url.protocol)
    || !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(url.hostname.toLowerCase())) {
    throw httpError(400, 'Tutorial videos must use a YouTube URL.')
  }
  const id = url.hostname.toLowerCase().endsWith('youtu.be')
    ? url.pathname.split('/').filter(Boolean)[0]
    : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]
  if (!id || !/^[\w-]{11}$/.test(id)) throw httpError(400, 'Enter a valid YouTube video link.')
  return `https://www.youtube.com/watch?v=${id}`
}

function cleanPlanLimit(value, field) {
  const isIntegerInput = typeof value === 'number'
    || (typeof value === 'string' && /^\d+$/.test(value))
  const limit = Number(value)
  if (!isIntegerInput || !Number.isSafeInteger(limit) || limit < 0 || limit > 10000000) {
    throw httpError(400, `${field} must be a whole number between 0 and 10,000,000.`)
  }
  return limit
}

function normalizePhone(value, { required = true } = {}) {
  const phone = cleanText(value, 'Phone number', 40, { required })
  if (!phone) return ''
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) digits = `880${digits.slice(1)}`
  else if (digits.length === 10) digits = `880${digits}`
  if (digits.length < 7 || digits.length > 15) throw httpError(400, 'Enter a valid phone number.')
  return `+${digits}`
}

function getGlobalCustomer(req) {
  const customerId = req.session.globalCustomerId
  if (!customerId) return null
  return db.prepare('SELECT id, full_name, email, phone, created_at FROM global_customers WHERE id = ?')
    .get(customerId) || null
}

function getGlobalStoreCustomer(req, restaurant, globalCustomer = getGlobalCustomer(req)) {
  if (!globalCustomer) return null
  let customer = db.prepare(`SELECT id, restaurant_id, global_customer_id, full_name, phone
    FROM customers WHERE restaurant_id = ? AND global_customer_id = ?`)
    .get(restaurant.id, globalCustomer.id)
  if (!customer) {
    const id = crypto.randomUUID()
    db.prepare(`INSERT OR IGNORE INTO customers
      (id, restaurant_id, global_customer_id, full_name, phone, pin_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, restaurant.id, globalCustomer.id, globalCustomer.full_name, globalCustomer.phone,
        '', globalCustomer.created_at)
    customer = db.prepare(`SELECT id, restaurant_id, global_customer_id, full_name, phone
      FROM customers WHERE restaurant_id = ? AND global_customer_id = ?`)
      .get(restaurant.id, globalCustomer.id)
    if (!customer) throw new Error('Unable to create the customer profile for this store.')
  }
  if (db.prepare('SELECT 1 FROM customer_blocks WHERE restaurant_id = ? AND customer_id = ?')
    .get(restaurant.id, customer.id)) {
    throw httpError(403, 'This customer cannot place online orders at this store. Contact the restaurant.')
  }
  return customer
}

function createSlug(value) {
  return value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)
}

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.full_name, role: user.role, restaurantId: user.restaurant_id }
}

function authenticate(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in to continue.' })
  const user = db.prepare('SELECT id, email, full_name, role, restaurant_id FROM users WHERE id = ?').get(req.session.userId)
  if (!user) {
    req.session.destroy(() => {})
    return res.status(401).json({ error: 'Your account is no longer available. Please sign in again.' })
  }
  req.user = user
  return next()
}

function requireOwner(req, res, next) {
  if (req.user.role !== 'owner' || !req.user.restaurant_id) {
    return res.status(403).json({ error: 'Restaurant owner access is required.' })
  }
  req.restaurantId = req.user.restaurant_id
  return next()
}

function requirePlatformAdmin(req, res, next) {
  if (req.user.role !== 'platform_admin') {
    return res.status(403).json({ error: 'Platform administrator access is required.' })
  }
  return next()
}

function authenticateStaff(req, res, next) {
  const staffId = req.session.staffId
  if (!staffId) return res.status(401).json({ error: 'Staff sign-in is required.' })
  const staff = db.prepare(`SELECT id,restaurant_id,branch_id,full_name,email,phone,role
    FROM restaurant_staff WHERE id=? AND is_active=1`).get(staffId)
  if (!staff || !req.session.staffGoogleEmail
    || staff.email.toLowerCase() !== req.session.staffGoogleEmail.toLowerCase()) {
    delete req.session.staffId
    delete req.session.staffGoogleEmail
    return res.status(401).json({ error: 'This staff account is no longer active.' })
  }
  req.staff = staff
  return next()
}

function notificationIdentity(req) {
  if (req.session.staffId) {
    const staff = db.prepare(`SELECT id,restaurant_id,email FROM restaurant_staff
      WHERE id=? AND is_active=1`).get(req.session.staffId)
    if (staff && req.session.staffGoogleEmail
      && staff.email.toLowerCase() === req.session.staffGoogleEmail.toLowerCase()) {
      return { type: 'staff', id: staff.id, restaurantId: staff.restaurant_id }
    }
  }
  if (req.session.userId) {
    const user = db.prepare('SELECT id,role,restaurant_id FROM users WHERE id=?').get(req.session.userId)
    if (user) return { type: 'user', id: user.id, restaurantId: user.restaurant_id }
  }
  if (req.session.globalCustomerId) {
    const customer = db.prepare('SELECT id FROM global_customers WHERE id=?').get(req.session.globalCustomerId)
    if (customer) return { type: 'customer', id: customer.id, restaurantId: null }
  }
  return null
}

function pushConfig() {
  return {
    publicKey: process.env.VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
    subject: process.env.VAPID_SUBJECT || 'mailto:notifications@foodwell.website',
  }
}

async function dispatchPushNotification(recipient, notification) {
  const config = pushConfig()
  if (!config.publicKey || !config.privateKey) return
  const subscriptions = db.prepare(`SELECT endpoint,subscription_json FROM push_subscriptions
    WHERE recipient_type=? AND recipient_id=?`).all(recipient.type, recipient.id)
  await Promise.all(subscriptions.map(async (row) => {
    try {
      const response = await sendWebPush(JSON.parse(row.subscription_json), {
        title: notification.title,
        body: notification.body,
        data: { url: notification.href, notificationId: notification.id },
        tag: notification.id,
      }, config)
      if (response.status === 404 || response.status === 410) {
        db.prepare('DELETE FROM push_subscriptions WHERE endpoint=?').run(row.endpoint)
      } else if (!response.ok) {
        console.error(`Web push delivery failed (${response.status}) for notification ${notification.id}.`)
      }
    } catch (error) {
      console.error(`Web push delivery failed for notification ${notification.id}:`, error)
    }
  }))
}

function createNotification(recipient, notification) {
  if (!recipient?.id) return
  const entry = {
    id: crypto.randomUUID(),
    recipient_type: recipient.type,
    recipient_id: recipient.id,
    restaurant_id: notification.restaurantId || recipient.restaurantId || null,
    type: notification.type,
    title: notification.title,
    body: notification.body || '',
    href: notification.href || '/',
    created_at: new Date().toISOString(),
    read_at: null,
  }
  db.prepare(`INSERT INTO app_notifications
    (id,recipient_type,recipient_id,restaurant_id,type,title,body,href,created_at)
    VALUES (@id,@recipient_type,@recipient_id,@restaurant_id,@type,@title,@body,@href,@created_at)`).run(entry)
  dispatchPushNotification(recipient, entry)
    .catch((error) => console.error(`Unable to dispatch notification ${entry.id}:`, error))
}

function notifyRestaurant(restaurantId, branchId, notification, excludedRecipient = null) {
  const owner = db.prepare('SELECT owner_user_id FROM restaurants WHERE id=?').get(restaurantId)
  if (owner && !(excludedRecipient?.type === 'user' && excludedRecipient.id === owner.owner_user_id)) {
    createNotification({ type: 'user', id: owner.owner_user_id, restaurantId }, notification)
  }
  const staff = db.prepare(`SELECT id FROM restaurant_staff
    WHERE restaurant_id=? AND is_active=1 AND (? IS NULL OR branch_id=?)`).all(restaurantId, branchId || null, branchId || null)
  staff.filter((member) => !(excludedRecipient?.type === 'staff' && excludedRecipient.id === member.id))
    .forEach((member) => createNotification({ type: 'staff', id: member.id, restaurantId }, notification))
}

function notifyPlatformAdmins(notification) {
  db.prepare("SELECT id FROM users WHERE role='platform_admin'")
    .all().forEach((admin) => createNotification({ type: 'user', id: admin.id }, notification))
}

async function establishSession(req, user) {
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => error ? reject(error) : resolve())
  })
  req.session.userId = user.id
  req.session.csrfToken = crypto.randomBytes(32).toString('hex')
  await new Promise((resolve, reject) => {
    req.session.save((error) => error ? reject(error) : resolve())
  })
  return req.session.csrfToken
}

function googleOAuthConfig() {
  const redirectUri = process.env.GOOGLE_REDIRECT_URI
    || (!isProduction ? 'http://127.0.0.1:5173/api/auth/google/callback' : '')
  let callback
  let appOrigin
  try {
    callback = new URL(redirectUri)
    if (callback.pathname !== '/api/auth/google/callback' || callback.search || callback.hash || callback.username || callback.password
      || (callback.protocol !== 'https:' && !(callback.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(callback.hostname)))) {
      return { enabled: false }
    }
    appOrigin = new URL(process.env.GOOGLE_APP_ORIGIN || callback.origin)
    if (appOrigin.pathname !== '/' || appOrigin.search || appOrigin.hash || appOrigin.username || appOrigin.password
      || (appOrigin.protocol !== 'https:' && !(appOrigin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(appOrigin.hostname)))) {
      return { enabled: false }
    }
  } catch {
    return { enabled: false }
  }
  return {
    enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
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

function googleAuthRedirect(res, config, flow, error, returnTo = '') {
  const route = flow === 'signup' ? '/signup' : flow === 'customer' ? '/customer/profile' : flow === 'staff' ? '/staff' : '/login'
  const origin = config.appOrigin || 'http://127.0.0.1:5173'
  const destination = new URL(flow === 'customer' ? safeCustomerReturnTo(returnTo, origin) || route : route, origin)
  destination.searchParams.set('oauthError', error)
  return res.redirect(302, destination.href)
}

function googleProfileFromUserInfo(profile) {
  if (!profile || profile.email_verified !== true) throw httpError(401, 'Google requires a verified email address.')
  const subject = cleanText(profile.sub, 'Google account', 255, { required: true })
  const email = cleanText(profile.email, 'Email', 254, { required: true }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(401, 'Google returned an invalid email address.')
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
  if (!tokenResponse.ok) throw httpError(502, 'Google sign-in could not be verified.')
  const token = await tokenResponse.json()
  if (typeof token.access_token !== 'string' || !token.access_token) throw httpError(502, 'Google sign-in could not be verified.')
  const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { authorization: `Bearer ${token.access_token}` },
  })
  if (!profileResponse.ok) throw httpError(502, 'Google sign-in could not be verified.')
  return googleProfileFromUserInfo(await profileResponse.json())
}

function findOrLinkGoogleUser(profile) {
  const existingIdentity = db.prepare(`SELECT u.id,u.email,u.full_name,u.role,u.restaurant_id
    FROM oauth_identities i JOIN users u ON u.id=i.user_id
    WHERE i.provider='google' AND i.provider_user_id=?`).get(profile.subject)
  if (existingIdentity) {
    if (existingIdentity.role !== 'owner' || !existingIdentity.restaurant_id) return { error: 'admin' }
    return { user: existingIdentity }
  }

  const user = db.prepare('SELECT id,email,full_name,role,restaurant_id FROM users WHERE email=? COLLATE NOCASE')
    .get(profile.email)
  if (!user) return { user: null }
  if (user.role !== 'owner' || !user.restaurant_id) return { error: 'admin' }
  const linkedIdentity = db.prepare(`SELECT provider_user_id FROM oauth_identities
    WHERE provider='google' AND user_id=?`).get(user.id)
  if (linkedIdentity && linkedIdentity.provider_user_id !== profile.subject) return { error: 'already_linked' }
  if (!linkedIdentity) {
    try {
      db.prepare(`INSERT INTO oauth_identities (provider,provider_user_id,user_id,created_at)
        VALUES ('google',?,?,?)`).run(profile.subject, user.id, new Date().toISOString())
    } catch (error) {
      if (error.code !== 'SQLITE_CONSTRAINT_UNIQUE' && error.code !== 'SQLITE_CONSTRAINT_PRIMARYKEY') throw error
      const racedIdentity = db.prepare(`SELECT user_id FROM oauth_identities
        WHERE provider='google' AND provider_user_id=?`).get(profile.subject)
      if (racedIdentity?.user_id !== user.id) return { error: 'already_linked' }
    }
  }
  return { user }
}

function findOrLinkGoogleStaff(profile) {
  const existingIdentity = db.prepare(`SELECT s.id,s.restaurant_id,s.branch_id,s.full_name,s.email,s.phone,s.role,s.is_active
    FROM staff_oauth_identities i JOIN restaurant_staff s ON s.id=i.staff_id
    WHERE i.provider='google' AND i.provider_user_id=?`).get(profile.subject)
  if (existingIdentity) {
    if (!existingIdentity.is_active) return { error: 'staff_inactive' }
    return existingIdentity.email.toLowerCase() === profile.email.toLowerCase()
      ? { staff: existingIdentity }
      : { error: 'staff_not_configured' }
  }

  const staff = db.prepare(`SELECT id,restaurant_id,branch_id,full_name,email,phone,role,is_active
    FROM restaurant_staff WHERE email=? COLLATE NOCASE`).get(profile.email)
  if (!staff) return { error: 'staff_not_configured' }
  if (!staff.is_active) return { error: 'staff_inactive' }
  try {
    db.prepare(`INSERT INTO staff_oauth_identities (provider,provider_user_id,staff_id,created_at)
      VALUES ('google',?,?,?)`).run(profile.subject, staff.id, new Date().toISOString())
  } catch (error) {
    if (error.code !== 'SQLITE_CONSTRAINT_UNIQUE' && error.code !== 'SQLITE_CONSTRAINT_PRIMARYKEY') throw error
    const linked = db.prepare(`SELECT staff_id FROM staff_oauth_identities
      WHERE provider='google' AND provider_user_id=?`).get(profile.subject)
    if (linked?.staff_id !== staff.id) return { error: 'staff_identity_conflict' }
  }
  return { staff }
}

function findGoogleCustomer(subject) {
  return db.prepare(`SELECT c.id,c.full_name,c.email,c.phone
    FROM customer_oauth_identities i JOIN global_customers c ON c.id=i.customer_id
    WHERE i.provider='google' AND i.provider_user_id=?`).get(subject) || null
}

async function establishCustomerSession(req, customer) {
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => error ? reject(error) : resolve())
  })
  req.session.globalCustomerId = customer.id
  req.session.cookie.maxAge = CUSTOMER_SESSION_TTL_MS
  req.session.csrfToken = crypto.randomBytes(32).toString('hex')
  await new Promise((resolve, reject) => {
    req.session.save((error) => error ? reject(error) : resolve())
  })
  return req.session.csrfToken
}

app.get('/api/auth/google/status', (_req, res) => {
  res.json({ enabled: googleOAuthConfig().enabled })
})

app.get('/api/auth/google/start', authLimiter, (req, res) => {
  const config = googleOAuthConfig()
  const flow = ['signup', 'customer', 'staff'].includes(req.query.flow) ? req.query.flow : 'login'
  const returnTo = flow === 'customer' ? safeCustomerReturnTo(req.query.returnTo, config.appOrigin) : ''
  if (!config.enabled) return googleAuthRedirect(res, config, flow, 'not_configured', returnTo)
  const state = crypto.randomBytes(32).toString('hex')
  const billing = req.query.billing === 'yearly' ? 'yearly' : 'monthly'
  const planId = flow === 'signup' ? cleanText(req.query.plan || 'free', 'Subscription plan', 80) : ''
  req.session.googleOAuth = { state, flow, planId, billing, returnTo, createdAt: Date.now() }
  delete req.session.googleSignupProfile
  delete req.session.googleCustomerSignupProfile
  const authorizationUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  authorizationUrl.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
  }).toString()
  return res.redirect(302, authorizationUrl.href)
})

app.get('/api/auth/google/callback', authLimiter, async (req, res) => {
  const config = googleOAuthConfig()
  const pending = req.session.googleOAuth
  delete req.session.googleOAuth
  const flow = ['signup', 'customer', 'staff'].includes(pending?.flow) ? pending.flow : 'login'
  const returnTo = flow === 'customer' ? safeCustomerReturnTo(pending?.returnTo, config.appOrigin) : ''
  const state = typeof req.query.state === 'string' ? req.query.state : ''
  const safeState = typeof pending?.state === 'string' && pending.state.length === state.length
    && crypto.timingSafeEqual(Buffer.from(pending.state), Buffer.from(state))
  if (!safeState || !pending || Date.now() - pending.createdAt > 10 * 60 * 1000) {
    return googleAuthRedirect(res, config, flow, 'invalid_state', returnTo)
  }
  if (req.query.error) return googleAuthRedirect(res, config, flow, 'cancelled', returnTo)
  if (typeof req.query.code !== 'string' || !config.enabled) {
    return googleAuthRedirect(res, config, flow, config.enabled ? 'failed' : 'not_configured', returnTo)
  }

  try {
    const profile = await fetchGoogleProfile(req.query.code, config)
    if (flow === 'customer') {
      const customer = findGoogleCustomer(profile.subject)
      if (customer) {
        await establishCustomerSession(req, customer)
        return res.redirect(302, new URL(returnTo || '/customer/profile', config.appOrigin).href)
      }
      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => error ? reject(error) : resolve())
      })
      req.session.googleCustomerSignupProfile = profile
      req.session.csrfToken = crypto.randomBytes(32).toString('hex')
      await new Promise((resolve, reject) => {
        req.session.save((error) => error ? reject(error) : resolve())
      })
      const destination = new URL('/customer/profile', config.appOrigin)
      destination.searchParams.set('google', 'complete')
      if (returnTo) destination.searchParams.set('returnTo', returnTo)
      return res.redirect(302, destination.href)
    }
    if (flow === 'staff') {
      const result = findOrLinkGoogleStaff(profile)
      if (result.error) return googleAuthRedirect(res, config, flow, result.error)
      await establishStaffSession(req, result.staff)
      return res.redirect(302, new URL('/staff', config.appOrigin).href)
    }
    const result = findOrLinkGoogleUser(profile)
    if (result.error) return googleAuthRedirect(res, config, flow, result.error)
    if (result.user) {
      await establishSession(req, result.user)
      return res.redirect(302, new URL('/owner', config.appOrigin).href)
    }
    if (flow !== 'signup') return googleAuthRedirect(res, config, flow, 'not_registered')

    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => error ? reject(error) : resolve())
    })
    req.session.googleSignupProfile = profile
    req.session.csrfToken = crypto.randomBytes(32).toString('hex')
    await new Promise((resolve, reject) => {
      req.session.save((error) => error ? reject(error) : resolve())
    })
    const destination = new URL('/signup', config.appOrigin)
    destination.searchParams.set('google', 'complete')
    if (pending.planId) destination.searchParams.set('plan', pending.planId)
    destination.searchParams.set('billing', pending.billing)
    return res.redirect(302, destination.href)
  } catch (error) {
    if (error.status === 401) return googleAuthRedirect(res, config, flow, 'unverified_email', returnTo)
    console.error('Google OAuth callback failed:', error.message)
    return googleAuthRedirect(res, config, flow, 'failed', returnTo)
  }
})

app.get('/api/auth/google/pending', (req, res) => {
  if (!req.session.googleSignupProfile) throw httpError(401, 'Google signup session has expired. Start again.')
  const { email, name } = req.session.googleSignupProfile
  res.json({ profile: { email, name } })
})

app.get('/api/customer/google/pending', (req, res) => {
  const profile = req.session.googleCustomerSignupProfile
  if (!profile) throw httpError(401, 'Google customer setup has expired. Start again.')
  res.json({ profile: { email: profile.email, name: profile.name } })
})

async function establishStaffSession(req, staff) {
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => error ? reject(error) : resolve())
  })
  req.session.staffId = staff.id
  req.session.staffGoogleEmail = staff.email
  req.session.csrfToken = crypto.randomBytes(32).toString('hex')
  await new Promise((resolve, reject) => {
    req.session.save((error) => error ? reject(error) : resolve())
  })
  return req.session.csrfToken
}

async function storeImage(file, { privateImage = false } = {}) {
  if (!file) return ''
  if (file.size > 500 * 1024) throw httpError(413, 'Image must be 500 KB or smaller.')
  const detected = await fileTypeFromBuffer(file.buffer)
  const allowedTypes = new Map([
    ['image/jpeg', 'jpg'],
    ['image/png', 'png'],
    ['image/webp', 'webp'],
  ])
  const extension = detected && allowedTypes.get(detected.mime)
  if (!extension) throw httpError(400, 'Upload a valid JPEG, PNG, or WebP image.')
  const filename = `${crypto.randomUUID()}.${extension}`
  await fs.promises.writeFile(path.join(privateImage ? paymentProofDirectory : uploadDirectory, filename), file.buffer, { flag: 'wx' })
  return privateImage ? filename : `/uploads/${filename}`
}

function deleteImage(imagePath, { privateImage = false } = {}) {
  if (!imagePath || (!privateImage && !imagePath.startsWith('/uploads/'))) return
  const filename = path.basename(imagePath)
  fs.promises.unlink(path.join(privateImage ? paymentProofDirectory : uploadDirectory, filename)).catch((error) => {
    if (error.code !== 'ENOENT') console.error('Unable to remove uploaded image:', error)
  })
}

const ORDER_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

function getOrderRetentionCutoff() {
  return new Date(Date.now() - ORDER_RETENTION_MS).toISOString()
}

async function removePaymentProof(imagePath) {
  if (!imagePath) return
  try {
    await fs.promises.unlink(path.join(paymentProofDirectory, path.basename(imagePath)))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function removeRestaurantMedia(publicPaths, privatePaths) {
  const files = [
    ...publicPaths.filter(Boolean).map((imagePath) => ({
      imagePath,
      directory: uploadDirectory,
      validPath: /^\/uploads\/[\da-f-]{36}\.(?:png|jpg|webp)$/i.test(imagePath),
    })),
    ...privatePaths.filter(Boolean).map((imagePath) => ({
      imagePath,
      directory: paymentProofDirectory,
      validPath: /^[\da-f-]{36}\.(?:png|jpg|webp)$/i.test(imagePath),
    })),
  ]
  if (files.some((file) => !file.validPath)) {
    throw new Error('Restaurant media contains an invalid stored file path.')
  }
  for (let index = 0; index < files.length; index += 50) {
    await Promise.all(files.slice(index, index + 50).map(async ({ imagePath, directory }) => {
      try {
        await fs.promises.unlink(path.join(directory, path.basename(imagePath)))
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    }))
  }
}

async function purgeExpiredOrders(cutoff = getOrderRetentionCutoff()) {
  let deleted = 0
  while (true) {
    const orders = db.prepare(`SELECT id,payment_proof_path FROM orders
      WHERE created_at < ? ORDER BY created_at ASC LIMIT 100`).all(cutoff)
    if (!orders.length) return deleted

    for (const order of orders) await removePaymentProof(order.payment_proof_path)
    const placeholders = orders.map(() => '?').join(',')
    const result = db.prepare(`DELETE FROM orders
      WHERE created_at < ? AND id IN (${placeholders})`).run(cutoff, ...orders.map((order) => order.id))
    if (!result.changes) continue
    deleted += result.changes
  }
}

function getRestaurant(restaurantId) {
  const restaurant = db.prepare(`
    SELECT r.*, p.name AS plan_name, p.monthly_price, p.currency,
      COALESCE(p.max_products, 0) AS plan_max_products,
      COALESCE(p.max_branches, 0) AS plan_max_branches,
      COALESCE(p.max_staff, 0) AS plan_max_staff,
      COALESCE(p.daily_view_limit, 0) AS plan_daily_view_limit,
      COALESCE(p.daily_order_limit, 0) AS plan_daily_order_limit
    FROM restaurants r LEFT JOIN plans p ON p.id = r.plan_id
    WHERE r.id = ?
  `).get(restaurantId)
  if (restaurant.subscription_status === 'active' && restaurant.subscription_expires_at
    && restaurant.subscription_expires_at <= new Date().toISOString()) {
    return { ...restaurant, subscription_status: 'expired' }
  }
  return restaurant
}

function isStoreOpenNow(restaurant) {
  if (!restaurant.is_store_open) return false
  let schedule = {}
  try { schedule = JSON.parse(restaurant.opening_schedule || '{}') } catch { schedule = {} }
  if (schedule.mode !== 'weekly') return true
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).reduce((result, part) => ({ ...result, [part.type]: part.value }), {})
  const dayMap = { Sun: '0', Mon: '1', Tue: '2', Wed: '3', Thu: '4', Fri: '5', Sat: '6' }
  const day = dayMap[parts.weekday]
  const row = schedule.weekly?.[day]
  if (!row?.enabled || !row.open || !row.close) return false
  const current = parts.hour + ':' + parts.minute
  return row.close > row.open
    ? current >= row.open && current < row.close
    : current >= row.open || current < row.close
}

function findAvailableStore(slug) {
  return db.prepare(`
    SELECT r.*, COALESCE(p.max_products, 0) AS plan_max_products,
      COALESCE(p.daily_view_limit, 0) AS plan_daily_view_limit,
      COALESCE(p.daily_order_limit, 0) AS plan_daily_order_limit
    FROM restaurants r
    LEFT JOIN plans p ON p.id = r.plan_id
    WHERE r.slug = ? COLLATE NOCASE AND r.is_active = 1 AND r.subscription_status = 'active'
      AND (r.subscription_expires_at IS NULL OR r.subscription_expires_at > ?)
  `).get(slug, new Date().toISOString())
}

function getDhakaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type) => parts.find((entry) => entry.type === type).value
  return `${part('year')}-${part('month')}-${part('day')}`
}

function getDailyOrderUsage(restaurantId, planDailyOrderLimit = 0) {
  const usageDay = getDhakaDate()
  const cachedUsage = db.prepare(`SELECT order_count FROM restaurant_daily_order_usage
    WHERE restaurant_id = ? AND usage_day = ?`).get(restaurantId, usageDay)
  const ordersToday = cachedUsage?.order_count ?? db.prepare(`SELECT COUNT(*) AS count FROM orders
    WHERE restaurant_id = ? AND order_day = ?`).get(restaurantId, usageDay).count
  const dailyOrderLimit = Number(planDailyOrderLimit) || 0
  return {
    usageDay,
    ordersToday,
    dailyOrderLimit,
    orderLimitReached: dailyOrderLimit > 0 && ordersToday >= dailyOrderLimit,
  }
}

function getStoreAnalytics(restaurantId) {
  const restaurant = db.prepare(`
    SELECT COALESCE(p.daily_order_limit, 0) AS daily_order_limit
    FROM restaurants r LEFT JOIN plans p ON p.id = r.plan_id WHERE r.id = ?
  `).get(restaurantId)
  const viewDate = getDhakaDate()
  const viewsToday = db.prepare('SELECT view_count FROM store_daily_views WHERE restaurant_id = ? AND view_date = ?')
    .get(restaurantId, viewDate)?.view_count || 0
  const liveVisitors = db.prepare('SELECT COUNT(*) AS count FROM store_live_visitors WHERE restaurant_id = ? AND last_seen_at >= ?')
    .get(restaurantId, Date.now() - 60 * 1000).count
  const orderUsage = getDailyOrderUsage(restaurantId, restaurant?.daily_order_limit)
  return {
    viewDate,
    viewsToday,
    liveVisitors,
    dailyViewLimit: 0,
    limitReached: false,
    ...orderUsage,
  }
}

function getPlatformTraffic() {
  const viewDate = getDhakaDate()
  const stores = db.prepare(`
    SELECT r.id, COALESCE(p.daily_order_limit, 0) AS dailyOrderLimit,
      COALESCE(v.view_count, 0) AS viewsToday,
      (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id AND o.order_day = ?) AS ordersToday,
      (SELECT COUNT(*) FROM store_live_visitors lv
        WHERE lv.restaurant_id = r.id AND lv.last_seen_at >= ?) AS liveVisitors
    FROM restaurants r
    LEFT JOIN plans p ON p.id = r.plan_id
    LEFT JOIN store_daily_views v ON v.restaurant_id = r.id AND v.view_date = ?
  `).all(viewDate, Date.now() - 60 * 1000, viewDate)
  return {
    viewsToday: stores.reduce((total, store) => total + store.viewsToday, 0),
    liveVisitors: stores.reduce((total, store) => total + store.liveVisitors, 0),
    storesAtOrderLimit: stores.filter((store) => store.dailyOrderLimit > 0 && store.ordersToday >= store.dailyOrderLimit).length,
    stores: stores.map((store) => ({
      id: store.id,
      viewsToday: store.viewsToday,
      liveVisitors: store.liveVisitors,
      ordersToday: store.ordersToday,
      dailyOrderLimit: store.dailyOrderLimit,
      orderLimitReached: store.dailyOrderLimit > 0 && store.ordersToday >= store.dailyOrderLimit,
    })),
  }
}

async function sendPaymentProof(req, res, restaurantId, orderId) {
  const order = db.prepare('SELECT payment_proof_path FROM orders WHERE id = ? AND restaurant_id = ?')
    .get(orderId, restaurantId)
  if (!order?.payment_proof_path) throw httpError(404, 'Payment proof not found.')
  const filename = path.basename(order.payment_proof_path)
  let proof
  try {
    proof = await fs.promises.readFile(path.join(paymentProofDirectory, filename))
  } catch (error) {
    if (error.code === 'ENOENT') throw httpError(404, 'Payment proof not found.')
    throw error
  }
  const extension = path.extname(filename).toLowerCase()
  const contentType = extension === '.png' ? 'image/png' : extension === '.webp' ? 'image/webp' : 'image/jpeg'
  res.set('Cache-Control', 'private, no-store').type(contentType).send(proof)
}

function isSubscriptionActive(restaurant) {
  return Boolean(restaurant.is_active
    && restaurant.subscription_status === 'active'
    && (!restaurant.subscription_expires_at || restaurant.subscription_expires_at > new Date().toISOString()))
}

function getOrderList(restaurantId, branchId = null) {
  const query = branchId
    ? `SELECT o.*,b.name AS branch_name,t.table_number AS table_number
      FROM orders o LEFT JOIN restaurant_branches b ON b.id=o.branch_id
      LEFT JOIN dining_tables t ON t.id=o.table_id
      WHERE o.restaurant_id=? AND o.branch_id=? ORDER BY o.created_at DESC LIMIT 300`
    : `SELECT o.*,b.name AS branch_name,t.table_number AS table_number
      FROM orders o LEFT JOIN restaurant_branches b ON b.id=o.branch_id
      LEFT JOIN dining_tables t ON t.id=o.table_id
      WHERE o.restaurant_id=? ORDER BY o.created_at DESC LIMIT 300`
  const orders = db.prepare(`
    ${query}
  `).all(...(branchId ? [restaurantId, branchId] : [restaurantId]))
  if (!orders.length) return []
  const itemRows = db.prepare(`SELECT * FROM order_items
    WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY item_name`)
    .all(...orders.map((order) => order.id))
  const itemsByOrder = new Map()
  for (const item of itemRows) {
    const items = itemsByOrder.get(item.order_id) || []
    items.push(item)
    itemsByOrder.set(item.order_id, items)
  }
  const ordersWithSeats = addOrderSeats(orders)
  return ordersWithSeats.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] }))
}

function getRestaurantReviewReport(restaurantId) {
  const summary = db.prepare(`SELECT
    (SELECT COUNT(*) FROM store_reviews WHERE restaurant_id=?) AS review_count,
    (SELECT ROUND(AVG(service_rating),2) FROM store_reviews WHERE restaurant_id=?) AS service_average,
    (SELECT ROUND(AVG(rating),2) FROM (
      SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=?
      UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=?
    )) AS average_rating,
    (SELECT COUNT(*) FROM (
      SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=?
      UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=?
    )) AS rating_count`)
    .get(restaurantId, restaurantId, restaurantId, restaurantId, restaurantId, restaurantId)
  const products = db.prepare(`SELECT product_id,product_name,ROUND(AVG(rating),2) AS average_rating,
    COUNT(*) AS rating_count FROM product_reviews WHERE restaurant_id=?
    GROUP BY product_id,product_name ORDER BY average_rating DESC,product_name`).all(restaurantId)
  const reviews = db.prepare(`SELECT sr.id,sr.service_rating,sr.note,sr.created_at,
    c.full_name AS customer_name,c.phone AS customer_phone
    FROM store_reviews sr JOIN customers c ON c.id=sr.customer_id
    WHERE sr.restaurant_id=? ORDER BY sr.created_at DESC LIMIT 100`).all(restaurantId)
  const productReviews = reviews.length
    ? db.prepare(`SELECT review_id,product_name,rating FROM product_reviews
      WHERE review_id IN (${reviews.map(() => '?').join(',')}) ORDER BY product_name`)
      .all(...reviews.map((review) => review.id))
    : []
  const productsByReview = new Map()
  for (const product of productReviews) {
    const list = productsByReview.get(product.review_id) || []
    list.push({ name: product.product_name, rating: product.rating })
    productsByReview.set(product.review_id, list)
  }
  return {
    summary,
    products,
    reviews: reviews.map((review) => ({ ...review, products: productsByReview.get(review.id) || [] })),
  }
}

function getBranchManagementData(restaurantId) {
  const usageDay = getDhakaDate()
  const branches = db.prepare(`SELECT b.*,
    (SELECT COUNT(*) FROM orders o WHERE o.branch_id=b.id AND o.order_day=? ) AS orders_today,
    (SELECT COALESCE(SUM(o.total),0) FROM orders o WHERE o.branch_id=b.id
      AND o.order_day=? AND o.payment_status='paid' AND o.status!='cancelled') AS sales_today,
    (SELECT COUNT(*) FROM dining_tables t WHERE t.branch_id=b.id AND t.is_active=1) AS active_tables,
    (SELECT COUNT(*) FROM restaurant_staff s WHERE s.branch_id=b.id AND s.is_active=1) AS active_staff
    FROM restaurant_branches b WHERE b.restaurant_id=? ORDER BY b.is_primary DESC,b.name`)
    .all(usageDay, usageDay, restaurantId)
  const tables = db.prepare(`SELECT t.*,b.name AS branch_name,
    (SELECT COUNT(*) FROM orders o WHERE o.table_id=t.id AND o.status NOT IN ('completed','cancelled')) AS active_orders
    FROM dining_tables t JOIN restaurant_branches b ON b.id=t.branch_id
    WHERE t.restaurant_id=? ORDER BY b.is_primary DESC,b.name,t.table_number`).all(restaurantId)
  const tablesWithSeats = addTableSeatAvailability(restaurantId, tables)
  const staff = db.prepare(`SELECT s.id,s.branch_id,s.full_name,s.email,s.phone,s.role,s.is_active,s.created_at,b.name AS branch_name
    FROM restaurant_staff s JOIN restaurant_branches b ON b.id=s.branch_id
    WHERE s.restaurant_id=? ORDER BY s.created_at DESC`).all(restaurantId)
  const restaurant = getRestaurant(restaurantId)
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

function getReportRange(query) {
  const now = new Date()
  const today = getDhakaDate(now)
  const firstDay = `${today.slice(0, 7)}-01`
  const startDate = query.startDate === undefined ? firstDay : query.startDate
  const endDate = query.endDate === undefined ? today : query.endDate
  const isDate = (value) => typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime())
    && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value
  if (!isDate(startDate) || !isDate(endDate) || startDate > endDate) {
    throw httpError(400, 'Choose a valid report start and end date.')
  }
  const endTomorrow = new Date(`${endDate}T00:00:00.000Z`)
  endTomorrow.setUTCDate(endTomorrow.getUTCDate() + 1)
  return {
    startDate,
    endDate,
    startAt: new Date(`${startDate}T00:00:00.000+06:00`).toISOString(),
    endBefore: new Date(`${endTomorrow.toISOString().slice(0, 10)}T00:00:00.000+06:00`).toISOString(),
  }
}

function getReportPage(value) {
  const page = value === undefined ? 1 : Number(value)
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) {
    throw httpError(400, 'Choose a valid report page.')
  }
  return page
}

function getReportData({ restaurantId = null, range, page }) {
  const conditions = ['o.created_at >= ?', 'o.created_at < ?']
  const params = [range.startAt, range.endBefore]
  if (restaurantId) {
    conditions.push('o.restaurant_id = ?')
    params.push(restaurantId)
  }
  const where = `WHERE ${conditions.join(' AND ')}`
  const summary = db.prepare(`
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
  `).get(...params)
  const daily = db.prepare(`
    SELECT date(o.created_at, '+6 hours') AS date, COUNT(*) AS order_count,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS order_value
    FROM orders o ${where}
    GROUP BY date(o.created_at, '+6 hours') ORDER BY date
  `).all(...params)
  const statuses = db.prepare(`
    SELECT o.status, COUNT(*) AS order_count,
      COALESCE(SUM(o.total), 0) AS order_value
    FROM orders o ${where}
    GROUP BY o.status ORDER BY order_count DESC, o.status
  `).all(...params)
  const sources = db.prepare(`
    SELECT o.source, COUNT(*) AS order_count,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN o.payment_status = 'unpaid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS unpaid_amount
    FROM orders o ${where}
    GROUP BY o.source ORDER BY o.source
  `).all(...params)
  const topItems = db.prepare(`
    SELECT oi.menu_item_id, oi.item_name, r.id AS restaurant_id, r.name AS restaurant_name,
      SUM(oi.quantity) AS quantity_sold,
      COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS item_value
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN restaurants r ON r.id = o.restaurant_id
    ${where} AND o.status != 'cancelled'
    GROUP BY oi.menu_item_id, oi.item_name, r.id, r.name
    ORDER BY quantity_sold DESC, item_value DESC LIMIT 20
  `).all(...params)
  const orderCount = db.prepare(`SELECT COUNT(*) AS count FROM orders o ${where}`).get(...params).count
  const pageSize = 50
  const orderRows = db.prepare(`
    SELECT o.*, r.name AS restaurant_name
    FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
    ${where}
    ORDER BY o.created_at DESC, o.order_number DESC
    LIMIT ? OFFSET ?
  `).all(...params, pageSize, (page - 1) * pageSize)
  const itemRows = orderRows.length
    ? db.prepare(`
      SELECT oi.* FROM order_items oi
      WHERE oi.order_id IN (${orderRows.map(() => '?').join(',')})
      ORDER BY oi.item_name
    `).all(...orderRows.map((order) => order.id))
    : []
  const itemsByOrder = new Map()
  for (const item of itemRows) {
    const items = itemsByOrder.get(item.order_id) || []
    items.push(item)
    itemsByOrder.set(item.order_id, items)
  }
  const orders = orderRows.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] }))
  const restaurants = restaurantId ? [] : db.prepare(`
    SELECT r.id, r.name, r.slug, r.phone, r.address, r.is_active,
      r.subscription_status, r.subscription_expires_at,
      u.email AS owner_email, u.full_name AS owner_name,
      p.name AS plan_name, p.monthly_price,
      COUNT(o.id) AS order_count,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN o.payment_status = 'unpaid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS unpaid_amount
    FROM restaurants r
    JOIN users u ON u.id = r.owner_user_id
    LEFT JOIN plans p ON p.id = r.plan_id
    LEFT JOIN orders o ON o.restaurant_id = r.id
      AND o.created_at >= ? AND o.created_at < ?
    GROUP BY r.id
    ORDER BY paid_revenue DESC, r.name
  `).all(range.startAt, range.endBefore)

  return {
    range: { startDate: range.startDate, endDate: range.endDate },
    summary: {
      ...summary,
      cancelled_orders: summary.cancelled_orders || 0,
      completed_orders: summary.completed_orders || 0,
      customer_orders: summary.customer_orders || 0,
      pos_orders: summary.pos_orders || 0,
    },
    daily,
    statuses,
    sources,
    topItems,
    restaurants,
    orders,
    pagination: {
      page,
      pageSize,
      totalOrders: orderCount,
      totalPages: Math.ceil(orderCount / pageSize),
    },
  }
}

function validateOrderItems(restaurantId, requestedItems) {
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 50) {
    throw httpError(400, 'Add between 1 and 50 menu items to the order.')
  }
  const combined = new Map()
  for (const item of requestedItems) {
    const id = typeof item.id === 'string' ? item.id : ''
    const quantity = Number(item.quantity)
    if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw httpError(400, 'Each order item needs a valid menu item and quantity.')
    }
    combined.set(id, (combined.get(id) || 0) + quantity)
    if (combined.get(id) > 99) throw httpError(400, 'The quantity for an item cannot exceed 99.')
  }
  const findItem = db.prepare(`
    SELECT id, name, price, stock_quantity FROM menu_items
    WHERE restaurant_id = ? AND id = ? AND is_available = 1
  `)
  const items = [...combined].map(([id, quantity]) => {
    const menuItem = findItem.get(restaurantId, id)
    if (!menuItem) throw httpError(400, 'A selected item is unavailable. Refresh the menu and try again.')
    if (menuItem.stock_quantity !== null && quantity > menuItem.stock_quantity) {
      throw httpError(409, `${menuItem.name} has only ${menuItem.stock_quantity} left in stock.`)
    }
    return { ...menuItem, quantity }
  })
  return items
}

function validateSeatNumbers(input, table, restaurant) {
  if (!table) return []
  if (!Array.isArray(input.seatNumbers) || input.seatNumbers.length === 0 || input.seatNumbers.length > 100) {
    throw httpError(400, 'Choose at least one seat for this table order.')
  }
  const seats = input.seatNumbers.map(Number)
  if (seats.some((seat) => !Number.isInteger(seat) || seat < 1 || seat > Number(table.capacity))
    || new Set(seats).size !== seats.length) {
    throw httpError(400, 'Choose valid, unique seats within this table’s capacity.')
  }
  const limit = Math.min(100, Math.max(1, Number(restaurant.max_seats_per_order) || 1))
  if (seats.length > limit) throw httpError(400, `This restaurant allows up to ${limit} seat${limit === 1 ? '' : 's'} per order.`)
  return seats.sort((left, right) => left - right)
}

function addTableSeatAvailability(restaurantId, tables) {
  if (!tables.length) return tables
  const reservedRows = db.prepare(`SELECT s.table_id,s.seat_number FROM order_seats s
    JOIN dining_tables t ON t.id=s.table_id
    WHERE t.restaurant_id=? AND s.is_reserved=1`).all(restaurantId)
  const legacyRows = db.prepare(`SELECT DISTINCT o.table_id FROM orders o
    WHERE o.restaurant_id=? AND o.fulfillment_type='dine_in'
      AND o.status NOT IN ('completed','cancelled') AND o.table_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM order_seats s WHERE s.order_id=o.id)`).all(restaurantId)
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

function addOrderSeats(orders) {
  if (!orders.length) return orders
  const rows = db.prepare(`SELECT order_id,seat_number FROM order_seats
    WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY seat_number`)
    .all(...orders.map((order) => order.id))
  const seatsByOrder = new Map()
  for (const row of rows) {
    const seats = seatsByOrder.get(row.order_id) || []
    seats.push(row.seat_number)
    seatsByOrder.set(row.order_id, seats)
  }
  return orders.map((order) => ({ ...order, seat_numbers: seatsByOrder.get(order.id) || [] }))
}

function createOrder(restaurant, input, source, customerId = null, orderOptions = {}) {
  const name = cleanText(input.customerName || (source === 'pos' ? 'Walk-in customer' : ''), 'Customer name', 100, { required: true })
  const phone = cleanText(input.customerPhone || '', 'Phone number', 40, { required: source === 'store' })
  const scheduledAtRaw = source === 'store' ? cleanText(input.scheduledAt || '', 'Scheduled order time', 40) : ''
  let scheduledAt = ''
  if (scheduledAtRaw) {
    if (Number(restaurant.scheduled_orders_enabled) !== 1) throw httpError(400, 'This store is not accepting scheduled orders.')
    const scheduledDate = new Date(scheduledAtRaw)
    if (Number.isNaN(scheduledDate.getTime())) throw httpError(400, 'Choose a valid scheduled order time.')
    const earliest = Date.now() + 30 * 60 * 1000
    const latest = Date.now() + 30 * 24 * 60 * 60 * 1000
    if (scheduledDate.getTime() < earliest || scheduledDate.getTime() > latest) {
      throw httpError(400, 'Scheduled orders must be between 30 minutes and 30 days from now.')
    }
    scheduledAt = scheduledDate.toISOString()
  }
  const fulfillment = input.fulfillmentType
  const validFulfillment = source === 'store'
    ? (restaurant.fulfillment_mode === 'pickup_only' ? ['pickup', 'dine_in'].includes(fulfillment) : ['delivery', 'pickup', 'dine_in'].includes(fulfillment))
    : ['delivery', 'pickup', 'dine_in'].includes(fulfillment)
  if (!validFulfillment) throw httpError(400, 'Choose a valid order type.')
  const requestedBranchId = cleanText(input.branchId || '', 'Branch', 80)
  const requestedTableId = fulfillment === 'dine_in'
    ? cleanText(input.tableId || '', 'Dining table', 80)
    : ''
  const requestedTable = requestedTableId
    ? db.prepare(`SELECT t.id,t.branch_id,t.capacity FROM dining_tables t JOIN restaurant_branches b ON b.id=t.branch_id
      WHERE t.id=? AND t.restaurant_id=? AND t.is_active=1 AND b.is_active=1`)
      .get(requestedTableId, restaurant.id)
    : null
  const branchId = source === 'store' && fulfillment === 'dine_in' && requestedTable
    ? requestedTable.branch_id
    : requestedBranchId
  const branch = branchId
    ? db.prepare('SELECT id FROM restaurant_branches WHERE id = ? AND restaurant_id = ? AND is_active = 1')
      .get(branchId, restaurant.id)
    : db.prepare('SELECT id FROM restaurant_branches WHERE restaurant_id = ? AND is_primary = 1 AND is_active = 1')
      .get(restaurant.id)
  if (!branch) throw httpError(400, 'Choose an active restaurant branch.')
  const table = requestedTable?.branch_id === branch.id ? requestedTable : null
  if (requestedTableId && !table) throw httpError(400, 'Choose an active table at the selected branch.')
  if (fulfillment === 'dine_in' && !table) throw httpError(400, 'Choose a dining table for dine-in orders.')
  const seatNumbers = fulfillment === 'dine_in' ? validateSeatNumbers(input, table, restaurant) : []
  if (seatNumbers.length && db.prepare(`SELECT 1 FROM orders o
    WHERE o.table_id=? AND o.fulfillment_type='dine_in' AND o.status NOT IN ('completed','cancelled')
      AND NOT EXISTS (SELECT 1 FROM order_seats s WHERE s.order_id=o.id) LIMIT 1`).get(table.id)) {
    throw httpError(409, 'This table has an ongoing order without a seat assignment. Please choose another table or try again after it is completed.')
  }
  const address = cleanText(input.deliveryAddress || '', 'Delivery address', 500, {
    required: source === 'store' && fulfillment === 'delivery',
  })
  const notes = cleanText(input.notes || '', 'Order note', 500)
  const items = validateOrderItems(restaurant.id, input.items)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tax = Math.round(subtotal * restaurant.tax_rate / 100)
  const total = subtotal + tax
  const orderId = crypto.randomUUID()
  const preparationTimeMinutes = Number(restaurant.preparation_time_minutes) || 20
  const scheduledPrepaymentRequired = Boolean(scheduledAt && restaurant.scheduled_prepayment_required)
  const requiresStorePrepayment = source === 'store' && (restaurant.prepayment_required || scheduledPrepaymentRequired)
  const storePaymentMethod = requiresStorePrepayment
    ? db.prepare(`SELECT p.id,p.name,a.receive_number FROM restaurant_payment_accounts a
      JOIN mfs_providers p ON p.id=a.provider_id
      WHERE a.restaurant_id=? AND a.provider_id=? AND a.is_active=1 AND p.is_active=1`)
      .get(restaurant.id, cleanText(input.paymentMethodId, 'Payment method', 80, { required: true }))
    : null
  if (requiresStorePrepayment && !storePaymentMethod) {
    throw httpError(400, 'Choose an active store payment method.')
  }
  const paymentMethod = source === 'pos'
    ? cleanText(input.paymentMethod || '', 'Payment method', 30, { required: orderOptions.requirePaymentMethod ?? true })
    : storePaymentMethod?.name || ''
  const paymentReference = requiresStorePrepayment
    ? cleanText(input.paymentReference, 'Payment transaction reference', 100, { required: true })
    : ''
  const paymentSenderNumber = requiresStorePrepayment
    ? normalizePhone(input.paymentSenderNumber)
    : ''
  const paymentReceiverNumber = storePaymentMethod?.receive_number || ''
  const paymentProofPath = requiresStorePrepayment ? input.paymentProofPath || '' : ''
  const requiresPrepayment = requiresStorePrepayment ? 1 : 0
  const status = 'pending'
  const paymentStatus = orderOptions.paymentStatus || (source === 'pos' ? 'paid' : 'unpaid')
  const created = new Date()
  const createdAt = created.toISOString()
  const orderDay = getDhakaDate(created)

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      id, restaurant_id, order_number, source, customer_name, customer_phone,
      customer_id, branch_id, table_id, delivery_address, fulfillment_type, notes, status, payment_status, payment_method,
      preparation_time_minutes, estimated_ready_at,
      payment_reference, payment_proof_path, payment_sender_number, payment_receiver_number, requires_prepayment, scheduled_at,
      order_day, daily_serial, subtotal, tax, total, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertPaymentTransaction = db.prepare(`INSERT INTO store_order_payment_transactions
    (restaurant_id,transaction_id,order_id,created_at) VALUES (?,?,?,?)`)
  const getNextOrderNumber = db.prepare('SELECT COALESCE(MAX(order_number), 1000) + 1 AS next_number FROM orders WHERE restaurant_id = ?')
  const getDailySequence = db.prepare('SELECT last_serial FROM order_daily_sequences WHERE restaurant_id = ? AND order_day = ?')
  const saveDailySequence = db.prepare(`
    INSERT INTO order_daily_sequences (restaurant_id, order_day, last_serial)
    VALUES (?, ?, ?)
    ON CONFLICT (restaurant_id, order_day)
    DO UPDATE SET last_serial = excluded.last_serial
  `)
  const insertItem = db.prepare(`
    INSERT INTO order_items (id, order_id, menu_item_id, item_name, unit_price, quantity, stock_deducted)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  const getCurrentStock = db.prepare('SELECT stock_quantity FROM menu_items WHERE id=? AND restaurant_id=?')
  const decrementStock = db.prepare(`UPDATE menu_items SET stock_quantity=stock_quantity-?
    WHERE id=? AND restaurant_id=? AND stock_quantity IS NOT NULL AND stock_quantity>=?`)
  const insertSeat = db.prepare(`INSERT INTO order_seats
    (order_id,table_id,seat_number,is_reserved,created_at) VALUES (?,?,?,1,?)`)
  const transaction = db.transaction(() => {
    const ordersToday = db.prepare(`SELECT order_count FROM restaurant_daily_order_usage
      WHERE restaurant_id = ? AND usage_day = ?`).get(restaurant.id, orderDay)?.order_count
      ?? db.prepare(`SELECT COUNT(*) AS count FROM orders
        WHERE restaurant_id = ? AND order_day = ?`).get(restaurant.id, orderDay).count
    if (restaurant.plan_daily_order_limit > 0 && ordersToday >= restaurant.plan_daily_order_limit) {
      throw httpError(429, 'This store has reached its daily order limit. Please try again tomorrow or contact the restaurant.')
    }
    const nextNumber = getNextOrderNumber.get(restaurant.id).next_number
    const previousSerial = getDailySequence.get(restaurant.id, orderDay)?.last_serial
    const dailySerial = previousSerial === undefined ? 0 : previousSerial + 1
    saveDailySequence.run(restaurant.id, orderDay, dailySerial)
    const stockTrackedItems = new Set()
    for (const item of items) {
      const currentStock = getCurrentStock.get(item.id, restaurant.id)?.stock_quantity
      if (currentStock === null || currentStock === undefined) continue
      const result = decrementStock.run(item.quantity, item.id, restaurant.id, item.quantity)
      if (!result.changes) throw httpError(409, `${item.name} has only ${currentStock} left in stock. Refresh the menu and try again.`)
      stockTrackedItems.add(item.id)
    }
    insertOrder.run(
      orderId, restaurant.id, nextNumber, source, name, phone, customerId, branch.id, table?.id || null, address,
      fulfillment, notes, status, paymentStatus, paymentMethod,
      preparationTimeMinutes, '', paymentReference,
      paymentProofPath,
      paymentSenderNumber, paymentReceiverNumber,
      requiresPrepayment, scheduledAt, orderDay, dailySerial,
      subtotal, tax, total, createdAt,
    )
    if (requiresPrepayment) insertPaymentTransaction.run(restaurant.id, paymentReference, orderId, createdAt)
    for (const item of items) {
      insertItem.run(crypto.randomUUID(), orderId, item.id, item.name, item.price, item.quantity, stockTrackedItems.has(item.id) ? 1 : 0)
    }
    for (const seatNumber of seatNumbers) {
      insertSeat.run(orderId, table.id, seatNumber, createdAt)
    }
    db.prepare(`INSERT INTO restaurant_daily_order_usage (restaurant_id,usage_day,order_count)
      VALUES (?,?,1) ON CONFLICT (restaurant_id,usage_day)
      DO UPDATE SET order_count=restaurant_daily_order_usage.order_count+1`)
      .run(restaurant.id, orderDay)
    return { nextNumber, dailySerial }
  })
  let orderSequence
  try {
    orderSequence = transaction.immediate()
  } catch (error) {
    if (error.message.includes('order_seats.table_id')
      || error.message.includes('idx_order_seats_active_table_seat')) {
      throw httpError(409, 'One or more selected seats have just been booked. Refresh the table and choose available seats.')
    }
    if (requiresPrepayment && error.message.includes('store_order_payment_transactions')
      && ['SQLITE_CONSTRAINT_PRIMARYKEY', 'SQLITE_CONSTRAINT_UNIQUE'].includes(error.code)) {
      throw httpError(409, 'This payment transaction ID has already been used for an order at this store.')
    }
    throw error
  }
  const { nextNumber, dailySerial } = orderSequence
  return {
    id: orderId,
    order_number: nextNumber,
    daily_serial: dailySerial,
    order_day: orderDay,
    status,
    payment_status: paymentStatus,
    payment_method: paymentMethod,
    payment_reference: paymentReference,
    payment_sender_number: paymentSenderNumber,
    payment_receiver_number: paymentReceiverNumber,
    payment_proof_path: paymentProofPath,
    requires_prepayment: requiresPrepayment,
    seat_numbers: seatNumbers,
    preparation_time_minutes: preparationTimeMinutes,
    estimated_ready_at: '',
    fulfillment_type: fulfillment,
    branch_id: branch.id,
    table_id: table?.id || null,
    subtotal,
    tax,
    total,
    created_at: createdAt,
    items: items.map((item) => ({
      item_name: item.name, unit_price: item.price, quantity: item.quantity,
    })),
  }
}

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.get('/api/public/plans', (_req, res) => {
  const plans = db.prepare(`SELECT id,name,description,monthly_price,max_products,max_branches,max_staff,daily_order_limit
    FROM plans WHERE is_active=1 ORDER BY monthly_price,name`).all()
  res.json({ plans })
})
app.get('/api/public/tutorials', (_req, res) => {
  const tutorials = db.prepare(`SELECT id,title,description,video_url,sort_order
    FROM tutorial_articles WHERE is_published=1 ORDER BY sort_order,title`).all()
  res.json({ tutorials })
})
app.get('/api/public/stores', (req, res) => {
  const division = cleanText(req.query.division || '', 'Division', 80)
  const district = cleanText(req.query.district || '', 'District', 80)
  const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60)
  const offset = Math.max(Number(req.query.offset) || 0, 0)
  if (!Number.isInteger(limit) || !Number.isInteger(offset)) throw httpError(400, 'Store page is invalid.')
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
  const stores = db.prepare(sql).all(...params)
  if (!stores.length) return res.json({ stores, hasMore: false })
  const ids = stores.map((store) => store.id)
  const marks = ids.map(() => '?').join(',')
  const foodRatings = db.prepare(`SELECT restaurant_id,product_name,ROUND(AVG(rating),1) AS average_rating,COUNT(*) AS rating_count
    FROM product_reviews WHERE restaurant_id IN (${marks})
    GROUP BY restaurant_id,product_id,product_name ORDER BY average_rating DESC,product_name`).all(...ids)
  const recentReviews = db.prepare(`SELECT id,restaurant_id,service_rating,note,created_at FROM (
    SELECT sr.*,ROW_NUMBER() OVER (PARTITION BY restaurant_id ORDER BY created_at DESC) AS review_rank
    FROM store_reviews sr WHERE restaurant_id IN (${marks})
  ) WHERE review_rank<=3`).all(...ids)
  const reviewIds = recentReviews.map((review) => review.id)
  const foodByReview = new Map()
  if (reviewIds.length) {
    const reviewMarks = reviewIds.map(() => '?').join(',')
    for (const food of db.prepare(`SELECT review_id,product_name,rating FROM product_reviews WHERE review_id IN (${reviewMarks})`).all(...reviewIds)) {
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
  res.json({
    stores: stores.map((store) => ({
      ...store,
      food_ratings: ratingsByStore.get(store.id) || [],
      recent_reviews: reviewsByStore.get(store.id) || [],
    })),
    hasMore: stores.length === limit,
  })
})

app.get('/api/auth/csrf', (req, res) => {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString('hex')
  res.json({ csrfToken: req.session.csrfToken })
})

app.get('/api/notifications/config', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ publicKey: process.env.VAPID_PUBLIC_KEY || '' })
})

app.get('/api/notifications', (req, res) => {
  const recipient = notificationIdentity(req)
  if (!recipient) return res.json({ notifications: [], unreadCount: 0, available: false })
  const notifications = db.prepare(`SELECT id,type,title,body,href,created_at,read_at
    FROM app_notifications WHERE recipient_type=? AND recipient_id=?
    ORDER BY created_at DESC LIMIT 50`).all(recipient.type, recipient.id)
  const unreadCount = db.prepare(`SELECT COUNT(*) AS count FROM app_notifications
    WHERE recipient_type=? AND recipient_id=? AND read_at IS NULL`).get(recipient.type, recipient.id).count
  res.set('Cache-Control', 'no-store').json({ notifications, unreadCount, available: true })
})

app.post('/api/notifications/subscribe', (req, res) => {
  const recipient = notificationIdentity(req)
  if (!recipient) throw httpError(401, 'Sign in before enabling notifications.')
  const subscription = req.body.subscription
  if (!subscription || typeof subscription.endpoint !== 'string'
    || subscription.endpoint.length > 2048 || !subscription.keys
    || typeof subscription.keys.p256dh !== 'string' || typeof subscription.keys.auth !== 'string') {
    throw httpError(400, 'The browser notification subscription is invalid.')
  }
  let endpoint
  try { endpoint = new URL(subscription.endpoint) } catch { throw httpError(400, 'The browser notification endpoint is invalid.') }
  if (endpoint.protocol !== 'https:' || subscription.keys.p256dh.length > 256 || subscription.keys.auth.length > 128) {
    throw httpError(400, 'The browser notification subscription is invalid.')
  }
  const timestamp = new Date().toISOString()
  db.prepare(`INSERT INTO push_subscriptions
    (endpoint,recipient_type,recipient_id,subscription_json,created_at,updated_at)
    VALUES (?,?,?,?,?,?)
    ON CONFLICT(endpoint) DO UPDATE SET recipient_type=excluded.recipient_type,
      recipient_id=excluded.recipient_id,subscription_json=excluded.subscription_json,
      updated_at=excluded.updated_at`).run(
    endpoint.href, recipient.type, recipient.id, JSON.stringify(subscription), timestamp, timestamp,
  )
  res.status(201).json({ ok: true })
})

app.delete('/api/notifications/subscribe', (req, res) => {
  const recipient = notificationIdentity(req)
  if (!recipient) throw httpError(401, 'Sign in before managing notifications.')
  const endpoint = req.body.endpoint
  if (typeof endpoint !== 'string' || endpoint.length > 2048) throw httpError(400, 'The browser notification endpoint is invalid.')
  db.prepare(`DELETE FROM push_subscriptions
    WHERE endpoint=? AND recipient_type=? AND recipient_id=?`).run(endpoint, recipient.type, recipient.id)
  res.status(204).end()
})

app.post('/api/notifications/read-all', (req, res) => {
  const recipient = notificationIdentity(req)
  if (!recipient) throw httpError(401, 'Sign in to update notifications.')
  db.prepare(`UPDATE app_notifications SET read_at=?
    WHERE recipient_type=? AND recipient_id=? AND read_at IS NULL`)
    .run(new Date().toISOString(), recipient.type, recipient.id)
  res.json({ ok: true })
})

app.post('/api/notifications/:id/read', (req, res) => {
  const recipient = notificationIdentity(req)
  if (!recipient) throw httpError(401, 'Sign in to update notifications.')
  db.prepare(`UPDATE app_notifications SET read_at=?
    WHERE id=? AND recipient_type=? AND recipient_id=? AND read_at IS NULL`)
    .run(new Date().toISOString(), req.params.id, recipient.type, recipient.id)
  res.json({ ok: true })
})

app.get('/api/auth/admin-status', (_req, res) => {
  const adminExists = Boolean(db.prepare("SELECT id FROM users WHERE role = 'platform_admin' LIMIT 1").get())
  res.json({ adminExists })
})

app.post('/api/auth/admin/bootstrap', authLimiter, async (req, res) => {
  const fullName = cleanText(req.body.fullName, 'Full name', 100, { required: true })
  const email = cleanText(req.body.email, 'Email', 254, { required: true }).toLowerCase()
  const password = req.body.password
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'Enter a valid email address.')
  if (typeof password !== 'string' || password.length < 16 || password.length > 128) {
    throw httpError(400, 'Administrator password must be between 16 and 128 characters.')
  }
  const id = crypto.randomUUID()
  const passwordHash = googleProfile
    ? await bcrypt.hash(crypto.randomBytes(48).toString('hex'), 12)
    : await bcrypt.hash(password, 12)
  try {
    const createFirstAdmin = db.transaction(() => {
      if (db.prepare("SELECT id FROM users WHERE role = 'platform_admin' LIMIT 1").get()) {
        throw httpError(409, 'The first platform administrator has already been created.')
      }
      db.prepare(`
        INSERT INTO users (id, email, full_name, password_hash, role, restaurant_id, created_at)
        VALUES (?, ?, ?, ?, 'platform_admin', NULL, ?)
      `).run(id, email, fullName, passwordHash, new Date().toISOString())
    })
    createFirstAdmin()
  } catch (error) {
    if (error.status) throw error
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      throw httpError(409, 'The administrator email is already in use, or the first admin has already been created.')
    }
    throw error
  }
  const user = { id, email, full_name: fullName, role: 'platform_admin', restaurant_id: null }
  const csrfToken = await establishSession(req, user)
  res.status(201).json({ user: publicUser(user), csrfToken })
})

app.post('/api/auth/signup', authLimiter, async (req, res) => {
  const googleProfile = req.session.googleSignupProfile
  if (!googleProfile) throw httpError(403, 'Restaurant owner accounts must sign up with Google.')
  const fullName = cleanText(req.body.fullName, 'Full name', 100, { required: true })
  const restaurantName = cleanText(req.body.restaurantName, 'Restaurant name', 100, { required: true })
  const submittedEmail = cleanText(req.body.email, 'Email', 254, { required: true }).toLowerCase()
  if (googleProfile && submittedEmail !== googleProfile.email) throw httpError(403, 'The signup email must match the verified Google account.')
  const email = googleProfile.email
  const phone = cleanText(req.body.phone || '', 'Phone number', 40)
  const address = cleanText(req.body.address || '', 'Address', 500)
  const division = cleanText(req.body.division || '', 'Division', 80)
  const district = cleanText(req.body.district || '', 'District', 80)
  const area = ''
  const detailLocation = cleanText(req.body.detailLocation || '', 'Detailed location', 500)
  const latitude = req.body.latitude === '' || req.body.latitude == null ? null : Number(req.body.latitude)
  const longitude = req.body.longitude === '' || req.body.longitude == null ? null : Number(req.body.longitude)
  const termsAccepted = req.body.termsAccepted === true || req.body.termsAccepted === 'true'
  const selectedPlanId = cleanText(req.body.planId || 'free', 'Subscription plan', 80)
  const selectedPlan = db.prepare('SELECT id,monthly_price,is_active FROM plans WHERE id=?').get(selectedPlanId)
  const billingCycle = cleanText(req.body.billingCycle || 'monthly', 'Billing cycle', 20)
  if (!['monthly', 'yearly'].includes(billingCycle)) throw httpError(400, 'Choose a monthly or yearly billing cycle.')
  const referralCode = cleanText(req.body.referralCode || '', 'Referral code', 32).toUpperCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'Enter a valid email address.')
  if (!termsAccepted) throw httpError(400, 'Accept the Terms and Conditions to create a store.')
  if (!division || !district) throw httpError(400, 'Select division and district.')
  if (!selectedPlan || !selectedPlan.is_active) throw httpError(400, 'That subscription plan is unavailable.')
  const referral = referralCode
    ? db.prepare('SELECT id, monthly_commission FROM referral_codes WHERE code = ? COLLATE NOCASE AND is_active = 1').get(referralCode)
    : null
  if (referralCode && !referral) throw httpError(400, 'That referral code is invalid or inactive.')
  const userId = crypto.randomUUID()
  const restaurantId = crypto.randomUUID()
  const baseSlug = createSlug(restaurantName) || `restaurant-${crypto.randomBytes(3).toString('hex')}`
  let slug = baseSlug
  if (db.prepare('SELECT id FROM restaurants WHERE slug = ? COLLATE NOCASE').get(slug)) {
    slug = `${baseSlug.slice(0, 42)}-${crypto.randomBytes(3).toString('hex')}`
  }
  const createdAt = new Date().toISOString()
  const createAccount = db.transaction(() => {
    db.prepare(`
      INSERT INTO users (id, email, full_name, password_hash, role, restaurant_id, created_at)
      VALUES (?, ?, ?, ?, 'owner', NULL, ?)
    `).run(userId, email, fullName, '', createdAt)
    db.prepare(`
      INSERT INTO restaurants
        (id, owner_user_id, name, slug, phone, address, division, district, area, detail_location, latitude, longitude,
         plan_id, is_active, subscription_status, subscription_started_at, subscription_expires_at, created_at, subscription_requested_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
    `).run(restaurantId, userId, restaurantName, slug, phone, detailLocation || address, division, district, area, detailLocation,
      Number.isFinite(latitude) ? latitude : null, Number.isFinite(longitude) ? longitude : null,
      selectedPlanId, selectedPlan.monthly_price === 0 ? 1 : 0,
      selectedPlan.monthly_price === 0 ? 'active' : 'pending',
      selectedPlan.monthly_price === 0 ? createdAt : null, createdAt,
      selectedPlan.monthly_price === 0 ? null : createdAt)
    db.prepare(`INSERT INTO restaurant_branches
      (id,restaurant_id,name,code,is_primary,is_active,created_at)
      VALUES (?,?,'Main branch','main',1,1,?)`).run(crypto.randomUUID(), restaurantId, createdAt)
    if (referral) {
      db.prepare(`INSERT INTO restaurant_referrals (restaurant_id, referral_code_id, commission_per_month, created_at)
        VALUES (?, ?, ?, ?)`).run(restaurantId, referral.id, referral.monthly_commission, createdAt)
    }
    if (googleProfile) {
      db.prepare(`INSERT INTO oauth_identities (provider,provider_user_id,user_id,created_at)
        VALUES ('google',?,?,?)`).run(googleProfile.subject, userId, createdAt)
    }
    db.prepare('UPDATE users SET restaurant_id = ? WHERE id = ?').run(restaurantId, userId)
  })
  try {
    createAccount()
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'An account with that email or store address already exists.')
    throw error
  }
  const user = { id: userId, email, full_name: fullName, role: 'owner', restaurant_id: restaurantId }
  const csrfToken = await establishSession(req, user)
  res.status(201).json({
    user: publicUser(user),
    csrfToken,
    requiresPayment: selectedPlan.monthly_price > 0,
    selectedPlanId,
    billingMonths: billingCycle === 'yearly' ? 12 : 1,
  })
})

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const email = cleanText(req.body.email, 'Email', 254, { required: true }).toLowerCase()
  const password = req.body.password
  if (typeof password !== 'string' || password.length > 128) throw httpError(400, 'Invalid email or password.')
  const user = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email)
  if (user?.role === 'owner') throw httpError(403, 'Restaurant owner accounts must sign in with Google.')
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw httpError(401, 'Invalid email or password.')
  }
  const csrfToken = await establishSession(req, user)
  res.json({ user: publicUser(user), csrfToken })
})

app.get('/api/auth/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null })
  const user = db.prepare('SELECT id,email,full_name,role,restaurant_id FROM users WHERE id=?').get(req.session.userId)
  return res.json({ user: user ? publicUser(user) : null })
})

app.post('/api/auth/logout', authenticate, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error)
    res.clearCookie('restaurant.sid', { httpOnly: true, sameSite: 'lax', secure: isProduction })
    res.status(204).end()
  })
})

app.post('/api/staff/login', authLimiter, async (_req, _res) => {
  throw httpError(403, 'Staff accounts must sign in with Google.')
})

app.get('/api/staff/me', authenticateStaff, (req, res) => {
  res.json({ staff: req.staff })
})

app.post('/api/staff/logout', authenticateStaff, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error)
    res.clearCookie('restaurant.sid', { httpOnly: true, sameSite: 'lax', secure: isProduction })
    res.status(204).end()
  })
})

app.get('/api/staff/orders', authenticateStaff, (req, res) => {
  res.json({ orders: getOrderList(req.staff.restaurant_id, req.staff.branch_id) })
})

app.get('/api/staff/service-data', authenticateStaff, (req, res) => {
  if (req.staff.role !== 'waiter') throw httpError(403, 'Waiter access is required to load table service data.')
  const restaurant = getRestaurant(req.staff.restaurant_id)
  const tables = db.prepare(`SELECT id,table_number,name,capacity FROM dining_tables
    WHERE restaurant_id=? AND branch_id=? AND is_active=1 ORDER BY table_number`)
    .all(req.staff.restaurant_id, req.staff.branch_id)
  const menuItems = db.prepare(`SELECT id,name,category,price FROM menu_items
    WHERE restaurant_id=? AND is_available=1 ORDER BY category,name`)
    .all(req.staff.restaurant_id)
  res.json({
    tables: addTableSeatAvailability(req.staff.restaurant_id, tables),
    menuItems,
    taxRate: Number(restaurant.tax_rate) || 0,
    maxSeatsPerOrder: Number(restaurant.max_seats_per_order) || 1,
  })
})

app.post('/api/staff/orders', authenticateStaff, (req, res) => {
  let orderOptions
  if (req.staff.role === 'waiter') {
    if (req.body.fulfillmentType !== 'dine_in' || !req.body.tableId) {
      throw httpError(400, 'Waiters can only create dine-in orders for an active table.')
    }
    orderOptions = { paymentStatus: 'unpaid', requirePaymentMethod: false }
  } else if (!['manager', 'cashier'].includes(req.staff.role)) {
    throw httpError(403, 'This staff role cannot create counter orders.')
  }
  const restaurant = getRestaurant(req.staff.restaurant_id)
  if (!isSubscriptionActive(restaurant)) throw httpError(403, 'An active subscription is required to create orders.')
  const order = createOrder(restaurant, { ...req.body, branchId: req.staff.branch_id }, 'pos', null, orderOptions)
  notifyRestaurant(req.staff.restaurant_id, req.staff.branch_id, {
    type: 'new_order',
    title: `New table order #${order.order_number}`,
    body: `${order.customer_name || 'A customer'} placed a dine-in order for ৳${order.total}.`,
    href: '/staff',
  }, { type: 'staff', id: req.staff.id })
  res.status(201).json({ order })
})

app.patch('/api/staff/orders/:id', authenticateStaff, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id=? AND restaurant_id=? AND branch_id=?')
    .get(req.params.id, req.staff.restaurant_id, req.staff.branch_id)
  if (!order) throw httpError(404, 'Order not found.')
  const nextStatus = cleanText(req.body.status, 'Order status', 20, { required: true })
  const roleStatuses = req.staff.role === 'kitchen'
    ? { preparing: ['ready'], ready: ['completed'] }
    : req.staff.role === 'manager'
      ? { pending: ['confirmed', 'cancelled'], confirmed: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['completed', 'cancelled'] }
      : {}
  if (!roleStatuses[order.status]?.includes(nextStatus)) throw httpError(403, 'This staff role cannot make that order status change.')
  if (nextStatus === 'completed' && order.source === 'store' && order.requires_prepayment && order.payment_status !== 'paid') {
    throw httpError(409, 'Verify the customer payment before completing this order.')
  }
  const estimatedReadyAt = nextStatus === 'preparing'
    ? new Date(Date.now() + Number(order.preparation_time_minutes || 20) * 60_000).toISOString()
    : order.estimated_ready_at
  const paymentStatus = nextStatus === 'completed' ? 'paid' : order.payment_status
  const paymentMethod = nextStatus === 'completed'
    ? order.payment_status === 'paid' && order.payment_method ? order.payment_method : 'Cash'
    : order.payment_method
  try {
    db.transaction(() => {
      if (nextStatus === 'cancelled' && order.status !== 'cancelled') {
        db.prepare(`UPDATE menu_items SET stock_quantity=stock_quantity+(
          SELECT COALESCE(SUM(quantity),0) FROM order_items
          WHERE order_id=? AND menu_item_id=menu_items.id AND stock_deducted=1
        ) WHERE stock_quantity IS NOT NULL AND id IN (
          SELECT menu_item_id FROM order_items WHERE order_id=? AND stock_deducted=1
        )`).run(order.id, order.id)
      }
      db.prepare('UPDATE orders SET status=?,estimated_ready_at=?,payment_status=?,payment_method=? WHERE id=? AND restaurant_id=? AND branch_id=?')
        .run(nextStatus, estimatedReadyAt, paymentStatus, paymentMethod, order.id, req.staff.restaurant_id, req.staff.branch_id)
      db.prepare('UPDATE order_seats SET is_reserved=? WHERE order_id=?')
        .run(['completed', 'cancelled'].includes(nextStatus) ? 0 : 1, order.id)
    })()
  } catch (error) {
    if (error.message.includes('order_seats.table_id')
      || error.message.includes('idx_order_seats_active_table_seat')) {
      throw httpError(409, 'One or more seats have been booked by another order. The order status was not changed.')
    }
    throw error
  }
  if (nextStatus !== order.status || paymentStatus !== order.payment_status) {
    const customer = order.customer_id
      ? db.prepare('SELECT global_customer_id FROM customers WHERE id=? AND restaurant_id=?').get(order.customer_id, req.staff.restaurant_id)
      : null
    if (customer?.global_customer_id) {
      createNotification({ type: 'customer', id: customer.global_customer_id, restaurantId: req.staff.restaurant_id }, {
        type: 'order_status',
        title: `Order #${order.order_number} updated`,
        body: `Your order status is now ${nextStatus.replaceAll('_', ' ')}${paymentStatus !== order.payment_status ? ` · Payment ${paymentStatus}` : ''}.`,
        href: '/customer/profile',
      })
    }
  }
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id=?').get(order.id) })
})

app.get('/api/owner/overview', authenticate, requireOwner, (req, res) => {
  const restaurant = getRestaurant(req.restaurantId)
  const summary = db.prepare(`
    SELECT COUNT(*) AS order_count,
      COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status != 'cancelled' THEN total ELSE 0 END), 0) AS revenue,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders
    FROM orders WHERE restaurant_id = ?
  `).get(req.restaurantId)
  res.json({
    restaurant,
    summary: { ...summary, pending_orders: summary.pending_orders || 0 },
    menuCount: db.prepare('SELECT COUNT(*) AS count FROM menu_items WHERE restaurant_id = ?').get(req.restaurantId).count,
    publicStorePath: `/store/${restaurant.slug}`,
    analytics: getStoreAnalytics(req.restaurantId),
    orderUsage: getDailyOrderUsage(req.restaurantId, restaurant.plan_daily_order_limit),
  })
})

app.get('/api/owner/analytics', authenticate, requireOwner, (req, res) => {
  res.json({ analytics: getStoreAnalytics(req.restaurantId) })
})

app.get('/api/owner/reports', authenticate, requireOwner, (req, res) => {
  res.json(getReportData({
    restaurantId: req.restaurantId,
    range: getReportRange(req.query),
    page: getReportPage(req.query.page),
  }))
})

app.get('/api/owner/restaurant', authenticate, requireOwner, (req, res) => {
  res.json({ restaurant: getRestaurant(req.restaurantId) })
})

app.get('/api/owner/branches', authenticate, requireOwner, (req, res) => {
  res.json(getBranchManagementData(req.restaurantId))
})

app.post('/api/owner/branches', authenticate, requireOwner, (req, res) => {
  const restaurant = getRestaurant(req.restaurantId)
  const activeBranches = db.prepare('SELECT COUNT(*) AS count FROM restaurant_branches WHERE restaurant_id=? AND is_active=1')
    .get(req.restaurantId).count
  if (restaurant.plan_max_branches > 0 && activeBranches >= restaurant.plan_max_branches) {
    throw httpError(403, `Your subscription plan allows up to ${restaurant.plan_max_branches} active branches. Contact the platform administrator to change your plan.`)
  }
  const name = cleanText(req.body.name, 'Branch name', 80, { required: true })
  const codeInput = cleanText(req.body.code, 'Branch code', 32, { required: true }).toLowerCase()
  const code = createSlug(codeInput)
  if (!code || code !== codeInput) throw httpError(400, 'Branch code must use lowercase letters, numbers, and hyphens.')
  const address = cleanText(req.body.address || '', 'Branch address', 500)
  const phone = cleanText(req.body.phone || '', 'Branch phone', 40)
  const id = crypto.randomUUID()
  try {
    db.prepare(`INSERT INTO restaurant_branches (id,restaurant_id,name,code,address,phone,created_at)
      VALUES (?,?,?,?,?,?,?)`).run(id, req.restaurantId, name, code, address, phone, new Date().toISOString())
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'That branch code is already in use.')
    throw error
  }
  res.status(201).json({ branch: db.prepare('SELECT * FROM restaurant_branches WHERE id=?').get(id) })
})

app.patch('/api/owner/branches/:id', authenticate, requireOwner, (req, res) => {
  const branch = db.prepare('SELECT * FROM restaurant_branches WHERE id=? AND restaurant_id=?')
    .get(req.params.id, req.restaurantId)
  if (!branch) throw httpError(404, 'Restaurant branch not found.')
  const name = cleanText(req.body.name, 'Branch name', 80, { required: true })
  const address = cleanText(req.body.address || '', 'Branch address', 500)
  const phone = cleanText(req.body.phone || '', 'Branch phone', 40)
  if (req.body.isActive !== undefined && ![true, false, 0, 1, 'true', 'false'].includes(req.body.isActive)) {
    throw httpError(400, 'Choose whether this branch is active.')
  }
  const isActive = req.body.isActive === undefined || [true, 1, 'true'].includes(req.body.isActive) ? 1 : 0
  if (branch.is_primary && !isActive) throw httpError(409, 'The main branch must remain active.')
  if (!branch.is_active && isActive) {
    const restaurant = getRestaurant(req.restaurantId)
    const activeBranches = db.prepare('SELECT COUNT(*) AS count FROM restaurant_branches WHERE restaurant_id=? AND is_active=1')
      .get(req.restaurantId).count
    if (restaurant.plan_max_branches > 0 && activeBranches >= restaurant.plan_max_branches) {
      throw httpError(403, `Your subscription plan allows up to ${restaurant.plan_max_branches} active branches. Contact the platform administrator to change your plan.`)
    }
  }
  db.prepare('UPDATE restaurant_branches SET name=?,address=?,phone=?,is_active=? WHERE id=? AND restaurant_id=?')
    .run(name, address, phone, isActive, branch.id, req.restaurantId)
  res.json({ branch: db.prepare('SELECT * FROM restaurant_branches WHERE id=?').get(branch.id) })
})

app.post('/api/owner/branches/:branchId/tables', authenticate, requireOwner, (req, res) => {
  const branch = db.prepare('SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1')
    .get(req.params.branchId, req.restaurantId)
  if (!branch) throw httpError(404, 'Restaurant branch not found.')
  const tableNumber = cleanText(req.body.tableNumber, 'Table number', 20, { required: true })
  const name = cleanText(req.body.name || '', 'Table name', 50)
  const capacity = Number(req.body.capacity ?? 2)
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) throw httpError(400, 'Table capacity must be between 1 and 100.')
  const id = crypto.randomUUID()
  const qrToken = crypto.randomUUID()
  try {
    db.prepare(`INSERT INTO dining_tables
      (id,restaurant_id,branch_id,table_number,name,capacity,qr_token,is_active,created_at)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(id, req.restaurantId, branch.id, tableNumber, name, capacity, qrToken, 1, new Date().toISOString())
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'That table number already exists at this branch.')
    throw error
  }
  res.status(201).json({ table: db.prepare('SELECT * FROM dining_tables WHERE id=?').get(id) })
})

app.patch('/api/owner/tables/:id', authenticate, requireOwner, (req, res) => {
  const table = db.prepare('SELECT * FROM dining_tables WHERE id=? AND restaurant_id=?')
    .get(req.params.id, req.restaurantId)
  if (!table) throw httpError(404, 'Dining table not found.')
  const tableNumber = cleanText(req.body.tableNumber, 'Table number', 20, { required: true })
  const name = cleanText(req.body.name || '', 'Table name', 50)
  const capacity = Number(req.body.capacity ?? table.capacity)
  const isActive = req.body.isActive === false || req.body.isActive === 'false' ? 0 : 1
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) throw httpError(400, 'Table capacity must be between 1 and 100.')
  if (db.prepare('SELECT 1 FROM order_seats WHERE table_id=? AND is_reserved=1 AND seat_number>? LIMIT 1').get(table.id, capacity)) {
    throw httpError(409, 'Release active seat reservations before reducing this table’s capacity.')
  }
  if (!isActive && db.prepare(`SELECT 1 FROM orders WHERE table_id=? AND status NOT IN ('completed','cancelled') LIMIT 1`).get(table.id)) {
    throw httpError(409, 'Complete or cancel active table orders before disabling this table.')
  }
  try {
    db.prepare('UPDATE dining_tables SET table_number=?,name=?,capacity=?,is_active=? WHERE id=? AND restaurant_id=?')
      .run(tableNumber, name, capacity, isActive, table.id, req.restaurantId)
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'That table number already exists at this branch.')
    throw error
  }
  res.json({ table: db.prepare('SELECT * FROM dining_tables WHERE id=?').get(table.id) })
})

app.get('/api/owner/staff', authenticate, requireOwner, (req, res) => {
  res.json({ staff: getBranchManagementData(req.restaurantId).staff })
})

app.post('/api/owner/staff', authenticate, requireOwner, async (req, res) => {
  const restaurant = getRestaurant(req.restaurantId)
  const activeStaff = db.prepare('SELECT COUNT(*) AS count FROM restaurant_staff WHERE restaurant_id=? AND is_active=1')
    .get(req.restaurantId).count
  if (restaurant.plan_max_staff > 0 && activeStaff >= restaurant.plan_max_staff) {
    throw httpError(403, `Your subscription plan allows up to ${restaurant.plan_max_staff} active staff members. Contact the platform administrator to change your plan.`)
  }
  const name = cleanText(req.body.name, 'Staff name', 100, { required: true })
  const email = cleanText(req.body.email, 'Staff email', 254, { required: true }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'Enter a valid staff email address.')
  const phone = normalizePhone(req.body.phone)
  const role = cleanText(req.body.role, 'Staff role', 20, { required: true })
  if (!['manager', 'cashier', 'kitchen', 'waiter'].includes(role)) throw httpError(400, 'Choose a valid staff role.')
  const branch = db.prepare('SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1')
    .get(req.body.branchId, req.restaurantId)
  if (!branch) throw httpError(400, 'Choose an active branch for this staff member.')
  const id = crypto.randomUUID()
  const now = new Date().toISOString()
  try {
    db.prepare(`INSERT INTO restaurant_staff
      (id,restaurant_id,branch_id,full_name,email,phone,pin_hash,role,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(id, req.restaurantId, branch.id, name, email, phone, '', role, now, now)
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'That staff email or phone number is already in use.')
    throw error
  }
  res.status(201).json({ staff: db.prepare(`SELECT id,branch_id,full_name,email,phone,role,is_active,created_at
    FROM restaurant_staff WHERE id=?`).get(id) })
})

app.patch('/api/owner/staff/:id', authenticate, requireOwner, (req, res) => {
  const staff = db.prepare('SELECT * FROM restaurant_staff WHERE id=? AND restaurant_id=?')
    .get(req.params.id, req.restaurantId)
  if (!staff) throw httpError(404, 'Staff account not found.')
  const email = cleanText(req.body.email || staff.email, 'Staff email', 254, { required: true }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'Enter a valid staff email address.')
  const branch = db.prepare('SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1')
    .get(req.body.branchId || staff.branch_id, req.restaurantId)
  if (!branch) throw httpError(400, 'Choose an active branch for this staff member.')
  const role = cleanText(req.body.role || staff.role, 'Staff role', 20, { required: true })
  if (!['manager', 'cashier', 'kitchen', 'waiter'].includes(role)) throw httpError(400, 'Choose a valid staff role.')
  const isActive = req.body.isActive === false || req.body.isActive === 'false' ? 0 : 1
  if (!staff.is_active && isActive) {
    const restaurant = getRestaurant(req.restaurantId)
    const activeStaff = db.prepare('SELECT COUNT(*) AS count FROM restaurant_staff WHERE restaurant_id=? AND is_active=1')
      .get(req.restaurantId).count
    if (restaurant.plan_max_staff > 0 && activeStaff >= restaurant.plan_max_staff) {
      throw httpError(403, `Your subscription plan allows up to ${restaurant.plan_max_staff} active staff members. Contact the platform administrator to change your plan.`)
    }
  }
  try {
    const updateStaff = db.transaction(() => {
      if (email !== staff.email.toLowerCase()) {
        db.prepare('DELETE FROM staff_oauth_identities WHERE staff_id=?').run(staff.id)
      }
      db.prepare('UPDATE restaurant_staff SET email=?,branch_id=?,role=?,is_active=?,updated_at=? WHERE id=? AND restaurant_id=?')
        .run(email, branch.id, role, isActive, new Date().toISOString(), staff.id, req.restaurantId)
    })
    updateStaff()
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'Another staff account already uses that email.')
    throw error
  }
  res.json({ staff: db.prepare(`SELECT id,branch_id,full_name,email,phone,role,is_active,created_at
    FROM restaurant_staff WHERE id=?`).get(staff.id) })
})

app.patch('/api/owner/restaurant', authenticate, requireOwner, upload.fields([
  { name: 'logo', maxCount: 1 },
  { name: 'paymentQr', maxCount: 1 },
]), async (req, res) => {
  const current = getRestaurant(req.restaurantId)
  const name = cleanText(req.body.name, 'Restaurant name', 100, { required: true })
  const slugInput = cleanText(req.body.slug, 'Store address', 50, { required: true }).toLowerCase()
  const slug = createSlug(slugInput)
  if (!slug || slug !== slugInput) throw httpError(400, 'Store address can use only lowercase letters, numbers, and hyphens.')
  const phone = cleanText(req.body.phone || '', 'Phone number', 40)
  const division = cleanText(req.body.division ?? current.division ?? '', 'Division', 80)
  const district = cleanText(req.body.district ?? current.district ?? '', 'District', 80)
  const area = cleanText(req.body.area ?? current.area ?? '', 'Area', 120)
  const detailLocation = cleanText(req.body.detailLocation ?? current.detail_location ?? req.body.address ?? '', 'Detailed location', 500)
  const latitudeValue = req.body.latitude === undefined ? current.latitude : req.body.latitude === '' ? null : Number(req.body.latitude)
  const longitudeValue = req.body.longitude === undefined ? current.longitude : req.body.longitude === '' ? null : Number(req.body.longitude)
  if (!division || !district) throw httpError(400, 'Select division and district.')
  if ((latitudeValue !== null && latitudeValue !== undefined && (!Number.isFinite(latitudeValue) || latitudeValue < -90 || latitudeValue > 90))
    || (longitudeValue !== null && longitudeValue !== undefined && (!Number.isFinite(longitudeValue) || longitudeValue < -180 || longitudeValue > 180))) {
    throw httpError(400, 'Store coordinates are invalid.')
  }
  const address = detailLocation
  const description = cleanText(req.body.description || '', 'Store description', 700)
  const promotionText = cleanText(req.body.promotionText || '', 'Store promotion', 300)
  const preparationTimeMinutes = req.body.preparationTimeMinutes === undefined
    ? Number(current.preparation_time_minutes) || 20
    : Number(req.body.preparationTimeMinutes)
  if (!Number.isInteger(preparationTimeMinutes) || preparationTimeMinutes < 5 || preparationTimeMinutes > 240) {
    throw httpError(400, 'Preparation time must be a whole number between 5 and 240 minutes.')
  }
  const maxSeatsPerOrder = req.body.maxSeatsPerOrder === undefined
    ? Number(current.max_seats_per_order) || 1
    : Number(req.body.maxSeatsPerOrder)
  if (!Number.isInteger(maxSeatsPerOrder) || maxSeatsPerOrder < 1 || maxSeatsPerOrder > 100) {
    throw httpError(400, 'Maximum seats per order must be a whole number between 1 and 100.')
  }
  const fulfillmentMode = cleanText(req.body.fulfillmentMode, 'Order fulfillment mode', 30, { required: true })
  if (!['pickup_only', 'pickup_delivery'].includes(fulfillmentMode)) {
    throw httpError(400, 'Choose pickup only or pickup and delivery.')
  }
  const prepaymentRequired = req.body.prepaymentRequired === 'true' ? 1 : 0
  const scheduledOrdersEnabled = req.body.scheduledOrdersEnabled === 'true' ? 1 : 0
  const scheduledPrepaymentRequired = req.body.scheduledPrepaymentRequired === 'true' ? 1 : 0
  const isStoreOpen = req.body.isStoreOpen === 'true' ? 1 : 0
  let openingSchedule = {}
  try { openingSchedule = JSON.parse(cleanText(req.body.openingSchedule || '{}', 'Opening schedule', 5000)) }
  catch { throw httpError(400, 'Opening schedule is invalid.') }
  if (!['always', 'weekly'].includes(openingSchedule.mode)) throw httpError(400, 'Choose a valid store opening schedule.')
  const paymentInstructions = cleanText(req.body.paymentInstructions || '', 'Payment instructions', 1000)
  if (prepaymentRequired) {
    const activeMethods = db.prepare(`SELECT COUNT(*) AS count FROM restaurant_payment_accounts a
      JOIN mfs_providers p ON p.id=a.provider_id WHERE a.restaurant_id=? AND a.is_active=1 AND p.is_active=1`)
      .get(req.restaurantId).count
    if (!activeMethods) throw httpError(400, 'Configure at least one active MFS payment method before requiring prepayment.')
  }
  if (db.prepare('SELECT id FROM restaurants WHERE slug = ? COLLATE NOCASE AND id != ?').get(slug, req.restaurantId)) {
    throw httpError(409, 'That store address is already in use.')
  }
  const logoFile = req.files?.logo?.[0]
  const paymentQrFile = req.files?.paymentQr?.[0]
  const logoPath = logoFile ? await storeImage(logoFile) : current.logo_path
  const paymentQrPath = paymentQrFile ? await storeImage(paymentQrFile) : current.payment_qr_path
  db.prepare(`
    UPDATE restaurants SET name = ?, slug = ?, phone = ?, address = ?, division = ?, district = ?, area = ?, detail_location = ?,
      latitude = ?, longitude = ?, description = ?, promotion_text = ?, logo_path = ?,
      fulfillment_mode = ?, preparation_time_minutes = ?, max_seats_per_order = ?, prepayment_required = ?, scheduled_orders_enabled = ?,
      scheduled_prepayment_required = ?, is_store_open = ?, opening_schedule = ?, payment_instructions = ?, payment_qr_path = ?
    WHERE id = ?
  `).run(
    name, slug, phone, address, division, district, area, detailLocation, latitudeValue, longitudeValue,
    description, promotionText, logoPath, fulfillmentMode,
    preparationTimeMinutes, maxSeatsPerOrder, prepaymentRequired, scheduledOrdersEnabled, scheduledPrepaymentRequired,
    isStoreOpen, JSON.stringify(openingSchedule), paymentInstructions, paymentQrPath, req.restaurantId,
  )
  if (logoFile && current.logo_path) deleteImage(current.logo_path)
  if (paymentQrFile && current.payment_qr_path) deleteImage(current.payment_qr_path)
  res.json({ restaurant: getRestaurant(req.restaurantId) })
})

app.get('/api/owner/plans', authenticate, requireOwner, (req, res) => {
  const plans = db.prepare(`
    SELECT id, name, description, monthly_price, currency, max_products, max_branches, max_staff, daily_order_limit
    FROM plans WHERE is_active = 1 ORDER BY monthly_price ASC, name ASC
  `).all()
  const paymentMethods = db.prepare('SELECT id,name,platform_receive_number FROM mfs_providers WHERE is_active=1 ORDER BY name').all()
  const subscriptionPayments = db.prepare(`SELECT sp.id,sp.provider_name,sp.receiver_number,sp.sender_number,sp.transaction_id,
    sp.months,sp.amount,sp.status,sp.owner_note,sp.review_note,sp.created_at,sp.reviewed_at,p.name AS plan_name
    FROM subscription_payments sp JOIN plans p ON p.id=sp.plan_id
    WHERE sp.restaurant_id=? ORDER BY sp.created_at DESC LIMIT 10`).all(req.restaurantId)
  const storePaymentMethods = db.prepare(`SELECT p.id,p.name,a.receive_number AS store_receive_number,
    COALESCE(a.is_active,0) AS store_is_active
    FROM mfs_providers p LEFT JOIN restaurant_payment_accounts a
    ON a.provider_id=p.id AND a.restaurant_id=? WHERE p.is_active=1 ORDER BY p.name`).all(req.restaurantId)
  res.json({ plans, paymentMethods, subscriptionPayments, storePaymentMethods })
})

app.put('/api/owner/payment-methods/:providerId', authenticate, requireOwner, (req, res) => {
  const provider = db.prepare('SELECT id FROM mfs_providers WHERE id=? AND is_active=1').get(req.params.providerId)
  if (!provider) throw httpError(404, 'Payment provider not found or inactive.')
  const existing = db.prepare('SELECT receive_number FROM restaurant_payment_accounts WHERE restaurant_id=? AND provider_id=?')
    .get(req.restaurantId, provider.id)
  if (req.body.isActive !== undefined && ![true, false, 0, 1, 'true', 'false'].includes(req.body.isActive)) {
    throw httpError(400, 'Choose whether this MFS provider is active for your store.')
  }
  const isActive = req.body.isActive === undefined || [true, 1, 'true'].includes(req.body.isActive)
  const receiveNumber = isActive || req.body.receiveNumber || existing?.receive_number
    ? normalizePhone(req.body.receiveNumber || existing?.receive_number)
    : ''
  if (!isActive && getRestaurant(req.restaurantId).prepayment_required) {
    const remaining = db.prepare(`SELECT COUNT(*) AS count FROM restaurant_payment_accounts a
      JOIN mfs_providers p ON p.id=a.provider_id AND p.is_active=1
      WHERE a.restaurant_id=? AND a.is_active=1 AND a.provider_id!=?`).get(req.restaurantId, provider.id).count
    if (!remaining) throw httpError(409, 'Keep at least one active payment account while customer prepayment is enabled.')
  }
  const now = new Date().toISOString()
  db.prepare(`INSERT INTO restaurant_payment_accounts
    (restaurant_id,provider_id,receive_number,is_active,created_at,updated_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT (restaurant_id,provider_id) DO UPDATE SET receive_number=excluded.receive_number,
    is_active=excluded.is_active,updated_at=excluded.updated_at`)
    .run(req.restaurantId, provider.id, receiveNumber, isActive ? 1 : 0, now, now)
  const methods = db.prepare(`SELECT p.id,p.name,p.platform_receive_number,a.receive_number AS store_receive_number,
    COALESCE(a.is_active,0) AS store_is_active
    FROM mfs_providers p LEFT JOIN restaurant_payment_accounts a
    ON a.provider_id=p.id AND a.restaurant_id=? WHERE p.is_active=1 ORDER BY p.name`).all(req.restaurantId)
  res.json({ methods })
})

app.post('/api/owner/subscription/request', authenticate, requireOwner, (req, res) => {
  const planId = cleanText(req.body.planId, 'Subscription plan', 80, { required: true })
  const plan = db.prepare('SELECT id,monthly_price FROM plans WHERE id = ? AND is_active = 1').get(planId)
  if (!plan) throw httpError(404, 'That subscription plan is unavailable.')
  const restaurant = getRestaurant(req.restaurantId)
  if (restaurant.subscription_status === 'suspended') throw httpError(409, 'Contact the platform administrator before renewing a suspended store.')
  const activeSubscription = isSubscriptionActive(restaurant)
  const currentMonthlyPrice = Number(restaurant.monthly_price || 0)
  if (activeSubscription && plan.id !== restaurant.plan_id && plan.monthly_price <= currentMonthlyPrice) {
    throw httpError(400, 'While your subscription is active, choose your current plan or a higher-priced plan.')
  }
  if (Number(plan.monthly_price) === 0) {
    if (activeSubscription) throw httpError(400, 'Your current active plan cannot be changed to Free.')
    db.prepare(`UPDATE restaurants SET plan_id=?,subscription_status='active',is_active=1,
      subscription_started_at=?,subscription_expires_at=NULL,subscription_requested_at=NULL,
      subscription_note='Free plan' WHERE id=?`)
      .run(plan.id, new Date().toISOString(), req.restaurantId)
    return res.json({ restaurant: getRestaurant(req.restaurantId), freePlanActivated: true })
  }
  if (db.prepare("SELECT id FROM subscription_payments WHERE restaurant_id=? AND status='pending'").get(req.restaurantId)) {
    throw httpError(409, 'A subscription payment is already waiting for verification.')
  }
  const months = Number(req.body.months)
  if (![1, 3, 6, 12].includes(months)) throw httpError(400, 'Choose a subscription period of 1, 3, 6, or 12 months.')
  const providerId = cleanText(req.body.paymentMethodId, 'Mobile payment provider', 80, { required: true })
  const provider = db.prepare('SELECT id,name,platform_receive_number FROM mfs_providers WHERE id=? AND is_active=1').get(providerId)
  if (!provider?.platform_receive_number) throw httpError(400, 'Choose an active platform payment method.')
  const senderNumber = normalizePhone(req.body.senderNumber)
  const transactionId = cleanText(req.body.transactionId, 'Transaction ID', 100, { required: true })
  const ownerNote = cleanText(req.body.note || '', 'Payment note', 300)
  const monthlyAmount = activeSubscription && plan.id !== restaurant.plan_id
    ? plan.monthly_price - currentMonthlyPrice
    : plan.monthly_price
  const paidMonths = months === 12 ? 10 : months
  const amount = monthlyAmount * paidMonths
  if (!Number.isSafeInteger(amount)) throw httpError(400, 'Subscription amount is invalid.')
  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const submit = db.transaction(() => {
    db.prepare(`INSERT INTO subscription_payments
      (id,restaurant_id,plan_id,provider_id,provider_name,receiver_number,sender_number,transaction_id,months,paid_months,amount,owner_note,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      id, req.restaurantId, planId, provider.id, provider.name, provider.platform_receive_number,
      senderNumber, transactionId, months, paidMonths, amount, ownerNote, createdAt,
    )
    db.prepare(`UPDATE restaurants SET subscription_status=?,subscription_requested_at=?,subscription_note=?
      WHERE id=?`).run(activeSubscription ? 'active' : 'pending', createdAt, ownerNote, req.restaurantId)
  })
  try {
    submit.immediate()
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'This transaction ID has already been submitted for this payment method.')
    throw error
  }
  notifyPlatformAdmins({
    type: 'subscription_payment',
    title: 'Subscription payment needs review',
    body: `${restaurant.name} submitted a ${provider.name} payment for ৳${amount}.`,
    href: '/admin?section=payments',
  })
  res.status(201).json({
    restaurant: getRestaurant(req.restaurantId),
    payment: db.prepare('SELECT * FROM subscription_payments WHERE id=?').get(id),
  })
})

app.get('/api/owner/menu', authenticate, requireOwner, (req, res) => {
  const menu = db.prepare('SELECT * FROM menu_items WHERE restaurant_id = ? ORDER BY category, name')
    .all(req.restaurantId)
  const categories = db.prepare(`SELECT name FROM restaurant_menu_categories WHERE restaurant_id=?
    UNION SELECT DISTINCT category AS name FROM menu_items WHERE restaurant_id=?
    ORDER BY name COLLATE NOCASE`).all(req.restaurantId, req.restaurantId).map((item) => item.name)
  res.json({ menu, categories })
})

app.post('/api/owner/menu/categories', authenticate, requireOwner, (req, res) => {
  const name = cleanText(req.body.name, 'Category', 50, { required: true })
  db.prepare(`INSERT OR IGNORE INTO restaurant_menu_categories (id,restaurant_id,name,created_at)
    VALUES (?,?,?,?)`).run(crypto.randomUUID(), req.restaurantId, name, new Date().toISOString())
  const categories = db.prepare(`SELECT name FROM restaurant_menu_categories WHERE restaurant_id=?
    UNION SELECT DISTINCT category AS name FROM menu_items WHERE restaurant_id=?
    ORDER BY name COLLATE NOCASE`).all(req.restaurantId, req.restaurantId).map((item) => item.name)
  res.status(201).json({ categories })
})

app.post('/api/owner/menu', authenticate, requireOwner, upload.single('image'), async (req, res) => {
  const name = cleanText(req.body.name, 'Item name', 100, { required: true })
  const category = cleanText(req.body.category, 'Category', 50, { required: true })
  const description = cleanText(req.body.description || '', 'Item description', 300)
  const promotionLabel = cleanText(req.body.promotionLabel || '', 'Promotion label', 80)
  const price = Number(req.body.price)
  const stockQuantity = req.body.stockQuantity === '' || req.body.stockQuantity === undefined
    ? null
    : Number(req.body.stockQuantity)
  if (!Number.isSafeInteger(price) || price < 1 || price > 10000000) {
    throw httpError(400, 'Enter a valid price greater than zero.')
  }
  if (stockQuantity !== null && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000)) {
    throw httpError(400, 'Enter a valid stock quantity between 0 and 1,000,000, or leave it blank for unlimited stock.')
  }
  const imagePath = await storeImage(req.file)
  const id = crypto.randomUUID()
  const createMenuItem = db.transaction(() => {
    const maxProducts = getRestaurant(req.restaurantId).plan_max_products
    const currentProductCount = db.prepare('SELECT COUNT(*) AS count FROM menu_items WHERE restaurant_id = ?')
      .get(req.restaurantId).count
    if (maxProducts > 0 && currentProductCount >= maxProducts) {
      throw httpError(403, `Your subscription plan allows up to ${maxProducts} menu products. Contact the platform administrator to change your plan.`)
    }
    db.prepare(`INSERT OR IGNORE INTO restaurant_menu_categories (id,restaurant_id,name,created_at)
      VALUES (?,?,?,?)`).run(crypto.randomUUID(), req.restaurantId, category, new Date().toISOString())
    db.prepare(`
      INSERT INTO menu_items (id, restaurant_id, name, category, description, price, image_path, promotion_label, stock_quantity, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, req.restaurantId, name, category, description, price, imagePath, promotionLabel, stockQuantity, new Date().toISOString())
    return db.prepare('SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ?').get(id, req.restaurantId)
  })
  try {
    res.status(201).json({ item: createMenuItem.immediate() })
  } catch (error) {
    deleteImage(imagePath)
    throw error
  }
})

app.patch('/api/owner/menu/:id', authenticate, requireOwner, upload.single('image'), async (req, res) => {
  const current = db.prepare('SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ?')
    .get(req.params.id, req.restaurantId)
  if (!current) throw httpError(404, 'Menu item not found.')
  const name = cleanText(req.body.name, 'Item name', 100, { required: true })
  const category = cleanText(req.body.category, 'Category', 50, { required: true })
  const description = cleanText(req.body.description || '', 'Item description', 300)
  const promotionLabel = cleanText(req.body.promotionLabel || '', 'Promotion label', 80)
  const price = Number(req.body.price)
  const stockQuantity = req.body.stockQuantity === undefined
    ? current.stock_quantity
    : req.body.stockQuantity === '' ? null : Number(req.body.stockQuantity)
  if (!Number.isSafeInteger(price) || price < 1 || price > 10000000) throw httpError(400, 'Enter a valid price greater than zero.')
  if (stockQuantity !== null && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000)) {
    throw httpError(400, 'Enter a valid stock quantity between 0 and 1,000,000, or leave it blank for unlimited stock.')
  }
  const imagePath = req.file ? await storeImage(req.file) : current.image_path
  const isAvailable = req.body.isAvailable === 'false' ? 0 : 1
  db.prepare(`
    UPDATE menu_items SET name = ?, category = ?, description = ?, price = ?, image_path = ?, promotion_label = ?, is_available = ?, stock_quantity = ?
    WHERE id = ? AND restaurant_id = ?
  `).run(name, category, description, price, imagePath, promotionLabel, isAvailable, stockQuantity, req.params.id, req.restaurantId)
  db.prepare(`INSERT OR IGNORE INTO restaurant_menu_categories (id,restaurant_id,name,created_at)
    VALUES (?,?,?,?)`).run(crypto.randomUUID(), req.restaurantId, category, new Date().toISOString())
  if (req.file && current.image_path) deleteImage(current.image_path)
  res.json({ item: db.prepare('SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ?').get(req.params.id, req.restaurantId) })
})

app.patch('/api/owner/menu/:id/stock', authenticate, requireOwner, (req, res) => {
  const stockQuantity = req.body.stockQuantity === null || req.body.stockQuantity === ''
    ? null
    : Number(req.body.stockQuantity)
  if (stockQuantity !== null && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000)) {
    throw httpError(400, 'Enter a valid stock quantity between 0 and 1,000,000, or leave it blank for unlimited stock.')
  }
  const result = db.prepare('UPDATE menu_items SET stock_quantity=? WHERE id=? AND restaurant_id=?')
    .run(stockQuantity, req.params.id, req.restaurantId)
  if (!result.changes) throw httpError(404, 'Menu item not found.')
  res.json({ item: db.prepare('SELECT * FROM menu_items WHERE id=? AND restaurant_id=?').get(req.params.id, req.restaurantId) })
})

app.delete('/api/owner/menu/:id', authenticate, requireOwner, (req, res) => {
  const item = db.prepare('SELECT image_path FROM menu_items WHERE id = ? AND restaurant_id = ?')
    .get(req.params.id, req.restaurantId)
  const result = db.prepare('DELETE FROM menu_items WHERE id = ? AND restaurant_id = ?').run(req.params.id, req.restaurantId)
  if (!result.changes) throw httpError(404, 'Menu item not found.')
  deleteImage(item.image_path)
  res.status(204).end()
})

app.get('/api/owner/orders', authenticate, requireOwner, (req, res) => {
  res.json({ orders: getOrderList(req.restaurantId) })
})

app.get('/api/owner/reviews', authenticate, requireOwner, (req, res) => {
  res.json({ report: getRestaurantReviewReport(req.restaurantId) })
})

app.get('/api/owner/orders/:id/payment-proof', authenticate, requireOwner, async (req, res) => {
  await sendPaymentProof(req, res, req.restaurantId, req.params.id)
})

app.get('/api/owner/customers', authenticate, requireOwner, (req, res) => {
  const customers = db.prepare(`
    SELECT c.id, c.full_name, c.phone, c.created_at,
      COUNT(o.id) AS order_count, MAX(o.created_at) AS latest_order_at,
      b.reason AS blocked_reason, b.created_at AS blocked_at
    FROM customers c
    LEFT JOIN orders o ON o.restaurant_id = c.restaurant_id AND o.customer_id = c.id
    LEFT JOIN customer_blocks b ON b.restaurant_id = c.restaurant_id AND b.customer_id = c.id
    WHERE c.restaurant_id = ?
    GROUP BY c.id
    ORDER BY latest_order_at DESC, c.full_name
  `).all(req.restaurantId)
  res.json({ customers })
})

app.post('/api/owner/customers/:id/block', authenticate, requireOwner, (req, res) => {
  const customer = db.prepare('SELECT id FROM customers WHERE id = ? AND restaurant_id = ?')
    .get(req.params.id, req.restaurantId)
  if (!customer) throw httpError(404, 'Customer not found.')
  const reason = cleanText(req.body.reason, 'Block reason', 300, { required: true })
  db.prepare(`
    INSERT INTO customer_blocks (restaurant_id, customer_id, reason, created_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (restaurant_id, customer_id)
    DO UPDATE SET reason = excluded.reason, created_at = excluded.created_at
  `).run(req.restaurantId, customer.id, reason, new Date().toISOString())
  res.json({ ok: true })
})

app.delete('/api/owner/customers/:id/block', authenticate, requireOwner, (req, res) => {
  const result = db.prepare('DELETE FROM customer_blocks WHERE restaurant_id = ? AND customer_id = ?')
    .run(req.restaurantId, req.params.id)
  if (!result.changes) throw httpError(404, 'Customer block not found.')
  res.status(204).end()
})

app.post('/api/owner/orders', authenticate, requireOwner, (req, res) => {
  const restaurant = getRestaurant(req.restaurantId)
  if (!isSubscriptionActive(restaurant)) {
    throw httpError(403, 'An active subscription is required to create POS orders.')
  }
  const order = createOrder(restaurant, req.body, 'pos')
  notifyRestaurant(req.restaurantId, order.branch_id, {
    type: 'new_order',
    title: `POS order #${order.order_number} recorded`,
    body: `A new ${order.fulfillment_type.replaceAll('_', ' ')} order was recorded for ৳${order.total}.`,
    href: '/owner?section=orders',
  }, { type: 'user', id: req.user.id })
  res.status(201).json({ order })
})

app.patch('/api/owner/orders/:id', authenticate, requireOwner, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND restaurant_id = ?')
    .get(req.params.id, req.restaurantId)
  if (!order) throw httpError(404, 'Order not found.')
  const allowedStatuses = new Set(['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'])
  const status = cleanText(req.body.status, 'Order status', 20, { required: true })
  if (!allowedStatuses.has(status)) throw httpError(400, 'Choose a valid order status.')
  const requestedPaymentStatus = req.body.paymentStatus === undefined
    ? order.payment_status
    : cleanText(req.body.paymentStatus, 'Payment status', 20)
  if (!['unpaid', 'paid', 'refunded'].includes(requestedPaymentStatus)) throw httpError(400, 'Choose a valid payment status.')
  const requestedPaymentMethod = req.body.paymentMethod === undefined
    ? order.payment_method
    : cleanText(req.body.paymentMethod, 'Payment method', 30)
  const autoCashCompletion = status === 'completed' && !order.requires_prepayment && order.payment_status !== 'paid'
  const paymentStatus = autoCashCompletion || (status === 'completed' && order.payment_status === 'paid')
    ? 'paid'
    : requestedPaymentStatus
  const paymentMethod = autoCashCompletion
    ? 'Cash'
    : status === 'completed' && order.payment_status === 'paid'
      ? order.payment_method || 'Cash'
      : requestedPaymentMethod
  if (paymentStatus === 'paid' && !paymentMethod) throw httpError(400, 'Choose how the payment was received.')
  if (order.source === 'store' && order.requires_prepayment
    && paymentStatus !== 'paid' && !['pending', 'cancelled'].includes(status)) {
    throw httpError(409, 'Verify the customer payment before confirming or preparing this order.')
  }
  const estimatedReadyAt = status === 'preparing' && status !== order.status
    ? new Date(Date.now() + Number(order.preparation_time_minutes || 20) * 60_000).toISOString()
    : order.estimated_ready_at
  try {
    db.transaction(() => {
      if (status === 'cancelled' && order.status !== 'cancelled') {
        db.prepare(`UPDATE menu_items SET stock_quantity=stock_quantity+(
          SELECT COALESCE(SUM(quantity),0) FROM order_items
          WHERE order_id=? AND menu_item_id=menu_items.id AND stock_deducted=1
        ) WHERE stock_quantity IS NOT NULL AND id IN (
          SELECT menu_item_id FROM order_items WHERE order_id=? AND stock_deducted=1
        )`).run(order.id, order.id)
      }
      db.prepare(`
        UPDATE orders SET status = ?, payment_status = ?, payment_method = ?, estimated_ready_at = ?
        WHERE id = ? AND restaurant_id = ?
      `).run(status, paymentStatus, paymentMethod, estimatedReadyAt, req.params.id, req.restaurantId)
      db.prepare('UPDATE order_seats SET is_reserved=? WHERE order_id=?')
        .run(['completed', 'cancelled'].includes(status) ? 0 : 1, order.id)
    })()
  } catch (error) {
    if (error.message.includes('order_seats.table_id')
      || error.message.includes('idx_order_seats_active_table_seat')) {
      throw httpError(409, 'One or more seats have been booked by another order. The order status was not changed.')
    }
    throw error
  }
  if (status !== order.status || paymentStatus !== order.payment_status) {
    const customer = order.customer_id
      ? db.prepare('SELECT global_customer_id FROM customers WHERE id=? AND restaurant_id=?').get(order.customer_id, req.restaurantId)
      : null
    if (customer?.global_customer_id) {
      createNotification({ type: 'customer', id: customer.global_customer_id, restaurantId: req.restaurantId }, {
        type: 'order_status',
        title: `Order #${order.order_number} updated`,
        body: `Your order status is now ${status.replaceAll('_', ' ')}${paymentStatus !== order.payment_status ? ` · Payment ${paymentStatus}` : ''}.`,
        href: '/customer/profile',
      })
    }
  }
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ? AND restaurant_id = ?').get(req.params.id, req.restaurantId) })
})

app.get('/api/store/:slug/seats', presenceLimiter, (req, res) => {
  const restaurant = findAvailableStore(req.params.slug)
  if (!restaurant) throw httpError(404, 'This restaurant store is not available.')
  const branchId = cleanText(req.query.branch, 'Branch', 80, { required: true })
  const branch = db.prepare('SELECT id FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1')
    .get(branchId, restaurant.id)
  if (!branch) throw httpError(404, 'Choose an active restaurant branch.')
  const tables = db.prepare(`SELECT id,branch_id,table_number,name,capacity FROM dining_tables
    WHERE restaurant_id=? AND branch_id=? AND is_active=1 ORDER BY table_number`).all(restaurant.id, branch.id)
  res.set('Cache-Control', 'no-store').json({ tables: addTableSeatAvailability(restaurant.id, tables) })
})

app.get('/api/store/:slug', (req, res) => {
  res.set('Cache-Control', 'no-store')
  const restaurant = findAvailableStore(req.params.slug)
  if (!restaurant) throw httpError(404, 'This restaurant store is not available.')
  const requestedTableToken = cleanText(req.query.table || '', 'Table QR token', 100)
  const requestedBranchId = cleanText(req.query.branch || '', 'Branch', 80)
  const qrTable = requestedTableToken
    ? db.prepare(`SELECT t.id,t.branch_id,t.table_number,t.name,b.name AS branch_name
      FROM dining_tables t JOIN restaurant_branches b ON b.id=t.branch_id
      WHERE t.restaurant_id=? AND t.qr_token=? AND t.is_active=1 AND b.is_active=1`)
      .get(restaurant.id, requestedTableToken)
    : null
  if (requestedTableToken && !qrTable) throw httpError(404, 'This dining table QR code is not available.')
  if (qrTable && requestedBranchId && requestedBranchId !== qrTable.branch_id) {
    throw httpError(400, 'The selected branch does not match this table QR code.')
  }
  const branchId = qrTable?.branch_id || requestedBranchId
  const branch = branchId
    ? db.prepare('SELECT id,name,code FROM restaurant_branches WHERE id=? AND restaurant_id=? AND is_active=1')
      .get(branchId, restaurant.id)
    : db.prepare('SELECT id,name,code FROM restaurant_branches WHERE restaurant_id=? AND is_primary=1 AND is_active=1')
      .get(restaurant.id)
  if (!branch) throw httpError(404, 'Choose an active restaurant branch.')
  const publicRestaurant = {
    id: restaurant.id,
    name: restaurant.name,
    slug: restaurant.slug,
    phone: restaurant.phone,
    address: restaurant.address,
    division: restaurant.division,
    district: restaurant.district,
    area: restaurant.area,
    detail_location: restaurant.detail_location,
    description: restaurant.description,
    logo_path: restaurant.logo_path,
    promotion_text: restaurant.promotion_text,
    tax_rate: restaurant.tax_rate,
    fulfillment_mode: restaurant.fulfillment_mode,
    preparation_time_minutes: restaurant.preparation_time_minutes,
    max_seats_per_order: restaurant.max_seats_per_order,
    prepayment_required: restaurant.prepayment_required,
    scheduled_orders_enabled: restaurant.scheduled_orders_enabled,
    scheduled_prepayment_required: restaurant.scheduled_prepayment_required,
    is_store_open: isStoreOpenNow(restaurant),
    opening_schedule: restaurant.opening_schedule,
    payment_instructions: restaurant.prepayment_required ? restaurant.payment_instructions : '',
    daily_order_limit: restaurant.plan_daily_order_limit,
  }
  const viewDate = getDhakaDate()
  db.prepare(`INSERT INTO store_daily_views (restaurant_id, view_date, view_count)
    VALUES (?, ?, 1) ON CONFLICT (restaurant_id, view_date)
    DO UPDATE SET view_count = store_daily_views.view_count + 1`).run(restaurant.id, viewDate)
  const menu = db.prepare(`
    SELECT id, name, category, description, price, image_path, promotion_label, stock_quantity
    FROM menu_items WHERE restaurant_id = ? AND is_available = 1 ORDER BY category, name
  `).all(restaurant.id)
  const paymentMethods = (restaurant.prepayment_required || restaurant.scheduled_prepayment_required)
    ? db.prepare(`SELECT p.id,p.name,a.receive_number FROM restaurant_payment_accounts a
      JOIN mfs_providers p ON p.id=a.provider_id WHERE a.restaurant_id=? AND a.is_active=1 AND p.is_active=1 ORDER BY p.name`)
      .all(restaurant.id)
    : []
  const branches = db.prepare(`SELECT id,name,code FROM restaurant_branches
    WHERE restaurant_id=? AND is_active=1 ORDER BY is_primary DESC,name`).all(restaurant.id)
  const rawTables = db.prepare(`SELECT id,branch_id,table_number,name,capacity FROM dining_tables
    WHERE restaurant_id=? AND branch_id=? AND is_active=1 ORDER BY table_number`).all(restaurant.id, branch.id)
  const tables = addTableSeatAvailability(restaurant.id, rawTables)
  const orderUsage = getDailyOrderUsage(restaurant.id, restaurant.plan_daily_order_limit)
  res.json({
    restaurant: publicRestaurant,
    menu,
    paymentMethods,
    branches,
    selectedBranch: branch,
    tables,
    selectedTable: qrTable ? tables.find((table) => table.id === qrTable.id) || { ...qrTable, reserved_seats: [] } : null,
    orderUsage,
  })
})

app.post('/api/store/:slug/presence', presenceLimiter, (req, res) => {
  const restaurant = findAvailableStore(req.params.slug)
  if (!restaurant) throw httpError(404, 'This restaurant store is not available.')
  const visitorId = cleanText(req.body.visitorId, 'Visitor id', 36, { required: true })
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(visitorId)) {
    throw httpError(400, 'Visitor id is invalid.')
  }
  db.prepare(`
    INSERT INTO store_live_visitors (restaurant_id, visitor_id, last_seen_at)
    VALUES (?, ?, ?)
    ON CONFLICT (restaurant_id, visitor_id)
    DO UPDATE SET last_seen_at = excluded.last_seen_at
  `).run(restaurant.id, visitorId, Date.now())
  res.json({ ok: true })
})

app.get('/api/customer/me', (req, res) => {
  const customer = getGlobalCustomer(req)
  res.json({ customer: customer ? { id: customer.id, name: customer.full_name, email: customer.email, phone: customer.phone } : null })
})

app.get('/api/customer/google/pending', (req, res) => {
  const profile = req.session.googleCustomerSignupProfile
  if (!profile) throw httpError(401, 'Google customer setup has expired. Start again.')
  const existing = db.prepare('SELECT phone FROM global_customers WHERE email=? COLLATE NOCASE').get(profile.email)
  res.json({ profile: { email: profile.email, name: profile.name, phone: existing?.phone || '' } })
})

app.post('/api/customer/google/complete', authLimiter, async (req, res) => {
  const profile = req.session.googleCustomerSignupProfile
  if (!profile) throw httpError(401, 'Google customer setup has expired. Sign in with Google again.')
  const existingByEmail = db.prepare('SELECT id,full_name,email,phone FROM global_customers WHERE email=? COLLATE NOCASE')
    .get(profile.email)
  const submittedPhone = cleanText(req.body.phone || '', 'Phone number', 40)
  const phone = submittedPhone ? normalizePhone(submittedPhone) : existingByEmail?.phone || ''
  if (!phone) throw httpError(400, 'Enter a phone number to finish setting up your customer profile.')
  if (existingByEmail && phone !== existingByEmail.phone) {
    throw httpError(403, 'The phone number must match the existing customer profile.')
  }
  const name = cleanText(req.body.name || profile.name, 'Customer name', 100, { required: true })
  let customer = existingByEmail
  let newCustomer = false
  if (!customer) {
    customer = db.prepare('SELECT id,full_name,email,phone FROM global_customers WHERE phone=?').get(phone)
    if (customer) {
      if (customer.email && customer.email.toLowerCase() !== profile.email) {
        throw httpError(409, 'That phone number is linked to a different Google account.')
      }
      throw httpError(409, 'That phone number belongs to an older customer profile. To protect its order history, contact FoodWell support to recover it.')
    } else {
      const id = crypto.randomUUID()
      newCustomer = true
      customer = { id, full_name: name, email: profile.email, phone }
    }
  }
  try {
    const linkCustomer = db.transaction(() => {
      if (newCustomer) {
        db.prepare(`INSERT INTO global_customers (id,full_name,email,phone,pin_hash,created_at)
          VALUES (?,?,?,?,?,?)`).run(customer.id, customer.full_name, profile.email, phone, '', new Date().toISOString())
      }
      db.prepare(`INSERT INTO customer_oauth_identities (provider,provider_user_id,customer_id,created_at)
        VALUES ('google',?,?,?)`).run(profile.subject, customer.id, new Date().toISOString())
    })
    linkCustomer()
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE' || error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
      throw httpError(409, 'This Google account is already linked to another customer profile.')
    }
    throw error
  }
  const csrfToken = await establishCustomerSession(req, customer)
  res.status(201).json({
    customer: { id: customer.id, name: customer.full_name, email: customer.email, phone: customer.phone },
    csrfToken,
  })
})

app.post('/api/customer/register', (_req, _res) => {
  throw httpError(403, 'Customer accounts must sign up with Google.')
})

app.post('/api/customer/login', (_req, _res) => {
  throw httpError(403, 'Customer accounts must sign in with Google.')
})

app.post('/api/customer/logout', (req, res) => {
  delete req.session.globalCustomerId
  res.json({ ok: true })
})

app.get('/api/store/:slug/customer/orders', (req, res) => {
  const restaurant = findAvailableStore(req.params.slug)
  if (!restaurant) throw httpError(404, 'This restaurant store is not available.')
  const globalCustomer = getGlobalCustomer(req)
  if (!globalCustomer) throw httpError(401, 'Sign in with your FoodWell customer account to view orders.')
  const customer = getGlobalStoreCustomer(req, restaurant, globalCustomer)
  const orders = db.prepare(`
    SELECT o.id, o.order_number, o.daily_serial, o.order_day, o.status,
      o.payment_status, o.payment_method, o.payment_reference, o.payment_sender_number,
      o.payment_receiver_number, o.fulfillment_type, o.preparation_time_minutes,
      o.estimated_ready_at, o.total, o.created_at, t.table_number,
      EXISTS (SELECT 1 FROM store_reviews sr WHERE sr.order_id=o.id AND sr.customer_id=o.customer_id) AS has_review,
      (SELECT COUNT(*) FROM orders prior
        WHERE prior.restaurant_id = o.restaurant_id AND prior.order_day = o.order_day
          AND prior.daily_serial < o.daily_serial AND prior.status NOT IN ('completed', 'cancelled')) AS active_orders_ahead
    FROM orders o LEFT JOIN dining_tables t ON t.id=o.table_id
    WHERE o.restaurant_id = ? AND o.customer_id = ?
    ORDER BY o.created_at DESC LIMIT 100
  `).all(restaurant.id, customer.id)
  const itemRows = orders.length
    ? db.prepare(`SELECT order_id, menu_item_id, item_name, quantity FROM order_items WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY item_name`)
      .all(...orders.map((order) => order.id))
    : []
  const itemsByOrder = new Map()
  for (const item of itemRows) {
    const items = itemsByOrder.get(item.order_id) || []
    items.push({ id: item.menu_item_id, name: item.item_name, quantity: item.quantity })
    itemsByOrder.set(item.order_id, items)
  }
  const ordersWithSeats = addOrderSeats(orders)
  res.json({ orders: ordersWithSeats.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] })) })
})

app.get('/api/customer/history', (req, res) => {
  const customer = getGlobalCustomer(req)
  if (!customer) throw httpError(401, 'Sign in with Google to view your customer profile.')
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const orders = db.prepare(`SELECT o.id,o.order_number,o.daily_serial,o.status,o.payment_status,o.fulfillment_type,
      o.preparation_time_minutes,o.estimated_ready_at,o.order_day,o.total,o.created_at,r.id AS restaurant_id,r.name AS restaurant_name,r.slug AS restaurant_slug,
      (SELECT COUNT(*) FROM orders prior WHERE prior.restaurant_id=r.id AND prior.order_day=o.order_day
        AND prior.daily_serial<o.daily_serial AND prior.status NOT IN ('completed','cancelled')) AS active_orders_ahead,
      COALESCE(r.detail_location,r.address,'') AS restaurant_address,r.district,r.division,b.name AS branch_name
    FROM orders o JOIN customers c ON c.id=o.customer_id
    JOIN restaurants r ON r.id=o.restaurant_id
    LEFT JOIN restaurant_branches b ON b.id=o.branch_id
    WHERE c.global_customer_id=? AND o.created_at>=?
    ORDER BY o.created_at DESC LIMIT 500`).all(customer.id, since)
  const itemRows = orders.length
    ? db.prepare(`SELECT order_id,item_name,quantity FROM order_items
      WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY item_name`).all(...orders.map((order) => order.id))
    : []
  const itemsByOrder = new Map()
  for (const item of itemRows) {
    const items = itemsByOrder.get(item.order_id) || []
    items.push({ name: item.item_name, quantity: item.quantity })
    itemsByOrder.set(item.order_id, items)
  }
  res.json({ orders: orders.map((order) => ({ ...order, items: itemsByOrder.get(order.id) || [] })) })
})

app.get('/api/customer/active-orders', (req, res) => {
  const customer = getGlobalCustomer(req)
  if (!customer) return res.json({ orders: [] })
  const orders = db.prepare(`SELECT o.id,o.order_number,o.daily_serial,o.order_day,o.status,o.payment_status,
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
    ORDER BY o.created_at DESC LIMIT 50`).all(customer.id)
  res.json({ orders })
})

app.post('/api/store/:slug/customer/orders/:orderId/review', (req, res) => {
  const restaurant = findAvailableStore(req.params.slug)
  if (!restaurant) throw httpError(404, 'This restaurant store is not available.')
  const globalCustomer = getGlobalCustomer(req)
  if (!globalCustomer) throw httpError(401, 'Sign in with your FoodWell customer account to leave feedback.')
  const customer = getGlobalStoreCustomer(req, restaurant, globalCustomer)
  const order = db.prepare(`SELECT id FROM orders WHERE id=? AND restaurant_id=? AND customer_id=?
    AND source='store' AND status='completed'`).get(req.params.orderId, restaurant.id, customer.id)
  if (!order) throw httpError(409, 'Feedback is available after this customer order is completed.')
  if (db.prepare('SELECT id FROM store_reviews WHERE order_id=?').get(order.id)) {
    throw httpError(409, 'Feedback has already been submitted for this order.')
  }
  const serviceRating = Number(req.body.serviceRating)
  if (!Number.isInteger(serviceRating) || serviceRating < 1 || serviceRating > 5) {
    throw httpError(400, 'Rate the restaurant service from 1 to 5.')
  }
  const note = cleanText(req.body.note || '', 'Feedback note', 1000)
  const purchasedProducts = db.prepare(`SELECT menu_item_id,MAX(item_name) AS item_name
    FROM order_items WHERE order_id=? AND menu_item_id IS NOT NULL GROUP BY menu_item_id`).all(order.id)
  const productRatings = req.body.productRatings
  if (!Array.isArray(productRatings) || productRatings.length !== purchasedProducts.length) {
    throw httpError(400, 'Rate each food item included in this order.')
  }
  const ratingsByProduct = new Map()
  for (const productRating of productRatings) {
    if (!productRating || typeof productRating.productId !== 'string' || ratingsByProduct.has(productRating.productId)) {
      throw httpError(400, 'Product ratings are invalid.')
    }
    const rating = Number(productRating.rating)
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, 'Rate each food item from 1 to 5.')
    ratingsByProduct.set(productRating.productId, rating)
  }
  if (purchasedProducts.some((product) => !ratingsByProduct.has(product.menu_item_id))) {
    throw httpError(400, 'Rate each food item included in this order.')
  }
  const reviewId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const saveReview = db.transaction(() => {
    db.prepare(`INSERT INTO store_reviews
      (id,restaurant_id,customer_id,order_id,service_rating,note,created_at) VALUES (?,?,?,?,?,?,?)`)
      .run(reviewId, restaurant.id, customer.id, order.id, serviceRating, note, createdAt)
    const insertProductReview = db.prepare(`INSERT INTO product_reviews
      (id,restaurant_id,review_id,product_id,product_name,rating,created_at) VALUES (?,?,?,?,?,?,?)`)
    for (const product of purchasedProducts) {
      insertProductReview.run(crypto.randomUUID(), restaurant.id, reviewId, product.menu_item_id,
        product.item_name, ratingsByProduct.get(product.menu_item_id), createdAt)
    }
  })
  saveReview()
  notifyRestaurant(restaurant.id, null, {
    type: 'customer_review',
    title: 'New customer review',
    body: `${globalCustomer.full_name} left feedback for a recent order.`,
    href: '/owner?section=reviews',
  })
  res.status(201).json({ ok: true })
})

app.post('/api/store/:slug/orders', async (req, res) => {
  const restaurant = findAvailableStore(req.params.slug)
  if (!restaurant) throw httpError(404, 'This restaurant store is not available.')
  if (!isStoreOpenNow(restaurant)) throw httpError(409, 'This store is currently closed and cannot accept orders.')
  if (typeof req.body.items === 'string') {
    try {
      req.body.items = JSON.parse(req.body.items)
    } catch {
      throw httpError(400, 'Order items are invalid.')
    }
  }
  const validFulfillment = restaurant.fulfillment_mode === 'pickup_only'
    ? ['pickup', 'dine_in'].includes(req.body.fulfillmentType)
    : ['delivery', 'pickup', 'dine_in'].includes(req.body.fulfillmentType)
  if (!validFulfillment) throw httpError(400, 'Choose a valid order type.')
  cleanText(req.body.deliveryAddress || '', 'Delivery address', 500, {
    required: req.body.fulfillmentType === 'delivery',
  })
  cleanText(req.body.notes || '', 'Order note', 500)
  validateOrderItems(restaurant.id, req.body.items)
  if (restaurant.prepayment_required || (req.body.scheduledAt && restaurant.scheduled_prepayment_required)) {
    cleanText(req.body.paymentReference, 'Payment transaction reference', 100, { required: true })
    cleanText(req.body.paymentSenderNumber, 'Sender mobile number', 40, { required: true })
    cleanText(req.body.paymentMethodId, 'Payment method', 80, { required: true })
  }
  const globalCustomer = getGlobalCustomer(req)
  if (!globalCustomer) throw httpError(401, 'Sign in with your FoodWell customer account to place an order.')
  const customer = getGlobalStoreCustomer(req, restaurant, globalCustomer)
  const order = createOrder(restaurant, {
    ...req.body,
    customerName: customer.full_name,
    customerPhone: customer.phone,
  }, 'store', customer.id)
  const activeOrdersAhead = db.prepare(`
    SELECT COUNT(*) AS count FROM orders
    WHERE restaurant_id = ? AND order_day = ? AND daily_serial < ?
      AND status NOT IN ('completed', 'cancelled')
  `).get(restaurant.id, order.order_day, order.daily_serial).count
  notifyRestaurant(restaurant.id, order.branch_id, {
    type: 'new_order',
    title: `New online order #${order.order_number}`,
    body: `${customer.full_name} placed a ${order.fulfillment_type.replaceAll('_', ' ')} order for ৳${order.total}.`,
    href: '/owner?section=orders',
  })
  createNotification({ type: 'customer', id: globalCustomer.id, restaurantId: restaurant.id }, {
    type: 'order_received',
    title: `Order #${order.order_number} received`,
    body: `${restaurant.name} received your order for ৳${order.total}.`,
    href: '/customer/profile',
  })
  res.status(201).json({
    customer: { id: customer.id, name: customer.full_name, phone: customer.phone },
    order: {
      number: order.order_number,
      serial: order.daily_serial,
      orderDay: order.order_day,
      status: order.status,
      paymentStatus: order.payment_status,
      activeOrdersAhead,
      paymentMethod: order.payment_method,
      paymentReference: order.payment_reference,
      paymentSenderNumber: order.payment_sender_number,
      paymentReceiverNumber: order.payment_receiver_number,
      preparationTimeMinutes: order.preparation_time_minutes,
      subtotal: order.subtotal,
      tax: order.tax,
      total: order.total,
    },
  })
})

app.get('/api/admin/overview', authenticate, requirePlatformAdmin, (_req, res) => {
  const traffic = getPlatformTraffic()
  const overview = {
    restaurants: db.prepare('SELECT COUNT(*) AS count FROM restaurants').get().count,
    activeRestaurants: db.prepare("SELECT COUNT(*) AS count FROM restaurants WHERE is_active = 1 AND subscription_status = 'active'").get().count,
    pendingSubscriptions: db.prepare("SELECT COUNT(*) AS count FROM restaurants WHERE subscription_status = 'pending'").get().count,
    orders: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    revenue: db.prepare("SELECT COALESCE(SUM(total), 0) AS amount FROM orders WHERE payment_status = 'paid' AND status != 'cancelled'").get().amount,
    viewsToday: traffic.viewsToday,
    liveVisitors: traffic.liveVisitors,
    storesAtOrderLimit: traffic.storesAtOrderLimit,
  }
  res.json({ overview })
})

app.get('/api/admin/traffic', authenticate, requirePlatformAdmin, (_req, res) => {
  res.json({ traffic: getPlatformTraffic() })
})

app.patch('/api/admin/account/password', authenticate, requirePlatformAdmin, async (req, res) => {
  const currentPassword = req.body.currentPassword
  const newPassword = req.body.newPassword
  if (typeof currentPassword !== 'string' || currentPassword.length > 128 || typeof newPassword !== 'string') {
    throw httpError(400, 'Enter your current and new passwords.')
  }
  if (newPassword.length < 16 || newPassword.length > 128) {
    throw httpError(400, 'New password must be between 16 and 128 characters.')
  }
  const account = db.prepare('SELECT password_hash FROM users WHERE id = ? AND role = ?')
    .get(req.user.id, 'platform_admin')
  if (!account || !(await bcrypt.compare(currentPassword, account.password_hash))) {
    throw httpError(400, 'Current password is incorrect.')
  }
  if (await bcrypt.compare(newPassword, account.password_hash)) {
    throw httpError(400, 'Choose a new password that is different from the current password.')
  }
  const passwordHash = await bcrypt.hash(newPassword, 12)
  const sessionRows = db.prepare('SELECT sid, data FROM sessions WHERE sid != ?').all(req.sessionID)
  const otherAdminSessions = sessionRows
    .filter((row) => JSON.parse(row.data).userId === req.user.id)
    .map((row) => row.sid)
  const updateCredentials = db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, req.user.id)
    const removeSession = db.prepare('DELETE FROM sessions WHERE sid = ?')
    for (const sid of otherAdminSessions) removeSession.run(sid)
  })
  updateCredentials()
  res.json({ ok: true })
})

app.get('/api/admin/old-orders', authenticate, requirePlatformAdmin, (_req, res) => {
  const cutoff = getOrderRetentionCutoff()
  const count = db.prepare('SELECT COUNT(*) AS count FROM orders WHERE created_at < ?').get(cutoff).count
  const orders = db.prepare(`SELECT o.id,o.restaurant_id,o.order_number,o.daily_serial,o.customer_name,o.customer_phone,
    o.status,o.payment_status,o.total,o.created_at,r.name AS restaurant_name
    FROM orders o LEFT JOIN restaurants r ON r.id=o.restaurant_id
    WHERE o.created_at < ? ORDER BY o.created_at ASC LIMIT 100`).all(cutoff)
  res.json({ cutoff, count, orders, hasMore: count > orders.length })
})

app.post('/api/admin/old-orders/purge', authenticate, requirePlatformAdmin, async (_req, res) => {
  res.json({ deleted: await purgeExpiredOrders() })
})

app.delete('/api/admin/old-orders/:id', authenticate, requirePlatformAdmin, async (req, res) => {
  const cutoff = getOrderRetentionCutoff()
  const order = db.prepare('SELECT id,payment_proof_path,created_at FROM orders WHERE id = ?').get(req.params.id)
  if (!order) throw httpError(404, 'Order history not found.')
  if (order.created_at >= cutoff) throw httpError(409, 'Only order history older than 30 days can be permanently deleted.')
  await removePaymentProof(order.payment_proof_path)
  const result = db.prepare('DELETE FROM orders WHERE id = ? AND created_at < ?').run(order.id, cutoff)
  if (!result.changes) throw httpError(409, 'This order history was already deleted or is not eligible for cleanup.')
  res.json({ deleted: 1 })
})

app.get('/api/admin/reports', authenticate, requirePlatformAdmin, (req, res) => {
  res.json(getReportData({
    range: getReportRange(req.query),
    page: getReportPage(req.query.page),
  }))
})

app.get('/api/admin/restaurants', authenticate, requirePlatformAdmin, (_req, res) => {
  const viewDate = getDhakaDate()
  const restaurants = db.prepare(`
    SELECT r.id, r.name, r.slug, r.phone, r.address, r.description, r.logo_path,
      r.fulfillment_mode, r.tax_rate, r.prepayment_required, r.payment_instructions, r.payment_qr_path, r.is_active,
      COALESCE(p.max_products, 0) AS max_products,
      COALESCE(p.daily_order_limit, 0) AS daily_order_limit,
      (SELECT COUNT(*) FROM menu_items mi WHERE mi.restaurant_id = r.id) AS menu_count,
      (SELECT COUNT(*) FROM orders mo WHERE mo.restaurant_id=r.id AND mo.order_day=?) AS orders_today,
      COALESCE(v.view_count, 0) AS views_today,
      (SELECT COUNT(*) FROM store_live_visitors lv WHERE lv.restaurant_id = r.id AND lv.last_seen_at >= ?) AS live_visitors,
      CASE WHEN COALESCE(p.daily_order_limit, 0) > 0
        AND (SELECT COUNT(*) FROM orders mo WHERE mo.restaurant_id=r.id AND mo.order_day=?) >= p.daily_order_limit
        THEN 1 ELSE 0 END AS order_limit_reached,
      CASE WHEN r.subscription_status = 'active' AND r.subscription_expires_at IS NOT NULL
        AND r.subscription_expires_at <= ? THEN 'expired' ELSE r.subscription_status END AS subscription_status,
      r.subscription_requested_at, r.subscription_started_at, r.subscription_expires_at,
      r.subscription_note, r.created_at, u.email AS owner_email, u.full_name AS owner_name,
      p.id AS plan_id, p.name AS plan_name, p.monthly_price, p.currency,
      (SELECT ROUND(AVG(rating),2) FROM (
        SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=r.id
        UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=r.id
      )) AS average_rating,
      (SELECT COUNT(*) FROM store_reviews WHERE restaurant_id=r.id) AS review_count,
      rc.code AS referral_code, rc.referrer_name, rr.commission_per_month AS referral_commission_per_month,
      COUNT(DISTINCT o.id) AS order_count,
      COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS revenue
    FROM restaurants r
    JOIN users u ON u.id = r.owner_user_id
    LEFT JOIN plans p ON p.id = r.plan_id
    LEFT JOIN restaurant_referrals rr ON rr.restaurant_id = r.id
    LEFT JOIN referral_codes rc ON rc.id = rr.referral_code_id
    LEFT JOIN store_daily_views v ON v.restaurant_id = r.id AND v.view_date = ?
    LEFT JOIN orders o ON o.restaurant_id = r.id
    GROUP BY r.id
    ORDER BY r.created_at DESC
  `).all(viewDate, Date.now() - 60 * 1000, viewDate, new Date().toISOString(), viewDate)
  res.json({ restaurants })
})

app.get('/api/admin/reviews', authenticate, requirePlatformAdmin, (_req, res) => {
  const stores = db.prepare(`SELECT r.id,r.name,r.slug,u.full_name AS owner_name,
    (SELECT ROUND(AVG(rating),2) FROM (
      SELECT service_rating AS rating FROM store_reviews WHERE restaurant_id=r.id
      UNION ALL SELECT rating FROM product_reviews WHERE restaurant_id=r.id
    )) AS average_rating,
    (SELECT COUNT(*) FROM store_reviews WHERE restaurant_id=r.id) AS review_count
    FROM restaurants r JOIN users u ON u.id=r.owner_user_id
    ORDER BY average_rating DESC,r.name`).all()
  const reviews = db.prepare(`SELECT sr.id,sr.restaurant_id,r.name AS restaurant_name,sr.service_rating,
    sr.note,sr.created_at,c.full_name AS customer_name
    FROM store_reviews sr JOIN restaurants r ON r.id=sr.restaurant_id
    JOIN customers c ON c.id=sr.customer_id ORDER BY sr.created_at DESC LIMIT 200`).all()
  res.json({ stores, reviews })
})

app.get('/api/admin/referrals', authenticate, requirePlatformAdmin, (_req, res) => {
  const referralCodes = db.prepare(`
    SELECT c.id,c.code,c.referrer_name,c.referrer_contact,c.monthly_commission,c.is_active,c.created_at,c.updated_at,
      COUNT(DISTINCT rr.restaurant_id) AS referred_store_count,COALESCE(SUM(rc.months),0) AS approved_months,
      COALESCE(SUM(rc.amount),0) AS accrued_amount,
      COALESCE(SUM(CASE WHEN rc.status='unpaid' THEN rc.amount ELSE 0 END),0) AS unpaid_amount,
      COALESCE(SUM(CASE WHEN rc.status='paid' THEN rc.amount ELSE 0 END),0) AS paid_amount
    FROM referral_codes c LEFT JOIN restaurant_referrals rr ON rr.referral_code_id=c.id
    LEFT JOIN referral_commissions rc ON rc.referral_code_id=c.id
    GROUP BY c.id ORDER BY c.created_at DESC
  `).all()
  const referredStores = db.prepare(`
    SELECT rr.restaurant_id,r.name AS restaurant_name,r.slug,r.created_at AS restaurant_created_at,
      u.full_name AS owner_name,u.email AS owner_email,c.id AS referral_code_id,c.code,c.referrer_name,
      rr.commission_per_month,rr.created_at AS referred_at,COALESCE(SUM(rc.months),0) AS approved_months,
      COALESCE(SUM(rc.amount),0) AS accrued_amount,
      COALESCE(SUM(CASE WHEN rc.status='unpaid' THEN rc.amount ELSE 0 END),0) AS unpaid_amount,
      COALESCE(SUM(CASE WHEN rc.status='paid' THEN rc.amount ELSE 0 END),0) AS paid_amount
    FROM restaurant_referrals rr JOIN restaurants r ON r.id=rr.restaurant_id
    JOIN users u ON u.id=r.owner_user_id JOIN referral_codes c ON c.id=rr.referral_code_id
    LEFT JOIN referral_commissions rc ON rc.restaurant_id=r.id
    GROUP BY rr.restaurant_id ORDER BY rr.created_at DESC
  `).all()
  const commissions = db.prepare(`
    SELECT rc.id,rc.restaurant_id,r.name AS restaurant_name,rc.referral_code_id,c.code,c.referrer_name,
      rc.months,rc.commission_per_month,rc.amount,rc.status,rc.payout_note,rc.created_at,rc.paid_at
    FROM referral_commissions rc JOIN referral_codes c ON c.id=rc.referral_code_id
    JOIN restaurants r ON r.id=rc.restaurant_id ORDER BY rc.created_at DESC
  `).all()
  res.json({ referralCodes, referredStores, commissions })
})

app.post('/api/admin/referrals', authenticate, requirePlatformAdmin, (req, res) => {
  const code = cleanText(req.body.code, 'Referral code', 32, { required: true }).toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) throw httpError(400, 'Use 3 to 32 letters, numbers, hyphens, or underscores for the referral code.')
  const referrerName = cleanText(req.body.referrerName, 'Referrer name', 100, { required: true })
  const referrerContact = cleanText(req.body.referrerContact || '', 'Referrer contact', 120)
  const monthlyCommission = Number(req.body.monthlyCommission)
  if (!Number.isSafeInteger(monthlyCommission) || monthlyCommission < 0 || monthlyCommission > 10000000) {
    throw httpError(400, 'Enter a valid monthly commission in BDT.')
  }
  const id = crypto.randomUUID()
  const now = new Date().toISOString()
  try {
    db.prepare(`INSERT INTO referral_codes
      (id,code,referrer_name,referrer_contact,monthly_commission,created_at,updated_at) VALUES (?,?,?,?,?,?,?)`)
      .run(id, code, referrerName, referrerContact, monthlyCommission, now, now)
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'That referral code already exists.')
    throw error
  }
  res.status(201).json({ referralCode: db.prepare('SELECT * FROM referral_codes WHERE id=?').get(id) })
})

app.patch('/api/admin/referrals/:id', authenticate, requirePlatformAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM referral_codes WHERE id=?').get(req.params.id)
  if (!existing) throw httpError(404, 'Referral code not found.')
  const referrerName = cleanText(req.body.referrerName ?? existing.referrer_name, 'Referrer name', 100, { required: true })
  const referrerContact = cleanText(req.body.referrerContact ?? existing.referrer_contact, 'Referrer contact', 120)
  const monthlyCommission = req.body.monthlyCommission === undefined
    ? existing.monthly_commission : Number(req.body.monthlyCommission)
  if (!Number.isSafeInteger(monthlyCommission) || monthlyCommission < 0 || monthlyCommission > 10000000) {
    throw httpError(400, 'Enter a valid monthly commission in BDT.')
  }
  let isActive = existing.is_active
  if (req.body.isActive !== undefined) {
    if (![true, false, 0, 1, 'true', 'false'].includes(req.body.isActive)) throw httpError(400, 'Choose whether the referral code is active.')
    isActive = [true, 1, 'true'].includes(req.body.isActive) ? 1 : 0
  }
  db.prepare('UPDATE referral_codes SET referrer_name=?,referrer_contact=?,monthly_commission=?,is_active=?,updated_at=? WHERE id=?')
    .run(referrerName, referrerContact, monthlyCommission, isActive, new Date().toISOString(), req.params.id)
  res.json({ referralCode: db.prepare('SELECT * FROM referral_codes WHERE id=?').get(req.params.id) })
})

app.patch('/api/admin/referral-commissions/:id', authenticate, requirePlatformAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM referral_commissions WHERE id=?').get(req.params.id)
  if (!existing) throw httpError(404, 'Referral commission not found.')
  const status = cleanText(req.body.status, 'Commission status', 10, { required: true })
  if (!['paid', 'unpaid'].includes(status)) throw httpError(400, 'Choose paid or unpaid.')
  const payoutNote = cleanText(req.body.payoutNote ?? existing.payout_note, 'Payout note', 200)
  const paidAt = status === 'paid' ? existing.paid_at || new Date().toISOString() : null
  db.prepare('UPDATE referral_commissions SET status=?,payout_note=?,paid_at=? WHERE id=?')
    .run(status, payoutNote, paidAt, req.params.id)
  res.json({ commission: db.prepare('SELECT * FROM referral_commissions WHERE id=?').get(req.params.id) })
})

app.get('/api/admin/payments', authenticate, requirePlatformAdmin, (_req, res) => {
  const methods = db.prepare('SELECT * FROM mfs_providers ORDER BY name').all()
  const subscriptionPayments = db.prepare(`SELECT sp.*,r.name AS restaurant_name,r.slug,u.full_name AS owner_name,
    u.email AS owner_email,p.name AS plan_name,p.monthly_price
    FROM subscription_payments sp JOIN restaurants r ON r.id=sp.restaurant_id
    JOIN users u ON u.id=r.owner_user_id JOIN plans p ON p.id=sp.plan_id
    ORDER BY CASE sp.status WHEN 'pending' THEN 0 WHEN 'cancelled' THEN 1 ELSE 2 END,sp.created_at DESC`).all()
  res.json({ methods, subscriptionPayments })
})

app.post('/api/admin/payment-methods', authenticate, requirePlatformAdmin, (req, res) => {
  const name = cleanText(req.body.name, 'MFS provider name', 40, { required: true })
  const receiveNumber = normalizePhone(req.body.receiveNumber)
  const id = crypto.randomUUID()
  const now = new Date().toISOString()
  try {
    db.prepare('INSERT INTO mfs_providers (id,name,platform_receive_number,created_at,updated_at) VALUES (?,?,?,?,?)')
      .run(id, name, receiveNumber, now, now)
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'That MFS provider already exists.')
    throw error
  }
  res.status(201).json({ method: db.prepare('SELECT * FROM mfs_providers WHERE id=?').get(id) })
})

app.patch('/api/admin/payment-methods/:id', authenticate, requirePlatformAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM mfs_providers WHERE id=?').get(req.params.id)
  if (!existing) throw httpError(404, 'MFS provider not found.')
  const name = cleanText(req.body.name ?? existing.name, 'MFS provider name', 40, { required: true })
  const receiveNumber = normalizePhone(req.body.receiveNumber ?? existing.platform_receive_number)
  let isActive = existing.is_active
  if (req.body.isActive !== undefined) {
    if (![true, false, 0, 1, 'true', 'false'].includes(req.body.isActive)) throw httpError(400, 'Choose whether this MFS provider is active.')
    isActive = [true, 1, 'true'].includes(req.body.isActive) ? 1 : 0
  }
  if (!isActive) {
    const dependentStore = db.prepare(`SELECT r.name FROM restaurants r
      JOIN restaurant_payment_accounts a ON a.restaurant_id=r.id AND a.provider_id=? AND a.is_active=1
      WHERE r.prepayment_required=1 AND NOT EXISTS (
        SELECT 1 FROM restaurant_payment_accounts other JOIN mfs_providers active ON active.id=other.provider_id AND active.is_active=1
        WHERE other.restaurant_id=r.id AND other.is_active=1 AND other.provider_id!=?
      ) LIMIT 1`).get(existing.id, existing.id)
    if (dependentStore) throw httpError(409, `Add another active store payment account for ${dependentStore.name} or turn off customer prepayment before disabling this provider.`)
  }
  try {
    db.prepare('UPDATE mfs_providers SET name=?,platform_receive_number=?,is_active=?,updated_at=? WHERE id=?')
      .run(name, receiveNumber, isActive, new Date().toISOString(), req.params.id)
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') throw httpError(409, 'That MFS provider already exists.')
    throw error
  }
  res.json({ method: db.prepare('SELECT * FROM mfs_providers WHERE id=?').get(req.params.id) })
})

app.patch('/api/admin/subscription-payments/:id', authenticate, requirePlatformAdmin, (req, res) => {
  const payment = db.prepare('SELECT * FROM subscription_payments WHERE id=?').get(req.params.id)
  if (!payment) throw httpError(404, 'Subscription payment not found.')
  if (payment.status !== 'pending') throw httpError(409, 'This subscription payment has already been reviewed.')
  const action = cleanText(req.body.action, 'Payment review action', 20, { required: true })
  const reviewNote = cleanText(req.body.reviewNote || '', 'Review note', 300)
  const reviewedAt = new Date().toISOString()
  const review = db.transaction(() => {
    const currentPayment = db.prepare('SELECT * FROM subscription_payments WHERE id=?').get(payment.id)
    if (!currentPayment || currentPayment.status !== 'pending') throw httpError(409, 'This subscription payment has already been reviewed.')
    if (action === 'cancel') {
      db.prepare(`UPDATE subscription_payments SET status='cancelled',review_note=?,reviewed_at=?,reviewed_by=?
        WHERE id=? AND status='pending'`).run(reviewNote, reviewedAt, req.user.id, payment.id)
      db.prepare(`UPDATE restaurants SET subscription_status=CASE
        WHEN subscription_expires_at IS NOT NULL AND subscription_expires_at>? THEN 'active' ELSE 'expired' END,
        subscription_requested_at=NULL,subscription_note=?
        WHERE id=?`).run(reviewedAt, reviewNote || 'Subscription payment cancelled', payment.restaurant_id)
      return
    }
    if (action !== 'accept') throw httpError(400, 'Choose accept or cancel.')
    const restaurant = db.prepare('SELECT * FROM restaurants WHERE id=?').get(payment.restaurant_id)
    if (!restaurant) throw httpError(404, 'Restaurant not found.')
    if (restaurant.subscription_status === 'suspended' || !restaurant.is_active) {
      throw httpError(409, 'This store is suspended. Restore eligibility before verifying its subscription payment.')
    }
    const now = new Date(reviewedAt)
    const expiry = restaurant.subscription_expires_at ? new Date(restaurant.subscription_expires_at) : null
    const start = expiry && expiry > now ? expiry : now
    const end = new Date(start)
    end.setUTCMonth(end.getUTCMonth() + payment.months)
    const startedAt = restaurant.subscription_started_at || reviewedAt
    const eventId = crypto.randomUUID()
    const eventNote = `Verified ${payment.provider_name} transaction ${payment.transaction_id}${reviewNote ? ` · ${reviewNote}` : ''}`
    db.prepare(`INSERT INTO subscription_events (id,restaurant_id,admin_user_id,action,plan_id,note,created_at)
      VALUES (?,?,?,?,?,?,?)`).run(eventId, payment.restaurant_id, req.user.id, 'approve', payment.plan_id, eventNote, reviewedAt)
    const changed = db.prepare(`UPDATE subscription_payments SET status='accepted',review_note=?,reviewed_at=?,
      reviewed_by=?,subscription_event_id=? WHERE id=? AND status='pending'`)
      .run(reviewNote, reviewedAt, req.user.id, eventId, payment.id)
    if (!changed.changes) throw httpError(409, 'This subscription payment has already been reviewed.')
    db.prepare(`UPDATE restaurants SET subscription_status='active',plan_id=?,is_active=1,
      subscription_started_at=?,subscription_expires_at=?,subscription_requested_at=NULL,subscription_note=? WHERE id=?`)
      .run(payment.plan_id, startedAt, end.toISOString(), eventNote, payment.restaurant_id)
    const referral = db.prepare('SELECT referral_code_id,commission_per_month FROM restaurant_referrals WHERE restaurant_id=?')
      .get(payment.restaurant_id)
    if (referral) {
      const paidMonths = payment.paid_months || payment.months
      const amount = referral.commission_per_month * paidMonths
      if (!Number.isSafeInteger(amount)) throw httpError(400, 'Referral commission amount is invalid.')
      db.prepare(`INSERT INTO referral_commissions
        (id,subscription_event_id,restaurant_id,referral_code_id,months,commission_per_month,amount,created_at)
        VALUES (?,?,?,?,?,?,?,?)`).run(
        crypto.randomUUID(), eventId, payment.restaurant_id, referral.referral_code_id, paidMonths,
        referral.commission_per_month, amount, reviewedAt,
      )
    }
  })
  review.immediate()
  const owner = db.prepare(`SELECT owner_user_id FROM restaurants WHERE id=?`).get(payment.restaurant_id)
  if (owner) {
    createNotification({ type: 'user', id: owner.owner_user_id, restaurantId: payment.restaurant_id }, {
      type: 'subscription_payment',
      title: action === 'accept' ? 'Subscription payment approved' : 'Subscription payment cancelled',
      body: action === 'accept'
        ? 'Your subscription payment was verified. Your store plan is active.'
        : reviewNote || 'Your subscription payment was cancelled. Contact support if you need help.',
      href: '/owner?section=subscription',
    })
  }
  res.json({ payment: db.prepare('SELECT * FROM subscription_payments WHERE id=?').get(payment.id) })
})

app.delete('/api/admin/restaurants/:id', authenticate, requirePlatformAdmin, async (req, res) => {
  const restaurant = db.prepare('SELECT id,owner_user_id,logo_path,payment_qr_path FROM restaurants WHERE id=?')
    .get(req.params.id)
  if (!restaurant) throw httpError(404, 'Restaurant not found.')
  const menuImages = db.prepare('SELECT image_path FROM menu_items WHERE restaurant_id=?').all(restaurant.id)
  const paymentProofs = db.prepare('SELECT payment_proof_path FROM orders WHERE restaurant_id=?').all(restaurant.id)
  const globalCustomerIds = new Set(db.prepare(`SELECT global_customer_id FROM customers
    WHERE restaurant_id=? AND global_customer_id IS NOT NULL`).all(restaurant.id)
    .map((customer) => customer.global_customer_id))
  const publicMedia = [
    restaurant.logo_path,
    restaurant.payment_qr_path,
    ...menuImages.map((item) => item.image_path),
  ]
  const privateMedia = paymentProofs.map((order) => order.payment_proof_path)
  const staffIds = new Set(db.prepare('SELECT id FROM restaurant_staff WHERE restaurant_id=?')
    .all(restaurant.id).map((staff) => staff.id))
  const sessionsToDelete = []
  const sessionsToUpdate = []
  for (const session of db.prepare('SELECT sid,data FROM sessions').all()) {
    const data = JSON.parse(session.data)
    if (data.userId === restaurant.owner_user_id || staffIds.has(data.staffId)) {
      sessionsToDelete.push(session.sid)
    } else if (data.storeCustomers && Object.prototype.hasOwnProperty.call(data.storeCustomers, restaurant.id)) {
      delete data.storeCustomers[restaurant.id]
      sessionsToUpdate.push({ sid: session.sid, data: JSON.stringify(data) })
    }
  }

  const deleteRestaurant = db.transaction(() => {
    for (const sid of sessionsToDelete) db.prepare('DELETE FROM sessions WHERE sid=?').run(sid)
    for (const session of sessionsToUpdate) {
      db.prepare('UPDATE sessions SET data=? WHERE sid=?').run(session.data, session.sid)
    }
    db.prepare('DELETE FROM referral_commissions WHERE restaurant_id=?').run(restaurant.id)
    db.prepare('DELETE FROM subscription_payments WHERE restaurant_id=?').run(restaurant.id)
    db.prepare('DELETE FROM subscription_events WHERE restaurant_id=?').run(restaurant.id)
    const result = db.prepare('DELETE FROM restaurants WHERE id=?').run(restaurant.id)
    if (!result.changes) throw httpError(404, 'Restaurant not found.')
    db.prepare(`DELETE FROM users WHERE id=? AND role='owner'
      AND NOT EXISTS (SELECT 1 FROM restaurants WHERE owner_user_id=?)`)
      .run(restaurant.owner_user_id, restaurant.owner_user_id)
    const deleteOrphanGlobalCustomer = db.prepare(`DELETE FROM global_customers
      WHERE id=? AND NOT EXISTS (SELECT 1 FROM customers WHERE global_customer_id=?)`)
    for (const id of globalCustomerIds) deleteOrphanGlobalCustomer.run(id, id)
  })
  deleteRestaurant()

  try {
    await removeRestaurantMedia(publicMedia, privateMedia)
  } catch (error) {
    console.error(`Restaurant ${restaurant.id} was deleted, but media cleanup failed:`, error)
    throw httpError(500, 'Restaurant data was deleted, but uploaded files could not all be removed.')
  }
  res.json({ deleted: true })
})

app.get('/api/admin/tutorials', authenticate, requirePlatformAdmin, (_req, res) => {
  res.json({ tutorials: db.prepare('SELECT * FROM tutorial_articles ORDER BY sort_order,title').all() })
})

app.post('/api/admin/tutorials', authenticate, requirePlatformAdmin, (req, res) => {
  const title = cleanText(req.body.title, 'Tutorial title', 120, { required: true })
  const description = cleanText(req.body.description || '', 'Tutorial description', 1000)
  const videoUrl = normalizeYoutubeUrl(req.body.videoUrl)
  const sortOrder = cleanPlanLimit(req.body.sortOrder ?? 0, 'Sort order')
  const isPublished = req.body.isPublished === false || req.body.isPublished === 'false' ? 0 : 1
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
  db.prepare(`INSERT INTO tutorial_articles (id,title,description,video_url,is_published,sort_order,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?)`).run(id, title, description, videoUrl, isPublished, sortOrder, now, now)
  res.status(201).json({ tutorial: db.prepare('SELECT * FROM tutorial_articles WHERE id=?').get(id) })
})

app.patch('/api/admin/tutorials/:id', authenticate, requirePlatformAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM tutorial_articles WHERE id=?').get(req.params.id)
  if (!existing) throw httpError(404, 'Tutorial not found.')
  const title = req.body.title === undefined ? existing.title : cleanText(req.body.title, 'Tutorial title', 120, { required: true })
  const description = req.body.description === undefined ? existing.description : cleanText(req.body.description, 'Tutorial description', 1000)
  const videoUrl = req.body.videoUrl === undefined ? existing.video_url : normalizeYoutubeUrl(req.body.videoUrl)
  const sortOrder = req.body.sortOrder === undefined ? existing.sort_order : cleanPlanLimit(req.body.sortOrder, 'Sort order')
  const isPublished = req.body.isPublished === undefined ? existing.is_published
    : req.body.isPublished === false || req.body.isPublished === 'false' ? 0 : 1
  db.prepare(`UPDATE tutorial_articles SET title=?,description=?,video_url=?,is_published=?,sort_order=?,updated_at=? WHERE id=?`)
    .run(title, description, videoUrl, isPublished, sortOrder, new Date().toISOString(), existing.id)
  res.json({ tutorial: db.prepare('SELECT * FROM tutorial_articles WHERE id=?').get(existing.id) })
})

app.delete('/api/admin/tutorials/:id', authenticate, requirePlatformAdmin, (req, res) => {
  const result = db.prepare('DELETE FROM tutorial_articles WHERE id=?').run(req.params.id)
  if (!result.changes) throw httpError(404, 'Tutorial not found.')
  res.json({ deleted: true })
})

app.get('/api/admin/plans', authenticate, requirePlatformAdmin, (_req, res) => {
  res.json({ plans: db.prepare('SELECT * FROM plans ORDER BY monthly_price, name').all() })
})

app.post('/api/admin/plans', authenticate, requirePlatformAdmin, (req, res) => {
  const name = cleanText(req.body.name, 'Plan name', 60, { required: true })
  const description = cleanText(req.body.description || '', 'Plan description', 250)
  const monthlyPrice = Number(req.body.monthlyPrice)
  if (!Number.isSafeInteger(monthlyPrice) || monthlyPrice < 0 || monthlyPrice > 10000000) {
    throw httpError(400, 'Enter a valid monthly price in BDT.')
  }
  const maxProducts = cleanPlanLimit(req.body.maxProducts ?? 0, 'Maximum products')
  const maxBranches = cleanPlanLimit(req.body.maxBranches ?? 0, 'Maximum branches')
  const maxStaff = cleanPlanLimit(req.body.maxStaff ?? 0, 'Maximum staff')
  const dailyOrderLimit = cleanPlanLimit(req.body.dailyOrderLimit ?? 0, 'Daily order limit')
  const id = crypto.randomUUID()
  db.prepare(`
    INSERT INTO plans (id, name, description, monthly_price, trial_days, max_products, max_branches, max_staff, daily_view_limit, monthly_order_limit, daily_order_limit, created_at)
    VALUES (?, ?, ?, ?, 0, ?, ?, ?, 0, 0, ?, ?)
  `).run(id, name, description, monthlyPrice, maxProducts, maxBranches, maxStaff, dailyOrderLimit, new Date().toISOString())
  res.status(201).json({ plan: db.prepare('SELECT * FROM plans WHERE id = ?').get(id) })
})

app.patch('/api/admin/plans/:id', authenticate, requirePlatformAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(req.params.id)
  if (!existing) throw httpError(404, 'Subscription plan not found.')
  const name = cleanText(req.body.name, 'Plan name', 60, { required: true })
  const description = cleanText(req.body.description || '', 'Plan description', 250)
  const monthlyPrice = Number(req.body.monthlyPrice)
  if (!Number.isSafeInteger(monthlyPrice) || monthlyPrice < 0 || monthlyPrice > 10000000) throw httpError(400, 'Enter a valid monthly price in BDT.')
  const maxProducts = req.body.maxProducts === undefined
    ? existing.max_products
    : cleanPlanLimit(req.body.maxProducts, 'Maximum products')
  const maxBranches = req.body.maxBranches === undefined
    ? existing.max_branches
    : cleanPlanLimit(req.body.maxBranches, 'Maximum branches')
  const maxStaff = req.body.maxStaff === undefined
    ? existing.max_staff
    : cleanPlanLimit(req.body.maxStaff, 'Maximum staff')
  const dailyOrderLimit = req.body.dailyOrderLimit === undefined
    ? existing.daily_order_limit
    : cleanPlanLimit(req.body.dailyOrderLimit, 'Daily order limit')
  const isActive = req.body.isActive === false ? 0 : 1
  if (existing.id === 'free' && monthlyPrice !== 0) throw httpError(400, 'The Free plan price must remain zero.')
  db.prepare('UPDATE plans SET name = ?, description = ?, monthly_price = ?, trial_days = 0, max_products = ?, max_branches = ?, max_staff = ?, daily_view_limit = 0, daily_order_limit = ?, is_active = ? WHERE id = ?')
    .run(name, description, monthlyPrice, maxProducts, maxBranches, maxStaff, dailyOrderLimit, isActive, req.params.id)
  res.json({ plan: db.prepare('SELECT * FROM plans WHERE id = ?').get(req.params.id) })
})

app.patch('/api/admin/restaurants/:id/subscription', authenticate, requirePlatformAdmin, (req, res) => {
  const restaurant = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(req.params.id)
  if (!restaurant) throw httpError(404, 'Restaurant not found.')
  const action = cleanText(req.body.action, 'Subscription action', 20, { required: true })
  const note = cleanText(req.body.note || '', 'Admin note', 300)
  let nextStatus = restaurant.subscription_status
  let expiresAt = restaurant.subscription_expires_at
  if (action === 'suspend') {
    nextStatus = 'suspended'
  } else if (action === 'reject' || action === 'expire') {
    nextStatus = 'expired'
    expiresAt = new Date().toISOString()
  } else if (action === 'restore') {
    if (!restaurant.subscription_expires_at || new Date(restaurant.subscription_expires_at) <= new Date()) {
      throw httpError(400, 'Renew or approve the subscription before restoring the store.')
    }
    nextStatus = 'active'
  } else {
    throw httpError(400, 'Choose suspend, reject, expire, or restore. Verify a subscription payment to activate a plan.')
  }
  const eventId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const transaction = db.transaction(() => {
    db.prepare(`
      UPDATE restaurants SET subscription_status = ?, subscription_expires_at = ?,
        is_active = ?, subscription_note = ?
      WHERE id = ?
    `).run(nextStatus, expiresAt, action === 'suspend' ? 0 : 1, note, restaurant.id)
    if (['suspend', 'reject', 'expire'].includes(action)) {
      db.prepare(`UPDATE subscription_payments SET status='cancelled',review_note=?,reviewed_at=?,reviewed_by=?
        WHERE restaurant_id=? AND status='pending'`)
        .run(note || `Cancelled after subscription ${action}`, createdAt, req.user.id, restaurant.id)
    }
    db.prepare(`
      INSERT INTO subscription_events (id, restaurant_id, admin_user_id, action, plan_id, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(eventId, restaurant.id, req.user.id, action, restaurant.plan_id, note, createdAt)
  })
  transaction()
  const owner = db.prepare('SELECT owner_user_id FROM restaurants WHERE id=?').get(restaurant.id)
  if (owner) createNotification({ type: 'user', id: owner.owner_user_id, restaurantId: restaurant.id }, {
    type: 'subscription_update',
    title: `Subscription ${nextStatus}`,
    body: note || `The platform administrator updated your subscription to ${nextStatus}.`,
    href: '/owner?section=subscription',
  })
  res.json({ restaurant: getRestaurant(restaurant.id) })
})

app.get('/api/admin/restaurants/:id/orders', authenticate, requirePlatformAdmin, (req, res) => {
  if (!db.prepare('SELECT id FROM restaurants WHERE id = ?').get(req.params.id)) throw httpError(404, 'Restaurant not found.')
  res.json({ orders: getOrderList(req.params.id) })
})

app.get('/api/admin/restaurants/:id/orders/:orderId/payment-proof', authenticate, requirePlatformAdmin, async (req, res) => {
  await sendPaymentProof(req, res, req.params.id, req.params.orderId)
})

app.get('/sitemap.xml', (_req, res) => {
  const origin = new URL(process.env.PUBLIC_SITE_ORIGIN || process.env.GOOGLE_APP_ORIGIN
    || 'https://foodwell.r18productionbusiness.workers.dev').origin
  const paths = ['/', '/for-store-owners', '/plans', '/contact', '/faq', '/tutorial', '/terms', '/privacy', '/refund']
  const stores = db.prepare(`SELECT slug FROM restaurants
    WHERE is_active=1 AND subscription_status='active' ORDER BY created_at DESC`).all()
  const urls = [
    ...paths.map((route) => new URL(route, origin).href),
    ...stores.map((store) => new URL(`/store/${encodeURIComponent(store.slug)}`, origin).href),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
    .map((url) => `<url><loc>${url.replace(/&/g, '&amp;')}</loc></url>`).join('')}</urlset>`
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml)
})

app.use('/api', (_req, _res, next) => next(httpError(404, 'API endpoint not found.')))

if (isProduction) {
  const clientDirectory = path.resolve(appDirectory, '../dist')
  app.use(express.static(clientDirectory))
  app.get(/.*/, (_req, res) => res.sendFile(path.join(clientDirectory, 'index.html')))
}

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Image must be 5 MB or smaller.'
      : 'The image upload could not be accepted.'
    return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: message })
  }
  if (error.status) return res.status(error.status).json({ error: error.message })
  console.error('Unhandled request error:', error)
  return res.status(500).json({
    error: isProduction ? 'Something went wrong. Please try again.' : error.message,
  })
})

const server = app.listen(port, () => {
  console.log(`Restaurant SaaS API listening on http://localhost:${port}`)
})

const cleanupTimer = setInterval(() => {
  try {
    sessionStore.cleanup.run(Date.now())
  } catch (error) {
    console.error('Unable to clean expired sessions:', error)
  }
}, 60 * 60 * 1000)
cleanupTimer.unref()

const visitorCleanupTimer = setInterval(() => {
  try {
    db.prepare('DELETE FROM store_live_visitors WHERE last_seen_at < ?').run(Date.now() - 24 * 60 * 60 * 1000)
  } catch (error) {
    console.error('Unable to clean stale live visitor records:', error)
  }
}, 60 * 60 * 1000)
visitorCleanupTimer.unref()

async function runOrderRetentionCleanup() {
  try {
    const deleted = await purgeExpiredOrders()
    if (deleted) console.log(`Deleted ${deleted} order records older than 30 days.`)
  } catch (error) {
    console.error('Unable to clean expired order history:', error)
  }
}

runOrderRetentionCleanup()
const orderRetentionTimer = setInterval(runOrderRetentionCleanup, 60 * 60 * 1000)
orderRetentionTimer.unref()

function shutdown() {
  clearInterval(cleanupTimer)
  clearInterval(visitorCleanupTimer)
  clearInterval(orderRetentionTimer)
  server.close(() => {
    db.close()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
