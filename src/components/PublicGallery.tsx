import { useEffect, useState } from 'react'
import { ROOMS } from '../content'
import { getRecentRuns, subscribeGallery, supabase, type GalleryEntry } from '../lib/supabase'

function since(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "à l'instant"
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  return `il y a ${Math.floor(s / 86400)} j`
}

/** The latest futures exhibited by every visitor, from the web game, the terminal (curl) or an AI (MCP), live. */
export function PublicGallery() {
  const [runs, setRuns] = useState<GalleryEntry[]>([])
  useEffect(() => {
    let alive = true
    getRecentRuns(6).then((r) => alive && setRuns(r))
    const stop = subscribeGallery((run) => setRuns((prev) => [run, ...prev].slice(0, 6)))
    return () => {
      alive = false
      stop()
    }
  }, [])
  if (!supabase || !runs.length) return null
  return (
    <section className="g2-public" aria-live="polite">
      <h3>Exposés par les visiteurs · en direct</h3>
      <ul>
        {runs.map((r) => {
          const room = ROOMS.find((x) => x.id === r.room_id)
          const ending = room?.endings.find((e) => e.id === r.ending_id)
          return (
            <li key={r.id}>
              <span className="g2-room">
                {room?.title ?? r.room_id} {'✦'.repeat(r.score)}
                {r.source === 'terminal' && <span className="g2-via">&gt;_ terminal</span>}
                {r.source === 'mcp' && <span className="g2-via g2-via-ai">🤖 IA</span>}
              </span>
              <span className="g2-end">
                {ending?.title ?? r.ending_id} · {since(r.created_at)}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
