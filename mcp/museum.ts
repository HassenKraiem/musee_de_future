// The museum as plain functions: what an AI assistant can read and do on the site.
// Used by the MCP server (api/mcp.ts) and by the in-site curator chat (api/ask.ts),
// on the same content (src/content) and the same shared state (Supabase) as the web game and the terminal.
import type { ChoiceId, Room } from '../src/engine/types.js'
import { resolveEnding, resolvePath, score } from '../src/engine/resolve.js'
import { EVENTS, ROOMS, findRoom, getStore } from '../terminal/data.js'
import { checkToken, signToken } from './security.js'

export type Env = Record<string, string | undefined>

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export class MuseumError extends Error {}

function room(id: string): Room {
  const r = findRoom(id)
  if (!r) throw new MuseumError(`Salle inconnue « ${id} ». Salles : ${ROOMS.map((x) => x.id).join(', ')}.`)
  return r
}

export function listRooms() {
  return {
    rooms: ROOMS.map((r) => ({
      id: r.id,
      title: r.title,
      emoji: r.emoji,
      tagline: r.tagline,
      history: r.intro.range,
      future_doors: r.doors.map((d) => d.year),
      endings: r.endings.length,
    })),
    how_to_play:
      "Chaque salle raconte l'histoire réelle (2006-2026), puis 3 portes du futur (2030, 2035, 2040) : à chacune, le visiteur choisit A ou B. " +
      'Les 3 choix mènent à une fin en 2046 (0 à 3 bons choix). La porte suivante dépend du choix précédent.',
  }
}

export function exploreRoom(id: string) {
  const r = room(id)
  return {
    id: r.id,
    title: `${r.emoji} ${r.title}`,
    tagline: r.tagline,
    history: { range: r.intro.range, scenes: r.intro.scenes.map((s) => ({ year: s.year, title: s.title, text: s.text })), hook: r.intro.hook },
    // Good/bad is not revealed: the visitor (or the AI) has to think about the future it wants.
    doors: r.doors.map((d, i) => ({
      door: i + 1,
      year: d.year,
      variants: d.variants.map((v) => ({
        shown_when:
          v.when.prevGood === null ? 'toujours / premier choix' : v.when.prevGood ? 'le choix précédent était bon' : 'le choix précédent était mauvais',
        sentence: v.glitch,
        choices: v.choices.map((c) => ({ id: c.id, fills: c.fills })),
      })),
    })),
    endings: r.endings.map((e) => ({ score: e.score, title: e.title })),
  }
}

// Search: whole-word matching, French/English stopwords, rare words weigh more (idf), title counts triple.
const STOP = new Set(
  ('le la les un une des de du d l et ou en au aux a ce cet cette ces c est sont etait quoi qui que quel quelle quels quelles ' +
    'pourquoi comment quand ou dans sur sous par pour avec sans plus moins tres pas ne se sa son ses leur leurs il elle ils elles on nous vous je tu me te ' +
    'y s qu ca cela the of and or to in on for is are what why how when which with about musee').split(' '),
)
const ALIASES: [RegExp, string][] = [
  [/intelligences? artificielles?|\bai\b/g, 'ia'],
  [/rechauffement climatique|changement climatique/g, 'climat'],
]
function words(text: string) {
  let t = fold(text)
  for (const [re, to] of ALIASES) t = t.replace(re, ` ${to} `)
  return t.split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !STOP.has(w))
}
const INDEX = EVENTS.map((e) => ({
  e,
  title: new Set(words(`${e.title} ${e.headline} ${e.category} ${e.year}`)),
  body: new Set(words(e.chapters.map((c) => `${c.title ?? ''} ${c.text}`).join(' '))),
}))
const idf = (w: string) => Math.log((INDEX.length + 1) / (1 + INDEX.filter((d) => d.title.has(w) || d.body.has(w)).length))

export function searchTimeline(q: { query?: string; year_from?: number; year_to?: number; category?: string; status?: string; limit?: number }) {
  const terms = [...new Set(q.query ? words(q.query) : [])].map((w) => ({ w, idf: idf(w) }))
  const hits = INDEX.filter(
    ({ e }) =>
      (q.year_from === undefined || e.year >= q.year_from) &&
      (q.year_to === undefined || e.year <= q.year_to) &&
      (!q.category || e.category === q.category) &&
      (!q.status || e.status === q.status),
  )
    .map((d) => ({ e: d.e, s: terms.length ? terms.reduce((s, t) => s + t.idf * ((d.title.has(t.w) ? 3 : 0) + (d.body.has(t.w) ? 1 : 0)), 0) : 1 }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.year - b.e.year)
  return {
    total: hits.length,
    events: hits.slice(0, q.limit ?? 8).map(({ e }) => ({ id: e.id, year: e.year, title: e.title, category: e.category, status: e.status, headline: e.headline })),
    categories: [...new Set(EVENTS.map((e) => e.category))],
    statuses: { fait: 'fait réel', recherche: 'en recherche', prevision: 'prévision', fiction: 'fiction du musée' },
  }
}

export function getEvent(id: string) {
  const e = EVENTS.find((x) => x.id === id.trim())
  if (!e) throw new MuseumError(`Événement inconnu « ${id} ». Utilise search_timeline pour trouver un id.`)
  return {
    id: e.id,
    year: e.year,
    title: e.title,
    category: e.category,
    status: e.status,
    headline: e.headline,
    chapters: e.chapters.map((c) => (c.kind === 'stat' ? { stat: `${c.value} ${c.label ?? ''}`.trim(), text: c.text } : { title: c.title, text: c.text })),
    hidden_fact: e.hiddenFact,
  }
}

export async function visitorStats(env: Env, id: string) {
  const r = room(id)
  const store = getStore(env)
  const doors = await Promise.all(
    r.doors.map(async (d) => ({
      year: d.year,
      variants: await Promise.all(
        d.variants.map(async (v) => ({
          sentence: v.glitch,
          choices: v.choices.map((c) => ({ id: c.id, fills: c.fills })),
          percent: await store.choiceStats(r.id, d.year, v.when.prevGood),
        })),
      ),
    })),
  )
  const runs = (await store.allRuns()).filter((x) => x.room_id === r.id)
  return {
    room: r.title,
    live_database: store.live,
    doors,
    endings: r.endings.map((e) => ({ title: e.title, score: e.score, visitors: runs.filter((x) => x.ending_id === e.id).length })),
    total_runs: runs.length,
  }
}

export async function recentGallery(env: Env, limit = 8) {
  const runs = await getStore(env).recentRuns(limit)
  return {
    runs: runs.map((x) => {
      const r = ROOMS.find((y) => y.id === x.room_id)
      return {
        room: r?.title ?? x.room_id,
        ending: r?.endings.find((e) => e.id === x.ending_id)?.title ?? x.ending_id,
        score: x.score,
        played_from: x.source ?? 'inconnu',
        at: x.created_at,
      }
    }),
  }
}

/** Plays 3 choices in a room. Without a valid confirmation token, nothing is saved: it returns a preview and a token. */
export async function playFuture(env: Env, id: string, choices: ChoiceId[], confirmToken?: string, visitorName?: string) {
  const r = room(id)
  const path = resolvePath(r, choices)
  const progress = { introDone: true, choices }
  const ending = resolveEnding(r, progress)
  const s = score(r, progress)
  const story = path.map((step, i) => ({
    year: r.doors[i].year,
    choice: step.choice?.id,
    sentence: step.variant.glitch.replace(/\{(\d+)\}/g, (_, n) => step.choice?.fills[Number(n)] ?? '…'),
    outcome: step.choice ? `${step.choice.outcome.title} : ${step.choice.outcome.text}` : undefined,
  }))
  const summary = { room: `${r.emoji} ${r.title}`, choices: choices.join(''), story, ending: { score: s, title: ending.title, text: ending.text } }
  const payload = `${r.id}|${choices.join('')}`

  if (!confirmToken) {
    return {
      saved: false,
      preview: summary,
      confirmation_required: true,
      confirm_token: await signToken(env, payload),
      next_step:
        "Montre ce futur à l'utilisateur et demande-lui s'il veut l'exposer dans la galerie publique du musée. " +
        "S'il accepte, rappelle play_future avec les mêmes arguments et ce confirm_token (valable 10 minutes).",
    }
  }
  if (!(await checkToken(env, payload, confirmToken)))
    throw new MuseumError('Jeton de confirmation invalide ou expiré : rappelle play_future sans confirm_token pour obtenir un nouvel aperçu.')

  const store = getStore(env)
  let prevGood: boolean | null = null
  for (const [i, step] of path.entries()) {
    if (!step.choice) break
    await store.saveChoice(r.id, r.doors[i].year, prevGood, step.choice.id)
    prevGood = step.choice.good
  }
  const saved = await store.saveRun(r.id, choices, s, ending.id, 'mcp')
  return {
    saved,
    shared_database: store.live,
    exhibited: summary,
    visitor: visitorName,
    message: saved
      ? 'Ce futur est maintenant exposé dans la galerie publique du site, tagué « 🤖 IA ».'
      : "La base de données n'a pas répondu : le futur n'a pas été enregistré.",
  }
}

/** Short context for the curator: room summaries plus the timeline events closest to the question. */
export function curatorContext(question: string) {
  const rooms = ROOMS.map((r) => `- Salle ${r.id} (${r.emoji} ${r.title}) : ${r.tagline}. Histoire ${r.intro.range}, futurs 2030/2035/2040, fin en 2046.`)
  const events = searchTimeline({ query: question, limit: 5 }).events.map((h) => {
    const e = EVENTS.find((x) => x.id === h.id)!
    const text = e.chapters.map((c) => c.text).join(' ').slice(0, 700)
    return `- [${e.id}] ${e.year} · ${e.title} (${e.status}) : ${e.headline} ${text}`
  })
  return `SALLES\n${rooms.join('\n')}\n\nFRISE (extraits les plus proches)\n${events.join('\n') || '- (aucun événement proche)'}`
}
