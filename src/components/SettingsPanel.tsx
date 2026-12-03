import { useEffect, useRef } from 'react'
import { hasWebGL, useSettings, type Settings } from '../lib/settings'

interface Props {
  open: boolean
  onClose: () => void
  onResetAll: () => void
}

export function SettingsPanel({ open, onClose, onResetAll }: Props) {
  const { settings, update } = useSettings()
  const ref = useRef<HTMLDialogElement>(null)
  const webgl = hasWebGL()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const toggle = (key: keyof Settings, label: string, hint?: string, disabled = false) => (
    <label className="toggle">
      <input
        type="checkbox"
        checked={Boolean(settings[key])}
        disabled={disabled}
        onChange={(e) => update({ [key]: e.target.checked })}
      />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  )

  return (
    <dialog ref={ref} className="settings" onClose={onClose} aria-labelledby="settings-title">
      <h2 id="settings-title">Accessibilité & réglages</h2>
      {toggle('mode3d', 'Musée en 3D', webgl ? 'Désactive pour une version 2D plus légère.' : 'WebGL indisponible : version 2D.', !webgl)}
      {toggle('reducedMotion', 'Réduire les animations', 'Supprime les effets de glitch et de mouvement.')}
      {toggle('highContrast', 'Contraste élevé')}
      {toggle('dyslexiaFont', 'Police adaptée à la dyslexie', 'OpenDyslexic')}
      {toggle('narration', 'Narration vocale', 'Lit les textes à voix haute (synthèse vocale du navigateur).')}

      <fieldset className="text-size">
        <legend>Taille du texte</legend>
        {([1, 1.25, 1.5] as const).map((s) => (
          <label key={s}>
            <input type="radio" name="text-scale" checked={settings.textScale === s} onChange={() => update({ textScale: s })} />
            {s === 1 ? 'Normale' : s === 1.25 ? 'Grande' : 'Très grande'}
          </label>
        ))}
      </fieldset>

      <div className="actions">
        <button
          className="btn btn--ghost btn--small"
          onClick={() => {
            if (window.confirm('Effacer toute ta progression et ta galerie ?')) onResetAll()
          }}
        >
          Effacer ma progression
        </button>
        <button className="btn btn--primary" onClick={onClose}>
          Fermer
        </button>
      </div>
    </dialog>
  )
}
