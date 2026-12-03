# Musée des Futurs — Nuit de l'Info 2026

> « Créez votre musée des réussites de l'Humanité » (sujet 2026, 20ème édition)

An **illustrated storytelling game**. Painted full-screen scenes come alive (sunbeams, dust, flickering lamps,
fluttering pages, slow camera drift), and the story is told by Mémo, the museum's archivist, in an adventure-game
dialogue box.

1. **Prologue** (attic): a strange machine answers « écris n'importe quoi », throws you to 2046, then back to 2026.
2. **Lobby**: the rotunda with **4 doors**: Santé, Planète, Espace, Société.
3. **Each room**: 5 objects to examine, in order:
   - the great book: **real achievements 2006–2026** (archive photos pinned in the scene);
   - the clock (2030), the map (2035), the mirror (2040): **corrupted memories**: a sentence with erased words,
     **2 choices**, one good and one bad; the next memory depends on the previous choice; the room lights up or
     darkens with your choices;
   - the window: **2046**, your ending (4 possible per room), exhibited in the **Galerie des futurs**.

**Art**: see `docs/ART-BRIEF.md`. The two current paintings are placeholders (commercial game art, local
development only, git-ignored): replace them before publishing. Scenes, hotspot positions and light sources are
configured in `src/content/scenes.json`; the story in `src/content/rooms/*.json`.

## Stack (100% free)

| | |
|---|---|
| App | Vite + React + TypeScript |
| Scenes | painted images + CSS/canvas animation layers (no 3D) |
| Backend (optional) | Supabase free tier: choice stats + live gallery |
| Hosting | Vercel / Netlify / Cloudflare Pages |

The 3D museum is a decorative layer. All gameplay lives in an accessible HTML overlay, and there is a full
**2D mode** (automatic without WebGL or with reduced motion, or switchable in the ⚙ Accessibilité panel).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build in dist/
```

## Supabase (optional, ~5 min)

1. Create a free project on supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Copy `.env.example` to `.env.local` and fill in the Project URL and anon key (Project Settings → API).

Without these variables the game works normally; stats and the live feed are just hidden.
Note: free projects pause after ~1 week of inactivity; the game keeps working if that happens.

## Deploy on Vercel (free)

1. Push this folder to GitHub.
2. vercel.com → *Add New Project* → import the repo (Vite is auto-detected).
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in *Environment Variables* (optional) → Deploy.

## Accessibility

- Full keyboard play: Tab / Enter, Esc closes a door, focus moves into each opened door.
- Glitch effects are visual only; screen readers read the clean sentence, with gaps announced as « mot effacé ».
- Settings: reduced motion, high contrast, OpenDyslexic font, text size, voice narration (Web Speech API, fr-FR),
  3D on/off. `prefers-reduced-motion` and `prefers-contrast` are respected by default.

