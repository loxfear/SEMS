Painted by Codex's image generator in the icon style (assets/icons/gen/STYLE.md).
- sprites.webp: 4x4 on magenta, cut with `python tools/slice_icons.py --out assets/map --size 300 assets/map/gen/sprites.webp house1 house2 house3 house4 house5 house6 house7 house8 pub showhome tree pine bush bin car pin`
  (their width/height go in MAP_SPR in js/main.js)
- grass2.webp -> assets/map/grass.webp: painted seamless, darkened a touch (brightness 0.86, colour 0.88), scaled to 384. (grass.webp was the first, stripy one.)
- road.webp -> assets/map/road.webp: the strip cropped out of the magenta, 1200 wide.
- places.webp: 2x2 on magenta (gym, park, shop, club), cut with `python tools/slice_icons.py --grid 2 --out assets/map --size 300 assets/map/gen/places.webp gym park shop club`
- shops2.webp: 2x2 on magenta (laundry, cafe, bakery, charity), cut with `python tools/slice_icons.py --grid 2 --out assets/map --size 300 assets/map/gen/shops2.webp laundry cafe bakery charity`
