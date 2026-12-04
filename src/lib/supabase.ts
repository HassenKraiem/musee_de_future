import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { ChoiceId } from '../engine/types'

// Optional layer: the game works fully without Supabase. Every call fails silently.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

export interface GalleryEntry {
  id: number
  room_id: string
  ending_id: string
  score: number
  created_at: string
  /** 'web' or 'terminal' (curl version of the museum); null on runs saved before the column existed. */
  source?: string | null
}

export async function saveChoice(roomId: string, doorYear: number, prevGood: boolean | null, choice: ChoiceId) {
  if (!supabase) return
  try {
    await supabase.from('choice_events').insert({ room_id: roomId, door_year: doorYear, prev_good: prevGood, choice })
  } catch {
    // ignore
  }
}

/** Returns the share (0–100) of visitors who picked each choice at this door, or null if unavailable. */
export async function getChoiceStats(
  roomId: string,
  doorYear: number,
  prevGood: boolean | null,
): Promise<Record<ChoiceId, number> | null> {
  if (!supabase) return null
  try {
    let q = supabase.from('choice_stats').select('choice,total').eq('room_id', roomId).eq('door_year', doorYear)
    q = prevGood === null ? q.is('prev_good', null) : q.eq('prev_good', prevGood)
    const { data, error } = await q
    if (error || !data) return null
    const counts = { A: 0, B: 0 } as Record<ChoiceId, number>
    for (const row of data as { choice: ChoiceId; total: number }[]) counts[row.choice] = Number(row.total)
    const sum = counts.A + counts.B
    if (sum === 0) return null
    return { A: Math.round((counts.A / sum) * 100), B: Math.round((counts.B / sum) * 100) }
  } catch {
    return null
  }
}

export async function saveRun(roomId: string, choices: ChoiceId[], score: number, endingId: string) {
  if (!supabase) return
  try {
    const row = { room_id: roomId, choices, score, ending_id: endingId }
    // `source` is optional in the schema: older databases reject it, so retry without.
    const { error } = await supabase.from('runs').insert({ ...row, source: 'web' })
    if (error) await supabase.from('runs').insert(row)
  } catch {
    // ignore
  }
}

export async function getRecentRuns(limit = 12): Promise<GalleryEntry[]> {
  if (!supabase) return []
  try {
    const { data } = await supabase
      .from('runs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)
    return (data as GalleryEntry[]) ?? []
  } catch {
    return []
  }
}

/** Live feed of new endings. Returns an unsubscribe function. */
export function subscribeGallery(onRun: (run: GalleryEntry) => void): () => void {
  if (!supabase) return () => {}
  const channel = supabase
    .channel('runs-feed')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'runs' }, (payload) =>
      onRun(payload.new as GalleryEntry),
    )
    .subscribe()
  return () => {
    supabase?.removeChannel(channel)
  }
}
