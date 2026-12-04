// Every terminal screen of the museum. Each returns the lines to print (80 columns max).
import type { Choice, ChoiceId, Room } from '../src/engine/types.js'
import { fillTemplate, pickVariant, resolveEnding, resolvePath, score } from '../src/engine/resolve.js'
import { bar, bold, box, C, center, COLS, gradient, indent, italic, padEnd, padStart, ROOM_COLOR, rule, table, truncate, width, wrap } from './ansi.js'
import { EVENTS, ROOMS, type MuseumEvent, type Run, type Store } from './data.js'
import { bigText } from './font.js'

export interface Ctx {
  origin: string
  store: Store
}

const TITLE_STOPS = [51, 45, 39, 75, 111, 147, 183, 219, 218, 217, 216, 215, 221]

export const curl = (ctx: Ctx, path: string, data?: string) =>
  C.dark('$ ') + C.cyan('curl ') + (data ? C.amber(`-d ${data} `) : '') + C.sky(ctx.origin + path)

/** `label : command` on one line when it fits in 80 columns, otherwise the command goes on the next line. */
export function labeled(label: string, command: string, pad = 0): string[] {
  const one = '  ' + padEnd(label + C.grey(' : '), pad) + command
  return width(one) <= COLS ? [one] : ['  ' + label + C.grey(' :'), '    ' + command]
}

const roomColor = (room: Room) => ROOM_COLOR[room.id] ?? C.gold

const STATUS: Record<MuseumEvent['status'], { label: string; color: (s: string) => string }> = {
  fait: { label: 'FAIT', color: C.green },
  recherche: { label: 'RECHERCHE', color: C.cyan },
  prevision: { label: 'PRÉVISION', color: C.gold },
  fiction: { label: 'FICTION', color: C.pink },
}

export const CATEGORY: Record<string, string> = {
  sante: 'Santé',
  planete: 'Planète',
  espace: 'Espace',
  societe: 'Société',
  ia: 'IA',
  numerique: 'Numérique',
  robotique: 'Robotique',
}

/** "Âge d'or : la Terre réparée" → "La Terre réparée" (the stars already say the level). */
const endingName = (title: string) => {
  const s = title.includes(':') ? title.split(':')[1].trim() : title.replace('…', '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const SCORE_COLOR = [C.red, C.amber, C.green, C.gold]
const stars = (s: number, max = 3) => C.gold('✦'.repeat(s)) + C.dark('✧'.repeat(max - s))

function since(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "à l'instant"
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  return `il y a ${Math.floor(s / 86400)} j`
}

/** The museum banner: big gradient title over a thin frieze. */
function banner(): string[] {
  const big = bigText('MUSÉE DES FUTURS').map((l) => center(gradient(l, TITLE_STOPS)))
  return ['', ...big, '', center(C.grey("Nuit de l'Info 2026 · « Créez votre musée des réussites de l'Humanité »")), '']
}

/** 2006 ━━━ 2026 ┅┅ 2030 ┅ 2035 ┅ 2040 ┅┅ 2046: the shape of every room. */
function frieze(): string[] {
  const line =
    C.green('2006 ') + C.green('━'.repeat(16)) + C.green(' 2026 ') + C.pink('┅┅┅ 2030 ┅┅┅ 2035 ┅┅┅ 2040 ┅┅┅') + C.gold(' 2046')
  const legend =
    padEnd(C.dark('     réussites réelles'), 28) + padEnd(C.dark('souvenirs du futur brouillés'), 34) + C.dark('ton futur')
  return [center(line), center(legend)]
}

function footer(ctx: Ctx, extra: string[] = []): string[] {
  return ['', rule('', C.dark), ...extra, ...labeled(C.dark('Accueil'), curl(ctx, '/') + C.dark('   aide : ') + C.sky('/aide')), '']
}

const LIVE_NOTE = (ctx: Ctx) =>
  ctx.store.live ? C.green('● en direct') : C.amber('● mémoire locale')

// ───────────────────────────────────────── Accueil

export async function home(ctx: Ctx): Promise<string[]> {
  const runs = await ctx.store.recentRuns(1)
  const all = await ctx.store.allRuns()
  const last = runs[0]
  const lastRoom = last && ROOMS.find((r) => r.id === last.room_id)
  const cmds: [string, string][] = [
    ['▶ JOUER : le jeu complet au clavier (flèches, E)', '/jouer| sh'],
    ['Les 4 salles du musée', '/salles'],
    ['Entrer dans une salle', '/salle/espace'],
    ['Réparer un souvenir', '/salle/espace|choix=A'],
    ['La frise 2006 → 2046', '/archives'],
    ['Une année, un thème', '/archives/2019'],
    ['La galerie des visiteurs', '/galerie'],
    ['La machine temporelle', '/machine'],
  ]
  const lines = cmds.flatMap(([label, p]) => {
    const [path, data] = p.split('|')
    if (data === ' sh') return [bold(C.gold(label)), '  ' + C.dark('$ ') + C.cyan('curl -sL ') + C.sky(ctx.origin + path) + C.cyan(' | sh')]
    return [C.white(label), '  ' + curl(ctx, path, data)]
  })
  return [
    ...banner(),
    '  ' + bold(C.white('Le Musée des Futurs')) + C.grey(' expose vingt ans de réussites humaines (2006 – 2026).'),
    '  ' + C.grey('Mais ses souvenirs du futur (2030, 2035, 2040) sont brouillés : des mots ont'),
    '  ' + C.grey('disparu. Répare-les dans quatre salles : tes choix décident du musée de 2046.'),
    '',
    ...frieze(),
    '',
    ...box(lines, { title: C.gold('COMMANDES'), color: C.dark }),
    '  ' + LIVE_NOTE(ctx) + C.grey(` · ${all.length} futurs exposés`) +
      (last && lastRoom ? C.grey(` · dernier : ${lastRoom.title.split(' ')[0]}, ${since(last.created_at)}`) : ''),
    '  ' + C.dark('Salles : sante · planete · espace · societe   Choix : A ou B   Aide : /aide'),
    '',
  ]
}

// ───────────────────────────────────────── Salles

function endingSpread(room: Room, runs: { room_id: string; score: number }[], w: number): { line: string; total: number } {
  const mine = runs.filter((r) => r.room_id === room.id)
  const total = mine.length
  if (!total) return { line: C.dark('·'.repeat(w)), total }
  let line = ''
  let used = 0
  for (let s = 3; s >= 0; s--) {
    const n = mine.filter((r) => r.score === s).length
    const cols = s === 0 ? w - used : Math.round((n / total) * w)
    line += SCORE_COLOR[s]('█'.repeat(Math.max(0, cols)))
    used += cols
  }
  return { line, total }
}

export async function rooms(ctx: Ctx): Promise<string[]> {
  const runs = await ctx.store.allRuns()
  const out: string[] = [
    '',
    center(bold(C.gold('LES QUATRE SALLES'))),
    center(C.grey('Chaque salle : 5 réussites réelles, 3 souvenirs brouillés, 1 futur en 2046.')),
    '',
  ]
  for (const room of ROOMS) {
    const color = roomColor(room)
    const { line, total } = endingSpread(room, runs, 40)
    const gold = runs.filter((r) => r.room_id === room.id && r.score === 3).length
    out.push(
      ...box(
        [
          C.grey(room.intro.scenes.map((s) => s.title).join(' · ')),
          '',
          padEnd(C.white('Futurs exposés'), 16) + line + '  ' + bold(String(total)),
          padEnd(C.white("Âge d'or"), 16) + (total ? C.gold(`${Math.round((gold / total) * 100)} %`) + C.grey(' des visiteurs y arrivent') : C.dark('à toi d\'être le premier')),
          curl(ctx, `/salle/${room.id}`),
        ],
        { title: color(bold(room.title.toUpperCase())) + C.grey(' · ' + room.tagline), color },
      ),
    )
  }
  out.push(
    '  ' + C.gold('█') + C.grey(" Âge d'or ✦✦✦  ") + C.green('█') + C.grey(' Réussite fragile ✦✦  ') + C.amber('█') + C.grey(' Résilience ✦  ') + C.red('█') + C.grey(' Souvenirs effacés'),
  )
  return [...out, ...footer(ctx)]
}

// ───────────────────────────────────────── Une salle

const GAP = () => C.pink('▓▒░') + C.dark('?') + C.pink('░▒▓')

function glitched(template: string): string {
  return template.replace(/\{(\d+)\}/g, () => GAP())
}

function restored(template: string, choice: Choice): string {
  const paint = choice.good ? C.green : C.red
  return fillTemplate(template, choice.fills.map((f) => paint(bold(f))))
}

function roomHeader(room: Room): string[] {
  const color = roomColor(room)
  const title = ` SALLE ${room.title.toUpperCase()} `
  const side = Math.max(2, Math.floor((COLS - width(title)) / 2))
  return ['', color('▄'.repeat(side)) + bold(color(title)) + color('▄'.repeat(COLS - side - width(title))), center(C.grey(room.tagline)), '']
}

/** The light of the room: one sun per repaired memory, a cloud per broken one, a dot per memory still ahead. */
function roomLight(choices: (Choice | undefined)[]): string {
  return choices.map((c) => (c === undefined ? C.dark('·') : c.good ? C.gold('✹') : C.red('✗'))).join(' ')
}

function bookOfHistory(room: Room): string[] {
  const color = roomColor(room)
  const out = [rule(color(bold('LE GRAND LIVRE')) + C.grey(` · ${room.intro.range} · ce qui s'est vraiment passé`), C.dark), '']
  for (const s of room.intro.scenes) {
    out.push('  ' + color(bold(s.year)) + '  ' + bold(C.white(s.title)))
    out.push(...indent(wrap(C.grey(s.text), 70), 8))
  }
  out.push('', ...indent(wrap(italic(C.white(`« ${room.intro.hook} »`)), 74), 3), '')
  return out
}

async function memory(ctx: Ctx, room: Room, done: ChoiceId[], prevGood: boolean | null): Promise<string[]> {
  const idx = done.length
  const door = room.doors[idx]
  const variant = pickVariant(room, idx, prevGood)
  const stats = await ctx.store.choiceStats(room.id, door.year, prevGood)
  const here = `/salle/${room.id}${done.length ? '/' + done.join('') : ''}`
  const out = [rule(C.pink(bold(`${door.year} · SOUVENIR BROUILLÉ`)) + C.grey(` · souvenir ${idx + 1} sur 3`), C.dark), '']
  out.push(...box(wrap(C.white(glitched(variant.glitch)), 74), { color: C.pink }))
  out.push('  ' + C.grey('Des mots se sont effacés. Comment compléter ce souvenir ?'), '')
  for (const c of variant.choices) {
    out.push('  ' + bold(C.amber(c.id)) + '  ' + C.white(c.fills.join(C.dark(' · '))))
    out.push(
      '     ' + (stats ? bar(stats[c.id], 100, 30, C.violet) + C.grey(` ${padStart(String(stats[c.id]), 3)} % des visiteurs`) : C.dark('pas encore de statistiques pour ce souvenir')),
    )
  }
  out.push(
    '',
    '  ' + C.white('Réparer le souvenir') + C.grey(' (ton choix compte aussi sur le site web) :'),
    '    ' + curl(ctx, here, 'choix=A'),
    '  ' + C.white('Seulement regarder') + C.grey(' où mène un choix, sans voter :'),
    '    ' + curl(ctx, `${here}${done.length ? '' : '/'}B`),
  )
  return out
}

export interface RoomVisit {
  room: Room
  choices: ChoiceId[]
  /** Set when this screen answers a POST: what was recorded. */
  recorded?: 'choice' | 'run'
}

export async function roomScreen(ctx: Ctx, v: RoomVisit): Promise<string[]> {
  const { room, choices } = v
  const progress = { introDone: true, choices }
  const steps = resolvePath(room, choices)
  const out = roomHeader(room)
  if (v.recorded) {
    out.push(
      '  ' + C.green('✔ ') + C.white(v.recorded === 'run' ? 'Ton futur est exposé dans la Galerie des futurs, sur le web et ici.' : 'Choix enregistré, avec ceux des visiteurs du site web.'),
      '    ' + LIVE_NOTE(ctx),
      '',
    )
  }
  if (!choices.length) {
    out.push(...bookOfHistory(room), ...(await memory(ctx, room, [], null)))
    return [...out, ...footer(ctx)]
  }

  out.push(rule(C.white(bold('TON PARCOURS')) + C.grey(' · lumière de la salle ') + roomLight([0, 1, 2].map((i) => steps[i]?.choice)), C.dark), '')
  for (let i = 0; i < choices.length; i++) {
    const { variant, choice } = steps[i]
    if (!choice) break
    const door = room.doors[i]
    const last = i === choices.length - 1
    const mark = choice.good ? C.gold('✦') : C.red('✗')
    const tag = choice.good ? C.gold('Une avancée') : C.red('Une crise')
    out.push('  ' + bold(C.white(String(door.year))) + ' ' + mark + ' ' + bold(choice.good ? C.gold(choice.outcome.title) : C.red(choice.outcome.title)) + C.grey(' · ') + tag)
    out.push(...indent(wrap(restored(variant.glitch, choice), 72), 7))
    if (last) {
      const prevGood = i === 0 ? null : (steps[i - 1].choice?.good ?? null)
      const stats = await ctx.store.choiceStats(room.id, door.year, prevGood)
      const body = wrap(C.white(choice.outcome.text), 72)
      if (stats) body.push('', bar(stats[choice.id], 100, 30, C.violet) + C.grey(` ${stats[choice.id]} % des visiteurs ont choisi ce futur`))
      out.push(...indent(box(body, { color: choice.good ? C.gold : C.red, w: COLS - 4 }), 4))
    }
    out.push('')
  }

  if (choices.length < room.doors.length) {
    out.push(...(await memory(ctx, room, choices, steps[choices.length - 1].choice!.good)))
    return [...out, ...footer(ctx)]
  }

  // 2046: the ending, and where the other visitors ended up.
  const s = score(room, progress)
  const ending = resolveEnding(room, progress)
  const color = SCORE_COLOR[s]
  const runs = (await ctx.store.allRuns()).filter((r) => r.room_id === room.id)
  out.push(rule(C.gold(bold('2046 · TON FUTUR')) + ' ' + stars(s), C.dark), '')
  out.push(
    ...box(['', center(bold(color(ending.title.toUpperCase())), COLS - 4), '', ...wrap(C.white(ending.text), 74), ''], {
      color,
      title: stars(s),
    }),
  )
  out.push('', '  ' + C.white('Où sont arrivés les visiteurs de cette salle') + C.grey(` (${runs.length} futurs exposés)`), '')
  const max = Math.max(1, ...[0, 1, 2, 3].map((k) => runs.filter((r) => r.score === k).length))
  for (const e of [...room.endings].sort((a, b) => b.score - a.score)) {
    const n = runs.filter((r) => r.score === e.score).length
    const label = padEnd(truncate(e.title.split(':')[0].replace('…', '').trim(), 18), 18)
    out.push('  ' + stars(e.score) + ' ' + (e.id === ending.id ? bold(SCORE_COLOR[e.score](label)) : C.grey(label)) + ' ' + bar(n, max, 30, SCORE_COLOR[e.score]) + C.grey(padStart(String(n), 5)) + (e.id === ending.id ? C.white('  ◀ toi') : ''))
  }
  out.push('')
  if (v.recorded !== 'run') {
    out.push(
      '  ' + C.white('Exposer ce futur dans la galerie') + C.grey(' : fais le dernier choix avec -d'),
      '    ' + curl(ctx, `/salle/${room.id}/${choices.slice(0, 2).join('')}`, `choix=${choices[2]}`),
    )
  } else out.push(...labeled(C.white('Le voir exposé'), curl(ctx, '/galerie')))
  out.push(...labeled(C.white(s === 0 ? 'Retenter ta chance' : 'Vivre un autre futur'), curl(ctx, `/salle/${room.id}`)))
  return [...out, ...footer(ctx)]
}

// ───────────────────────────────────────── Archives

function badge(e: MuseumEvent) {
  const s = STATUS[e.status]
  return s.color(padEnd(s.label, 9))
}

export function archives(ctx: Ctx, filter?: { category?: string; year?: number }): string[] {
  const list = EVENTS.filter((e) => (!filter?.category || e.category === filter.category) && (!filter?.year || e.year === filter.year))
  const title = filter?.category ? `ARCHIVES · ${CATEGORY[filter.category].toUpperCase()}` : 'LA FRISE DU MUSÉE · 2006 → 2046'
  const out = ['', center(bold(C.gold(title))), center(C.grey(`${list.length} évènements · du réel vérifié à la fiction assumée`)), '']
  out.push(
    '  ' + Object.values(STATUS).map((s) => s.color('■ ') + C.grey(s.label.toLowerCase())).join('   '),
    '',
  )
  const rows: string[][] = []
  let crossed = false
  for (const e of list) {
    if (!crossed && e.year > 2026) {
      crossed = true
      if (rows.length) rows.push([C.amber('2026'), C.amber('AUJOURD\'HUI'), '', C.amber('↓ au-delà : recherche, prévisions, fiction')])
    }
    rows.push([C.white(String(e.year)), badge(e), C.grey(CATEGORY[e.category] ?? e.category), (e.featured ? C.gold('★ ') : '') + C.white(e.title)])
  }
  out.push(...table(['Année', 'Statut', 'Thème', 'Évènement'], rows, { flex: 3 }))
  out.push(
    '',
    ...labeled(C.white('Lire un évènement'), curl(ctx, `/archives/${list[0] ? shortId(list[0]) : '2019'}`), 20),
    ...labeled(C.white('Une année'), curl(ctx, '/archives/2035'), 20),
    ...labeled(C.white('Un thème'), curl(ctx, '/archives/espace'), 20),
    '  ' + C.dark('Thèmes : ' + Object.keys(CATEGORY).join(' · ')),
  )
  return [...out, ...footer(ctx)]
}

/** The shortest prefix of the id (in whole words) that names only this event: /archives/2017-ondes. */
export function shortId(e: MuseumEvent): string {
  const words = e.id.split('-')
  for (let n = 2; n < words.length; n++) {
    const prefix = words.slice(0, n).join('-')
    if (EVENTS.filter((x) => x.id.startsWith(prefix)).length === 1) return prefix
  }
  return e.id
}

export function eventScreen(ctx: Ctx, e: MuseumEvent): string[] {
  const i = EVENTS.indexOf(e)
  const st = STATUS[e.status]
  const out = [
    '',
    '  ' + bold(C.gold(String(e.year))) + '  ' + badge(e) + C.grey(' · ' + (CATEGORY[e.category] ?? e.category)) + (e.featured ? C.gold('  ★ pièce maîtresse') : ''),
    '',
    ...indent(wrap(bold(C.white(e.title.toUpperCase())), 76)),
    ...indent(wrap(italic(C.grey(e.headline)), 76)),
    '',
  ]
  for (const ch of e.chapters) {
    if (ch.kind === 'stat') {
      out.push(
        ...box([bold(st.color(ch.value ?? '')) + '  ' + C.white(ch.label ?? ''), ...wrap(C.grey(ch.text), 74)], { color: st.color }),
      )
    } else {
      const label = ch.kind === 'impact' ? C.amber('▸ IMPACT · ') : C.cyan('▸ ')
      out.push('  ' + label + bold(C.white(ch.title ?? '')))
      out.push(...indent(wrap(C.grey(ch.text), 74), 4))
    }
    out.push('')
  }
  if (e.hiddenFact) out.push(...box(wrap(C.white(e.hiddenFact), 74), { title: C.gold('LE SAVIEZ-VOUS ?'), color: C.gold }))
  const prev = EVENTS[i - 1]
  const next = EVENTS[i + 1]
  out.push('')
  if (prev) out.push('  ' + C.grey('◀ précédent · ') + C.white(truncate(`${prev.year} · ${prev.title}`, 60)), '    ' + curl(ctx, `/archives/${shortId(prev)}`))
  if (next) out.push('  ' + C.grey('▶ suivant · ') + C.white(truncate(`${next.year} · ${next.title}`, 62)), '    ' + curl(ctx, `/archives/${shortId(next)}`))
  return [...out, ...footer(ctx, labeled(C.dark('Toute la frise'), curl(ctx, '/archives')))]
}

// ───────────────────────────────────────── Galerie

export async function gallery(ctx: Ctx): Promise<string[]> {
  const [recent, all] = await Promise.all([ctx.store.recentRuns(12), ctx.store.allRuns()])
  const out = [
    '',
    center(bold(C.gold('GALERIE DES FUTURS'))),
    center(C.grey('Les futurs de 2046 exposés par les visiteurs : web, terminal et IA (MCP).')),
    center(LIVE_NOTE(ctx) + C.grey(` · ${all.length} futurs exposés`)),
    '',
  ]
  if (!recent.length) {
    out.push(...box([C.grey('Aucun futur exposé pour l\'instant. Sois le premier :'), curl(ctx, '/salle/espace', 'choix=A')], { color: C.gold }))
    return [...out, ...footer(ctx)]
  }
  const rows = recent.map((r: Run) => {
    const room = ROOMS.find((x) => x.id === r.room_id)
    const ending = room?.endings.find((e) => e.id === r.ending_id)
    const via = r.source === 'terminal' ? C.cyan('>_ terminal') : r.source === 'web' ? C.violet('◉ web') : r.source === 'mcp' ? C.gold('◆ IA mcp') : C.dark('?')
    return [
      C.grey(since(r.created_at)),
      room ? roomColor(room)(room.title.split(' ')[0]) : r.room_id,
      stars(r.score),
      (SCORE_COLOR[r.score] ?? C.white)(ending ? endingName(ending.title) : r.ending_id),
      via,
    ]
  })
  out.push(...table(['Quand', 'Salle', 'Score', 'Futur de 2046', 'Via'], rows, { flex: 3 }))
  out.push('', '  ' + C.white('Où mènent les choix, salle par salle'), '')
  for (const room of ROOMS) {
    const { line, total } = endingSpread(room, all, 46)
    out.push('  ' + padEnd(roomColor(room)(room.title.split(' ')[0]), 9) + ' ' + line + C.grey(padStart(String(total), 6)))
  }
  out.push(
    '',
    '  ' + C.gold('█') + C.grey(" Âge d'or  ") + C.green('█') + C.grey(' Réussite fragile  ') + C.amber('█') + C.grey(' Résilience  ') + C.red('█') + C.grey(' Souvenirs effacés'),
    '',
    ...labeled(C.white('Exposer le tien'), curl(ctx, '/salle/planete', 'choix=A')),
  )
  return [...out, ...footer(ctx)]
}

// ───────────────────────────────────────── Aide, erreurs

export function help(ctx: Ctx): string[] {
  const rows: [string, string][] = [
    ['/', 'Accueil'],
    ['/salles', 'Les quatre salles et leurs statistiques'],
    ['/salle/<salle>', 'Le grand livre (2006 – 2026) et le 1er souvenir'],
    ['/salle/<salle>/<choix>', 'Ton parcours, ex. /salle/espace/AB'],
    ['-d choix=A /salle/<salle>/…', 'Réparer un souvenir (enregistré)'],
    ['/archives', 'La frise 2006 → 2046'],
    ['/archives/<année|thème|id>', 'ex. /archives/2035, /archives/ia'],
    ['/galerie', 'Les futurs exposés (web + terminal)'],
    ['/machine', 'Animation : voyage vers 2046 (≈ 7 s)'],
    ['/jouer | sh', 'Le jeu complet, jouable au clavier'],
    ['/jeu', 'Aperçu du jeu et mode d\'emploi'],
    ['/aide', 'Cette page'],
  ]
  return [
    '',
    center(bold(C.gold('AIDE'))),
    '',
    ...table(['Chemin', 'Écran'], rows.map(([a, b]) => [C.sky(a), C.grey(b)]), { flex: 1 }),
    '',
    '  ' + C.white('Salles') + C.grey(' : ') + ROOMS.map((r) => roomColor(r)(r.id)).join(C.grey(' · ')),
    '  ' + C.white('Sans couleurs') + C.grey(' : ajoute ') + C.sky('?couleur=non') + C.grey(' à n\'importe quelle adresse.'),
    '  ' + C.white('Page longue') + C.grey(' : ') + C.cyan('curl -s … | less -R'),
    '  ' + C.white('Windows') + C.grey(' : tape ') + C.cyan('curl.exe') + C.grey(' au lieu de curl.'),
    '  ' + C.white('Le même musée dans un navigateur') + C.grey(' : ') + C.sky(ctx.origin),
    ...footer(ctx),
  ]
}

export function notFound(ctx: Ctx, path: string, why = 'Cette salle n\'existe pas (encore).'): string[] {
  return [
    '',
    center(C.pink('▓▒░ 404 ░▒▓')),
    center(bold(C.white(why))),
    center(C.grey(truncate(path, 70))),
    '',
    ...help(ctx).slice(3),
  ]
}

export { ROOMS }
