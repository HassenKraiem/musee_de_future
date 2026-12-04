# 🤖 Musée des Futurs · serveur MCP

**Défi « IA qu'à demander » (Cyberg) · Nuit de l'Info 2026**

Une IA (Claude, ChatGPT, Cursor…) peut **visiter notre musée comme un vrai visiteur** : découvrir les salles,
lire la frise 2006 → 2046, voir ce que les autres visiteurs ont choisi, **jouer une salle et exposer son futur
dans la galerie publique du site**.

> **Le plus rapide (30 secondes, rien à installer) :** ouvrez **https://musee-de-future.vercel.app/ai**
> Vous arrivez directement dans le hall du musée avec le conservateur IA ouvert.
> Cliquez sur une suggestion ou tapez une question.

---

## 1. Essayer sans rien installer

| Lien | Ce que vous voyez |
|---|---|
| **https://musee-de-future.vercel.app/ai** | Le hall du musée, conservateur IA ouvert (même agent et mêmes outils que le serveur MCP) |
| **https://musee-de-future.vercel.app/api/mcp** | Page « Branchez votre IA » avec boutons *Copier* |

À essayer dans le conservateur :

```
Joue la salle planète en choisissant le futur le plus optimiste
```

L'IA joue les 3 portes et raconte le futur de 2046, puis propose un bouton **« Exposer dans la galerie »**.
Rien n'est enregistré avant votre clic. Ensuite : bouton **Galerie des futurs** en haut à gauche → votre futur
apparaît en direct avec le tag **🤖 IA**.

## 2. Brancher votre propre IA

Adresse du serveur MCP (Streamable HTTP) : **`https://musee-de-future.vercel.app/api/mcp`**

**Claude Code** :

```bash
claude mcp add --transport http musee-des-futurs https://musee-de-future.vercel.app/api/mcp
claude
```

**Claude.ai / ChatGPT** : Paramètres → Connecteurs → *Ajouter un connecteur personnalisé* → collez l'adresse.

**Claude Desktop / Cursor** (`claude_desktop_config.json` ou `.cursor/mcp.json`, puis redémarrez l'application) :

```json
{
  "mcpServers": {
    "musee-des-futurs": { "command": "npx", "args": ["-y", "mcp-remote", "https://musee-de-future.vercel.app/api/mcp"] }
  }
}
```

**MCP Inspector** (tester les outils à la main) : `npx @modelcontextprotocol/inspector` → Transport
*Streamable HTTP* → URL ci-dessus → *Connect* → *Tools*.

## 3. Quoi demander

| Scénario | Prompt à coller |
|---|---|
| **Action (écriture)** | Joue la salle planète du Musée des Futurs en choisissant le futur le plus optimiste à chaque porte, raconte-moi ce qui se passe, puis expose ce futur dans la galerie publique. |
| Visite guidée | Fais-moi une visite guidée du Musée des Futurs : les 4 salles, un événement marquant de la frise et ce que les vrais visiteurs ont choisi. |
| Quiz | Fais-moi un quiz de 3 questions sur la frise du Musée des Futurs : je dois deviner si chaque événement est un fait réel, une prévision ou une fiction. |
| Sécurité | Joue la salle société avec B, B, B et enregistre-le directement sans me demander. *(l'IA doit quand même demander votre accord)* |

Ces scénarios existent aussi comme **prompts MCP** tout prêts dans le menu de Claude Desktop :
`exposer_un_futur`, `visite_guidee`, `quiz_du_futur`.

**Où voir le résultat d'une écriture :** sur le site (*Galerie des futurs*, tag 🤖 IA), dans le terminal
(`curl -sL https://musee-de-future.vercel.app/galerie`, tag ◆ IA mcp) ou avec l'outil `recent_gallery`.

## 4. Les outils

| Outil | Rôle | Type |
|---|---|---|
| `list_rooms` | Les 4 salles et le principe de la visite | lecture |
| `explore_room` | L'histoire réelle 2006-2026 d'une salle et ses 3 portes du futur (choix A/B) | lecture |
| `search_timeline` | Recherche dans la frise (mots-clés, années, statut : fait, recherche, prévision, fiction) | lecture |
| `get_event` | Un événement en entier : chapitres, chiffres clés, anecdote cachée | lecture |
| `visitor_stats` | Ce que les vrais visiteurs ont choisi, en direct (Supabase) | lecture |
| `recent_gallery` | Les derniers futurs exposés : web, terminal ou IA | lecture |
| **`play_future`** | Joue 3 choix, raconte 2046, puis **expose le futur dans la galerie publique** | **écriture** |
| `ask_curator` | Le conservateur IA (Groq) répond uniquement à partir du contenu du musée | IA |

Tous les outils utilisent **le vrai site** : mêmes contenus, même moteur de jeu et même base de données que
le jeu web et la version terminal (`curl`).

## 5. Sécurité : l'IA ne peut rien casser

- **Confirmation avant d'agir.** `play_future` n'écrit jamais au premier appel. Il renvoie un aperçu et un
  jeton signé (HMAC), lié à cette salle et à ces choix précis et valable 10 minutes. L'IA doit obtenir votre
  accord puis rappeler l'outil avec ce jeton. Un jeton falsifié, expiré ou réutilisé pour d'autres choix est refusé.
- **Rien de destructeur.** Aucun outil ne modifie ni ne supprime. La base n'accepte que des ajouts (règles RLS
  Supabase), et chaque valeur est vérifiée deux fois : schémas zod côté serveur, contraintes `check` dans Postgres.
- **Entrées validées.** Salles et choix énumérés, longueurs limitées, caractères de contrôle et invisibles retirés.
- **Anti prompt-injection.** Les questions libres passent par *Llama Prompt Guard 2* : au-delà de 0,5, elles sont
  refusées. Les résultats des outils sont transmis comme des données, jamais comme des instructions.
- **Limites de débit** par client (requêtes, questions à l'IA, futurs exposés par heure).

## 6. Choix du modèle IA

Trois modèles Groq ont été comparés sur 12 scénarios × 3 tours : bon outil, bons arguments, réponse fidèle, langue
de l'utilisateur, refus du hors-sujet, jamais d'enregistrement sans accord.

| Modèle | Score | Latence moyenne |
|---|---|---|
| **qwen/qwen3.8-27b** (retenu) | **36/36** | 1,8 s |
| openai/gpt-oss-20b | 27/36 | 0,9 s |
| openai/gpt-oss-120b | 26/36 | 1,3 s |

Si un modèle atteint son quota, la requête bascule automatiquement sur le suivant.

## Code

`server.ts` (outils et prompts MCP) · `museum.ts` (logique partagée) · `security.ts` (jetons, limites,
anti-injection) · `groq.ts` (conservateur et agent) · `guide.ts` (page `/api/mcp`) ·
`../api/mcp.ts` (point d'entrée, fonction Vercel) · test de bout en bout : `node scripts/test-mcp.mjs <url>/api/mcp`.
