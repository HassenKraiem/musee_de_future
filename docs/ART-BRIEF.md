# Art brief — painted scenes for « Le Musée des Futurs »

The game engine is finished: it only needs **6 paintings**. Today, two placeholder images (commercial game art from
the references) are used **for local development only** — they must be replaced before publishing.

## Format (same for all)
- 16:9, at least **1920×1080** (2560×1440 better), `.webp` or `.jpg` (≤ 600 KB each).
- Same style everywhere: semi-realistic digital painting, warm volumetric sunlight, rich details, deep perspective,
  hidden-object / narrative adventure game look. No people. No text. No neon, no anime, no cartoon.
- Keep the **important objects clearly visible** (they become clickable) and leave the **bottom 30 %** calmer
  (the storyteller box sits there).

## The 6 scenes
| File | Scene | Must contain (clickable) |
|---|---|---|
| `attic.webp` | Prologue: an inventor's attic study, the eve of the Nuit de l'Info | a strange brass machine with a small screen on the desk, a sunlit window, books |
| `lobby.webp` | The museum's rotunda hall under a glass dome | **4 big doors** (one per room, ideally with a symbol: DNA, globe, planet/rocket, people/network) |
| `sante.webp` | Room « Santé »: old medical study / apothecary library | 5 objects: a big book on a lectern, a clock, a map/diagram, a mirror, a window |
| `planete.webp` | Room « Planète »: botanical conservatory library | same 5 objects (or equivalents: herbarium book, clock, world map, mirror/pond, window) |
| `espace.webp` | Room « Espace »: observatory with telescope under a dome | same 5 (star atlas, astronomical clock, star chart, mirror/telescope lens, dome opening) |
| `societe.webp` | Room « Société »: grand archive / printing & communication hall | same 5 (register, clock, map, mirror, window) |

## Prompt template (free tools: Bing Image Creator, Leonardo, Ideogram, Adobe Firefly…)
> semi-realistic digital matte painting of **[SCENE]**, interior of a fantasy-adventure narrative game, richly
> detailed wooden furniture and old books, warm volumetric sunlight through a large window, floating dust,
> dramatic soft shadows, deep perspective, cinematic color grading, highly detailed textures, no people, no text,
> 16:9, hidden object game art style

## After adding an image
Put it in `public/scenes/`, then in `src/content/scenes.json`: set `image`, remove `placeholder`, and move the
`x`/`y` positions (percent of the image) of doors, objects, sunbeams (`rays`) and lamps (`lights`).
Open the game: hotspots appear where you set them.
