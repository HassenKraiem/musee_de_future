// The playable terminal version of the museum: the same story, rooms, choices and endings as the web game,
// as a top-down 2D world drawn in 80×24 coloured cells. Each key press is one request: the game state lives
// in a cookie (like localStorage on the web), choices and endings go to the same shared store.
import type { ChoiceId, RoomProgress } from '../src/engine/types.js'
import { doorStates, pickVariant, prevGoodFor, resolveEnding, resolvePath, score } from '../src/engine/resolve.js'
import scenes from '../src/content/scenes.json' with { type: 'json' }
import { Canvas, type Seg } from './canvas.js'
import { ROOMS, type Run, type Store } from './data.js'
import { bigText } from './font.js'

// ───────────────────────────────────────── State

type Panel = 'book' | 'mem' | 'out' | 'end' | 'gal' | 'help'

export interface GameState {
  v: 1
  /** pro = prologue, hall = the rotunda with the four portals, room = a themed room. */
  sc: 'pro' | 'hall' | 'room'
  /** Prologue step: 0 the museum rotunda, 1 machine, 2..5 visions, 6 error, 7 Mémo. */
  pp: number
  r: string
  /** Traveller sprite, top-left cell; f = facing (1 right, -1 left); w = walk frame. */
  x: number
  y: number
  f: 1 | -1
  w: number
  /** Choices per room ("AB"), rooms whose grand livre was read, rooms whose 2046 ending was revealed. */
  ch: Record<string, string>
  it: string[]
  en: string[]
  ui?: { k: Panel; n: number; c: number }
  /** Share of visitors for the last choice, shown in the outcome panel. */
  st?: [number, number] | null
  /** One-shot hint for the dialogue box. */
  m?: string
}

const fresh = (): GameState => ({ v: 1, sc: 'pro', pp: 0, r: '', x: 37, y: 15, f: 1, w: 0, ch: {}, it: [], en: [] })

export const COOKIE = 'mdf'

export function decodeState(cookieHeader: string | null): GameState | null {
  const m = cookieHeader?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]+)`))
  if (!m) return null
  try {
    const s = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))) as GameState
    return s && s.v === 1 && typeof s.x === 'number' ? s : null
  } catch {
    return null
  }
}

export function encodeState(s: GameState): string {
  const json = JSON.stringify({ ...s, m: undefined })
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
  return `${COOKIE}=${b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}; Path=/; Max-Age=2592000; SameSite=Lax`
}

const roomById = (id: string) => ROOMS.find((r) => r.id === id)!
const progressOf = (s: GameState, id: string): RoomProgress => ({
  introDone: s.it.includes(id),
  choices: [...(s.ch[id] ?? '')] as ChoiceId[],
  endingId: s.en.includes(id) ? resolveEnding(roomById(id), { introDone: true, choices: [...(s.ch[id] ?? '')] as ChoiceId[] }).id : undefined,
})

// ───────────────────────────────────────── Palette and art

const ROOM_FG: Record<string, number> = { sante: 204, planete: 78, espace: 105, societe: 221 }
const ROOM_WALL: Record<string, number> = { sante: 52, planete: 22, espace: 17, societe: 58 }
const ROOM_DECOR: Record<string, string> = { sante: ' ✚  ∿∿  ', planete: ' ♣  ≈  ✿ ', espace: ' ✦ ·  ˚ ✧  · ', societe: ' ▣  ⌂  ☰ ' }
const SHORT: Record<string, string> = { sante: 'SANTÉ', planete: 'PLANÈTE', espace: 'ESPACE', societe: 'SOCIÉTÉ' }
const OBJECT_KEYS = ['intro', '0', '1', '2', 'ending'] as const
const objectLabel = (roomId: string, i: number): string =>
  (scenes.rooms as Record<string, { objects?: Record<string, { label?: string }> }>)[roomId]?.objects?.[OBJECT_KEYS[i]]?.label ?? 'Un objet'

/** The traveller of the web game: slate helmet with a cyan visor, purple coat, blue suit, glowing time core. */
const PAL: Record<string, number> = { H: 60, V: 87, S: 68, C: 97, K: 51, B: 240, L: 154 }
const SPRITE = [
  ['.HHH.', '.HHVV', 'KCSSC', 'KCSSL', '.S.S.', '.B.B.'],
  ['.HHH.', '.HHVV', 'KCSSC', 'KCSSL', 'S..S.', 'B...B'],
]

function drawTraveller(cv: Canvas, x: number, y: number, facing: 1 | -1, frame: number, t: number) {
  const rows = SPRITE[frame % 2].map((r) => (facing === 1 ? r : [...r].reverse().join('')))
  for (let ty = 0; ty < 3; ty++)
    for (let tx = 0; tx < 5; tx++) {
      const top = rows[ty * 2][tx]
      const bot = rows[ty * 2 + 1][tx]
      if (top === '.' && bot === '.') continue
      const cell = cv.get(x + tx, y + ty)
      if (!cell) continue
      if (top !== '.' && bot !== '.') cv.set(x + tx, y + ty, '▀', PAL[top], PAL[bot])
      else if (top !== '.') cv.set(x + tx, y + ty, '▀', PAL[top], cell.bg)
      else cv.set(x + tx, y + ty, '▄', PAL[bot], cell.bg)
    }
  // The hovering orb, in front of the visor.
  const ox = facing === 1 ? x + 5 : x - 1
  cv.set(ox, y + (t % 4 < 2 ? 0 : 1), t % 2 ? '•' : '∙', 159)
}

/** Object icons of a room (7×3): the book, the clock (2030), the map (2035), the mirror (2040), the window (2046). */
function objectArt(i: number, t: number): string[] {
  switch (i) {
    case 0:
      return [' ▄▄▄▄▄ ', '▐▓▓│▓▓▌', ' ▀▀▀▀▀ ']
    case 1:
      return ['╭─────╮', `│  ${'◴◷◶◵'[t % 4]}  │`, '╰──┬──╯']
    case 2:
      return ['▛▀▀▀▀▀▜', `▌${t % 2 ? '≈∙≈ ∙' : '∙≈ ∙≈'}▐`, '▙▄▄▄▄▄▟']
    case 3:
      return ['╭─────╮', '│' + '░▒▓▒░▒▓▒░'.slice(t % 4, (t % 4) + 5) + '│', '╰──┴──╯']
    default:
      return ['┏━━┳━━┓', `┃ ${t % 2 ? '☼' : '✺'}┃  ┃`, '┗━━┻━━┛']
  }
}

const NOISE = '▓▒░█▚▞▟▙'
const noise = (n: number, seed: number) => Array.from({ length: n }, (_, i) => NOISE[(seed * 7 + i * 13 + ((seed * i) % 5)) % NOISE.length]).join('')

// ───────────────────────────────────────── World geometry

const HALL_ARCHES = [
  { id: 'sante', x: 4 },
  { id: 'planete', x: 21 },
  { id: 'espace', x: 48 },
  { id: 'societe', x: 65 },
]
const ARCH_W = 11
const PORTAL = { cx: 40, cy: 11, rx: 9, ry: 3 }
const DESKS = [
  { x: 9, y: 15, w: 6 },
  { x: 65, y: 15, w: 6 },
]
const OBJ_X = [4, 19, 36, 53, 69]
const EXIT = { x0: 35, x1: 44 }

const feet = (s: GameState) => ({ fx: s.x + 2, fy: s.y + 2 })

function blocked(s: GameState, x: number, y: number): boolean {
  const fx = x + 2
  const fy = y + 2
  if (x < 1 || x > 74 || fy > 17) return true
  if (s.sc === 'hall') {
    if (fy < 8) return true
    if (((fx - PORTAL.cx) / (PORTAL.rx + 2)) ** 2 + ((fy - PORTAL.cy - 0.5) / (PORTAL.ry + 1)) ** 2 < 1) return true
    return DESKS.some((d) => fy === d.y && fx >= d.x - 1 && fx <= d.x + d.w)
  }
  return fy < 9
}

const archAt = (fx: number) => HALL_ARCHES.find((a) => fx >= a.x + 1 && fx <= a.x + ARCH_W - 2)
const objectNear = (s: GameState) => {
  const { fx, fy } = feet(s)
  if (fy > 11) return -1
  return OBJ_X.findIndex((ox) => Math.abs(fx - (ox + 3)) <= 5)
}

// ───────────────────────────────────────── Drawing

interface Fx {
  /** Iris transition: radius of the visible circle around the traveller (undefined = none). */
  iris?: number
  /** Number of typed characters on the machine (prologue). */
  typed?: number
  /** Warp: the year shown, and the frame index for the star streaks. */
  warp?: { year: number; f: number }
  /** Glitch storm density 0..1. */
  storm?: number
  /** Sparkles around the panel (good choice), or a red shake (bad choice). */
  burst?: number
  shake?: number
}

interface Extra {
  runs?: Run[]
}

function hud(cv: Canvas, s: GameState) {
  cv.fill(0, 0, 80, 1, ' ', 255, 17)
  const stops = [51, 45, 39, 75, 111, 147, 183, 219, 218, 216, 221]
  const title = ' ◆ MUSÉE DES FUTURS '
  ;[...title].forEach((ch, i) => cv.set(i, 0, ch, stops[Math.floor((i / title.length) * stops.length)], 17, true))
  let where = s.pp >= 2 && s.pp <= 5 ? 'Des visions de 2046' : 'Le Musée des Futurs, 2026'
  if (s.sc === 'hall') where = 'Le hall des quatre portails'
  if (s.sc === 'room') {
    const room = roomById(s.r)
    where = `Salle ${room.title}`
  }
  cv.text(21, 0, '│ ' + where, 250, 17)
  const done = ROOMS.filter((r) => s.en.includes(r.id)).length
  const right = `Galerie ${done}/4 [G]  Aide [H] `
  cv.text(80 - right.length, 0, right, 245, 17)
  if (s.sc === 'room') {
    const steps = resolvePath(roomById(s.r), [...(s.ch[s.r] ?? '')] as ChoiceId[])
    const light = [0, 1, 2].map((i) => steps[i]?.choice)
    let x = 23 + where.length + 1
    for (const c of light) {
      cv.set(x, 0, c ? (c.good ? '✹' : '✗') : '·', c ? (c.good ? 221 : 203) : 240, 17, true)
      x += 2
    }
  }
}

function dialog(cv: Canvas, speaker: string, text: Seg[] | string, keys: string) {
  cv.box(0, 19, 80, 5, 240, 233)
  cv.text(2, 19, ` ${speaker} `, 222, 233, true)
  cv.para(2, 20, typeof text === 'string' ? [{ t: text, fg: 252 }] : text, 76, 233, 2)
  cv.text(2, 22, keys, 244, 233)
}

function drawHall(cv: Canvas, s: GameState, t: number) {
  // Glass dome, back wall with the four portals.
  for (let x = 0; x < 80; x++) cv.set(x, 1, (x + t) % 4 < 2 ? '╱' : '╲', 24, 17)
  cv.fill(0, 2, 80, 5, ' ', 240, 237)
  for (let x = 0; x < 80; x += 8) for (let y = 2; y < 7; y++) cv.set(x, y, '║', 243, 237)
  // Marble floor.
  for (let y = 7; y < 19; y++) for (let x = 0; x < 80; x++) cv.set(x, y, ' ', 236, ((x >> 1) + y) % 2 ? 235 : 236)
  for (let y = 7; y < 19; y++) {
    cv.set(0, y, '▌', 239, 235)
    cv.set(79, y, '▐', 239, 235)
  }
  for (const a of HALL_ARCHES) {
    const room = roomById(a.id)
    const fg = ROOM_FG[a.id]
    const p = progressOf(s, a.id)
    const label = SHORT[a.id]
    cv.text(a.x + Math.floor((ARCH_W - label.length) / 2), 2, label, fg, 237, true)
    cv.text(a.x, 3, '╭' + '─'.repeat(ARCH_W - 2) + '╮', fg, 237)
    for (let y = 4; y < 7; y++) {
      cv.set(a.x, y, '│', fg, 237)
      cv.set(a.x + ARCH_W - 1, y, '│', fg, 237)
      for (let i = 1; i < ARCH_W - 1; i++) cv.set(a.x + i, y, '░▒▓▒'[(i + y + t) % 4], fg, ROOM_WALL[a.id])
    }
    const stars = p.endingId ? '✦'.repeat(score(room, p)) + '✧'.repeat(3 - score(room, p)) : p.choices.length ? `${p.choices.length}/3` : ''
    if (stars) cv.text(a.x + Math.floor((ARCH_W - stars.length) / 2), 7, stars, p.endingId ? 221 : 245, undefined, true)
  }
  // The great time portal in the middle, spinning.
  const ring = '◜◝◞◟'
  for (let k = 0; k < 48; k++) {
    const ang = (k / 48) * Math.PI * 2 + t * 0.35
    const x = PORTAL.cx + Math.cos(ang) * PORTAL.rx
    const y = PORTAL.cy + Math.sin(ang) * PORTAL.ry
    cv.set(x, y, ring[(k + t) % 4], [51, 87, 123, 159, 141, 105][(k + t) % 6], undefined, true)
  }
  for (let k = 0; k < 24; k++) {
    const ang = -(k / 24) * Math.PI * 2 - t * 0.5
    const x = PORTAL.cx + Math.cos(ang) * (PORTAL.rx - 4)
    const y = PORTAL.cy + Math.sin(ang) * (PORTAL.ry - 1.4)
    cv.set(x, y, '·∙•'[(k + t) % 3], [141, 183, 225][k % 3])
  }
  cv.set(PORTAL.cx, PORTAL.cy, '✺', t % 2 ? 230 : 159, undefined, true)
  // Researchers' desks with flickering lamps.
  for (const d of DESKS) {
    cv.text(d.x, d.y, '▄' + '█'.repeat(d.w - 2) + '▄', 94)
    cv.set(d.x + 1, d.y - 1, '✺', t % 3 === 0 ? 214 : 221, undefined, true)
  }
}

function roomGradeBg(s: GameState): [number, number] {
  const steps = resolvePath(roomById(s.r), [...(s.ch[s.r] ?? '')] as ChoiceId[]).filter((x) => x.choice)
  if (!steps.length) return [235, 236]
  const good = steps.filter((x) => x.choice!.good).length
  const bad = steps.length - good
  return bad === 0 ? [58, 94] : bad > good ? [233, 234] : [235, 236]
}

function drawRoom(cv: Canvas, s: GameState, t: number) {
  const room = roomById(s.r)
  const fg = ROOM_FG[room.id]
  const wall = ROOM_WALL[room.id]
  const decor = ROOM_DECOR[room.id]
  for (let x = 0; x < 80; x++) for (let y = 1; y < 3; y++) cv.set(x, y, decor[(((x + y * 3 + (y === 1 ? t : -t)) % decor.length) + decor.length) % decor.length], fg, wall)
  const [b1, b2] = roomGradeBg(s)
  for (let y = 3; y < 19; y++) for (let x = 0; x < 80; x++) cv.set(x, y, ' ', 236, ((x >> 1) + y) % 2 ? b1 : b2)
  for (let y = 3; y < 18; y++) {
    cv.set(0, y, '▌', fg, wall)
    cv.set(79, y, '▐', fg, wall)
  }
  cv.fill(0, 18, 80, 1, '▀', fg, wall)
  cv.text(EXIT.x0, 18, ' ▼ le hall ', 250, b2)

  const p = progressOf(s, room.id)
  const states = doorStates(p)
  const next = states.findIndex((x) => x === 'open')
  const near = objectNear(s)
  OBJ_X.forEach((ox, i) => {
    const st = states[i]
    const color = st === 'locked' ? 239 : st === 'done' ? 114 : i === next && t % 2 ? 230 : fg
    objectArt(i, t).forEach((line, j) => cv.ink(ox, 3 + j, line, color, i === next))
    const year = i === 0 ? '2006–26' : i === 4 ? '2046' : String(room.doors[i - 1].year)
    const label = st === 'done' ? `${year} ✓` : st === 'locked' ? `${year} ·` : year
    cv.text(ox + 3 - Math.floor(label.length / 2), 6, label, st === 'locked' ? 240 : st === 'done' ? 114 : fg, undefined, i === near)
    if (i === near) cv.text(ox + 1, 7, '▲ E ▲', 230, undefined, true)
  })
}

function panelFrame(cv: Canvas, color: number, title: string, fx: Fx) {
  const dx = fx.shake ? (fx.shake % 2 ? 1 : -1) : 0
  cv.box(4 + dx, 2, 72, 16, color, 234, { t: title, fg: color })
  if (fx.burst !== undefined) {
    for (let k = 0; k < 40; k++) {
      const seed = (k * 97 + fx.burst * 31) % 1000
      const onTop = k % 2
      const x = 3 + ((seed * 7) % 74)
      const y = onTop ? 1 + (seed % 2) : 18 - (seed % 2)
      cv.set(x, y, '✦✧*·'[seed % 4], [221, 230, 214, 159][k % 4], undefined, true)
    }
  }
  return 4 + dx
}

function drawPanel(cv: Canvas, s: GameState, t: number, fx: Fx, extra: Extra) {
  const ui = s.ui!
  if (ui.k === 'help') {
    const x = panelFrame(cv, 81, 'AIDE · LES COMMANDES', fx)
    const rows: [string, string][] = [
      ['← ↑ → ↓  ou  ZQSD / WASD', 'se déplacer'],
      ['E · Entrée · Espace', 'examiner un objet, traverser un portail'],
      ['A / B  (ou 1 / 2)', 'choisir comment réparer un souvenir'],
      ['← →  puis Entrée', 'prévisualiser un choix, puis le valider'],
      ['G', 'la Galerie des futurs (web + terminal)'],
      ['Échap', 'fermer un panneau'],
      ['R', 'revivre une salle terminée (fenêtre de 2046)'],
      ['Ctrl + C', 'quitter (ta progression est gardée)'],
    ]
    rows.forEach(([k, v], i) => {
      cv.text(x + 3, 4 + i * 1.5, k, 230, 234, true)
      cv.text(x + 32, 4 + i * 1.5, v, 250, 234)
    })
    return
  }
  if (ui.k === 'gal') {
    const x = panelFrame(cv, 221, 'GALERIE DES FUTURS', fx)
    cv.text(x + 3, 3, 'Chaque salle terminée expose le futur de 2046 que tu as reconstruit.', 245, 234)
    ROOMS.forEach((room, i) => {
      const p = progressOf(s, room.id)
      cv.text(x + 3, 5 + i, room.title.padEnd(22), ROOM_FG[room.id], 234, true)
      if (p.endingId) {
        const sc = score(room, p)
        cv.text(x + 26, 5 + i, '✦'.repeat(sc) + '✧'.repeat(3 - sc) + ' ' + resolveEnding(room, p).title.slice(0, 38), 221, 234)
      } else cv.text(x + 26, 5 + i, 'Cadre vide : salle à explorer', 240, 234)
    })
    cv.text(x + 3, 10, 'EXPOSÉS PAR LES VISITEURS · EN DIRECT', 230, 234, true)
    const runs = extra.runs ?? []
    if (!runs.length) cv.text(x + 3, 11, 'Personne encore : sois le premier.', 240, 234)
    runs.slice(0, 5).forEach((r, i) => {
      const room = ROOMS.find((x) => x.id === r.room_id)
      const ending = room?.endings.find((e) => e.id === r.ending_id)
      cv.text(x + 3, 11 + i, (room?.title.split(' ')[0] ?? r.room_id).padEnd(9), room ? ROOM_FG[room.id] : 250, 234)
      cv.text(x + 13, 11 + i, '✦'.repeat(r.score).padEnd(4), 221, 234)
      cv.text(x + 17, 11 + i, (ending?.title ?? r.ending_id).slice(0, 36), 250, 234)
      const via = r.source === 'terminal' ? '>_ terminal' : r.source === 'web' ? '◉ web' : r.source === 'mcp' ? '◆ IA mcp' : ''
      cv.text(x + 56, 11 + i, via, r.source === 'terminal' ? 81 : r.source === 'mcp' ? 220 : 141, 234)
    })
    return
  }

  const room = roomById(s.r)
  const fg = ROOM_FG[room.id]
  const p = progressOf(s, room.id)

  if (ui.k === 'book') {
    const x = panelFrame(cv, fg, `LE GRAND LIVRE · ${room.intro.range}`, fx)
    const scenesList = room.intro.scenes
    if (ui.n < scenesList.length) {
      const sc = scenesList[ui.n]
      if (/^\d{4}$/.test(sc.year)) bigText(sc.year, 1).forEach((l, j) => cv.ink(x + 3, 4 + j, l, fg, true))
      else cv.text(x + 3, 5, sc.year, fg, 234, true)
      cv.text(x + 25, 5, sc.title, 255, 234, true)
      cv.para(x + 3, 8, [{ t: sc.text, fg: 250 }], 66, 234, 6)
    } else {
      cv.text(x + 3, 4, 'Fin du grand livre', fg, 234, true)
      cv.para(x + 3, 6, [{ t: `« ${room.intro.hook} »`, fg: 230 }], 66, 234, 6)
      cv.para(x + 3, 12, [{ t: 'Un souvenir du futur s\'éclaire dans la salle : celui de ' + room.doors[0].year + '.', fg: 245 }], 66, 234)
    }
    const dots = Array.from({ length: scenesList.length + 1 }, (_, i) => (i === ui.n ? '●' : '○')).join(' ')
    cv.text(x + 36 - Math.floor(dots.length / 2), 16, dots, fg, 234)
    return
  }

  if (ui.k === 'mem' || ui.k === 'out') {
    const idx = ui.n
    const door = room.doors[idx]
    const prevGood = prevGoodFor(room, { ...p, choices: p.choices.slice(0, idx) }, idx)
    const variant = pickVariant(room, idx, prevGood)
    const chosen = ui.k === 'out' ? variant.choices.find((c) => c.id === p.choices[idx]) : undefined
    const preview = ui.k === 'mem' && ui.c >= 0 ? variant.choices[ui.c] : undefined
    const color = chosen ? (chosen.good ? 221 : 203) : 205
    const title = chosen ? `${door.year} · ${chosen.good ? '✦ UNE AVANCÉE' : '✗ UNE CRISE'}` : `${door.year} · SOUVENIR BROUILLÉ`
    const x = panelFrame(cv, color, title, fx)
    // The sentence: gaps are noise, a previewed choice in yellow, the chosen one in green or red.
    const parts = variant.glitch.split(/\{(\d+)\}/)
    const segs: Seg[] = parts.map((part, i) => {
      if (i % 2 === 0) return { t: part, fg: 255 }
      const n = Number(part)
      if (chosen) return { t: chosen.fills[n], fg: chosen.good ? 114 : 203, b: true }
      if (preview) return { t: preview.fills[n], fg: 222, b: true }
      return { t: noise(7, t + n * 3), fg: 205 }
    })
    const used = cv.para(x + 3, 4, segs, 66, 234, 3)
    if (!chosen) {
      cv.para(x + 3, 5 + used, [{ t: 'Ce souvenir est abîmé : des mots se sont effacés. Comment le compléter ? Réfléchis, chaque choix change la suite.', fg: 245 }], 66, 234, 2)
      variant.choices.forEach((c, i) => {
        const sel = ui.c === i
        const y = 10 + i * 3
        cv.text(x + 3, y, sel ? '▶' : ' ', 222, 234, true)
        cv.text(x + 5, y, ` ${c.id} `, 234, sel ? 222 : 244, true)
        cv.para(x + 9, y, [{ t: c.fills.join(' · '), fg: sel ? 230 : 250, b: sel }], 60, 234, 2)
      })
    } else {
      cv.text(x + 3, 5 + used, chosen.outcome.title, color, 234, true)
      const n = cv.para(x + 3, 7 + used, [{ t: chosen.outcome.text, fg: 250 }], 66, 234, 4)
      if (s.st) {
        const pct = s.st[chosen.id === 'A' ? 0 : 1]
        const filled = Math.round(pct / 100 * 30)
        cv.text(x + 3, 8 + used + n, '█'.repeat(filled), 141, 234)
        cv.text(x + 3 + filled, 8 + used + n, '·'.repeat(30 - filled), 239, 234)
        cv.text(x + 35, 8 + used + n, `${pct} % des visiteurs ont fait ce choix`, 245, 234)
      }
    }
    return
  }

  if (ui.k === 'end') {
    const sc = score(room, p)
    const ending = resolveEnding(room, p)
    const color = [203, 214, 114, 221][sc]
    const x = panelFrame(cv, color, '2046 · TON FUTUR', fx)
    cv.text(x + 3, 4, '✦'.repeat(sc) + '✧'.repeat(3 - sc), 221, 234, true)
    cv.para(x + 3, 6, [{ t: ending.title.toUpperCase(), fg: color, b: true }], 66, 234, 2)
    cv.para(x + 3, 9, [{ t: ending.text, fg: 250 }], 66, 234, 4)
    cv.text(x + 3, 15, '✔ Exposé dans la Galerie des futurs, sur le web et dans le terminal.', 114, 234)
  }
}

// ───────────────────────────────────────── Prologue

const VISIONS = [
  'La fusion nucléaire éclaire les villes.',
  'Des pas humains sur le sol de Mars.',
  'Les océans grouillent de nouveau de vie.',
  'Les maladies rares appartiennent au passé.',
]
// Same opening as the web prologue (src/game/Prologue.tsx).
const PROMPT = "Montre-moi l'Humanité dans vingt ans"
const WARP_LINE = "Le portail se met à tourner de plus en plus vite. Une lumière aveuglante t'aspire…"

/** The deserted museum rotunda, a few minutes before the Nuit de l'Info: the machine's portal spins in the centre. */
function drawRotunda(cv: Canvas, t: number) {
  // Night dome and back wall with columns.
  for (let x = 0; x < 80; x++) cv.set(x, 1, (x + t) % 6 < 3 ? '╱' : '╲', 24, 17)
  cv.fill(0, 2, 80, 9, ' ', 240, 236)
  for (const x of [4, 14, 24, 55, 65, 75]) for (let y = 2; y < 11; y++) cv.set(x, y, y === 2 ? '╦' : '║', 250, 236)
  // Marble floor.
  for (let y = 11; y < 19; y++) for (let x = 0; x < 80; x++) cv.set(x, y, ' ', 236, ((x >> 1) + y) % 2 ? 94 : 130)
  // The machine's portal: a ring that turns faster and faster.
  const ring = '◜◝◞◟'
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2 + t * 0.35
    cv.set(40 + Math.round(Math.cos(a) * 9), 6 + Math.round(Math.sin(a) * 3.4), ring[(k + t) % 4], [51, 87, 159, 225][k % 4], 236)
  }
  cv.text(38, 6, t % 2 ? '✦✧✦' : '✧✦✧', 222, 236, true)
  // Pedestal with the keyboard of the machine.
  cv.text(33, 11, '╔════════════╗', 246, 94)
  cv.text(33, 12, `║ ${t % 2 ? '◉' : '○'} ▒▒▒▒▒▒ ${t % 3 ? '◉' : '○'} ║`, 222, 94)
  cv.text(33, 13, '╚═══╤════╤═══╝', 246, 94)
}

function drawPrologue(cv: Canvas, s: GameState, t: number, fx: Fx) {
  if (fx.warp) {
    cv.fill(0, 1, 80, 18, ' ', 16, 16)
    // Hyperspace: stars rush out from the centre, faster and longer as the years roll.
    for (let k = 0; k < 90; k++) {
      const ang = (k * 2.399) % (Math.PI * 2)
      const speed = 1 + (k % 4) * 0.6 + fx.warp.f * 0.08
      for (let tail = 0; tail < 1 + Math.floor(fx.warp.f / 6); tail++) {
        const r = (((k * 7) % 26) + fx.warp.f * speed - tail * 0.8) % 26
        const y = 10 + Math.sin(ang) * r * 0.45
        if (y < 1 || y > 18) continue
        cv.set(40 + Math.cos(ang) * r * 1.6, y, tail ? '·' : r > 14 ? '•' : '∙', [51, 87, 159, 225, 219][k % 5], 16)
      }
    }
    cv.fill(24, 7, 32, 7, ' ', 16, 16)
    const big = bigText(String(fx.warp.year), 2)
    big.forEach((l, j) => cv.ink(40 - Math.floor(l.length / 2), 8 + j, l, fx.warp!.year < 2046 ? [45, 81, 117, 153, 189][fx.warp!.f % 5] : 221, true))
    const cap = fx.warp.year < 2046 ? 'souvenirs du futur' : 'ARRIVÉE EN 2046'
    cv.text(40 - Math.floor(cap.length / 2), 12, cap, fx.warp.year < 2046 ? 205 : 221, 16, true)
    dialog(cv, 'La machine', WARP_LINE, '')
    return
  }
  if (s.pp >= 2 && s.pp <= 5) {
    for (let y = 1; y < 19; y++) for (let x = 0; x < 80; x++) cv.set(x, y, (x * 7 + y * 13 + t) % 41 === 0 ? '✦' : ' ', 222, y < 10 ? 94 : 130)
    cv.box(10, 4, 60, 10, 221, 58, { t: '2046 · DES VISIONS DU FUTUR', fg: 221 })
    cv.para(13, 6, [{ t: VISIONS[s.pp - 2], fg: 230, b: true }], 54, 58)
    cv.para(13, 9, [{ t: "Malgré des évènements parfois terribles, l'Humanité a trouvé un moyen de vivre et de se développer de manière intelligente.", fg: 223 }], 54, 58)
    dialog(cv, '2046', `Vision ${s.pp - 1} sur 4`, `Entrée · ${s.pp < 5 ? 'vision suivante' : 'rester en 2046…'}      Échap · passer l'introduction`)
    return
  }
  drawRotunda(cv, t)
  if (s.pp === 0) {
    cv.box(12, 3, 56, 7, 222, 233, { t: 'JEUDI 3 DÉCEMBRE 2026 · 16H39', fg: 222 })
    cv.text(15, 5, "Quelques minutes avant la Nuit de l'Info", 255, 233, true)
    cv.text(15, 7, 'Au centre du Musée des Futurs,', 245, 233)
    cv.text(15, 8, 'une étrange machine attend une question…', 245, 233)
    dialog(cv, 'Le Musée des Futurs', "Un jeu narratif de la Nuit de l'Info 2026. Mets ton terminal en 80×24 au moins.", 'Entrée · commencer l\'histoire      Échap · passer l\'introduction')
  } else if (s.pp === 1) {
    cv.box(18, 3, 44, 7, 180, 230)
    cv.text(26, 4, '— La Machine aux Souvenirs —', 94, 230, true)
    cv.text(22, 6, 'Quel futur veux-tu voir ?', 236, 230)
    const typed = PROMPT.slice(0, fx.typed ?? PROMPT.length)
    cv.text(22, 7, typed + (t % 2 ? '▍' : ' '), 18, 230, true)
    dialog(cv, 'La machine', (fx.typed ?? 99) < PROMPT.length ? '…' : WARP_LINE, 'Entrée · traverser la lumière      Échap · passer l\'introduction')
  } else if (s.pp === 6) {
    cv.box(16, 6, 48, 5, 203, 52, { t: 'ERREUR TEMPORELLE', fg: 203 })
    cv.text(28, 8, 'Retour forcé vers 2026', 230, 52, true)
    dialog(cv, '???', 'Les visions se brouillent. Tout se met à trembler…', 'Entrée · continuer')
  } else {
    dialog(
      cv,
      'Mémo · l\'archiviste',
      "Salut ! Je suis Mémo, l'archiviste du Musée des Futurs. C'est ma machine qui t'a envoyé en 2046… oups. Tes souvenirs du futur s'effacent déjà. Viens au musée : aide-moi à les retrouver !",
      'Entrée · entrer dans le musée',
    )
  }
  if (fx.storm) {
    for (let k = 0; k < fx.storm * 900; k++) {
      const seed = (k * 7919 + t * 104729) % 1920
      cv.set(seed % 80, 1 + (Math.floor(seed / 80) % 18), NOISE[seed % NOISE.length], [203, 205, 196, 160][k % 4], k % 3 ? 52 : 16)
    }
  }
}

// ───────────────────────────────────────── Frame

function dialogFor(cv: Canvas, s: GameState) {
  if (s.ui) {
    const k = s.ui.k
    const keys =
      k === 'book'
        ? '← → pages · Entrée page suivante · Échap fermer le livre'
        : k === 'mem'
          ? 'A / B choisir · ← → prévisualiser puis Entrée · Échap plus tard'
          : k === 'out'
            ? 'Entrée · retourner dans la salle'
            : k === 'end'
              ? 'R · revivre la salle · Entrée / Échap · retour'
              : 'Échap · fermer'
    const speaker = k === 'gal' ? 'Galerie' : k === 'help' ? 'Aide' : 'Mémo · l\'archiviste'
    const text =
      k === 'mem'
        ? 'Ce souvenir s\'efface ! Choisis comment le réparer : ton choix sera compté avec ceux des visiteurs du site web.'
        : k === 'out'
          ? 'Le souvenir est restauré. La salle réagit à ton choix…'
          : k === 'end'
            ? 'Voici le monde de 2046 que tu as reconstruit.'
            : k === 'book'
              ? 'Ce livre raconte ce qui s\'est vraiment passé. Les photos sont dans le jeu web.'
              : 'Le musée garde la trace de chaque futur.'
    return dialog(cv, speaker, text, keys)
  }
  if (s.m) return dialog(cv, 'Mémo · l\'archiviste', s.m, 'Flèches/ZQSD bouger · E examiner · G galerie · H aide')
  if (s.sc === 'hall') {
    const { fx, fy } = feet(s)
    const arch = fy <= 9 ? archAt(fx) : undefined
    if (arch) {
      const room = roomById(arch.id)
      return dialog(cv, 'Mémo · l\'archiviste', [{ t: `Le portail de la salle ${room.title} : `, fg: 252 }, { t: room.tagline + '.', fg: ROOM_FG[room.id] }], '↑ ou E · traverser le portail')
    }
    const done = s.en.length
    return dialog(
      cv,
      'Mémo · l\'archiviste',
      done
        ? `Te revoilà. ${done} futur${done > 1 ? 's' : ''} sur 4 ${done > 1 ? 'sont exposés' : 'est exposé'} dans la Galerie. Approche-toi d'un portail et appuie sur ↑.`
        : "Bienvenue au Musée des Futurs. Quatre portails mènent aux salles : Santé, Planète, Espace, Société. Approche-toi d'un portail et appuie sur ↑.",
      'Flèches/ZQSD bouger · E traverser · G galerie · H aide · Ctrl+C quitter',
    )
  }
  const room = roomById(s.r)
  const p = progressOf(s, room.id)
  const states = doorStates(p)
  const near = objectNear(s)
  const keys = 'Flèches/ZQSD bouger · E examiner · ▼ sortie : le hall · G galerie · H aide'
  if (near >= 0) {
    const label = objectLabel(room.id, near)
    const what = near === 0 ? 'le grand livre, 2006 – 2026' : near === 4 ? 'le monde de 2046' : `souvenir de ${room.doors[near - 1].year}`
    if (states[near] === 'locked')
      return dialog(cv, 'Mémo · l\'archiviste', `${label} (${what}) est encore verrouillé. Chaque souvenir s'ouvre après le précédent.`, keys)
    return dialog(cv, 'Mémo · l\'archiviste', [{ t: `${label} · `, fg: ROOM_FG[room.id], b: true }, { t: what + (states[near] === 'done' ? ' (déjà vu)' : ''), fg: 252 }], 'E / Entrée · examiner · Flèches/ZQSD bouger · ▼ sortie : le hall · H aide')
  }
  const next = states.findIndex((x) => x === 'open')
  const label = next >= 0 ? objectLabel(room.id, next).toLowerCase() : ''
  const text =
    next === -1
      ? `Tu as restauré tous les souvenirs de la salle ${room.title}. Ton futur de 2046 est exposé dans la Galerie.`
      : next === 0
        ? `Bienvenue dans la salle ${room.title}. Chaque objet garde un souvenir. Commence par ${label} : il raconte ce qui s'est vraiment passé.`
        : next === 4
          ? `Les trois souvenirs sont restaurés. Approche-toi de ${label} pour découvrir le monde de 2046 que tu as construit.`
          : `Examine ${label}. Un souvenir du futur s'y cache, mais il s'efface…`
  return dialog(cv, 'Mémo · l\'archiviste', text, keys)
}

function irisMask(cv: Canvas, s: GameState, r: number) {
  const cx = s.sc === 'pro' ? 40 : s.x + 2
  const cy = s.sc === 'pro' ? 10 : s.y + 1
  for (let y = 1; y < 19; y++)
    for (let x = 0; x < 80; x++) {
      const d = Math.hypot((x - cx) / 2, y - cy)
      if (d > r) cv.set(x, y, ' ', 16, 16)
      else if (d > r - 1) cv.set(x, y, '░', 87, 16)
    }
}

export function draw(s: GameState, t: number, fx: Fx = {}, extra: Extra = {}): Canvas {
  const cv = new Canvas()
  hud(cv, s)
  if (s.sc === 'pro') {
    drawPrologue(cv, s, t, fx)
    if (fx.iris !== undefined) irisMask(cv, s, fx.iris)
    return cv
  }
  if (s.sc === 'hall') drawHall(cv, s, t)
  else drawRoom(cv, s, t)
  drawTraveller(cv, s.x, s.y, s.f, s.w, t)
  if (fx.iris !== undefined) irisMask(cv, s, fx.iris)
  if (s.ui) drawPanel(cv, s, t, fx, extra)
  dialogFor(cv, s)
  return cv
}

// ───────────────────────────────────────── Input and rules

export type Key = 'up' | 'down' | 'left' | 'right' | 'enter' | 'esc' | string

/** Raw key bytes from the launcher, sent as hex ("1b5b41" = ↑), into a list of keys. */
export function decodeKeys(hex: string): Key[] {
  const bytes = (hex.match(/[0-9a-f]{2}/gi) ?? []).map((h) => parseInt(h, 16))
  const keys: Key[] = []
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]
    if (b === 0x1b) {
      if ((bytes[i + 1] === 0x5b || bytes[i + 1] === 0x4f) && bytes[i + 2] !== undefined) {
        const k = { 0x41: 'up', 0x42: 'down', 0x43: 'right', 0x44: 'left' }[bytes[i + 2]]
        if (k) keys.push(k)
        i += 2
        while (bytes[i] !== undefined && bytes[i] < 0x40) i++ // longer sequences (F-keys…): ignored
      } else keys.push('esc')
    } else if (b === 0x0d || b === 0x0a || b === 0x20) keys.push('enter')
    else if (b === 0x7f || b === 0x08) keys.push('esc')
    else if (b >= 0x21 && b < 0x7f) keys.push(String.fromCharCode(b).toLowerCase())
  }
  return keys.slice(0, 24)
}

export interface Frame {
  text: string
  wait: number
}

const MOVES: Record<string, [number, number]> = {
  up: [0, -1],
  z: [0, -1],
  w: [0, -1],
  down: [0, 1],
  s: [0, 1],
  left: [-2, 0],
  q: [-2, 0],
  a: [-2, 0],
  right: [2, 0],
  d: [2, 0],
}

interface Step {
  /** Animation frames to play before the final picture. */
  anim: (Fx & { state?: GameState; wait?: number })[]
}

async function act(s: GameState, key: Key, store: Store): Promise<Step> {
  const anim: Step['anim'] = []
  s.m = undefined

  if (s.sc === 'pro') {
    if (key === 'esc') {
      Object.assign(s, { sc: 'hall', x: 37, y: 15, f: 1 })
      for (let r = 0; r <= 44; r += 4) anim.push({ iris: r, state: { ...s } })
      return { anim }
    }
    if (key !== 'enter' && key !== 'e') return { anim }
    if (s.pp === 0) {
      s.pp = 1
      for (let i = 0; i <= PROMPT.length; i++) anim.push({ typed: i, wait: 70 })
    } else if (s.pp === 1) {
      for (let y = 2026, f = 0; y <= 2046; y++, f++) anim.push({ warp: { year: y, f }, wait: y === 2046 ? 500 : 60 + f * 5 })
      s.pp = 2
    } else if (s.pp < 5) s.pp++
    else if (s.pp === 5) {
      for (let k = 1; k <= 8; k++) anim.push({ storm: k / 8, wait: 70 })
      s.pp = 6
    } else if (s.pp === 6) s.pp = 7
    else {
      Object.assign(s, { sc: 'hall', x: 37, y: 15, f: 1 })
      for (let r = 0; r <= 44; r += 4) anim.push({ iris: r, state: { ...s } })
    }
    return { anim }
  }

  const ui = s.ui
  if (ui) {
    if (ui.k === 'help' || ui.k === 'gal') {
      if (['esc', 'enter', 'g', 'h', 'e'].includes(key)) s.ui = undefined
      return { anim }
    }
    const room = roomById(s.r)
    const p = progressOf(s, room.id)
    if (ui.k === 'book') {
      const last = room.intro.scenes.length
      if (key === 'left') ui.n = Math.max(0, ui.n - 1)
      else if (key === 'right' || key === 'enter' || key === 'e') {
        if (ui.n < last) ui.n++
        else {
          if (!s.it.includes(room.id)) s.it.push(room.id)
          s.ui = undefined
          s.m = `Le grand livre se referme. Le souvenir de ${room.doors[0].year} s'éclaire dans la salle…`
        }
      } else if (key === 'esc') s.ui = undefined
      return { anim }
    }
    if (ui.k === 'mem') {
      const pick = key === 'a' || key === '1' ? 0 : key === 'b' || key === '2' ? 1 : key === 'enter' && ui.c >= 0 ? ui.c : -1
      if (['left', 'right', 'up', 'down', 'tab'].includes(key)) ui.c = ui.c === 0 ? 1 : 0
      else if (key === 'esc') s.ui = undefined
      else if (pick >= 0) {
        const idx = ui.n
        const prevGood = prevGoodFor(room, p, idx)
        const variant = pickVariant(room, idx, prevGood)
        const choice = variant.choices[pick]
        // Same writes as the web game: one choice event per memory, then the share of visitors.
        await store.saveChoice(room.id, room.doors[idx].year, prevGood, choice.id)
        const stats = await store.choiceStats(room.id, room.doors[idx].year, prevGood)
        s.st = stats ? [stats.A, stats.B] : null
        s.ch[room.id] = (s.ch[room.id] ?? '') + choice.id
        s.ui = { k: 'out', n: idx, c: -1 }
        for (let k = 0; k < 6; k++) anim.push(choice.good ? { burst: k, wait: 90 } : { shake: k, wait: 70 })
      }
      return { anim }
    }
    if (ui.k === 'out') {
      if (key === 'enter' || key === 'esc' || key === 'e') {
        s.ui = undefined
        s.st = undefined
      }
      return { anim }
    }
    if (ui.k === 'end') {
      if (key === 'r') {
        s.ch[room.id] = ''
        s.en = s.en.filter((x) => x !== room.id)
        s.ui = undefined
        s.m = 'Les souvenirs se brouillent de nouveau. À toi de vivre un autre futur.'
        for (let k = 1; k <= 5; k++) anim.push({ storm: k / 8, wait: 60 })
      } else if (key === 'enter' || key === 'esc' || key === 'e') s.ui = undefined
      return { anim }
    }
    return { anim }
  }

  if (key === 'h' || key === '?') {
    s.ui = { k: 'help', n: 0, c: -1 }
    return { anim }
  }
  if (key === 'g') {
    s.ui = { k: 'gal', n: 0, c: -1 }
    return { anim }
  }

  const move = MOVES[key]
  if (move) {
    const [dx, dy] = move
    if (dx) s.f = dx > 0 ? 1 : -1
    const { fx, fy } = feet(s)
    // Through a portal (hall) or out by the door (room).
    if (s.sc === 'hall' && dy < 0 && fy === 8 && archAt(fx)) return enterRoom(s, archAt(fx)!.id)
    if (s.sc === 'room' && dy > 0 && fy === 17 && fx >= EXIT.x0 && fx <= EXIT.x1) return leaveRoom(s)
    if (s.sc === 'room' && dy < 0 && objectNear(s) >= 0 && fy === 9) return openObjectAsync(s, objectNear(s), store)
    if (!blocked(s, s.x + dx, s.y + dy)) {
      s.x += dx
      s.y += dy
      s.w = (s.w + 1) % 2
    }
    return { anim }
  }

  if (key === 'enter' || key === 'e') {
    const { fx, fy } = feet(s)
    if (s.sc === 'hall') {
      const arch = fy <= 9 ? archAt(fx) : undefined
      if (arch) return enterRoom(s, arch.id)
      s.m = "Approche-toi d'un portail (en haut) pour le traverser."
      return { anim }
    }
    const near = objectNear(s)
    if (near >= 0) return openObjectAsync(s, near, store)
    s.m = 'Approche-toi d\'un objet, au fond de la salle, puis appuie sur E.'
  }
  return { anim }
}

function enterRoom(s: GameState, id: string): Step {
  const anim: Step['anim'] = []
  for (let r = 40; r >= 0; r -= 5) anim.push({ iris: r, state: { ...s } })
  Object.assign(s, { sc: 'room', r: id, x: 37, y: 14, f: 1 })
  for (let r = 0; r <= 44; r += 4) anim.push({ iris: r, state: { ...s } })
  return { anim }
}

function leaveRoom(s: GameState): Step {
  const anim: Step['anim'] = []
  for (let r = 40; r >= 0; r -= 5) anim.push({ iris: r, state: { ...s } })
  const arch = HALL_ARCHES.find((a) => a.id === s.r)!
  Object.assign(s, { sc: 'hall', x: arch.x + 3, y: 6, f: 1 })
  for (let r = 0; r <= 44; r += 4) anim.push({ iris: r, state: { ...s } })
  return { anim }
}

async function openObjectAsync(s: GameState, i: number, store: Store): Promise<Step> {
  const room = roomById(s.r)
  const p = progressOf(s, room.id)
  const st = doorStates(p)[i]
  if (st === 'locked') {
    s.m = `${objectLabel(room.id, i)} est verrouillé : ${i === 4 ? 'répare d\'abord les trois souvenirs.' : 'chaque souvenir s\'ouvre après le précédent.'}`
    return { anim: [] }
  }
  if (i === 0) s.ui = { k: 'book', n: 0, c: -1 }
  else if (i < 4) {
    const idx = i - 1
    if (p.choices.length > idx) {
      s.st = null
      s.ui = { k: 'out', n: idx, c: -1 }
    } else s.ui = { k: 'mem', n: idx, c: -1 }
  } else {
    if (!s.en.includes(room.id)) {
      const prog = { introDone: true, choices: p.choices }
      await store.saveRun(room.id, p.choices, score(room, prog), resolveEnding(room, prog).id)
      s.en.push(room.id)
    }
    s.ui = { k: 'end', n: 0, c: -1 }
    const anim: Step['anim'] = []
    for (let k = 0; k < 6; k++) anim.push({ burst: k, wait: 90 })
    return { anim }
  }
  return { anim: [] }
}

/** Plays a batch of keys; returns the frames to stream and the new state. */
export async function play(state: GameState | null, keys: Key[], store: Store): Promise<{ state: GameState; frames: Frame[] }> {
  const s = state ?? fresh()
  const frames: Frame[] = []
  const t0 = Math.floor(Date.now() / 300)
  let anim: Step['anim'] = []
  for (const k of keys) {
    const step = await act(s, k, store)
    if (step.anim.length) {
      anim = step.anim
      break // a transition ends the batch, the next keys would be lost in the animation anyway
    }
  }
  const runs = s.ui?.k === 'gal' ? await store.recentRuns(5) : undefined
  anim.forEach((a, i) => {
    const { state: snap, wait, ...fx } = a
    frames.push({ text: draw(snap ?? s, t0 + i, fx, { runs }).render(), wait: wait ?? 45 })
  })
  frames.push({ text: draw(s, t0 + anim.length, {}, { runs }).render(), wait: 0 })
  return { state: s, frames }
}

/** A still picture of the hall, for a plain `curl /jeu` without the launcher. */
export function preview(): string {
  const s = { ...fresh(), sc: 'hall' as const, x: 37, y: 15 }
  return draw(s, 3).renderStatic()
}

// ───────────────────────────────────────── Launcher

/** The tiny POSIX launcher: raw keys from the terminal, one request per key, the server draws everything. */
export function launcher(origin: string): string {
  return `#!/bin/sh
# Le Musée des Futurs, version terminal jouable (Nuit de l'Info 2026).
# Lancement : curl -sL ${origin}/jouer | sh      (macOS, Linux, WSL, Git Bash)
# Ce script lit tes touches et les envoie au serveur, qui dessine le jeu. Ctrl+C pour quitter.
H='${origin}'
TTY=/dev/tty
if ! [ -r "$TTY" ]; then echo "Lance-moi dans un vrai terminal : curl -sL $H/jouer | sh"; exit 1; fi
J="\${TMPDIR:-/tmp}/musee-des-futurs-$(id -u).cookies"
OLD=$(stty -g <"$TTY")
bye() { stty "$OLD" <"$TTY"; printf '\\033[0m\\033[?25h\\033[?1049l'; echo "À bientôt au Musée des Futurs ! Ta progression est gardée : relance la même commande."; exit 0; }
trap bye INT TERM HUP
set -- $(stty size <"$TTY")
if [ "\${1:-24}" -lt 24 ] || [ "\${2:-80}" -lt 80 ]; then
  printf 'Agrandis ton terminal à 80 colonnes × 24 lignes au moins (actuel : %s × %s), puis appuie sur Entrée. ' "\${2:-?}" "\${1:-?}"
  read _ <"$TTY"
fi
stty -echo -icanon -icrnl min 0 time 3 <"$TTY"
printf '\\033[?1049h\\033[?25l\\033[2J'
k=''
while :; do
  curl -sN --max-time 20 -b "$J" -c "$J" -d "h=$k" "$H/jeu" || { printf '\\033[H\\033[2JConnexion perdue, nouvel essai…'; sleep 1; }
  k=$(dd bs=16 count=1 2>/dev/null <"$TTY" | od -An -tx1 | tr -d ' \\n')
done
`
}
