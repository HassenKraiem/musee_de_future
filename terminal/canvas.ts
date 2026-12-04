// A 80×24 grid of coloured cells, rendered as ANSI 256-colour text that redraws the whole screen in place.

export interface Cell {
  ch: string
  fg: number
  bg: number
  b: boolean
}

/** A run of styled text, used for word wrapping with mixed colours. */
export interface Seg {
  t: string
  fg: number
  b?: boolean
}
export interface StyledChar {
  ch: string
  fg: number
  b: boolean
}

export class Canvas {
  cells: Cell[][]
  w: number
  h: number
  constructor(w = 80, h = 24, bg = 233) {
    this.w = w
    this.h = h
    this.cells = Array.from({ length: h }, () => Array.from({ length: w }, () => ({ ch: ' ', fg: 250, bg, b: false })))
  }

  get(x: number, y: number): Cell | undefined {
    return this.cells[y]?.[x]
  }

  /** Sets one cell; `undefined` colours keep what is already there (useful to draw over a background). */
  set(x: number, y: number, ch: string, fg?: number, bg?: number, b = false) {
    const c = this.get(Math.round(x), Math.round(y))
    if (!c) return
    c.ch = ch
    if (fg !== undefined) c.fg = fg
    if (bg !== undefined) c.bg = bg
    c.b = b
  }

  text(x: number, y: number, s: string, fg?: number, bg?: number, b = false) {
    let i = 0
    for (const ch of s) this.set(x + i++, y, ch, fg, bg, b)
    return i
  }

  /** Draws text, skipping spaces so the background shows through (big letters, sprites). */
  ink(x: number, y: number, s: string, fg: number, b = false) {
    let i = 0
    for (const ch of s) {
      if (ch !== ' ') this.set(x + i, y, ch, fg, undefined, b)
      i++
    }
  }

  fill(x: number, y: number, w: number, h: number, ch: string, fg: number, bg: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch, fg, bg)
  }

  box(x: number, y: number, w: number, h: number, fg: number, bg: number, title?: { t: string; fg: number }) {
    this.fill(x, y, w, h, ' ', fg, bg)
    this.text(x, y, '╭' + '─'.repeat(w - 2) + '╮', fg, bg)
    for (let j = 1; j < h - 1; j++) {
      this.set(x, y + j, '│', fg, bg)
      this.set(x + w - 1, y + j, '│', fg, bg)
    }
    this.text(x, y + h - 1, '╰' + '─'.repeat(w - 2) + '╯', fg, bg)
    if (title) this.text(x + 2, y, ` ${title.t} `, title.fg, bg, true)
  }

  chars(x: number, y: number, line: StyledChar[], bg?: number) {
    line.forEach((c, i) => this.set(x + i, y, c.ch, c.fg, bg, c.b))
  }

  /** Writes wrapped styled text from (x, y); returns the number of lines used. */
  para(x: number, y: number, segs: Seg[], w: number, bg?: number, maxLines = 99): number {
    const lines = wrapSegs(segs, w).slice(0, maxLines)
    lines.forEach((l, i) => this.chars(x, y + i, l, bg))
    return lines.length
  }

  /** Whole-screen frame: cursor home, every row cleared to its end, nothing scrolls. */
  render(): string {
    let out = '\x1b[H'
    let cur = ''
    this.cells.forEach((row, y) => {
      for (const c of row) {
        const sgr = `\x1b[0;38;5;${c.fg};48;5;${c.bg}${c.b ? ';1' : ''}m`
        if (sgr !== cur) {
          out += sgr
          cur = sgr
        }
        out += c.ch
      }
      out += '\x1b[0m\x1b[K' + (y < this.h - 1 ? '\r\n' : '')
      cur = ''
    })
    return out + '\x1b[J'
  }

  /** The same picture as plain lines (no cursor moves), for a one-shot `curl` preview. */
  renderStatic(): string {
    return this.render().replace('\x1b[H', '').replace('\x1b[J', '').split('\x1b[K').join('').replace(/\r\n/g, '\n') + '\n'
  }
}

export function wrapSegs(segs: Seg[], w: number): StyledChar[][] {
  let rest: StyledChar[] = segs.flatMap((s) => [...s.t].map((ch) => ({ ch, fg: s.fg, b: !!s.b })))
  const lines: StyledChar[][] = []
  while (rest.length) {
    const nl = rest.findIndex((c) => c.ch === '\n')
    if (nl !== -1 && nl <= w) {
      lines.push(rest.slice(0, nl))
      rest = rest.slice(nl + 1)
      continue
    }
    if (rest.length <= w) {
      lines.push(rest)
      break
    }
    let cut = -1
    for (let i = w; i > 0; i--)
      if (rest[i].ch === ' ') {
        cut = i
        break
      }
    if (cut === -1) {
      lines.push(rest.slice(0, w))
      rest = rest.slice(w)
    } else {
      lines.push(rest.slice(0, cut))
      rest = rest.slice(cut + 1)
    }
  }
  return lines
}
