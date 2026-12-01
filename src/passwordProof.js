const PBKDF2_ITERATIONS = 600000

function encodeBase64Url(bytes) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function decodeBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

export async function derivePasswordProof(password, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const derived = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: decodeBase64Url(salt),
    iterations: PBKDF2_ITERATIONS,
    hash: 'SHA-256',
  }, key, 256)
  return encodeBase64Url(new Uint8Array(derived))
}

export async function createPasswordCredential(password) {
  const salt = encodeBase64Url(crypto.getRandomValues(new Uint8Array(16)))
  return { passwordSalt: salt, passwordProof: await derivePasswordProof(password, salt) }
}
