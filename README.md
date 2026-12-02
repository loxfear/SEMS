# Little Lives

A small multiplayer life-sim that runs in the browser — phone or desktop.
Built with [Three.js](https://threejs.org) and [Supabase Realtime](https://supabase.com/docs/guides/realtime). No build step.

## Play
- **Tap the floor** to walk. **Tap furniture** for actions (eat, sleep, shower, watch TV, dance…).
- **Tap another player** to chat, wave, hug or dance together. **Tap yourself** for solo actions.
- **Drag** to rotate the camera, **pinch / scroll** to zoom.
- Keep your six needs up: hunger, energy, bladder, hygiene, fun, social.
- Friends who enter the same **neighborhood code** (or open your 🔗 Invite link) share the house.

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
| `js/world.js` | House layout (text map), furniture, and the actions each object offers |
| `js/avatar.js` | Low-poly characters, looks, and animations |
| `js/main.js` | Game loop, needs, tapping, menus, chat, character creator |
| `js/net.js` | Supabase Realtime (presence + broadcast) |
| `js/config.js` | Supabase URL + publishable key (public by design — never put the secret key here) |
