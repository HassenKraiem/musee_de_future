// Text layout for an 80-column UTF-8 terminal, with optional ANSI 256 colours.

export const COLS = 80

const sgr = (code: string) => (s: string) => `\x1b[${code}m${s}\x1b[0m`
export const fg = (n: number) => sgr(`38;5;${n}`)
export const bold = sgr('1')
export const dim = sgr('2')
export const italic = sgr('3')
export const under = sgr('4')

export const C = {
  gold: fg(221),
  amber: fg(214),
  cyan: fg(81),
  sky: fg(117),
  violet: fg(141),
  pink: fg(205),
  green: fg(114),
  red: fg(203),
  grey: fg(245),
  dark: fg(239),
  white: fg(255),
}

/** Room accent colours (nearest xterm-256 match of the web palette). */
export const ROOM_COLOR: Record<string, (s: string) => string> = {
  sante: fg(204),
  planete: fg(78),
  espace: fg(105),
  societe: fg(221),
}

// eslint-disable-next-line no-control-regex -- matching ANSI escape codes is the point
const ANSI_RE = /\x1b\[[0-9;?]*[A-Za-z]/g

export const strip = (s: string) => s.replace(ANSI_RE, '')

/** Visible width: ANSI codes count 0, combining marks 0, emoji and CJK 2. */
export function width(s: string): number {
  let w = 0
  for (const ch of strip(s)) {
    const cp = ch.codePointAt(0)!
    if ((cp >= 0x300 && cp <= 0x36f) || cp === 0xfe0f || cp === 0x200d) continue
    if ((cp >= 0x1f300 && cp <= 0x1faff) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3)) w += 2
    else w += 1
  }
  return w
}

export const padEnd = (s: string, n: number) => s + ' '.repeat(Math.max(0, n - width(s)))
export const padStart = (s: string, n: number) => ' '.repeat(Math.max(0, n - width(s))) + s
export const center = (s: string, n = COLS) => {
  const left = Math.max(0, Math.floor((n - width(s)) / 2))
  return ' '.repeat(left) + s
}

/** Cuts plain text to `n` columns, ending with an ellipsis. */
export function truncate(s: string, n: number): string {
  if (width(s) <= n) return s
  let out = ''
  for (const ch of s) {
    if (width(out + ch) > n - 1) break
    out += ch
  }
  return out.trimEnd() + '…'
}

/**
 * Word-wraps text that may contain ANSI codes to `n` columns.
 * A style opened before a break is closed at the end of the line and reopened on the next one.
 */
export function wrap(text: string, n: number): string[] {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    let open = ''
    for (const word of para.split(/ +/)) {
      if (!word) continue
      if (line && width(line) + 1 + width(word) > n) {
        lines.push(open ? line + '\x1b[0m' : line)
        line = open + word
      } else line = line ? `${line} ${word}` : open + word
      for (const m of word.matchAll(ANSI_RE)) open = m[0] === '\x1b[0m' ? '' : m[0]
    }
    lines.push(line)
  }
  return lines
}

export const indent = (lines: string[], n = 2) => lines.map((l) => ' '.repeat(n) + l)

/** A rounded box, 80 columns wide by default. */
export function box(lines: string[], opts: { title?: string; color?: (s: string) => string; w?: number } = {}): string[] {
  const w = opts.w ?? COLS
  const c = opts.color ?? C.dark
  const inner = w - 4
  const title = opts.title ? ` ${opts.title} ` : ''
  const top = c('╭─') + title + c('─'.repeat(Math.max(0, w - 3 - width(title))) + '╮')
  const body = lines.flatMap((l) => (width(l) > inner ? wrap(l, inner) : [l])).map((l) => c('│') + ' ' + padEnd(l, inner) + ' ' + c('│'))
  return [top, ...body, c('╰' + '─'.repeat(w - 2) + '╯')]
}

export const rule = (label = '', color = C.dark, w = COLS) => {
  if (!label) return color('─'.repeat(w))
  return color('── ') + label + ' ' + color('─'.repeat(Math.max(0, w - 4 - width(label))))
}

/** Horizontal bar made of eighth blocks: precise to 1/8 of a column. */
export function bar(value: number, max: number, n: number, color = C.gold): string {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
  const eighths = Math.round(ratio * n * 8)
  const full = Math.floor(eighths / 8)
  const part = ' ▏▎▍▌▋▊▉'[eighths % 8]
  const s = '█'.repeat(full) + (eighths % 8 ? part : '')
  return color(s) + C.dark('·'.repeat(Math.max(0, n - width(s))))
}

/** A table with a header row; columns sized to content, the `flex` column absorbs the rest of the width. */
export function table(head: string[], rows: string[][], opts: { flex?: number; w?: number; color?: (s: string) => string } = {}): string[] {
  const w = opts.w ?? COLS
  const c = opts.color ?? C.dark
  const flex = opts.flex ?? head.length - 1
  const widths = head.map((h, i) => Math.max(width(h), ...rows.map((r) => width(r[i] ?? ''))))
  const fixed = widths.reduce((a, b, i) => (i === flex ? a : a + b), 0)
  widths[flex] = Math.max(6, w - fixed - 3 * head.length - 1)
  const line = (l: string, m: string, r: string) => c(l + widths.map((x) => '─'.repeat(x + 2)).join(m) + r)
  const row = (cells: string[]) =>
    c('│') + cells.map((cell, i) => ' ' + padEnd(i === flex && width(cell) > widths[i] ? truncate(strip(cell), widths[i]) : cell, widths[i]) + ' ').join(c('│')) + c('│')
  return [line('┌', '┬', '┐'), row(head.map((h) => bold(h))), line('├', '┼', '┤'), ...rows.map(row), line('└', '┴', '┘')]
}

/** Colours a string column by column along a list of 256-colour stops. */
export function gradient(s: string, stops: number[]): string {
  const chars = [...s]
  const n = Math.max(1, chars.length - 1)
  return chars.map((ch, i) => (ch === ' ' ? ch : `\x1b[38;5;${stops[Math.min(stops.length - 1, Math.floor((i / n) * stops.length))]}m${ch}`)).join('') + '\x1b[0m'
}
