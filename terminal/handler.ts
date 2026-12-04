// Entry point of the terminal version: decides whether a request comes from a terminal client and,
// if so, answers it in text/plain. Framework-agnostic (standard Request/Response): used by the Vercel
// middleware in production and by a Vite plugin in development.
import type { ChoiceId } from '../src/engine/types.js'
import { pickVariant, resolvePath, resolveEnding, score } from '../src/engine/resolve.js'
import { strip } from './ansi.js'
import { EVENTS, findRoom, getStore } from './data.js'
import { decodeKeys, decodeState, encodeState, launcher, play, preview } from './game.js'
import { machineFrames } from './machine.js'
import { archives, CATEGORY, eventScreen, gallery, help, home, notFound, rooms, roomScreen, type Ctx } from './screens.js'

const TERMINAL_UA = /\b(curl|wget|httpie|xh|powershell|libcurl|aria2)\b/i

/**
 * curl, wget, HTTPie… announce themselves in the User-Agent; any other client that does not ask for
 * HTML (curl sends `Accept: *\/*`, browsers always list text/html) gets the terminal version too.
 * `?format=html` / `?format=text` force either side.
 */
export function wantsTerminal(req: Request): boolean {
  const url = new URL(req.url)
  if (/\.(?!html$)[a-z0-9]+$/i.test(url.pathname)) return false // static files stay static
  const format = url.searchParams.get('format')
  if (format === 'text') return true
  if (format === 'html') return false
  if (TERMINAL_UA.test(req.headers.get('user-agent') ?? '')) return true
  const accept = req.headers.get('accept') ?? ''
  return !accept.includes('text/html') && !/^(image|font|audio|video)\//.test(accept) && req.headers.get('sec-fetch-dest') === null
}

const TEXT_HEADERS = {
  'content-type': 'text/plain; charset=utf-8',
  'cache-control': 'no-store',
  vary: 'User-Agent, Accept',
  'x-content-type-options': 'nosniff',
}

async function readChoice(req: Request): Promise<ChoiceId | null> {
  const body = (await req.text().catch(() => '')).trim()
  const params = new URLSearchParams(body)
  const raw = params.get('choix') ?? params.get('reponse') ?? params.get('choice') ?? params.get('c') ?? (/^[ab]$/i.test(body) ? body : null)
  const c = raw?.trim().toUpperCase()
  return c === 'A' || c === 'B' ? c : null
}

type Env = Record<string, string | undefined>

async function route(req: Request, env: Env): Promise<{ lines: string[]; status?: number } | { stream: true }> {
  const url = new URL(req.url)
  const ctx: Ctx = { origin: url.origin, store: getStore(env) }
  const parts = url.pathname
    .split('/')
    .filter(Boolean)
    .map((p) => decodeURIComponent(p))
  const [head = '', ...rest] = parts.map((p) => p.toLowerCase())

  if (head === '' || head === 'accueil' || head === 'index.html') return { lines: await home(ctx) }
  if (head === 'aide' || head === 'help') return { lines: help(ctx) }
  if (head === 'salles' || head === 'musee') return { lines: await rooms(ctx) }
  if (head === 'galerie' || head === 'gallery') return { lines: await gallery(ctx) }
  if (head === 'machine' || head === 'portail') return { stream: true }

  if (head === 'archives' || head === 'frise') {
    const key = rest[0]
    if (!key) return { lines: archives(ctx) }
    if (/^\d{4}$/.test(key)) {
      const year = Number(key)
      const list = EVENTS.filter((e) => e.year === year)
      if (list.length === 1) return { lines: eventScreen(ctx, list[0]) }
      if (list.length) return { lines: archives(ctx, { year }) }
      return { lines: notFound(ctx, url.pathname, `Aucun évènement en ${year} : la frise va de 2006 à 2046.`), status: 404 }
    }
    const cat = Object.keys(CATEGORY).find((k) => k === key || CATEGORY[k].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') === key)
    if (cat) return { lines: archives(ctx, { category: cat }) }
    const ev = EVENTS.find((e) => e.id === key) ?? EVENTS.find((e) => e.id.startsWith(key)) ?? EVENTS.find((e) => e.id.includes(key))
    if (ev) return { lines: eventScreen(ctx, ev) }
    return { lines: notFound(ctx, url.pathname, 'Cette pièce n\'est pas dans les archives.'), status: 404 }
  }

  // /salle/espace/AB, /espace/A/B, /salle/espace
  const roomParts = head === 'salle' ? rest : [head, ...rest]
  const room = findRoom(roomParts[0] ?? '')
  if (!room) return { lines: notFound(ctx, url.pathname), status: 404 }
  const path = roomParts.slice(1).join('').toUpperCase()
  if (!/^[AB]{0,3}$/.test(path)) return { lines: notFound(ctx, url.pathname, 'Un parcours s\'écrit avec A et B, trois choix au plus.'), status: 404 }
  const choices = [...path] as ChoiceId[]

  if (req.method === 'POST') {
    const choice = await readChoice(req)
    if (!choice) return { lines: notFound(ctx, url.pathname, 'Choix attendu : -d choix=A ou -d choix=B'), status: 400 }
    if (choices.length >= room.doors.length)
      return { lines: notFound(ctx, url.pathname, 'Ce futur est déjà écrit. Recommence depuis le début de la salle.'), status: 409 }
    // Same writes as the web game: one choice event per memory, one run when 2046 is reached.
    const idx = choices.length
    const prev = idx === 0 ? null : (resolvePath(room, choices)[idx - 1]?.choice?.good ?? null)
    if (!pickVariant(room, idx, prev).choices.some((c) => c.id === choice)) return { lines: notFound(ctx, url.pathname), status: 400 }
    await ctx.store.saveChoice(room.id, room.doors[idx].year, prev, choice)
    const next = [...choices, choice]
    let recorded: 'choice' | 'run' = 'choice'
    if (next.length === room.doors.length) {
      const progress = { introDone: true, choices: next }
      await ctx.store.saveRun(room.id, next, score(room, progress), resolveEnding(room, progress).id)
      recorded = 'run'
    }
    return { lines: await roomScreen(ctx, { room, choices: next, recorded }) }
  }
  return { lines: await roomScreen(ctx, { room, choices }) }
}

/** One turn of the playable game: keys in, frames streamed out, state back in the cookie. */
async function game(req: Request, url: URL, env: Env): Promise<Response> {
  const params = req.method === 'POST' ? new URLSearchParams(await req.text().catch(() => '')) : url.searchParams
  const hex = params.get('h')
  const named = params.get('k')
  if (hex === null && named === null) {
    const howto = [
      '',
      '  \x1b[1;38;5;221mLE MUSÉE DES FUTURS · LE JEU DANS TON TERMINAL\x1b[0m',
      '',
      '  \x1b[38;5;250mLe même jeu que sur le web : le traveller, le hall des quatre portails,\x1b[0m',
      '  \x1b[38;5;250mles salles, les souvenirs à réparer et ton futur de 2046. Flèches ou ZQSD.\x1b[0m',
      '',
      `  \x1b[38;5;239m$ \x1b[38;5;81mcurl -sL \x1b[38;5;117m${url.origin}/jouer\x1b[38;5;81m | sh\x1b[0m`,
      '',
      '  \x1b[38;5;244mmacOS, Linux, WSL, Git Bash · terminal de 80×24 au moins · Ctrl+C pour quitter\x1b[0m',
      '',
    ].join('\n')
    return new Response(req.method === 'HEAD' ? null : preview() + howto + '\n', { headers: TEXT_HEADERS })
  }
  const keys = hex !== null ? decodeKeys(hex) : [named!.toLowerCase()]
  const { state, frames } = await play(decodeState(req.headers.get('cookie')), keys, getStore(env))
  const headers = { ...TEXT_HEADERS, 'set-cookie': encodeState(state), 'x-accel-buffering': 'no' }
  if (frames.length === 1) return new Response(frames[0].text, { headers })
  const enc = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const f of frames) {
        controller.enqueue(enc.encode(f.text))
        if (f.wait) await new Promise((r) => setTimeout(r, f.wait))
      }
      controller.close()
    },
  })
  return new Response(body, { headers })
}

/** Returns the terminal response, or null when the request should get the normal web site. */
export async function handleTerminal(req: Request, env: Env): Promise<Response | null> {
  if (!wantsTerminal(req)) return null
  const url = new URL(req.url)
  // Screens are always rendered in colour, then stripped: no shared state between concurrent requests.
  const color = !['non', 'no', '0', 'false'].includes(url.searchParams.get('couleur') ?? url.searchParams.get('color') ?? '')
  try {
    const head = url.pathname.replace(/\/+$/, '').toLowerCase()
    if (head === '/jouer') return new Response(req.method === 'HEAD' ? null : launcher(url.origin), { headers: TEXT_HEADERS })
    if (head === '/jeu') return await game(req, url, env)
    const result = await route(req, env)
    if ('stream' in result) {
      const frames = machineFrames({ origin: url.origin, store: getStore(env) }, color)
      const enc = new TextEncoder()
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          for (const f of frames) {
            controller.enqueue(enc.encode(color ? f.text : strip(f.text)))
            if (f.wait) await new Promise((r) => setTimeout(r, f.wait))
          }
          controller.close()
        },
      })
      return new Response(req.method === 'HEAD' ? null : body, { headers: { ...TEXT_HEADERS, 'x-accel-buffering': 'no' } })
    }
    const text = result.lines.map((l) => (color ? l : strip(l))).join('\n') + '\n'
    return new Response(req.method === 'HEAD' ? null : text, { status: result.status ?? 200, headers: TEXT_HEADERS })
  } catch (err) {
    console.error('[terminal]', err)
    return new Response('Le musée a trébuché. Réessaie dans un instant : curl ' + url.origin + '/\n', { status: 500, headers: TEXT_HEADERS })
  }
}
