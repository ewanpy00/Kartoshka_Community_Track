/**
 * The whole prototype state: the reader's language, notes the farmer sends from
 * the "For farmers" page, follows and questions. Kept in localStorage so a test
 * visitor can come back to the same page; "Reset demo" clears it.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { BASE_FOLLOWERS, SEED_NOTES } from './data/content'
import { extractSummary } from './data/extract'
import type { Follow, Note, Question, T, UiLang } from './data/types'

interface State {
  lang: UiLang
  /** notes sent in this browser; the seed notes are merged in by `useNotes` */
  added: Note[]
  follows: Follow[]
  questions: Question[]
  setLang: (lang: UiLang) => void
  addNote: (farmId: string, original: string, audio?: Note['audio'], translations?: T) => Note
  setTranslation: (noteId: string, lang: keyof T, text: string) => void
  follow: (f: Omit<Follow, 'ts'>) => void
  unfollow: (farmId: string) => void
  ask: (q: Omit<Question, 'id' | 'ts'>) => Question
  patchQuestion: (id: string, patch: Partial<Question>) => void
  reset: () => void
}

const uid = () => Math.random().toString(36).slice(2, 9)

export const useApp = create<State>()(
  persist(
    (set) => ({
      lang: 'en',
      added: [],
      follows: [],
      questions: [],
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
      reset: () => set({ added: [], follows: [], questions: [] }),
    }),
    {
      name: 'nakhlati-site-v2',
      // Recorded voice notes are kept as data URLs; drop them if storage is full rather than failing.
      partialize: (s) => ({ lang: s.lang, added: s.added, follows: s.follows, questions: s.questions }),
    },
  ),
)

/** All notes of a farm, newest first. */
export function useNotes(farmId: string): Note[] {
  const added = useApp((s) => s.added)
  return [...SEED_NOTES, ...added].filter((n) => n.farmId === farmId).sort((a, b) => b.ts - a.ts)
}

export function useFollowers(farmId: string) {
  const mine = useApp((s) => s.follows.some((f) => f.farmId === farmId))
  return (BASE_FOLLOWERS[farmId] ?? 0) + (mine ? 1 : 0)
}
