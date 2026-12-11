/**
 * The whole prototype state: the reader's language, notes the farmer sends from
 * the "For farmers" page, follows, questions and palm adoptions. Kept in
 * localStorage so a test visitor can come back to the same page; "Reset demo"
 * clears it. Tabs stay in step, so the farmer's chat and the farm page can be
 * open side by side.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { BASE_FOLLOWERS, farmById, SEED_NOTES } from './data/content'
import { extractSummary } from './data/extract'
import type { Adoption, City, Follow, Note, PickupMethod, Question, T, UiLang, VarietyId } from './data/types'

const KEY = 'nakhlati-site-v2'

interface State {
  lang: UiLang
  /** notes sent in this browser; the seed notes are merged in by `useNotes` */
  added: Note[]
  follows: Follow[]
  questions: Question[]
  adoptions: Adoption[]
  setLang: (lang: UiLang) => void
  addNote: (farmId: string, original: string, audio?: Note['audio'], translations?: T) => Note
  setTranslation: (noteId: string, lang: keyof T, text: string) => void
  follow: (f: Omit<Follow, 'ts'>) => void
  unfollow: (farmId: string) => void
  ask: (q: Omit<Question, 'id' | 'ts'>) => Question
  patchQuestion: (id: string, patch: Partial<Question>) => void
  /** one palm per farm: a new request replaces an old one */
  requestPalm: (farmId: string, variety: VarietyId, lang: UiLang) => void
  /** the farmer's answer on WhatsApp; approval gives the palm a number */
  decidePalm: (id: string, approve: boolean) => void
  dropPalm: (farmId: string) => void
  /** how the adopter will collect the harvest; the farmer is told on WhatsApp */
  choosePickup: (id: string, method: PickupMethod, city?: City) => void
  reset: () => void
}

const uid = () => Math.random().toString(36).slice(2, 9)
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export const useApp = create<State>()(
  persist(
    (set) => ({
      lang: 'en',
      added: [],
      follows: [],
      questions: [],
      adoptions: [],
      setLang: (lang) => set({ lang }),
      addNote: (farmId, original, audio, translations) => {
        const n: Note = {
          id: `x${uid()}`,
          farmId,
          ts: Date.now(),
          original,
          translations: { 'ar-AE': original, ...translations },
          audio,
          summary: extractSummary(original),
        }
        set((s) => ({ added: [...s.added, n] }))
        return n
      },
      setTranslation: (noteId, lang, text) =>
        set((s) => ({
          added: s.added.map((n) => (n.id === noteId ? { ...n, translations: { ...n.translations, [lang]: text } } : n)),
        })),
      follow: (f) => set((s) => ({ follows: [...s.follows.filter((x) => x.farmId !== f.farmId), { ...f, ts: Date.now() }] })),
      unfollow: (farmId) => set((s) => ({ follows: s.follows.filter((x) => x.farmId !== farmId) })),
      ask: (q) => {
        const full: Question = { ...q, id: `q${uid()}`, ts: Date.now() }
        set((s) => ({ questions: [...s.questions, full] }))
        return full
      },
      patchQuestion: (id, patch) => set((s) => ({ questions: s.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) })),
      requestPalm: (farmId, variety, lang) =>
        set((s) => ({
          adoptions: [...s.adoptions.filter((a) => a.farmId !== farmId), { id: `a${uid()}`, farmId, variety, lang, ts: Date.now(), status: 'pending' }],
        })),
      decidePalm: (id, approve) =>
        set((s) => {
          const a = s.adoptions.find((x) => x.id === id)
          if (!a || a.status !== 'pending') return {}
          let palm: number | undefined
          if (approve) {
            // The farmer picks the palm; here it is a stable number that no other adopter holds.
            const total = farmById(a.farmId)?.palms ?? 100
            const taken = new Set(s.adoptions.filter((x) => x.farmId === a.farmId && x.palm).map((x) => x.palm))
            palm = (hash(a.id) % total) + 1
            while (taken.has(palm)) palm = (palm % total) + 1
          }
          const done: Adoption = { ...a, status: approve ? 'approved' : 'declined', decidedTs: Date.now(), palm }
          return { adoptions: s.adoptions.map((x) => (x.id === id ? done : x)) }
        }),
      dropPalm: (farmId) => set((s) => ({ adoptions: s.adoptions.filter((a) => a.farmId !== farmId) })),
      choosePickup: (id, method, city) =>
        set((s) => ({
          adoptions: s.adoptions.map((a) => (a.id === id ? { ...a, pickup: { method, city: method === 'delivery' ? city : undefined, ts: Date.now() } } : a)),
        })),
      reset: () => set({ added: [], follows: [], questions: [], adoptions: [] }),
    }),
    {
      name: KEY,
      // Recorded voice notes are kept as data URLs; drop them if storage is full rather than failing.
      partialize: (s) => ({ lang: s.lang, added: s.added, follows: s.follows, questions: s.questions, adoptions: s.adoptions }),
    },
  ),
)

// Another tab (say, the farmer's chat) changed the state: pick it up here too.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) void useApp.persist.rehydrate()
  })

/** All notes of a farm, newest first. */
export function useNotes(farmId: string): Note[] {
  const added = useApp((s) => s.added)
  return [...SEED_NOTES, ...added].filter((n) => n.farmId === farmId).sort((a, b) => b.ts - a.ts)
}

export function useFollowers(farmId: string) {
  const mine = useApp((s) => s.follows.some((f) => f.farmId === farmId))
  return (BASE_FOLLOWERS[farmId] ?? 0) + (mine ? 1 : 0)
}

/** This browser's palm at a farm, if it asked for one. */
export function useAdoption(farmId: string): Adoption | undefined {
  return useApp((s) => s.adoptions.find((a) => a.farmId === farmId))
}
