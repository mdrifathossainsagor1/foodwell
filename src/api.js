export async function apiRequest(path, options = {}, csrfToken = '') {
  const headers = new Headers(options.headers || {})
  const method = (options.method || 'GET').toUpperCase()
  const hasBody = options.body !== undefined
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const body = hasBody && !isFormData && typeof options.body !== 'string'
    ? JSON.stringify(options.body)
    : options.body

  if (hasBody && !isFormData) headers.set('Content-Type', 'application/json')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) headers.set('X-CSRF-Token', csrfToken)

  let response
  try {
    response = await fetch(path, { ...options, method, headers, body, credentials: 'same-origin' })
  } catch (error) {
    console.error('API connection failed:', error)
    throw new Error(`Cannot reach ${method} ${path}. Check that the API server is running and reachable.`)
  }

  if (response.status === 204) return null
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`${result.error || `Request failed (${response.status}).`} (${method} ${path})`)
  return result
}
