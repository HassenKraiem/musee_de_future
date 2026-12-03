import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { setSoundEnabled } from './sound'

export interface Settings {
  reducedMotion: boolean
  highContrast: boolean
  dyslexiaFont: boolean
  textScale: 1 | 1.25 | 1.5
  narration: boolean
  sound: boolean
  /** Show the 3D museum. Turned off automatically when WebGL is unavailable. */
  mode3d: boolean
}

const STORAGE_KEY = 'musee-des-futurs:settings'

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

function defaults(): Settings {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  return {
    reducedMotion,
    highContrast: window.matchMedia?.('(prefers-contrast: more)').matches ?? false,
    dyslexiaFont: false,
    textScale: 1,
    narration: false,
    sound: true,
    mode3d: hasWebGL() && !reducedMotion,
  }
}

function load(): Settings {
  const base = defaults()
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    const merged = { ...base, ...saved }
    if (!hasWebGL()) merged.mode3d = false
    return merged
  } catch {
    return base
  }
}

const SettingsContext = createContext<{
  settings: Settings
  update: (patch: Partial<Settings>) => void
} | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('reduced-motion', settings.reducedMotion)
    root.classList.toggle('high-contrast', settings.highContrast)
    root.classList.toggle('dyslexia', settings.dyslexiaFont)
    root.style.setProperty('--text-scale', String(settings.textScale))
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Ignore: settings just won't persist.
    }
    if (!settings.narration) window.speechSynthesis?.cancel()
    setSoundEnabled(settings.sound)
  }, [settings])

  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }))
  return <SettingsContext.Provider value={{ settings, update }}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}
