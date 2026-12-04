// All sounds are synthesized with the Web Audio API: no audio files to download or license.

let ctx: AudioContext | null = null
let master: GainNode | null = null
let ambient: { stop: () => void } | null = null
let enabled = true

function audio(): AudioContext | null {
  if (!enabled) return null
  if (!ctx) {
    try {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = 0.5
      master.connect(ctx.destination)
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function setSoundEnabled(on: boolean) {
  enabled = on
  if (!on) {
    stopAmbient()
    ctx?.suspend()
  } else {
    ctx?.resume()
  }
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; delay?: number; slideTo?: number } = {}) {
  const a = audio()
  if (!a || !master) return
  const t = a.currentTime + (opts.delay ?? 0)
  const osc = a.createOscillator()
  const g = a.createGain()
  osc.type = opts.type ?? 'sine'
  osc.frequency.setValueAtTime(freq, t)
  if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(opts.gain ?? 0.2, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(master)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

function noise(dur: number, opts: { gain?: number; delay?: number; from?: number; to?: number; q?: number } = {}) {
  const a = audio()
  if (!a || !master) return
  const t = a.currentTime + (opts.delay ?? 0)
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = a.createBufferSource()
  src.buffer = buf
  const filter = a.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = opts.q ?? 1
  filter.frequency.setValueAtTime(opts.from ?? 800, t)
  if (opts.to) filter.frequency.exponentialRampToValueAtTime(opts.to, t + dur)
  const g = a.createGain()
  g.gain.setValueAtTime(opts.gain ?? 0.2, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(filter).connect(g).connect(master)
  src.start(t)
}

export const sfx = {
  click: () => tone(660, 0.08, { type: 'triangle', gain: 0.08 }),
  hover: () => tone(1200, 0.04, { type: 'sine', gain: 0.03 }),
  type: () => tone(1800 + Math.random() * 400, 0.025, { type: 'square', gain: 0.015 }),
  door: () => {
    noise(0.9, { from: 200, to: 2400, gain: 0.25, q: 0.7 })
    tone(110, 0.9, { type: 'sine', gain: 0.15, slideTo: 220 })
  },
  warp: () => {
    noise(1.4, { from: 300, to: 6000, gain: 0.2, q: 2 })
    tone(80, 1.4, { type: 'sawtooth', gain: 0.06, slideTo: 900 })
  },
  rewind: () => {
    noise(1.6, { from: 6000, to: 200, gain: 0.2, q: 2 })
    tone(900, 1.6, { type: 'sawtooth', gain: 0.06, slideTo: 80 })
  },
  glitch: () => {
    for (let i = 0; i < 5; i++) noise(0.05, { delay: i * 0.07, from: 2000 + Math.random() * 4000, gain: 0.15, q: 8 })
    tone(60, 0.3, { type: 'square', gain: 0.05 })
  },
  good: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.12, delay: i * 0.09 })),
  bad: () => {
    tone(150, 0.7, { type: 'sawtooth', gain: 0.08, slideTo: 90 })
    tone(156, 0.7, { type: 'sawtooth', gain: 0.08, slideTo: 93 })
    noise(0.3, { from: 400, gain: 0.1 })
  },
  reveal: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.2, { type: 'sine', gain: 0.1, delay: i * 0.12 })),
  step: () => noise(0.06, { from: 180 + Math.random() * 80, gain: 0.05, q: 1.5 }),
  discover: () => {
    tone(880, 0.35, { type: 'sine', gain: 0.07 })
    tone(1320, 0.5, { type: 'sine', gain: 0.05, delay: 0.08 })
  },
  open: () => {
    noise(0.7, { from: 300, to: 3000, gain: 0.12, q: 0.8 })
    tone(220, 0.8, { type: 'sine', gain: 0.08, slideTo: 440 })
  },
  close: () => {
    noise(0.4, { from: 2500, to: 300, gain: 0.08, q: 0.8 })
  },
}

let ambientFilter: BiquadFilterNode | null = null
let ambientOscs: OscillatorNode[] = []

/** Shifts the ambient drone toward a mood: brighter for AI and the future, darker for crises. */
export function setAmbientMood(cutoff: number, detune: number) {
  const a = ctx
  if (!a || !ambientFilter) return
  const t = a.currentTime
  ambientFilter.frequency.cancelScheduledValues(t)
  ambientFilter.frequency.linearRampToValueAtTime(cutoff, t + 2)
  for (const o of ambientOscs) o.detune.linearRampToValueAtTime(detune * 100, t + 2)
}

/** Low, slowly breathing space drone. */
export function startAmbient() {
  const a = audio()
  if (!a || !master || ambient) return
  const out = a.createGain()
  out.gain.value = 0
  out.gain.linearRampToValueAtTime(0.06, a.currentTime + 3)
  const filter = a.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 500
  const lfo = a.createOscillator()
  const lfoGain = a.createGain()
  lfo.frequency.value = 0.07
  lfoGain.gain.value = 250
  lfo.connect(lfoGain).connect(filter.frequency)
  const oscs = [55, 82.4, 110.5, 164.8].map((f) => {
    const o = a.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = f
    o.connect(filter)
    o.start()
    return o
  })
  filter.connect(out).connect(master)
  lfo.start()
  ambientFilter = filter
  ambientOscs = oscs
  ambient = {
    stop: () => {
      const t = a.currentTime
      out.gain.cancelScheduledValues(t)
      out.gain.setValueAtTime(out.gain.value, t)
      out.gain.linearRampToValueAtTime(0, t + 0.5)
      setTimeout(() => {
        oscs.forEach((o) => o.stop())
        lfo.stop()
      }, 600)
      ambientFilter = null
      ambientOscs = []
    },
  }
}

export function stopAmbient() {
  ambient?.stop()
  ambient = null
}

// ---------------------------------------------------------------------------
// Glitch sounds (synced with the video glitch bursts) and room object sounds
// ---------------------------------------------------------------------------

let lastGlitch = 0

/** Digital crackle for a visual glitch burst. `level` 0..1; `cold` = failure (lower, harsher). Rate-limited. */
export function glitchBurst(level: number, cold = false) {
  const a = audio()
  if (!a) return
  const now = performance.now()
  if (now - lastGlitch < 140) return
  lastGlitch = now
  const n = 2 + Math.round(level * 4)
  for (let i = 0; i < n; i++) {
    const d = i * (0.025 + Math.random() * 0.03)
    noise(0.03 + Math.random() * 0.05, { delay: d, from: (cold ? 600 : 1800) + Math.random() * 3500, gain: 0.05 + level * 0.07, q: 10 })
    if (Math.random() < 0.5) tone((cold ? 90 : 180) + Math.random() * 400, 0.03, { type: 'square', gain: 0.02 + level * 0.02, delay: d })
  }
  if (level > 0.6) tone(cold ? 55 : 110, 0.12, { type: 'sawtooth', gain: 0.03, slideTo: cold ? 40 : 70 })
}

/** The memory comes back into focus (end of a success glitch). */
export function memoryRestored() {
  ;[784, 1175, 1568].forEach((f, i) => tone(f, 0.5, { type: 'sine', gain: 0.045, delay: i * 0.07 }))
}

export type ObjectSound =
  | 'book' | 'tank' | 'dna' | 'body' | 'window'
  | 'tree' | 'flowers' | 'jungle' | 'pond'
  | 'globe' | 'orrery' | 'telescope' | 'bigTelescope' | 'sun'
  | 'archive' | 'holo' | 'screens' | 'circle' | 'spiral' | 'portal'

/** A short sound for an exhibit, played when the traveller walks up to it. */
export function objectSound(kind: ObjectSound, locked = false) {
  if (locked) {
    tone(140, 0.18, { type: 'triangle', gain: 0.05, slideTo: 110 })
    return
  }
  switch (kind) {
    case 'book':
    case 'archive':
      for (let i = 0; i < 3; i++) noise(0.12, { delay: i * 0.09, from: 2500, to: 5000, gain: 0.05, q: 0.7 })
      break
    case 'tank':
    case 'body':
      for (let i = 0; i < 6; i++) tone(500 + Math.random() * 700, 0.08, { type: 'sine', gain: 0.04, delay: i * 0.07, slideTo: 1400 + Math.random() * 600 })
      break
    case 'dna':
      ;[523, 659, 784, 988, 1175].forEach((f, i) => tone(f, 0.4, { type: 'sine', gain: 0.035, delay: i * 0.06 }))
      break
    case 'window':
    case 'sun':
      tone(220, 1.2, { type: 'sine', gain: 0.05, slideTo: 330 })
      tone(330, 1.2, { type: 'sine', gain: 0.035, delay: 0.1, slideTo: 495 })
      break
    case 'tree':
    case 'jungle':
      noise(0.6, { from: 1200, to: 3000, gain: 0.06, q: 0.5 })
      ;[2400, 2900, 2600].forEach((f, i) => tone(f, 0.07, { type: 'sine', gain: 0.03, delay: 0.25 + i * 0.09, slideTo: f * 1.3 }))
      break
    case 'flowers':
      ;[1047, 1319, 1568].forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.03, delay: i * 0.08 }))
      break
    case 'pond':
      tone(1400, 0.15, { type: 'sine', gain: 0.06, slideTo: 500 })
      tone(1100, 0.12, { type: 'sine', gain: 0.04, delay: 0.25, slideTo: 450 })
      break
    case 'globe':
    case 'orrery':
      for (let i = 0; i < 4; i++) noise(0.02, { delay: i * 0.14, from: 3500, gain: 0.07, q: 6 })
      tone(880, 0.6, { type: 'sine', gain: 0.03, delay: 0.55 })
      break
    case 'telescope':
    case 'bigTelescope':
      tone(kind === 'bigTelescope' ? 70 : 110, 0.6, { type: 'sawtooth', gain: 0.025, slideTo: kind === 'bigTelescope' ? 140 : 220 })
      noise(0.05, { delay: 0.6, from: 2000, gain: 0.05, q: 4 })
      break
    case 'holo':
    case 'circle':
      tone(300, 0.5, { type: 'sine', gain: 0.04, slideTo: 900 })
      tone(305, 0.5, { type: 'sine', gain: 0.03, slideTo: 910 })
      break
    case 'screens':
    case 'spiral':
      for (let i = 0; i < 5; i++) tone(900 + Math.random() * 1500, 0.04, { type: 'square', gain: 0.018, delay: i * 0.06 })
      break
    case 'portal':
      noise(0.7, { from: 300, to: 2500, gain: 0.07, q: 0.8 })
      tone(150, 0.7, { type: 'sine', gain: 0.04, slideTo: 300 })
      break
  }
}

/** Soft background atmosphere for a themed room: random small events over a low bed. Returns a stop function. */
export function startRoomAmbience(room: string): () => void {
  if (!audio()) return () => {}
  let alive = true
  const events: Record<string, () => void> = {
    sante: () => {
      for (let i = 0; i < 3; i++) tone(400 + Math.random() * 500, 0.06, { type: 'sine', gain: 0.012, delay: i * 0.08, slideTo: 1100 })
      if (Math.random() < 0.3) tone(1760, 0.05, { type: 'sine', gain: 0.01 })
    },
    planete: () => {
      if (Math.random() < 0.6) [2800, 3300, 3000].forEach((f, i) => tone(f, 0.06, { type: 'sine', gain: 0.012, delay: i * 0.08, slideTo: f * 1.25 }))
      else noise(1.2, { from: 400, to: 900, gain: 0.025, q: 0.4 })
    },
    espace: () => {
      tone(1800 + Math.random() * 1800, 0.5, { type: 'sine', gain: 0.008 })
      if (Math.random() < 0.3) tone(55, 2.5, { type: 'sine', gain: 0.02, slideTo: 50 })
    },
    societe: () => {
      for (let i = 0; i < 3; i++) tone(1200 + Math.random() * 1600, 0.03, { type: 'square', gain: 0.007, delay: i * 0.05 })
    },
  }
  const ev = events[room]
  const loop = () => {
    if (!alive) return
    ev?.()
    window.setTimeout(loop, 1600 + Math.random() * 2600)
  }
  const first = window.setTimeout(loop, 1200)
  return () => {
    alive = false
    window.clearTimeout(first)
  }
}
