// The page a browser gets on GET /api/mcp: how to plug an AI into the museum in one minute (for visitors and the jury).

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const PROMPTS = [
  {
    title: 'Jouer et exposer un futur (action)',
    text: "Joue la salle planète du Musée des Futurs en choisissant le futur le plus optimiste à chaque porte, raconte-moi ce qui se passe, puis expose ce futur dans la galerie publique.",
  },
  {
    title: 'Visite guidée',
    text: 'Fais-moi une visite guidée du Musée des Futurs : les 4 salles, un événement marquant de la frise et ce que les vrais visiteurs ont choisi.',
  },
  {
    title: 'Quiz',
    text: "Fais-moi un quiz de 3 questions sur la frise du Musée des Futurs : je dois deviner si chaque événement est un fait réel, une prévision ou une fiction.",
  },
]

export function guideHtml(origin: string) {
  const endpoint = `${origin}/api/mcp`
  const copy = (value: string, label = 'Copier') =>
    `<div class="copy"><code>${esc(value)}</code><button type="button" data-copy="${esc(value)}">${label}</button></div>`
  const desktop = JSON.stringify({ mcpServers: { 'musee-des-futurs': { command: 'npx', args: ['-y', 'mcp-remote', endpoint] } } }, null, 2)

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Musée des Futurs · Serveur MCP</title>
<style>
  :root { --bg: #120b06; --panel: #1e140b; --line: #6b4a1f; --gold: #d9a85b; --hi: #f6d9a0; --text: #f3e6cf; --muted: #c4b08f; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.55 Georgia, 'Times New Roman', serif; }
  main { max-width: 860px; margin: 0 auto; padding: 32px 16px 64px; }
  h1 { font-size: clamp(1.6rem, 4vw, 2.3rem); color: var(--hi); margin: 0 0 6px; letter-spacing: .02em; }
  h2 { color: var(--hi); font-size: 1.2rem; margin: 0 0 10px; }
  .lead { color: var(--muted); margin: 0 0 24px; }
  .step { background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 18px; margin: 0 0 16px; }
  .num { display: inline-grid; place-items: center; width: 28px; height: 28px; margin-right: 8px; border-radius: 50%; background: var(--gold); color: #1a1008; font-weight: 700; }
  .copy { display: flex; gap: 8px; align-items: stretch; margin: 8px 0; }
  code, pre { font: 13px/1.5 ui-monospace, Menlo, Consolas, monospace; }
  .copy code { flex: 1; min-width: 0; overflow-x: auto; white-space: nowrap; padding: 9px 10px; background: #0b0704; border: 1px solid var(--line); border-radius: 4px; color: var(--hi); }
  pre { margin: 8px 0; padding: 10px; overflow-x: auto; background: #0b0704; border: 1px solid var(--line); border-radius: 4px; color: var(--hi); }
  button { font: 600 13px Georgia, serif; color: #1a1008; background: var(--gold); border: 0; border-radius: 4px; padding: 0 14px; cursor: pointer; white-space: nowrap; }
  button:hover, button:focus-visible { background: var(--hi); }
  details { margin: 10px 0; border-top: 1px solid #3a2812; padding-top: 10px; }
  summary { cursor: pointer; color: var(--hi); }
  .prompt { margin: 12px 0; }
  .prompt b { color: var(--hi); }
  .prompt .copy code { white-space: normal; }
  a { color: var(--hi); }
  .cta { display: inline-block; margin-top: 6px; padding: 10px 16px; border-radius: 4px; background: var(--gold); color: #1a1008; text-decoration: none; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td { border-top: 1px solid #3a2812; padding: 7px 6px; vertical-align: top; }
  td:first-child { white-space: nowrap; color: var(--hi); font-family: ui-monospace, Menlo, monospace; font-size: 13px; }
  .tag { font: 600 11px ui-monospace, monospace; padding: 1px 6px; border-radius: 3px; background: #f2c94c; color: #2a1d05; }
  ul { padding-left: 20px; margin: 6px 0; }
</style>
</head>
<body>
<main>
  <h1>✦ Musée des Futurs · serveur MCP</h1>
  <p class="lead">Branchez votre IA (Claude, ChatGPT, Cursor…) sur le musée : elle visite les salles, lit la frise 2006 → 2046,
  consulte les choix des visiteurs, joue une salle et <b>expose son futur dans la galerie publique</b>, en direct sur le site et dans le terminal.</p>

  <section class="step">
    <h2><span class="num">1</span>Brancher votre IA</h2>
    <p>Adresse du serveur (Streamable HTTP) :</p>
    ${copy(endpoint)}
    <details open><summary><b>Claude Code</b> (une commande)</summary>
      ${copy(`claude mcp add --transport http musee-des-futurs ${endpoint}`)}
      <p>Puis lancez <code>claude</code> et collez un prompt de l'étape 2.</p>
    </details>
    <details><summary><b>Claude.ai / ChatGPT</b> (connecteur personnalisé)</summary>
      <p>Paramètres → Connecteurs → Ajouter un connecteur personnalisé → collez l'adresse du serveur ci-dessus.</p>
    </details>
    <details><summary><b>Claude Desktop / Cursor</b> (fichier de configuration)</summary>
      <p>Dans <code>claude_desktop_config.json</code> ou <code>.cursor/mcp.json</code> (Node.js requis), puis redémarrez l'application :</p>
      <pre>${esc(desktop)}</pre>
      <button type="button" data-copy="${esc(desktop)}">Copier la configuration</button>
    </details>
    <details><summary><b>MCP Inspector</b> (tester les outils à la main, sans IA)</summary>
      ${copy('npx @modelcontextprotocol/inspector')}
      <p>Transport : <b>Streamable HTTP</b>, URL : l'adresse du serveur → Connect → Tools.</p>
    </details>
  </section>

  <section class="step">
    <h2><span class="num">2</span>Demander quelque chose</h2>
    ${PROMPTS.map((p) => `<div class="prompt"><b>${esc(p.title)}</b>${copy(p.text)}</div>`).join('')}
    <p>Dans Claude Desktop, ces scénarios existent aussi tout prêts dans le menu des prompts : <code>exposer_un_futur</code>, <code>visite_guidee</code>, <code>quiz_du_futur</code>.</p>
  </section>

  <section class="step">
    <h2><span class="num">3</span>Voir le résultat</h2>
    <p>L'IA montre d'abord un aperçu et <b>demande votre accord</b> avant d'écrire quoi que ce soit. Après votre « oui », le futur apparaît en direct :</p>
    <ul>
      <li>sur le site : <a href="${esc(origin)}/">${esc(origin)}</a> → <b>Galerie des futurs</b> (tag <span class="tag">🤖 IA</span>) ;</li>
      <li>dans le terminal : <code>curl -sL ${esc(origin)}/galerie</code> (tag <b>◆ IA mcp</b>).</li>
    </ul>
    <p>Pas de client IA sous la main ? Essayez le même agent directement sur le site :</p>
    <a class="cta" href="${esc(origin)}/?ia=1">Ouvrir le conservateur IA du site</a>
  </section>

  <section class="step">
    <h2>Les outils</h2>
    <table>
      <tr><td>list_rooms</td><td>Les 4 salles et le principe de la visite.</td></tr>
      <tr><td>explore_room</td><td>L'histoire réelle 2006-2026 d'une salle et ses 3 portes du futur (choix A/B).</td></tr>
      <tr><td>search_timeline</td><td>Recherche dans la frise (mots-clés, années, statut : fait, recherche, prévision, fiction).</td></tr>
      <tr><td>get_event</td><td>Un événement en entier : chapitres, chiffres clés, anecdote cachée.</td></tr>
      <tr><td>visitor_stats</td><td>Ce que les vrais visiteurs ont choisi, en direct.</td></tr>
      <tr><td>recent_gallery</td><td>Les derniers futurs exposés (web, terminal ou IA).</td></tr>
      <tr><td>play_future <span class="tag">écriture</span></td><td>Joue 3 choix, raconte 2046, puis expose le futur dans la galerie publique <b>après confirmation</b> (jeton signé, 10 min).</td></tr>
      <tr><td>ask_curator</td><td>Le conservateur IA (Groq) répond à partir du contenu du musée.</td></tr>
    </table>
    <p><b>Sécurité :</b> confirmation obligatoire avant toute écriture (jeton HMAC lié aux choix), aucun outil de modification ou suppression,
    entrées validées, limites de débit, filtre anti prompt-injection (Llama Prompt Guard 2).</p>
  </section>
</main>
<script>
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-copy]')
    if (!b) return
    const label = b.textContent
    const done = () => { b.textContent = 'Copié ✓'; setTimeout(() => (b.textContent = label), 1400) }
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, () => {})
    else {
      const t = document.createElement('textarea'); t.value = b.dataset.copy; document.body.appendChild(t); t.select()
      try { document.execCommand('copy'); done() } catch {}
      t.remove()
    }
  })
</script>
</body>
</html>`
}
