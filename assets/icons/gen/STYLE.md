# Painted icon sheets (PNG) for Mind the Neighbours

Each sheet is ONE square image: a 4x4 grid of 16 separate game UI icons, evenly spaced, each centred in its cell,
each with clear empty space around it (no icon touches another or the cell edge).

Background: completely flat solid pure magenta #FF00FF everywhere behind and between the icons (it gets cut out
by script). Do not use magenta or pink-purple anywhere inside the icons. No grid lines, no labels, no text, no shadows
on the background.

Style: adult animated-sitcom look (the flat, slightly wonky, deadpan style of shows like Rick and Morty) but
grounded and mature: everyday real objects as a grown-up sees them (a chipped mug, a stained toilet), dry humour.
- Bold near-black outline of even weight around every shape, plus a thin off-white sticker edge outside the outline
  so icons read on dark backgrounds.
- Flat colours with one hard cel-shadow; slightly desaturated TV-cartoon palette with a sickly edge.
- People/faces: big round slightly bulging eyes with small pupils, heavy lids, deadpan/awkward/manic expressions.
- Animals: clear species silhouette, same bulgy deadpan eyes.
- Simple bold silhouettes that are recognisable when shown tiny (20px on a phone). Minimal fine detail. No text.
- Every icon in the same style, same outline weight, same lighting, same scale (fills ~75% of its cell).

Match the attached reference sheet (pilot.webp) exactly: same line weight, sticker edge, palette, shading and level of detail.
Smiley/emotion faces (anything like a face emoji: grinning, crying, smirking, sick, sweating...): draw the head and
shoulders of the SAME recurring scruffy adult cartoon guy from the reference sheet (messy brown hair, stubble, green
jacket), showing that expression in an exaggerated, deadpan adult-cartoon way. Other people: varied adult cartoon
characters in the same style (head and shoulders or a simple full figure with a clear pose).
Rude or crude items (middle finger, poo, aubergine, peach) are fine: it's an adult game; keep them cartoony.

## Pipeline
- Sheets: gen/sheet_NN.webp (order in gen/sheets.json), gen/pilot.webp, gen/fix_01.webp (mood faces, 😈, 🎀 redone).
- Cut a sheet: `python tools/slice_icons.py assets/icons/gen/sheet_NN.webp <16 ids, - to skip>` -> assets/icons/png/<id>.webp
  (sheet_17: keyboard and shrug touch; they were split by hand at x=314). Then `python tools/icons.py`.
- Female faces: gen/fem_00-03.webp are her versions of every face of him (same cells as sheet_00-03; fem_00 cells 2-4 are
  cowboy hat, crossed-arms no, cheering figure; fem_03 cells 9-16 are the five mood heads, halo, thermometer, horns).
  Sliced as <id>_f; tools/icons.py lists them in FEM and js/icons.js shows them for female characters.
- gen/sheet_32.webp is a 3x3 sheet (moonshine: still, cask, rotgut, boom, hourglass, then 4 empty cells): `--grid 3`.
