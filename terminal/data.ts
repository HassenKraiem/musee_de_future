// The same content and the same shared state as the web game: JSON content + the Supabase tables
// (choice_events, choice_stats, runs). Without Supabase, a process-local memory store is used.
import type { ChoiceId, Room } from '../src/engine/types'
import sante from '../src/content/rooms/sante.json'
import planete from '../src/content/rooms/planete.json'
import espace from '../src/content/rooms/espace.json'
import societe from '../src/content/rooms/societe.json'
import ev1 from '../src/content/events/2006-2016.json'
import ev2 from '../src/content/events/2017-2026.json'
import ev3 from '../src/content/events/2027-2046.json'

export const ROOMS = [sante, planete, espace, societe] as unknown as Room[]

export interface Chapter {
  kind: 'story' | 'stat' | 'impact'
  title?: string
  text: string
  value?: string
  label?: string
}
export interface MuseumEvent {
  id: string
  year: number
  title: string
  category: string
  status: 'fait' | 'recherche' | 'prevision' | 'fiction'
  headline: string
  featured?: boolean
  chapters: Chapter[]
  hiddenFact?: string
}

export const EVENTS = ([...ev1, ...ev2, ...ev3] as unknown as MuseumEvent[]).sort((a, b) => a.year - b.year)

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function findRoom(id: string): Room | undefined {
  const k = fold(id)
  return ROOMS.find((r) => r.id === k || fold(r.title).startsWith(k))
}

/** Where a run was played: the web game, the curl terminal or an AI assistant through the MCP server. */
export type RunSource = 'web' | 'terminal' | 'mcp'

export interface Run {
  room_id: string
  ending_id: string
  score: number
  created_at: string
  source?: string | null
}

export interface Store {
  live: boolean
  saveChoice(roomId: string, doorYear: number, prevGood: boolean | null, choice: ChoiceId): Promise<void>
  choiceStats(roomId: string, doorYear: number, prevGood: boolean | null): Promise<Record<ChoiceId, number> | null>
  saveRun(roomId: string, choices: ChoiceId[], score: number, endingId: string, source?: RunSource): Promise<boolean>
  recentRuns(limit: number): Promise<Run[]>
  allRuns(): Promise<Pick<Run, 'room_id' | 'score' | 'ending_id'>[]>
}

const TIMEOUT_MS = 3000

function supabaseStore(url: string, key: string): Store {
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const get = async <T>(path: string): Promise<T | null> => {
    try {
      const r = await fetch(`${url}/rest/v1/${path}`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
      return r.ok ? ((await r.json()) as T) : null
    } catch {
      return null
    }
  }
  const insert = async (table: string, row: Record<string, unknown>) => {
    try {
      const r = await fetch(`${url}/rest/v1/${table}`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify(row),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      return r.ok
    } catch {
      return false
    }
  }
  return {
    live: true,
    async saveChoice(roomId, doorYear, prevGood, choice) {
      await insert('choice_events', { room_id: roomId, door_year: doorYear, prev_good: prevGood, choice })
    },
    async choiceStats(roomId, doorYear, prevGood) {
      const pg = prevGood === null ? 'is.null' : `eq.${prevGood}`
      const rows = await get<{ choice: ChoiceId; total: number }[]>(
        `choice_stats?select=choice,total&room_id=eq.${roomId}&door_year=eq.${doorYear}&prev_good=${pg}`,
      )
      return toPercent(rows)
    },
    async saveRun(roomId, choices, score, endingId, source = 'terminal') {
      const row = { room_id: roomId, choices, score, ending_id: endingId }
      // `source` is optional in the schema: older databases reject it, so retry without.
      return (await insert('runs', { ...row, source })) || (await insert('runs', row))
    },
    async recentRuns(limit) {
      return (
        (await get<Run[]>(`runs?select=*&order=created_at.desc&limit=${limit}`)) ?? []
      ).map((r) => ({ ...r, source: r.source ?? null }))
    },
    async allRuns() {
      return (await get<Run[]>('runs?select=room_id,score,ending_id&limit=10000')) ?? []
    },
  }
}

function toPercent(rows: { choice: ChoiceId; total: number }[] | null): Record<ChoiceId, number> | null {
  if (!rows) return null
  const counts = { A: 0, B: 0 } as Record<ChoiceId, number>
  for (const row of rows) counts[row.choice] = Number(row.total)
  const sum = counts.A + counts.B
  if (sum === 0) return null
  return { A: Math.round((counts.A / sum) * 100), B: Math.round((counts.B / sum) * 100) }
}

function memoryStore(): Store {
  const choices: { room_id: string; door_year: number; prev_good: boolean | null; choice: ChoiceId }[] = []
  const runs: Run[] = []
  return {
    live: false,
    async saveChoice(room_id, door_year, prev_good, choice) {
      choices.push({ room_id, door_year, prev_good, choice })
    },
    async choiceStats(roomId, doorYear, prevGood) {
      const rows = (['A', 'B'] as ChoiceId[]).map((choice) => ({
        choice,
        total: choices.filter((c) => c.room_id === roomId && c.door_year === doorYear && c.prev_good === prevGood && c.choice === choice).length,
      }))
      return toPercent(rows)
    },
    async saveRun(room_id, _choices, score, ending_id, source = 'terminal') {
      runs.unshift({ room_id, score, ending_id, created_at: new Date().toISOString(), source })
      return true
    },
    async recentRuns(limit) {
      return runs.slice(0, limit)
    },
    async allRuns() {
      return runs
    },
  }
}

let store: Store | null = null

export function getStore(env: Record<string, string | undefined>): Store {
  if (store) return store
  const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL
  const key = env.SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY
  store = url && key ? supabaseStore(url.replace(/\/$/, ''), key) : memoryStore()
  return store
}
