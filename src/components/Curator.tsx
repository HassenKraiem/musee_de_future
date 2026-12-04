import { useEffect, useRef, useState } from 'react'

interface Pending {
  room: string
  label: string
  choices: string[]
  token: string
  ending: string
}
interface Message {
  from: 'visitor' | 'curator'
  text: string
  tools?: string[]
  pending?: Pending[]
}

const SUGGESTIONS = [
  'Quelles salles puis-je visiter ?',
  "Que s'est-il passé en 2017 pour l'IA ?",
  'Joue la salle planète en choisissant le futur le plus optimiste',
  "Qu'ont choisi les visiteurs dans la salle espace ?",
]

const TOOL_LABELS: Record<string, string> = {
  list_rooms: 'salles',
  explore_room: 'exploration',
  search_timeline: 'frise',
  get_event: 'événement',
  visitor_stats: 'statistiques',
  recent_gallery: 'galerie',
  play_future: 'partie jouée',
}

async function post(body: unknown) {
  const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await r.json().catch(() => ({ error: 'Réponse illisible.' }))
  return r.ok ? data : { error: data.error ?? `Erreur ${r.status}` }
}

/** The museum's AI curator (Groq), using the same tools as the MCP server. Writes need the visitor's click. */
export function Curator({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([
    { from: 'curator', text: "Bonjour ! Je suis le conservateur du Musée des Futurs. Pose-moi une question, ou demande-moi de jouer une salle à ta place." },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [exhibited, setExhibited] = useState<string[]>([])
  const end = useRef<HTMLDivElement>(null)

  // Block body on purpose: some browsers return a Promise from scrollIntoView, and an effect must not return one.
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [messages, busy])

  const ask = async (question: string) => {
    const q = question.trim()
    if (!q || busy) return
    setInput('')
    setMessages((m) => [...m, { from: 'visitor', text: q }])
    setBusy(true)
    const r = await post({ question: q })
    setBusy(false)
    setMessages((m) => [
      ...m,
      r.error
        ? { from: 'curator', text: r.error }
        : { from: 'curator', text: r.answer, tools: r.trace?.filter((t: { ok: boolean }) => t.ok).map((t: { tool: string }) => t.tool), pending: r.pending },
    ])
  }

  const exhibit = async (p: Pending) => {
    setBusy(true)
    const r = await post({ confirm: { room: p.room, choices: p.choices, token: p.token } })
    setBusy(false)
    if (!r.error && r.saved) setExhibited((e) => [...e, p.token])
    setMessages((m) => [...m, { from: 'curator', text: r.error ?? r.message }])
  }

  return (
    <aside className="curator" role="dialog" aria-label="Conservateur IA">
      <header className="curator-head">
        <strong>Conservateur IA</strong>
        <a className="curator-sub" href="/api/mcp" target="_blank" rel="noreferrer">
          Brancher votre IA (MCP) ↗
        </a>
        <button className="hud2-icon" onClick={onClose} aria-label="Fermer le conservateur">
          ✕
        </button>
      </header>
      <div className="curator-log" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={`curator-msg curator-${m.from}`}>
            {m.tools && m.tools.length > 0 && (
              <div className="curator-tools">
                {[...new Set(m.tools)].map((t) => (
                  <span key={t}>⚙ {TOOL_LABELS[t] ?? t}</span>
                ))}
              </div>
            )}
            <p>{m.text}</p>
            {m.pending?.map((p) => (
              <button key={p.token} className="narr-btn curator-exhibit" disabled={busy || exhibited.includes(p.token)} onClick={() => exhibit(p)}>
                {exhibited.includes(p.token) ? '✓ Exposé dans la galerie' : `Exposer « ${p.ending} » dans la galerie`}
              </button>
            ))}
          </div>
        ))}
        {busy && <div className="curator-msg curator-curator curator-busy">Le conservateur parcourt les salles…</div>}
        <div ref={end} />
      </div>
      {messages.length < 2 && (
        <div className="curator-suggest">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <form
        className="curator-form"
        onSubmit={(e) => {
          e.preventDefault()
          ask(input)
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="Ta question…" aria-label="Ta question au conservateur" />
        <button className="narr-btn" disabled={busy || input.trim().length < 2}>
          Envoyer
        </button>
      </form>
    </aside>
  )
}
