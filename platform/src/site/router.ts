import { useEffect } from 'react'
import { create } from 'zustand'
import type { BuyerUi, FarmTab } from '../data/types'
import { useStore } from '../store'

/**
 * The website keeps every page in the URL (hash routing, so the static build
 * works on any host). Buyer pages map onto the active buyer's `ui` state in the
 * store, so components that navigate with `setUi` / `openChat` / `tapToken`
 * keep working and the address bar follows them.
 */
export type Section = 'buyer' | 'studio' | 'coop' | 'token' | 'film'

interface SiteState {
  section: Section
  tokenFarm: string
  consoleOpen: boolean
  consoleTab: 'wa' | 'log' | 'guide'
}

export const useSite = create<SiteState>()(() => ({
  section: 'buyer',
  tokenFarm: 'oasis',
  consoleOpen: typeof window !== 'undefined' && window.innerWidth >= 1500,
  consoleTab: 'wa',
}))

const TABS: FarmTab[] = ['overview', 'posts', 'reviews']

export function uiPath(ui: BuyerUi): string {
  switch (ui.screen) {
    case 'home':
      return '/'
    case 'feed':
      return '/feed'
    case 'explore':
      return '/farms'
    case 'farm':
      return `/farm/${ui.farmId}${ui.farmTab !== 'overview' ? `/${ui.farmTab}` : ''}`
    case 'chats':
      return ui.convId ? `/messages/${ui.convId}` : '/messages'
    case 'orders':
      return '/orders'
    case 'palm':
      return `/palm/${ui.farmId}`
  }
}

interface Parsed {
  section: Section
  patch?: Partial<BuyerUi>
  tokenFarm?: string
}

export function parse(path: string): Parsed {
  const [a, b, c] = path.replace(/^\/+/, '').split('/')
  switch (a) {
    case '':
    case undefined:
      return { section: 'buyer', patch: { screen: 'home' } }
    case 'feed':
      return { section: 'buyer', patch: { screen: 'feed' } }
    case 'farms':
      return { section: 'buyer', patch: { screen: 'explore' } }
    case 'farm':
      return {
        section: 'buyer',
        patch: { screen: 'farm', farmId: b || 'oasis', farmTab: TABS.includes(c as FarmTab) ? (c as FarmTab) : 'overview' },
      }
    case 'messages':
      return { section: 'buyer', patch: { screen: 'chats', convId: b || undefined } }
    case 'orders':
      return { section: 'buyer', patch: { screen: 'orders' } }
    // the buyer's adopted palm at a farm
    case 'palm':
      return { section: 'buyer', patch: { screen: 'palm', farmId: b || 'oasis' } }
    case 'studio':
      return { section: 'studio' }
    case 'coop':
      return { section: 'coop' }
    // the demo film: both sides of one year, played like a video
    case 'film':
      return { section: 'film' }
    case 't':
      return { section: 'token', tokenFarm: b || 'oasis' }
    default:
      return { section: 'buyer', patch: { screen: 'home' } }
  }
}

const current = () => location.hash.replace(/^#/, '') || '/'

export function navigate(path: string) {
  if (current() !== path) location.hash = path
}

/** Go to a buyer page for the active buyer. */
export function go(patch: Partial<BuyerUi>) {
  const s = useStore.getState()
  s.setUi(s.activeBuyerId, patch)
  // setUi only changes the URL when the ui actually changed; make sure we leave studio/coop pages too
  navigate(uiPath({ ...s.ui[s.activeBuyerId], ...patch }))
}

/** Keeps the URL, the site section and the active buyer's ui in step. */
export function useRouteSync() {
  useEffect(() => {
    let lastPath = ''
    const apply = () => {
      const path = current()
      const r = parse(path)
      useSite.setState({ section: r.section, ...(r.tokenFarm ? { tokenFarm: r.tokenFarm } : {}) })
      if (r.patch) {
        const s = useStore.getState()
        const ui = s.ui[s.activeBuyerId]
        const patch = { ...r.patch }
        if (patch.screen === 'chats' && patch.convId && !s.conversations.some((c) => c.id === patch.convId && c.buyerId === s.activeBuyerId))
          patch.convId = undefined
        if ((Object.keys(patch) as (keyof BuyerUi)[]).some((k) => ui[k] !== patch[k]) || (patch.screen === 'chats' && ui.convId !== patch.convId))
          s.setUi(s.activeBuyerId, { ...patch, convId: patch.convId })
      }
      // scroll to the top on a new page, but not when switching farm tabs
      const page = path.split('/').slice(0, 3).join('/')
      if (page !== lastPath) window.scrollTo({ top: 0 })
      lastPath = page
    }
    apply()
    addEventListener('hashchange', apply)

    const unsub = useStore.subscribe((s, p) => {
      if (s.activeBuyerId !== p.activeBuyerId) {
        // switching persona: stay on the same page as the new buyer
        if (useSite.getState().section === 'buyer') apply()
        return
      }
      const ui = s.ui[s.activeBuyerId]
      if (ui === p.ui[p.activeBuyerId]) return
      const prev = p.ui[p.activeBuyerId]
      const moved = ui.screen !== prev.screen || ui.farmId !== prev.farmId || ui.farmTab !== prev.farmTab || ui.convId !== prev.convId
      if (moved) navigate(uiPath(ui))
    })
    return () => {
      removeEventListener('hashchange', apply)
      unsub()
    }
  }, [])
}
