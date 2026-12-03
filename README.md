# Musée des Futurs — Nuit de l'Info 2026

> « Créez votre musée des réussites de l'Humanité » (sujet 2026, 20ème édition)

A browser game. You come back from 2046 and your memories are fading. In the museum lobby, pick one of 4 themed rooms
(**Santé, Planète & Climat, Espace, Société & Numérique**). Each room has 5 doors:

1. **2006 – 2026**: storytelling of *real* achievements, ending with the challenge:
   *« L'Humanité a trouvé une solution… Et toi, sauras-tu faire de même ? »*
2. **2030 → 2035 → 2040**: a glitched memory with gaps and **2 choices** (one good, one bad). The next door's event
   depends on whether the previous choice was good or bad.
3. **2046**: the ending is chosen by the number of good choices (0–3) and becomes an exhibit in the
   *Galerie des futurs*.

## Stack (100% free)

| | |
|---|---|
| App | Vite + React + TypeScript |
| 3D | three.js via @react-three/fiber + drei, GSAP camera moves |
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

## Writing content (no code needed)

All story text lives in `src/content/rooms/*.json`. Each future door has variants:

```jsonc
{
  "year": 2035,
  "variants": [
    { "when": { "prevGood": true },  "glitch": "En 2035, … {0} … {1}.", "choices": [ /* 2 choices */ ] },
    { "when": { "prevGood": false }, "glitch": "…", "choices": [ /* 2 choices */ ] }
  ]
}
```

Rules:
- The 2030 door has a single variant with `"prevGood": null`.
- Each variant has exactly **2 choices**: one `"good": true` and one `"good": false`. Mix their order (A/B).
- `fills` must contain one entry per gap (`{0}`, `{1}`…).
- `endings` need one entry per score 0, 1, 2, 3.

## Accessibility

- Full keyboard play: Tab / Enter, Esc closes a door, focus moves into each opened door.
- Glitch effects are visual only; screen readers read the clean sentence, with gaps announced as « mot effacé ».
- Settings: reduced motion, high contrast, OpenDyslexic font, text size, voice narration (Web Speech API, fr-FR),
  3D on/off. `prefers-reduced-motion` and `prefers-contrast` are respected by default.

## Project structure

```
src/
  content/rooms/*.json   story content (4 rooms)
  engine/                types, game state reducer (localStorage), path/ending resolution
  components/            accessible 2D overlay: Lobby, RoomView, IntroDoor, FutureDoor, EndingDoor, GlitchText…
  scene3d/               three.js museum: lobby, room hall, doors, camera rig
  lib/                   settings, narration, Supabase client
supabase/schema.sql      tables, RLS policies, stats view
```
