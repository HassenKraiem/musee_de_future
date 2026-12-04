# Storyboard — Production bible

This bible is the single reference for all 60 animations (20 decisions × Decision / Success / Failure).
Every prompt in the room files copies the blocks below **word for word**. Do not paraphrase them.
The animations accompany the existing written story; they don't replace it.

---

## 1. Style block (paste at the start of every image and animation prompt)

> **STYLE:** richly detailed fantasy-inspired digital painting, semi-realistic, grand futuristic museum architecture of marble, brass and glass, warm cinematic volumetric lighting with soft god rays and floating dust, subtle elegant futuristic technology (thin cyan light lines, soft holograms), deep perspective, painterly textures, cinematic colour grading, 16:9

## 2. Negative prompt (use wherever the tool accepts one)

> **NEGATIVE:** anime, manga, cartoon, chibi, flat vector, 3D render look, video game screenshot, neon cyberpunk, harsh saturated colours, text, letters, watermark, logo, UI, frame borders, extra limbs, deformed hands, visible face of the traveller, blood, gore, photorealistic photo

---

## 3. Characters (generate each reference sheet ONCE, then attach it as the reference image every time)

### 3.1 The Traveller (the player)

> **TRAVELLER:** a lone future time-traveller of average human build, wearing a dark navy armoured bodysuit with thin glowing cyan light seams down the chest and legs, a long open charcoal-violet coat reaching the knees with a thin lime-green glowing hem, a smooth rounded dark helmet with a curved glowing cyan visor that hides the face completely, a small antenna on the left of the helmet tipped with a lime-green light, a compact backpack with a glowing cyan time-core sphere, a cyan-lit gauntlet on the right wrist, and a small glowing cyan orb with a thin lime ring hovering near the right shoulder

- The face is **never** visible. Expression is shown through posture: head tilt, shoulders, hands.
- Proportions: realistic adult, about 1.75 m tall.
- Reference-sheet image prompt:
  > STYLE + TRAVELLER, character reference sheet, three full-body views side by side (front, left profile, back), neutral warm grey studio background, even soft lighting, standing still, arms relaxed, consistent design across views. NEGATIVE.

### 3.2 Mémo, the archivist

> **MÉMO:** a small floating archivist robot about the size of a lantern, hovering at shoulder height, with a smooth rounded ivory porcelain body trimmed with polished brass bands, a domed head with a dark glass face plate showing two large expressive cyan eye-lights, a thin brass antenna tipped with a small golden light, two short rounded brass arms, and a soft cyan glow beneath it instead of legs

- Emotions come from the eye-lights: round = curious, upward arcs = happy, flat lines = worried, flickering = glitch or alarm.
- It always floats near the traveller's right shoulder unless the scene says otherwise.
- Reference-sheet image prompt:
  > STYLE + MÉMO, character reference sheet, three views side by side (front, side, three-quarter back), neutral warm grey studio background, soft even lighting, plus a row of four small head close-ups showing eye-light expressions: curious round eyes, happy upward arcs, worried flat lines, flickering glitched eyes. NEGATIVE.

### 3.3 Background people

Anonymous silhouettes or figures seen from behind or far away (researchers in white coats, citizens, astronauts). **Never** more than 2 moving figures per clip besides the traveller and Mémo.

---

## 4. Environments (fixed descriptions, copied word for word)

> **LOBBY:** a grand circular rotunda under a glass dome of iron ribs, cream and gold marble columns and arches, carved reliefs above each arch, four arches holding swirling time portals (pink, green, blue, gold), a huge swirling blue-and-gold time portal floating above a central console, a ring of white desks with glowing screens, a polished marble floor inlaid with dark and teal rings

> **ROOM SANTÉ:** a tall academy-of-medicine hall of cream marble and brass under a skylight, rows of tall cylindrical glass tanks glowing soft cyan holding luminous specimens (a DNA helix, a human figure made of light, crystalline cells), a central glass column with a slowly turning pink-and-cyan DNA double helix in a shaft of sunlight, a wooden lectern with an open book, a tiled marble floor with a teal inlaid line

> **ROOM PLANÈTE:** a vast glass-dome greenhouse with thin iron ribs, golden afternoon sun streaming through the glass, a great old tree at the centre on a ring of pale stone path, a round pond with lily pads, a raised bed of red, pink, yellow and violet flowers, lush tropical plants, floating pollen in the light

> **ROOM ESPACE:** a domed planetarium with a deep blue star-filled ceiling crossed by gold ribs, painted planets hanging on thin gold wires around a glowing golden sun, a checkerboard floor of navy and gold marble, a large brass telescope on a stepped round platform, a celestial globe with a gold armillary ring, an orrery with a ringed planet

> **ROOM SOCIÉTÉ:** a modern grand gallery with dark walls, flowing lines of cyan, pink and lime light running across a polished dark floor, a pink holographic orb of orbiting rings on a pedestal, a wall of glowing screens showing charts, a turning cyan spiral of data rings, a wall of framed archive images, glass display cases

---

## 5. The "memory window" convention (all Success and Failure scenes)

The Success and Failure scenes show **the future world** of the memory, not the museum. They all share one visual grammar:

- **Opening frame:** a ripple of golden light, like a stone dropped in water, dissolves the museum into the future scene. Soft painted edges and a faint vignette, as if seen through a memory.
- **Success:** warm golden light, gentle god rays, floating golden dust, saturated but natural colours, upward motion (things rise, open, bloom, assemble).
- **Lighting priority:** the STYLE block says "warm" lighting; in Failure prompts the clip's own lighting words (cool, desaturated) override it. If a tool still renders too warm, replace "warm cinematic volumetric lighting" with "cinematic volumetric lighting" in that prompt only.
- **Failure:** cooler, desaturated light, grey-blue or dusty red tint, a faint chromatic glitch flickering at the edges of the frame, downward or closing motion (things dim, crack, scatter, close). Meaningful, never gory.
- **Closing frame:** the scene folds back into a swirl of light; the last frame shows a brief glimpse of the museum room (Success: golden glow; Failure: flickering cyan), so the story can continue.
- **The Traveller and Mémo** appear in the future scene as **translucent memory figures** (slightly glowing, 60 % opacity) at the edge of the frame, watching. They never intervene.

The **Decision** scenes happen in the museum room itself (fully opaque characters), in front of the corrupted exhibit:

- The exhibit flickers with a cyan-and-magenta glitch, fragments of a scene visible inside it, missing pieces shown as dark gaps.
- The traveller stands or kneels before it; Mémo floats nearby with **worried** or **curious** eyes.
- Two faint floating light shapes (the two possible futures) hover on either side of the exhibit, one warmer and one cooler, but **without any text**.

---

## 6. Technical specs

| Item | Spec |
|---|---|
| Start frame | 1920×1080 (16:9), `.webp` or `.png` |
| Animation | 3–6 s, one location, **one camera move**, max 2 moving characters besides the traveller and Mémo |
| GIF export | 960×540, 12–15 fps, ideally under 4 MB (also keep the `.mp4` / `.webm` source) |
| Tools (free tiers) | Start frame: Bing Image Creator, Leonardo, Ideogram, Firefly. Animation: image-to-video in Kling, Luma Dream Machine, Hailuo, Runway |
| Method | Generate the start frame with IMAGE PROMPT and the character reference attached → feed it to image-to-video with ANIMATION PROMPT |

**Camera vocabulary** used in the prompts: slow push-in, slow pull-back, slow orbit left or right, gentle crane up, crane down, static locked-off shot with subtle parallax.

---

## 7. File naming (drop finished files here; no code change needed later)

`public/cinematics/{room}/{year}-{p}-{scene}.gif` (keep the source as `.mp4` with the same name)

- `room` = `sante` · `planete` · `espace` · `societe`
- `year` = `2030` · `2035` · `2040`
- `p` = `n` (first decision, 2030) · `g` (follows a good choice) · `b` (follows a bad choice)
- `scene` = `decision` · `success` · `failure`
- Example: `public/cinematics/espace/2035-g-failure.gif`

Start frames: same name with `.webp`. Progress is tracked in `manifest.md`.
