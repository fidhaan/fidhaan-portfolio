// Thin fetch wrapper: attaches the JWT, refreshes it once on 401, and parses errors.
const KEY = 'portfolio_tokens'

export const tokens = {
  get: () => {
    try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
  },
  set: (t) => localStorage.setItem(KEY, JSON.stringify(t)),
  clear: () => localStorage.removeItem(KEY),
}

let refreshing = null
async function refreshAccess() {
  const t = tokens.get()
  if (!t?.refresh) return false
  refreshing ??= fetch('/api/auth/refresh/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: t.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) return false
      const data = await r.json()
      tokens.set({ access: data.access, refresh: data.refresh ?? t.refresh })
      return true
    })
    .finally(() => { refreshing = null })
  return refreshing
}

export class ApiError extends Error {
  constructor(status, data) {
    super(formatError(data) || `Request failed (${status})`)
    this.status = status
    this.data = data
  }
}

function formatError(data) {
  if (!data) return ''
  if (typeof data === 'string') return data
  if (data.detail) return data.detail
  return Object.entries(data)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`)
    .join(' | ')
}

export async function api(path, { method = 'GET', body, auth = false, retry = true } = {}) {
  const headers = {}
  const isForm = body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'
  const t = tokens.get()
  if (auth && t?.access) headers.Authorization = `Bearer ${t.access}`

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  })

  if (res.status === 401 && auth && retry && (await refreshAccess())) {
    return api(path, { method, body, auth, retry: false })
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}
