Painted by Codex's image generator in the icon style (assets/icons/gen/STYLE.md).
- sprites.webp: 4x4 on magenta, cut with `python tools/slice_icons.py --out assets/map --size 300 assets/map/gen/sprites.webp house1 house2 house3 house4 house5 house6 house7 house8 pub showhome tree pine bush bin car pin`
  (their width/height go in MAP_SPR in js/main.js)
- grass.webp -> assets/map/grass.webp: scaled to 384 and mirrored 2x2 so it tiles.
- road.webp -> assets/map/road.webp: the strip cropped out of the magenta, 1200 wide.
- places.webp: 2x2 on magenta (gym, park, shop, club), cut with `python tools/slice_icons.py --grid 2 --out assets/map --size 300 assets/map/gen/places.webp gym park shop club`
