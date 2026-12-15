import { supabase } from './supabase'
import type { ReviewCard } from './srs'

const TABLE = 'skill_reviews'

export async function fetchReviews(): Promise<ReviewCard[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('due_date', { ascending: true })
  if (error) throw error
  return (data ?? []) as ReviewCard[]
}

export async function insertReviews(cards: ReviewCard[]): Promise<void> {
  const { error } = await supabase.from(TABLE).insert(cards)
  if (error) throw error
}

export async function updateReview(id: string, patch: Partial<ReviewCard>): Promise<void> {
  const { error } = await supabase.from(TABLE).update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteReview(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw error
}
