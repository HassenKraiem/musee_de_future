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
