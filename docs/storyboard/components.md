# Interactive components — image prompts (provide your own art)

These are the objects the player **walks to and activates** to enter a story/choice mode (like the portal image you already provided: `public/scenes/portal.webp`).
Each component below has: where it is, what it does, the file name, the format, and a paste-ready IMAGE prompt.

Use the same `[THEME]` you chose in [prompts.md](prompts.md) (T1 painted · T2 flat 2D · T3 watercolour · T4 pixel art · T5 low-poly 3D) so the objects match the GIFs.

## Format rules (important for clean integration)

| Kind | Background | Size | Why |
|---|---|---|---|
| **Glowing / energy things** (portals, crystals, holograms, light effects) | **pure black** `#000000` | 1024×1024 PNG/WebP | Black disappears automatically (additive blending), exactly like your portal |
| **Solid objects** (book, tank, tree, telescope…) | **transparent** (PNG with alpha) — or plain white if your tool can't do transparency, I'll cut it out | 1024×1024 PNG (object centred, feet/base at the bottom, ~10 % margin) | Placed as an upright sprite in the 3D room and in the 2D scene |
| Camera view | **three-quarter front view, slightly from above** (the game camera looks down at ~35°) | | So the object sits correctly in the room |

- One object per image, **no text, no frame, no floor shadow** (the game adds its own shadow and glow).
- Don't draw the "selected / locked / done" states: the game adds the gold glow, the lock and the teal "done" tint itself.
- Save files under the exact names below in `public/components/`. Tell me when they're there: plugging them in is a small code change (each 3D object is swapped for your image).

---

## 1. Lobby

### 1.1 Central time portal — ✅ provided
`public/scenes/portal.webp` (your image). Used for the giant portal and, re-coloured, for the 4 room portals and the exit portals.

### 1.2 Room portals (4) — optional unique versions
By default the game re-colours your portal (pink · green · blue · gold). If you want a **distinct portal per room**, provide these (black background):

| File | Room | IMAGE prompt |
|---|---|---|
| `portal-sante.webp` | Santé | `[THEME]. A swirling circular time portal of pink and rose-gold energy, spiral arms of light made of tiny glowing DNA strands and cells, bright white core, sparks and fine lightning at the rim, isolated on a pure black background, centred, no text` |
| `portal-planete.webp` | Planète & Climat | `[THEME]. A swirling circular time portal of emerald and golden energy, spiral arms made of glowing leaves, pollen and tiny water droplets, bright white core, sparks at the rim, isolated on a pure black background, centred, no text` |
| `portal-espace.webp` | Espace | `[THEME]. A swirling circular time portal of deep blue and violet energy like a spiral galaxy, tiny stars and planets caught in the spiral arms, bright white core, sparks at the rim, isolated on a pure black background, centred, no text` |
| `portal-societe.webp` | Société & Numérique | `[THEME]. A swirling circular time portal of golden and cyan energy, spiral arms made of glowing data streams, tiny light dots and network lines, bright white core, sparks at the rim, isolated on a pure black background, centred, no text` |

### 1.3 Portal arch frame (optional)
`portal-arch.png` (transparent) — the marble arch the portals sit in.
`[THEME]. A tall ornate museum archway of cream marble and polished brass, carved reliefs on the keystone, two slender columns, the opening empty and fully transparent, three-quarter front view slightly from above, isolated on a transparent background, no text`

---

## 2. Shared interaction elements (all rooms)

| File | What | Background | IMAGE prompt |
|---|---|---|---|
| `marker-crystal.webp` | Floating crystal above each usable object ("you can interact here") | black | `[THEME]. A small floating octahedral crystal of warm golden light, faceted and glowing from inside, soft halo and a few sparkles around it, isolated on a pure black background, centred, no text` |
| `marker-ring.webp` | Glowing ring on the floor where the traveller stands to activate | black | `[THEME]. A thin glowing circular floor ring of golden light seen from above at a slight angle, with tiny runes of light along it and soft sparkles, isolated on a pure black background, no text` |
| `exit-portal.webp` | Floor portal at each room's entrance (back to the lobby) | black | `[THEME]. A swirling time portal lying flat on the floor seen from above at an angle, spiral of white-gold energy with sparks rising from it, isolated on a pure black background, no text` |
| `window-2046.webp` | The "window on 2046" on each room's back wall (the ending) | black | `[THEME]. A round ornate brass-framed window opening onto a swirl of golden light and a faint glimpse of a radiant future city, warm glow spilling out, front view, isolated on a pure black background, no text` |

---

## 3. Room components — the 5 objects that start each memory

Order = story order: **0** real memories 2006–2026 · **1** 2030 · **2** 2035 · **3** 2040 · **4** 2046 ending.

### 3.1 Santé (academy of medicine)

| # | Component | File | Bg | IMAGE prompt |
|---|---|---|---|---|
| 0 | **Le grand livre / vitrine des découvertes** (2006–2026) | `sante-0-book.png` | transparent | `[THEME]. An antique wooden lectern holding a large open leather-bound book, pages glowing softly with faint illustrations of DNA and vaccines, brass corners, a small reading lamp, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 1 | **Le caisson de verre** (2030) | `sante-1-tank.png` | transparent | `[THEME]. A tall cylindrical glass specimen tank on a brass-and-dark-wood base and cap, filled with soft glowing cyan liquid, a luminous blue DNA double helix floating inside, tiny bubbles, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 2 | **La colonne centrale** (2035) | `sante-2-column.png` | transparent | `[THEME]. A tall wide glass column on a round brass base, a large glowing pink-and-cyan DNA double helix rotating inside, light shaft from above, elegant museum centrepiece, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 3 | **Le corps de verre** (2040) | `sante-3-body.png` | transparent | `[THEME]. A tall cylindrical glass tank on a brass base containing a calm standing human figure made of soft cyan light, translucent, peaceful, glowing veins of light, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 4 | **La fenêtre sur 2046** | uses `window-2046.webp` | black | — (or a Santé version: `[THEME]. A round brass-framed window opening onto golden light and a glimpse of a serene future hospital garden, …` same rules) |

### 3.2 Planète & Climat (glass greenhouse)

| # | Component | File | Bg | IMAGE prompt |
|---|---|---|---|---|
| 0 | **L'arbre-mémoire** (2006–2026) | `planete-0-tree.png` | transparent | `[THEME]. A great old tree with a thick twisted trunk and lush round canopy, tiny golden lights glowing among the leaves like fireflies, roots spreading on a small patch of moss, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 1 | **Le parterre de fleurs** (2030) | `planete-1-flowerbed.png` | transparent | `[THEME]. A round raised flower bed with a low stone border, full of red, pink, yellow and violet flowers on slender stems, a few butterflies, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 2 | **La forêt tropicale** (2035) | `planete-2-jungle.png` | transparent | `[THEME]. A dense cluster of lush tropical plants, tall palms, broad monstera leaves and ferns, a few exotic red flowers, small mist, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 3 | **Le bassin** (2040) | `planete-3-pond.png` | transparent | `[THEME]. A round garden pond with a pale stone rim, clear blue-green water with gentle ripples, green lily pads and two pink water lilies, seen from above at an angle, isolated on a transparent background, no text` |
| 4 | **Le ciel de 2046** | uses `window-2046.webp` | black | — (or a Planète version: glimpse of a green restored forest city) |

### 3.3 Espace (planetarium)

| # | Component | File | Bg | IMAGE prompt |
|---|---|---|---|---|
| 0 | **Le globe céleste** (2006–2026) | `espace-0-globe.png` | transparent | `[THEME]. An antique celestial globe of deep blue with golden constellation lines, held in a brass armillary ring on a carved dark-wood stand, softly glowing, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 1 | **Les anneaux / l'orrery** (2030) | `espace-1-orrery.png` | transparent | `[THEME]. A brass orrery on a dark-wood pedestal, a cream ringed planet like Saturn at the centre with small planets on curved brass arms, softly lit, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 2 | **La lunette** (2035) | `espace-2-telescope.png` | transparent | `[THEME]. A slender antique navy-and-brass refracting telescope on a wooden tripod, pointing up toward the upper right, gleaming brass rings, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 3 | **Le grand télescope** (2040) | `espace-3-big-telescope.png` | transparent | `[THEME]. A large ornate observatory telescope of navy steel and polished brass on a round three-step platform of cream and gold marble, pointing up, majestic museum centrepiece, three-quarter front view slightly from above, isolated on a transparent background, no text` |
| 4 | **Le soleil de 2046** | `espace-4-sun.webp` | black | `[THEME]. A glowing golden sun sphere with soft corona and fine flares, warm radiant light, front view, isolated on a pure black background, no text` |

### 3.4 Société & Numérique (hologram gallery)

| # | Component | File | Bg | IMAGE prompt |
|---|---|---|---|---|
| 0 | **La galerie des archives** (2006–2026) | `societe-0-archive.png` | transparent | `[THEME]. A small museum wall panel with three framed archive pictures in cream frames (a first smartphone, a crowd online, a laptop), lit by a warm spotlight from above, front view slightly from above, isolated on a transparent background, no text` |
| 1 | **L'hologramme** (2030) | `societe-1-holo.webp` | black | `[THEME]. A floating holographic sphere of pink and violet light surrounded by three thin orbiting rings, glowing core, hovering above a small dark metal pedestal with a light ring, isolated on a pure black background, no text` |
| 2 | **Le mur d'écrans** (2035) | `societe-2-screens.png` | transparent | `[THEME]. A grid of six glowing floating screens (two rows of three) showing abstract charts, waveforms and circular data rings in cyan, magenta and lime, thin frames, front three-quarter view, isolated on a transparent background, no text` |
| 3 | **Le cercle de lumière** (2040) | `societe-3-circle.webp` | black | `[THEME]. A glowing circle of cyan light on the floor seen from above at an angle, concentric rings of light pulsing outward, faint light lines flowing into it, isolated on a pure black background, no text` |
| 4 | **La spirale de données** (2046) | `societe-4-spiral.webp` | black | `[THEME]. A tall spiral tower of floating glowing cyan rings of data stacked upward, thin light particles rising through it, soft cone of light, isolated on a pure black background, no text` |

---

## 4. Checklist

| File | Status |
|---|---|
| `scenes/portal.webp` | ✅ |
| `portal-sante.webp` · `portal-planete.webp` · `portal-espace.webp` · `portal-societe.webp` | ☐ optional |
| `portal-arch.png` | ☐ optional |
| `marker-crystal.webp` · `marker-ring.webp` · `exit-portal.webp` · `window-2046.webp` | ☐ |
| `sante-0-book.png` · `sante-1-tank.png` · `sante-2-column.png` · `sante-3-body.png` | ☐ |
| `planete-0-tree.png` · `planete-1-flowerbed.png` · `planete-2-jungle.png` · `planete-3-pond.png` | ☐ |
| `espace-0-globe.png` · `espace-1-orrery.png` · `espace-2-telescope.png` · `espace-3-big-telescope.png` · `espace-4-sun.webp` | ☐ |
| `societe-0-archive.png` · `societe-1-holo.webp` · `societe-2-screens.png` · `societe-3-circle.webp` · `societe-4-spiral.webp` | ☐ |

**Total:** 25 images needed (+5 optional).
