import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

/** Mémo, the museum's AI guide. One line at a time, with a mood that drives its 2D and 3D animations. */
export type Mood = 'idle' | 'talk' | 'happy' | 'sad' | 'wave'

export interface GuideLine {
  id: number
  text: string
  mood: Mood
}

const GuideContext = createContext<{ line: GuideLine | null; mood: Mood; say: (text: string, mood?: Mood) => void } | null>(
  null,
)

export function GuideProvider({ children }: { children: ReactNode }) {
  const [line, setLine] = useState<GuideLine | null>(null)
  const [mood, setMood] = useState<Mood>('idle')
  const counter = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  const say = useCallback((text: string, m: Mood = 'talk') => {
    counter.current++
    setLine({ id: counter.current, text, mood: m })
    setMood(m)
    window.clearTimeout(timer.current)
    // Back to idle once the line has had time to be read.
    timer.current = window.setTimeout(() => setMood('idle'), Math.min(1500 + text.length * 35, 6000))
  }, [])

  return <GuideContext.Provider value={{ line, mood, say }}>{children}</GuideContext.Provider>
}

export function useGuide() {
  const ctx = useContext(GuideContext)
  if (!ctx) throw new Error('useGuide must be used inside GuideProvider')
  return ctx
}

/** Says `text` when the component mounts or when `text` changes. */
export function useGuideLine(text: string | null, mood: Mood = 'talk') {
  const { say } = useGuide()
  useEffect(() => {
    if (text) say(text, mood)
  }, [text, mood, say])
}

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

export const LINES = {
  intro:
    "Salut ! Je suis Mémo, l'IA du musée. C'est moi qui t'ai envoyé en 2046… oups. Aide-moi à reconstruire tes souvenirs avant qu'ils ne s'effacent !",
  lobby: (done: number, total: number) =>
    done === 0
      ? 'Choisis une salle. Chacune garde les souvenirs d’un domaine où l’Humanité a réussi.'
      : done < total
        ? `Bravo, ${done} futur${done > 1 ? 's' : ''} exposé${done > 1 ? 's' : ''} ! Il reste ${total - done} salle${total - done > 1 ? 's' : ''} à explorer.`
        : 'Les 4 salles sont exposées ! Ton musée des futurs est complet. Tu peux rejouer pour découvrir d’autres futurs.',
  roomEnter: (title: string, introDone: boolean, nextYear: string) =>
    introDone
      ? `Salle ${title}. La porte ${nextYear} t'attend. Attention, ce souvenir est brouillé…`
      : `Salle ${title}. Commençons par le passé : la première porte contient de vrais souvenirs.`,
  introDoor: 'Tout ce que tu vas voir s’est vraiment passé entre 2006 et 2026. Ouvre bien les yeux !',
  futureDoor: (year: number) => pick([
    `Le souvenir de ${year} est abîmé. Complète-le… mais réfléchis : chaque choix change la suite.`,
    `${year}… Je capte des fragments. À toi de remplir les trous !`,
    `Mes données de ${year} sont corrompues. Quel futur choisis-tu ?`,
  ]),
  good: () => pick([
    'Excellent ! Ce futur brille.',
    'Oui ! Je m’en souviens maintenant !',
    'Une avancée ! Les humains de 2046 te disent merci.',
  ]),
  bad: () => pick([
    'Aïe… ce futur a mal tourné. Mais tout n’est pas perdu.',
    'Hmm, ce souvenir est sombre. La prochaine porte peut réparer ça.',
    'Une crise… Pourtant, en 2046, l’Humanité avait trouvé une solution.',
  ]),
  ending: (score: number) =>
    [
      'Ce n’est pas le futur que j’ai vu… Réessayons ensemble !',
      'Un futur difficile, mais l’Humanité tient bon.',
      'Pas mal du tout ! Un futur solide.',
      'Incroyable ! C’est exactement le futur que j’ai vu !',
    ][score],
}
