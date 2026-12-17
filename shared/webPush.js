const encoder = new TextEncoder()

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

function concatBytes(...arrays) {
  const result = new Uint8Array(arrays.reduce((length, array) => length + array.length, 0))
  let offset = 0
  for (const array of arrays) {
    result.set(array, offset)
    offset += array.length
  }
  return result
}

async function hmac(keyBytes, message) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, message))
}

async function hkdfExpand(pseudorandomKey, info, length) {
  const blocks = []
  let previous = new Uint8Array()
  for (let counter = 1; blocks.reduce((total, block) => total + block.length, 0) < length; counter += 1) {
    previous = await hmac(pseudorandomKey, concatBytes(previous, info, new Uint8Array([counter])))
    blocks.push(previous)
  }
  return concatBytes(...blocks).slice(0, length)
}

async function derivePayload(subscription, payload) {
  const userPublicKeyBytes = base64UrlDecode(subscription.keys.p256dh)
  const authenticationSecret = base64UrlDecode(subscription.keys.auth)
  if (userPublicKeyBytes.length !== 65 || authenticationSecret.length !== 16) {
    throw new Error('The browser push subscription contains invalid encryption keys.')
  }

  const userPublicKey = await crypto.subtle.importKey(
    'raw',
    userPublicKeyBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  const applicationKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  )
  const applicationPublicKey = new Uint8Array(await crypto.subtle.exportKey('raw', applicationKeyPair.publicKey))
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'ECDH', public: userPublicKey },
    applicationKeyPair.privateKey,
    256,
  ))
  const keyInfo = concatBytes(
    encoder.encode('WebPush: info\0'),
    userPublicKeyBytes,
    applicationPublicKey,
  )
  const inputKeyMaterial = await hkdfExpand(await hmac(authenticationSecret, sharedSecret), keyInfo, 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const pseudorandomKey = await hmac(salt, inputKeyMaterial)
  const contentEncryptionKey = await hkdfExpand(pseudorandomKey, encoder.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdfExpand(pseudorandomKey, encoder.encode('Content-Encoding: nonce\0'), 12)
  const key = await crypto.subtle.importKey('raw', contentEncryptionKey, 'AES-GCM', false, ['encrypt'])
  const record = concatBytes(encoder.encode(JSON.stringify(payload)), new Uint8Array([2]))
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, tagLength: 128 },
    key,
    record,
  ))
  const recordSize = new Uint8Array([0, 0, 16, 0])
  const keyLength = new Uint8Array([applicationPublicKey.length])
  return concatBytes(salt, recordSize, keyLength, applicationPublicKey, encrypted)
}

async function createVapidToken(endpoint, publicKey, privateKey, subject) {
  const publicBytes = base64UrlDecode(publicKey)
  const privateBytes = base64UrlDecode(privateKey)
  if (publicBytes.length !== 65 || privateBytes.length !== 32) throw new Error('VAPID keys are invalid.')
  const key = await crypto.subtle.importKey('jwk', {
    kty: 'EC',
    crv: 'P-256',
    x: base64UrlEncode(publicBytes.slice(1, 33)),
    y: base64UrlEncode(publicBytes.slice(33)),
    d: base64UrlEncode(privateBytes),
    ext: true,
    key_ops: ['sign'],
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const audience = new URL(endpoint).origin
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = base64UrlEncode(encoder.encode(JSON.stringify({
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: subject,
  })))
  const input = `${header}.${claims}`
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    encoder.encode(input),
  )
  return `${input}.${base64UrlEncode(new Uint8Array(signature))}`
}

export async function sendWebPush(subscription, payload, config) {
  const body = await derivePayload(subscription, payload)
  const token = await createVapidToken(subscription.endpoint, config.publicKey, config.privateKey, config.subject)
  return fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${token}, k=${config.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
    },
    body,
  })
}
