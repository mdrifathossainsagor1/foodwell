import 'dotenv/config'
import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { db, closeDatabase } from './db.js'

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD
const fullName = process.env.ADMIN_NAME?.trim() || 'Platform Administrator'

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Set a valid ADMIN_EMAIL in your local .env file before creating the platform admin.')
  closeDatabase()
  process.exit(1)
}
if (!password || password.length < 16 || password.length > 128) {
  console.error('Set an ADMIN_PASSWORD between 16 and 128 characters in your local .env file.')
  closeDatabase()
  process.exit(1)
}
if (db.prepare("SELECT id FROM users WHERE role = 'platform_admin' LIMIT 1").get()) {
  console.error('A platform administrator already exists. Use the existing admin account.')
  closeDatabase()
  process.exit(1)
}

const passwordHash = await bcrypt.hash(password, 12)
db.prepare(`
  INSERT INTO users (id, email, full_name, password_hash, role, restaurant_id, created_at)
  VALUES (?, ?, ?, ?, 'platform_admin', NULL, ?)
`).run(crypto.randomUUID(), email, fullName, passwordHash, new Date().toISOString())

console.log(`Platform administrator created: ${email}`)
closeDatabase()
