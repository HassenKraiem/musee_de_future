// /machine: the time machine of the prologue, as a streamed terminal animation (about 7 seconds).
import { pickVariant } from '../src/engine/resolve.js'
import { bar, bold, C, center, gradient, wrap } from './ansi.js'
import { ROOMS } from './data.js'
import { bigText } from './font.js'
import type { Ctx } from './screens.js'
import { curl } from './screens.js'

const ESC = '\x1b['
const up = (n: number) => `${ESC}${n}A`
const clearLine = `${ESC}2K`
const NOISE = '▓▒░█▚▞▟▙#%&@$'

const YEAR_STOPS = [45, 81, 117, 153, 189, 225, 219, 213, 207, 201]

export interface Frame {
  text: string
  wait: number
}

/** Redraws a block of `n` lines in place. */
const redraw = (lines: string[], n: number, first: boolean) =>
  (first ? '' : up(n)) + lines.map((l) => `\r${clearLine}${l}`).join('\n') + '\n'

export function machineFrames(ctx: Ctx, color: boolean): Frame[] {
  const frames: Frame[] = []
  const push = (text: string, wait: number) => frames.push({ text, wait })

  push((color ? `${ESC}?25l` : '') + '\n' + center(bold(C.gold('LA MACHINE À REMONTER LE TEMPS'))) + '\n' + center(C.grey('« Montre-moi l\'Humanité dans vingt ans »')) + '\n\n', 500)

  // 1. Typing into the machine.
  const typed = 'curl https://futur'
  for (let i = 1; i <= typed.length; i += 2) push(`\r${clearLine}  ${C.dark('> ')}${C.cyan(typed.slice(0, i))}${C.white('▌')}`, 35)
  push(`\r${clearLine}  ${C.dark('> ')}${C.cyan(typed)}  ${C.green('✔')}\n\n`, 250)

  // 2. Charging the portal.
  for (let p = 0; p <= 100; p += 10) {
    push(`\r${clearLine}  ${C.white('Portail')}  ${bar(p, 100, 50, p < 100 ? C.violet : C.cyan)} ${C.grey(String(p).padStart(3) + ' %')}`, 60)
  }
  push('\n\n', 150)

  // 3. The years roll by, 2026 → 2046, in big digits.
  let first = true
  for (let y = 2026; y <= 2046; y++) {
    const big = bigText(String(y), 2).map((l) => center(color ? gradient(l, YEAR_STOPS) : l))
    const caption = center(y < 2030 ? C.green('réussites réelles') : y < 2046 ? C.pink('souvenirs brouillés') : C.gold(bold('ARRIVÉE')))
    push(redraw([...big, caption], 4, first), y === 2046 ? 400 : 80 + (y - 2026) * 6)
    first = false
  }
  push('\n', 100)

  // 4. A corrupted memory flickers, then holds still.
  const room = ROOMS[Math.floor(Math.random() * ROOMS.length)]
  const v = pickVariant(room, 0, null)
  const good = v.choices.find((c) => c.good)!
  const parts = v.glitch.split(/\{\d+\}/)
  const sentence = (noise: number) =>
    parts
      .map((p, i) => {
        if (i === parts.length - 1) return C.white(p)
        const fill = good.fills[i]
        const shown = [...fill].map((ch) => (Math.random() < noise && ch !== ' ' ? NOISE[Math.floor(Math.random() * NOISE.length)] : ch)).join('')
        return C.white(p) + (noise > 0 ? C.pink(shown) : C.green(bold(shown)))
      })
      .join('')
  // Noise only swaps non-space characters, so every frame wraps on the same words and line count.
  const lines = (noise: number) => [`  ${C.dark('Souvenir ' + room.doors[0].year + ' · salle ' + room.title)}`, ...wrap(sentence(noise), 76).map((l) => '  ' + l)]
  const height = lines(0).length
  first = true
  for (const noise of [1, 1, 0.9, 0.8, 0.65, 0.5, 0.35, 0.2, 0.1, 0]) {
    push(redraw(lines(noise), height, first), 110)
    first = false
  }

  // 5. The final still frame: what to do next.
  push(
    '\n' +
      center(C.gold('Bienvenue en 2046.')) + '\n' +
      center(C.grey('Ce futur n\'est pas encore écrit. À toi de le réparer :')) + '\n\n' +
      '  ' + curl(ctx, `/salle/${room.id}`) + '\n\n' +
      (color ? `${ESC}?25h` : ''),
    0,
  )
  return frames
}
