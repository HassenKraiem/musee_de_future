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

## Terminal version (défi « curl-moi ça »)

The same museum, served as 80-column UTF-8 text to `curl`, `wget`, HTTPie, PowerShell… Browsers still get
the normal site at the same addresses. **Step-by-step guide (French, for the jury): [`terminal/README.md`](terminal/README.md).**

```bash
curl -sL https://musee-de-future.vercel.app/                       # accueil : propos + commandes
curl -sL https://musee-de-future.vercel.app/salle/espace           # le grand livre 2006–2026 + 1er souvenir brouillé
curl -sL -d choix=A https://musee-de-future.vercel.app/salle/espace  # réparer un souvenir (écrit dans Supabase)
curl -sL https://musee-de-future.vercel.app/galerie                # futurs exposés, web + terminal
curl -sL https://musee-de-future.vercel.app/archives               # frise 2006 → 2046 (82 évènements)
curl -sN https://musee-de-future.vercel.app/machine                # animation (~6 s)
curl -sL https://musee-de-future.vercel.app/jouer | sh             # LE JEU : hall, portails, salles, traveller au clavier
```

**The playable game** (`terminal/game.ts`, `terminal/canvas.ts`): the web game as a top-down 2D world in 80×24
coloured cells — prologue (machine, warp to 2046, visions, temporal error, Mémo), the hall with its four portals,
each room with its five objects, the grand livre, the corrupted memories with A/B choices, the 2046 endings and
the gallery. The traveller is the web character drawn in half-block pixels. `/jouer` serves a tiny POSIX
launcher that puts the terminal in raw mode and sends each key (as hex) to `POST /jeu`; the server draws every
frame and streams animations (iris transitions, warp, glitch, sparkles). Progress lives in a cookie jar
(like localStorage on the web), so it works on serverless hosting; choices and endings go to Supabase like the web game.

- `terminal/`: framework-free renderer (standard `Request` → `Response`). It reads the same JSON content and
  calls the same engine (`src/engine/resolve.ts`) as the web game.
- `middleware.ts`: Vercel Routing Middleware. A terminal User-Agent, or an `Accept` without `text/html`, gets
  text; anything else falls through to the Vite site. `?format=text|html` forces a side, `?couleur=non` strips colours.
- `npm run dev`: the Vite dev server serves the terminal version too (`curl localhost:5173`).
- Shared state: `-d choix=…` writes the same `choice_events` / `runs` rows as the web game, so the
  « X % des visiteurs » stats and the live list in the web *Galerie des futurs* show terminal visitors
  (tagged `>_ terminal`). Run the last line of `supabase/schema.sql` once to add `runs.source`.
  Without Supabase the terminal falls back to an in-memory store (fine locally, not shared on Vercel).

## Serveur MCP (défi « IA qu'à demander »)

Any AI assistant (Claude, ChatGPT, Cursor, Copilot, a local model…) can **visit the museum like a real visitor**
through the [Model Context Protocol](https://modelcontextprotocol.io): read the rooms and the 2006–2046 timeline,
see what real visitors chose, **play a room and exhibit its future in the public gallery** (tagged « 🤖 IA »,
live on the web site and in the terminal), and ask the museum's AI curator.

**Endpoint (Streamable HTTP, stateless):** `https://musee-de-future.vercel.app/api/mcp` (local: `http://localhost:5173/api/mcp`)

> **Pour le jury :** guide pas à pas dans [`mcp/README.md`](mcp/README.md). En bref : ouvrez `https://musee-de-future.vercel.app/api/mcp` dans un navigateur. La page explique comment brancher votre IA
> en une minute (boutons « Copier »), propose 3 prompts prêts à coller et un lien vers le conservateur IA du site
> (`https://musee-de-future.vercel.app/ai`) si vous n'avez pas de client MCP sous la main. Le serveur expose aussi 3 prompts MCP
> (`exposer_un_futur`, `visite_guidee`, `quiz_du_futur`) visibles dans le menu des clients comme Claude Desktop.

### Connect a client

```bash
# Claude Code
claude mcp add --transport http musee-des-futurs https://musee-de-future.vercel.app/api/mcp

# MCP Inspector (browse and call the tools by hand)
npx @modelcontextprotocol/inspector   # Transport: Streamable HTTP, URL: https://musee-de-future.vercel.app/api/mcp
```

Claude Desktop / Cursor / any client that only speaks stdio (`claude_desktop_config.json`, `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "musee-des-futurs": { "command": "npx", "args": ["-y", "mcp-remote", "https://musee-de-future.vercel.app/api/mcp"] }
  }
}
```

Claude.ai / ChatGPT (custom connectors): add `https://musee-de-future.vercel.app/api/mcp` as a remote MCP server URL.

Then just ask: *« Fais-moi visiter le Musée des Futurs »*, *« Joue la salle planète en choisissant le futur le plus
optimiste et expose-le »*, *« Le musée parle-t-il de Mars ? »*, *« Qu'ont choisi les visiteurs dans la salle espace ? »*.

### Tools

| Tool | What it does | Kind |
|---|---|---|
| `list_rooms` | The 4 rooms and how a visit works. Call first. | read |
| `explore_room` | A room's real history (2006–2026) and its 3 future doors with the A/B choices (good/bad not revealed). | read |
| `search_timeline` | Search the 82-event timeline by keywords, years, category, status (fait / recherche / prevision / fiction). | read |
| `get_event` | Full text of one event: chapters, key figures, hidden fact. | read |
| `visitor_stats` | Live share of real visitors per choice and per ending (Supabase). | read |
| `recent_gallery` | Latest futures exhibited, with their origin: web, terminal or IA. | read |
| `play_future` | Plays 3 choices and tells the 2046 ending; **after the user's confirmation**, exhibits it in the public gallery. | **write** |
| `ask_curator` | Natural-language question to the museum's AI curator (Groq), answered only from the site's content. | AI |

### Security: the AI cannot break the museum

- **Confirmation before acting.** `play_future` never writes on the first call: it returns a preview and a
  `confirm_token`, an HMAC signature bound to that exact room + choices and valid 10 minutes (stateless, works
  across serverless instances). The AI must show the preview and call again with the token after the user agrees.
  Forged, expired or reused-for-other-choices tokens are rejected. In the web chat, the write only happens when
  the visitor clicks « Exposer ».
- **Nothing destructive exists.** No tool updates or deletes; the database only accepts inserts (Supabase RLS), and
  every value is checked twice: zod schemas on the MCP side, `check` constraints in Postgres.
- **Input checks.** Enumerated rooms and choices, length limits, control / invisible Unicode characters stripped.
- **Prompt injection.** Free text sent to the AI curator first goes through Meta's *Llama Prompt Guard 2* (on Groq);
  above 0.5 it is refused. The curator prompt treats visitor text as a quoted question, answers only from the
  museum's content, and tool results are passed as data, never as instructions.
- **Rate limits.** 120 MCP requests/min, 20 AI questions/10 min and 10 exhibited futures/hour per client.
- **Optional private mode.** Set `MCP_TOKEN` on Vercel to require `Authorization: Bearer <token>` on `/api/mcp`.

### AI (Groq)

The curator and the in-site chat (« Conservateur IA » button, `api/ask.ts`) use the **same tools** as the MCP server,
through Groq tool calling. If the chosen model hits Groq's per-minute quota, the request falls back to the next
model (each model has its own quota).

**Model choice.** Three Groq models that support tool calling were benchmarked with `scripts/eval-models.mjs`
on 12 scenarios (right tool, right arguments, faithful answer, answers in the user's language, refuses
off-topic requests, never claims to have saved without the visitor's click, picks the best / worst choices
when asked), 3 rounds each, calls spaced out to stay under the free-tier quota:

| Model | Score | Avg latency | p90 | Notes |
|---|---|---|---|---|
| **`qwen/qwen3.8-27b`** (default) | **36/36** | 1.8 s | 4.1 s | reliable tool use, answers in the user's language |
| `openai/gpt-oss-20b` | 27/36 | 0.9 s | 1.4 s | fastest, but picks wrong choices for "most optimistic / worst" |
| `openai/gpt-oss-120b` | 26/36 | 1.3 s | 2.0 s | answers English questions in French, one malformed tool call |

Fallback order: qwen → gpt-oss-20b → gpt-oss-120b. The tools without AI answer in 2–35 ms; the prompt-guard
check runs in parallel with the model to avoid an extra round trip.

### Files and environment

- `mcp/museum.ts`: the museum as plain functions (shared by MCP and the chat), on the same content and engine as the game.
- `mcp/server.ts`: MCP tool definitions. `mcp/security.ts`: tokens, rate limits, prompt guard. `mcp/groq.ts`: curator + agent.
- `api/mcp.ts`, `api/ask.ts`: Vercel functions on the Node.js runtime (also served by `npm run dev`).
- `scripts/test-mcp.mjs [url] [--read-only]`: end-to-end test with the official MCP client (tools, prompts, security); `--read-only` skips the real write.
- `mcp/guide.ts`: the guide page a browser gets on `GET /api/mcp`.
- `scripts/eval-models.mjs [baseUrl] [rounds]`: the model benchmark (needs `ALLOW_MODEL_OVERRIDE=1` on the dev server).

| Variable | |
|---|---|
| `GROQ_API_KEY` | required for `ask_curator`, the chat and the prompt guard (never commit it) |
| `GROQ_MODEL` | optional, overrides the default model |
| `MCP_SECRET` | optional, secret that signs confirmation tokens (defaults to `GROQ_API_KEY`) |
| `MCP_TOKEN` | optional, makes `/api/mcp` private |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | shared state (same as the game). Run the last lines of `supabase/schema.sql` to allow `source = 'mcp'`. |

## Accessibility

- Full keyboard play: Tab / Enter, Esc closes a door, focus moves into each opened door.
- Glitch effects are visual only; screen readers read the clean sentence, with gaps announced as « mot effacé ».
- Settings: reduced motion, high contrast, OpenDyslexic font, text size, voice narration (Web Speech API, fr-FR),
  3D on/off. `prefers-reduced-motion` and `prefers-contrast` are respected by default.

