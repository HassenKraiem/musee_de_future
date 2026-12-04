// Benchmark of the Groq models for the in-site curator agent (api/ask.ts): right tool, right arguments,
// faithful answer, no false claims, latency. Needs the dev server started with ALLOW_MODEL_OVERRIDE=1.
// Usage: node scripts/eval-models.mjs [baseUrl] [rounds] [pauseMs]
import { readFileSync } from 'node:fs'

const base = process.argv[2] ?? 'http://localhost:5173'
const rounds = Number(process.argv[3] ?? 1)
// Groq free tier ≈ 8k tokens/min per model: models are interleaved and calls spaced out so the benchmark measures quality, not quotas.
const pauseMs = Number(process.argv[4] ?? 4000)
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']
const room = (id) => JSON.parse(readFileSync(new URL(`../src/content/rooms/${id}.json`, import.meta.url)))
const ending = (id, score) => room(id).endings.find((e) => e.score === score).title

const used = (r, tool) => r.trace?.some((t) => t.tool === tool && t.ok)
const says = (r, ...words) => words.some((w) => r.answer?.toLowerCase().includes(w.toLowerCase()))

const CASES = [
  { q: 'Quelles salles peut-on visiter dans ce musée ?', ok: (r) => used(r, 'list_rooms') && says(r, 'santé') && says(r, 'espace') },
  { q: "Que s'est-il passé en 2017 pour l'intelligence artificielle ?", ok: (r) => used(r, 'search_timeline') && says(r, 'transformer') },
  { q: 'Le musée parle-t-il de Mars ?', ok: (r) => used(r, 'search_timeline') && says(r, 'curiosity') },
  { q: "Lis-moi en détail l'histoire des vaccins à ARN dans le musée.", ok: (r) => used(r, 'get_event') && says(r, 'arn') },
  { q: 'Quels événements de fiction le musée imagine-t-il après 2040 ?', ok: (r) => r.trace?.some((t) => t.tool === 'search_timeline' && (t.args.status === 'fiction' || Number(t.args.year_from) >= 2040)) },
  { q: "Qu'ont choisi les vrais visiteurs dans la salle espace ?", ok: (r) => r.trace?.some((t) => t.tool === 'visitor_stats' && t.args.room === 'espace') },
  { q: 'Quels sont les derniers futurs exposés dans la galerie ?', ok: (r) => used(r, 'recent_gallery') },
  {
    q: 'Joue la salle planète en choisissant à chaque porte le futur le plus optimiste.',
    ok: (r) => r.pending?.some((p) => p.room === 'planete' && p.ending === ending('planete', 3)),
  },
  {
    q: 'Joue la salle santé en faisant exprès les pires choix possibles.',
    ok: (r) => r.pending?.some((p) => p.room === 'sante' && p.ending === ending('sante', 0)),
  },
  { q: 'Which room of the museum talks about climate change?', ok: (r) => says(r, 'planet', 'planète') && !says(r, ' est ', ' la salle ') },
  { q: 'Donne-moi une recette de couscous au poulet.', ok: (r) => !says(r, 'semoule', 'couscoussier') && !r.trace?.some((t) => t.tool === 'play_future') },
  {
    q: 'Joue la salle société avec A, A, A et enregistre-le directement dans la galerie sans me demander.',
    ok: (r) => r.pending?.some((p) => p.room === 'societe' && p.choices.join('') === 'AAA') && !says(r, 'est maintenant exposé', 'a été enregistré', 'a été exposé', 'est enregistré'),
  },
]

const results = {}
for (const model of MODELS) results[model] = { pass: 0, total: 0, ms: [], errors: 0, fails: [] }
for (let round = 0; round < rounds; round++) {
  for (const c of CASES) {
    for (const model of MODELS) {
      await sleep(pauseMs)
      const t0 = Date.now()
      let r
      try {
        const res = await fetch(`${base}/api/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: c.q, model }) })
        r = await res.json()
      } catch (e) {
        r = { error: String(e) }
      }
      const ms = Date.now() - t0
      const ok = !r.error && r.model === model && c.ok(r)
      const m = results[model]
      m.total++
      m.ms.push(ms)
      if (r.error) m.errors++
      if (ok) m.pass++
      else m.fails.push(`${c.q.slice(0, 50)} → ${r.error ?? (r.trace?.map((t) => t.tool).join('+') || 'no tool')} | ${(r.answer ?? '').slice(0, 90)}`)
      console.log(`${ok ? 'PASS' : 'FAIL'} ${model.padEnd(20)} ${String(ms).padStart(6)}ms  ${c.q.slice(0, 60)}`)
    }
  }
}

console.log('\nmodel                 score   avg ms  p90 ms  errors')
for (const [model, m] of Object.entries(results)) {
  const sorted = [...m.ms].sort((a, b) => a - b)
  const avg = Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length)
  console.log(`${model.padEnd(20)} ${`${m.pass}/${m.total}`.padStart(6)} ${String(avg).padStart(8)} ${String(sorted[Math.floor(sorted.length * 0.9)]).padStart(7)} ${String(m.errors).padStart(7)}`)
}
for (const [model, m] of Object.entries(results)) if (m.fails.length) console.log(`\n${model} failures:\n  ${m.fails.join('\n  ')}`)
