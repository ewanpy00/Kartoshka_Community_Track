import { useEffect, useState } from 'react'

/**
 * Hash routing, so the static build works on any host and the festival token
 * (QR code or NFC tag) can point straight at a farm:  /#/t/oasis
 */
export type Route = { page: 'home'; farms?: boolean } | { page: 'farm'; id: string; token: boolean } | { page: 'farmer'; id: string } | { page: 'palm'; id: string }

export function parse(hash: string): Route {
  const [a, b] = hash.replace(/^#\/?/, '').split('/')
  if ((a === 'farm' || a === 't') && b) return { page: 'farm', id: b, token: a === 't' }
  // the farmer's WhatsApp chat; /farmer alone is Salem's (the demo farm)
  // the visitor's adopted palm at a farm, in 3D
  if (a === 'palm' && b) return { page: 'palm', id: b }
  if (a === 'farmer') return { page: 'farmer', id: b || 'oasis' }
  if (a === 'farms') return { page: 'home', farms: true }
  return { page: 'home' }
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return parse(hash)
}

export const href = (path: string) => `#${path}`
