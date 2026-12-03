import { useEffect } from 'react'
import { useSettings } from './settings'

export function speak(text: string) {
  const synth = window.speechSynthesis
  if (!synth) return
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'fr-FR'
  u.rate = 1
  synth.speak(u)
}

/** Reads `text` aloud whenever it changes, if narration is enabled. */
export function useNarration(text: string | null | undefined) {
  const { settings } = useSettings()
  useEffect(() => {
    if (settings.narration && text) speak(text)
  }, [text, settings.narration])
}
