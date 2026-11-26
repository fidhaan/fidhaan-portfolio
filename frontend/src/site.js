import { useEffect, useState } from 'react'
import { api } from './api'

// Home-page text (logo name, footer name, ...) is fetched once and shared by every component that asks for it.
let cache = null
let request = null
const listeners = new Set()

/** Call after the admin saves, so the logo / footer update straight away. */
export function updateSite(data) {
  cache = data
  listeners.forEach((fn) => fn(data))
}

export function useSite() {
  const [site, setSite] = useState(cache)
  useEffect(() => {
    listeners.add(setSite)
    if (!cache) {
      request ??= api('/site/').then((d) => { cache = d; return d }).catch(() => null)
      request.then((d) => d && setSite(d))
    }
    return () => listeners.delete(setSite)
  }, [])
  return site
}