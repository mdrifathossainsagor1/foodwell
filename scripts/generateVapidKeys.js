import { webcrypto } from 'node:crypto'

const encode = (bytes) => Buffer.from(bytes).toString('base64url')
const pair = await webcrypto.subtle.generateKey(
  { name: 'ECDSA', namedCurve: 'P-256' },
  true,
  ['sign', 'verify'],
)
const publicJwk = await webcrypto.subtle.exportKey('jwk', pair.publicKey)
const publicKey = encode(Buffer.concat([
  Buffer.from([4]),
  Buffer.from(publicJwk.x, 'base64url'),
  Buffer.from(publicJwk.y, 'base64url'),
]))
const privateJwk = await webcrypto.subtle.exportKey('jwk', pair.privateKey)

console.log(JSON.stringify({
  VAPID_PUBLIC_KEY: publicKey,
  VAPID_PRIVATE_KEY: privateJwk.d,
  VAPID_SUBJECT: 'mailto:notifications@foodwell.website',
}, null, 2))
