import { create } from 'zustand'
import {
  applyRating, resetCard, todayStr,
  type ReviewCard, type NewCard, type Rating,
} from '../lib/srs'
import {
  fetchReviews, insertReviews, updateReview, deleteReview,
} from '../lib/reviewsApi'

interface ReviewStore {
  cards: ReviewCard[]
  loaded: boolean
  error: string | null

  loadReviews: () => Promise<void>
  importCards: (domainId: string, stepId: string, stepName: string, cards: NewCard[]) => Promise<boolean>
  rate: (cardId: string, rating: Rating) => Promise<void>
  forgetStep: (stepId: string) => Promise<void>
  removeCard: (cardId: string) => Promise<void>
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e))

export const useReviews = create<ReviewStore>((set, get) => ({
  cards: [],
  loaded: false,
  error: null,

  loadReviews: async () => {
    try {
      const cards = await fetchReviews()
      set({ cards, loaded: true, error: null })
    } catch (e) {
      // Ne casse pas l'appli si la table n'existe pas encore
      set({ loaded: true, error: msg(e) })
    }
  },

  importCards: async (domainId, stepId, stepName, newCards) => {
    const today = todayStr()
    const rows: ReviewCard[] = newCards.map(c => ({
      id: crypto.randomUUID(),
      domain_id: domainId,
      step_id: stepId,
      step_name: stepName,
      question: c.question,
      answer: c.answer,
      type: c.type,
      box: 0,
      due_date: today,
      last_reviewed: null,
      reps: 0,
      lapses: 0,
    }))
    try {
      await insertReviews(rows)
      set(s => ({ cards: [...s.cards, ...rows], error: null }))
      return true
    } catch (e) {
      set({ error: msg(e) })
      return false
    }
  },

  rate: async (cardId, rating) => {
    const prev = get().cards.find(c => c.id === cardId)
    if (!prev) return
    const next = applyRating(prev, rating, todayStr())
    set(s => ({ cards: s.cards.map(c => (c.id === cardId ? next : c)) }))
    try {
      await updateReview(cardId, {
        box: next.box, due_date: next.due_date, last_reviewed: next.last_reviewed,
        reps: next.reps, lapses: next.lapses,
      })
    } catch (e) {
      set(s => ({ cards: s.cards.map(c => (c.id === cardId ? prev : c)), error: msg(e) }))
    }
  },

  forgetStep: async stepId => {
    const today = todayStr()
    const before = get().cards
    set({ cards: before.map(c => (c.step_id === stepId ? resetCard(c, today) : c)) })
    try {
      // lapses est incrémenté carte par carte (la valeur dépend de chaque carte)
      await Promise.all(
        before.filter(c => c.step_id === stepId).map(c =>
          updateReview(c.id, { box: 0, due_date: today, lapses: c.lapses + 1 })
        )
      )
    } catch (e) {
      set({ cards: before, error: msg(e) })
    }
  },

  removeCard: async cardId => {
    const before = get().cards
    set({ cards: before.filter(c => c.id !== cardId) })
    try {
      await deleteReview(cardId)
    } catch (e) {
      set({ cards: before, error: msg(e) })
    }
  },
}))
