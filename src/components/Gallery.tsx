import { useEffect, useState } from 'react'
import { ROOMS } from '../content'
import type { RoomProgress } from '../engine/types'
import { getRecentRuns, subscribeGallery, supabase, type GalleryEntry } from '../lib/supabase'

function endingTitle(roomId: string, endingId: string) {
  return ROOMS.find((r) => r.id === roomId)?.endings.find((e) => e.id === endingId)?.title ?? endingId
}

/** "Galerie des futurs": the player's own 2046 endings, plus live endings from other visitors. */
export function Gallery({ progress }: { progress: Record<string, RoomProgress> }) {
  const [recent, setRecent] = useState<GalleryEntry[]>([])

  useEffect(() => {
    getRecentRuns().then(setRecent)
    return subscribeGallery((run) => setRecent((r) => [run, ...r].slice(0, 12)))
  }, [])

  const mine = ROOMS.filter((r) => progress[r.id]?.endingId)

  return (
    <section className="gallery" aria-labelledby="gallery-title">
      <h2 id="gallery-title">Galerie des futurs</h2>
      {mine.length === 0 ? (
        <p className="muted">Ta galerie est vide. Termine une salle pour exposer ton futur de 2046.</p>
      ) : (
        <ul className="exhibit-list">
          {mine.map((r) => (
            <li key={r.id} className="exhibit-card" style={{ ['--room' as string]: r.color }}>
              <span aria-hidden="true">{r.emoji}</span> <strong>{r.title}</strong>
              <br />
              {endingTitle(r.id, progress[r.id].endingId!)}
            </li>
          ))}
        </ul>
      )}

      {supabase && recent.length > 0 && (
        <>
          <h3 className="gallery-sub">En direct : les futurs des autres visiteurs</h3>
          <ul className="feed" aria-live="polite">
            {recent.slice(0, 6).map((run) => {
              const room = ROOMS.find((r) => r.id === run.room_id)
              return (
                <li key={run.id}>
                  <span aria-hidden="true">{room?.emoji}</span> {endingTitle(run.room_id, run.ending_id)}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
