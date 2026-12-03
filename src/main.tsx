import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/lora/400.css'
import '@fontsource/lora/600.css'
import '@fontsource/lora/400-italic.css'
import '@fontsource/opendyslexic/400.css'
import '@fontsource/opendyslexic/700.css'
import './index.css'
import './game/game.css'
import App from './App.tsx'
import { SettingsProvider } from './lib/settings'
import { GuideProvider } from './lib/guide'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <GuideProvider>
        <App />
      </GuideProvider>
    </SettingsProvider>
  </StrictMode>,
)
