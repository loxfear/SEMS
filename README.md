# Little Lives

A small multiplayer life-sim that runs in the browser — phone or desktop.
Built with [Three.js](https://threejs.org) and [Supabase Realtime](https://supabase.com/docs/guides/realtime). No build step.

## Play
- **Tap the floor** to walk. **Tap furniture** for actions (eat, sleep, shower, watch TV, dance…).
- **Tap another player** to chat, wave, hug or dance together. **Tap yourself** for solo actions.
- **Drag** to rotate the camera, **pinch / scroll** to zoom.
- Keep your six needs up: hunger, energy, bladder, hygiene, fun, social.
- Friends who enter the same **neighborhood code** (or open your 🔗 Invite link) share the house.
- **🔨 Build**: place, move, rotate and delete furniture, paint floors, add or remove walls.
  In build mode one-finger drag pans the camera; two fingers rotate and zoom (desktop: left-drag pans,
  right-drag rotates, `R` rotates, `Delete` removes). Changes show up live for everyone in the neighborhood.

- **Day & night**: everyone shares one clock (1 game hour = 1 real minute). Lamps glow at night.
- **Money 🪙, skills and careers**: start with 🪙1000. Earn by freelancing on the computer, selling paintings
  from the easel, or getting a job (computer → *Look for a job*) and taking the 🚌 from the mailbox once per
  game day between 6 AM and 8 PM. Five careers, five levels each; promotions need performance (go to work
  in a good mood) and the career's skill. Skills (Cooking, Logic, Creativity, Fitness, Charisma) grow from
  cooking, reading, painting, working out, practicing speeches, chatting…
- **Building costs money**: selling furniture gives 50% back. Walls 🪙20, floor tiles 🪙5.
- **☰ Me**: your job, skills, invite link and your **character code** to continue on another device.

## Saving houses (one-time Supabase setup)
Run [`supabase/setup.sql`](supabase/setup.sql) once in Supabase → **SQL Editor**. It creates the `lots`
table that stores each neighborhood's house. Without it, builds still sync live between players who are
online, but are only remembered on each player's own device.

## Characters on other devices (one-time Supabase setup)
Run [`supabase/players.sql`](supabase/players.sql) once in the SQL Editor. Each character then saves to
the cloud under a secret 12-character code (☰ Me → *Copy link*). The table is locked: the game can only
fetch a character by its exact code, so codes can't be listed.

## Testing tips
Add `&hour=21` to the URL to pin the clock (e.g. to see night).

## Run locally
```bash
python -m http.server 5173
```
Then open http://localhost:5173.

## Publish with GitHub Pages
1. Push this folder to a GitHub repository.
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → `main` / `(root)` → Save.
3. After ~1 minute the game is live at `https://<you>.github.io/<repo>/`.

## Files
| File | What it does |
|---|---|
| `js/world.js` | Tile map, furniture catalog (models + actions), and the live `World` (walls, floors, placed items) |
| `js/build.js` | Build mode: catalog UI, placement ghost, select/move/rotate/delete, wall and floor tools |
| `js/avatar.js` | Low-poly characters, looks, and animations |
| `js/main.js` | Game loop, needs, tapping, menus, chat, character creator |
| `js/net.js` | Supabase Realtime (presence + broadcast), house + character storage |
| `js/career.js` | Skills, careers, pay and promotion rules |
| `js/sky.js` | Shared game clock, sky colours, sun/moon, stars |
| `js/config.js` | Supabase URL + publishable key (public by design — never put the secret key here) |
