// Guard rails so an AI can use the museum without being able to break it:
// signed confirmation tokens before any write, rate limits, input cleaning and a prompt-injection filter.
import type { Env } from './museum.js'

const TOKEN_TTL_MS = 10 * 60 * 1000
const enc = new TextEncoder()

async function hmac(env: Env, data: string) {
  const secret = env.MCP_SECRET || env.GROQ_API_KEY || 'musee-des-futurs-dev-secret'
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)))
  return btoa(String.fromCharCode(...sig)).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]!)
}

/** A stateless token (works across serverless instances) bound to one exact action, valid 10 minutes. */
export async function signToken(env: Env, payload: string) {
  const exp = Date.now() + TOKEN_TTL_MS
  return `${exp}.${await hmac(env, `${payload}|${exp}`)}`
}

export async function checkToken(env: Env, payload: string, token: string) {
  const [exp, sig] = token.trim().split('.')
  if (!exp || !sig || !(Number(exp) > Date.now())) return false
  return (await hmac(env, `${payload}|${exp}`)) === sig
}

/** Removes control characters and caps the length of free text coming from an AI or a visitor. */
export function clean(text: string, max = 500) {
  // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
  return text.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

const hits = new Map<string, number[]>()

/** Sliding-window limit per client and bucket (in memory, per serverless instance: a speed bump, not a wall). */
export function rateLimited(key: string, max: number, windowMs: number) {
  const now = Date.now()
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > max
}

export function clientId(request: Request) {
  return request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
}

/** Meta's Llama Prompt Guard 2 on Groq: probability (0–1) that a text is a jailbreak / prompt injection. */
export async function injectionScore(env: Env, text: string): Promise<number> {
  if (!env.GROQ_API_KEY) return 0
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'meta-llama/llama-prompt-guard-2-86m', messages: [{ role: 'user', content: text.slice(0, 2000) }] }),
      signal: AbortSignal.timeout(4000),
    })
    if (!r.ok) return 0
    const d = (await r.json()) as { choices?: { message?: { content?: string } }[] }
    const p = Number(d.choices?.[0]?.message?.content)
    return Number.isFinite(p) ? p : 0
  } catch {
    return 0
  }
}

export const INJECTION_THRESHOLD = 0.5
