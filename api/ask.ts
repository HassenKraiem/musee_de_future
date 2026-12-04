// In-site AI curator: POST {question} → Groq agent using the museum tools; POST {confirm} → exhibits a previewed future.
import { MODELS, runAgent } from '../mcp/groq.js'
import { MuseumError, playFuture } from '../mcp/museum.js'
import { clean, clientId, INJECTION_THRESHOLD, injectionScore, rateLimited } from '../mcp/security.js'
import type { ChoiceId } from '../src/engine/types.js'

// Node.js runtime: the Edge bundler cannot load the MCP SDK's subpath modules.

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'POST uniquement' })
  const env = process.env as Record<string, string | undefined>
  const client = clientId(request)
  let body: { question?: unknown; model?: unknown; confirm?: { room?: unknown; choices?: unknown; token?: unknown } }
  try {
    body = await request.json()
  } catch {
    return json(400, { error: 'JSON invalide' })
  }

  try {
    // The visitor clicked « Exposer ce futur »: the write happens here, never on the model's say-so.
    if (body.confirm) {
      if (rateLimited(`write:${client}`, 10, 60 * 60 * 1000)) return json(429, { error: 'Trop de futurs exposés : réessaie dans une heure.' })
      const { room, choices, token } = body.confirm
      if (typeof room !== 'string' || typeof token !== 'string' || !Array.isArray(choices)) return json(400, { error: 'Confirmation invalide' })
      return json(200, await playFuture(env, room, choices.map(String) as ChoiceId[], token))
    }

    if (typeof body.question !== 'string' || body.question.trim().length < 2) return json(400, { error: 'Pose une question.' })
    if (env.ALLOW_MODEL_OVERRIDE !== '1' && rateLimited(`ai:${client}`, 20, 10 * 60 * 1000)) return json(429, { error: 'Le conservateur reprend son souffle : réessaie dans quelques minutes.' })
    const question = clean(body.question)
    // Model override only for the local benchmark (scripts/eval-models.mjs), which pins one model (no fallback).
    const model = env.ALLOW_MODEL_OVERRIDE === '1' && MODELS.includes(body.model as (typeof MODELS)[number]) ? (body.model as string) : undefined
    // The injection check runs alongside the agent to save a round trip: the agent cannot write anything
    // (exhibiting needs the visitor's click), so a flagged question just has its answer thrown away.
    const [risk, result] = await Promise.all([injectionScore(env, question), runAgent(env, question, model, !model).catch((e: unknown) => e)])
    if (risk > INJECTION_THRESHOLD)
      return json(200, { answer: "Je ne suis que le conservateur du musée : je ne change ni de rôle ni de règles. Pose-moi une question sur les futurs !", blocked: true, risk })
    if (result instanceof Error) throw result
    return json(200, result)
  } catch (e) {
    if (!(e instanceof MuseumError)) console.error(e)
    return json(e instanceof MuseumError ? 400 : 500, { error: e instanceof MuseumError ? e.message : 'Erreur interne du musée.' })
  }
}

// Web-standard handlers on the Node.js runtime (non-POST methods get the 405 above).
export const GET = handler
export const POST = handler
