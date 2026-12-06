# Mind the Neighbours icon set (v2: adult-cartoon style)

Hand-drawn SVG icons that replace emojis in the game's interface (top bar, menus, buttons, toasts, speech bubbles).
Mind the Neighbours is a cheerful, crude-humoured cartoon life sim. Every icon must look like it came from ONE set,
drawn by one artist on one afternoon.

## What was wrong with v1 (don't repeat it)
- Too much fiddly detail and wobble: at 18-20px on a phone they turned into muddy blobs.
- Line weights, sizes and viewing angles varied from icon to icon (some flat glyphs, some 3/4 objects, some tiny).
- The dark-brown outline vanished on the dark top bar, so icons there looked smudged.
- Colours were dull and greyish; the faces looked creepy.

## Style for v2: adult-cartoon, grounded and mature
Art direction from the user: inspired by adult animated sitcoms in the vein of Rick and Morty, but grounded
and mature. So: the flat, slightly wonky, deadpan look of an adult TV cartoon, drawing everyday real-world
objects as a grown-up would see them (a chipped mug, a stained toilet, a scuffed briefcase), with dry humour.
NOT cute, NOT kawaii, NOT glossy mobile-game stickers, NOT sci-fi. Don't copy any character, prop or logo
from any show; draw original things in that general spirit.

- One file per icon: `assets/icons/src/<id>.svg`, `viewBox="0 0 48 48"`, no width/height attributes.
  Plain SVG shapes only: path, circle, ellipse, rect, polygon, line, g. No gradients, filters, masks,
  clipPaths, text, <image>, <style>, classes, ids or external refs.
- Light rim for dark backgrounds: draw the outer silhouette FIRST as a thin pale rim,
  `fill="#f4efe6" stroke="#f4efe6" stroke-width="5.5" stroke-linejoin="round"`, then the icon on top.
  (Icons sit on a dark charcoal top bar AND on cream sheets; the rim keeps the outline readable on dark.)
- Outline: near-black `#1f1b1a`, ONE consistent weight, `stroke-width="2.5"`, round joins/caps, drawn
  freehand-looking: lines slightly uneven, shapes a little lopsided and off-model (cartoon wonk, not jitter).
  Inner detail lines 1.75-2, few of them.
- Fills: flat colours with ONE hard-edged darker shadow shape on the lower/right side. No highlights,
  no gradients, no glow. Optional grounded wear: a stain, a chip, a dent, a crease (one small detail).
- Palette: slightly desaturated, TV-cartoon colours with a little sickly edge:
  outline #1f1b1a · rim #f4efe6 · off-white #ece6d8 / #cfc6b2 · skin #f1c9a5 / #d6a27c
  · teal #5aa6a0 / #3f7f7a · sky blue #7fb7d9 / #5b93b8 · slime green #a7c957 / #7d9c3a
  · olive #8a8f4a / #6b7036 · mustard #e3b23c / #b88a22 · orange #e07b39 / #b45e26 · red #c9483b / #9b342b
  · pink #e59aa6 / #c27482 · purple #8e6fb0 / #6c5390 · brown #9c6b43 / #74502f · grey #a7a9a6 / #7f817e
  · drab beige #c9b99a / #a8987a. Use slime green sparingly for gross things (sick, slime, mould).
- Faces/people (cool, poo, face_*, and any person): adult-cartoon heads: big round slightly bulging eyes
  with small pupils (often looking a bit off to the side), heavy or half-lidded eyelids, simple brow line,
  small mouth, maybe a stubble dot pattern or under-eye line. Tired, deadpan, awkward, unimpressed or
  manic, not cute. Mood faces must still read clearly at 20px (exaggerate the mouth and brows).
- Size and framing: fill the 48x48 box with ~2px margin, centred optically. Mostly straight-on or side views,
  slight 3/4 only where an object needs it. Long thin objects go diagonal bottom-left to top-right.
  Max ~10 shapes. Anything under 3px at 48px gets left out: these show at 18-20px on a phone.
- Symbols (menu, close, check, done, sound, mute, music, sparkles, energy, heart, star): bold, simple,
  same outline + rim, slightly hand-drawn, same visual weight as the objects.

## Notes from the pilot (read these)
- The approved style references are assets/icons/src/coin.svg, sun.svg, map.svg, close.svg, check.svg, home.svg,
  coffee.svg, toilet.svg: open them first and match their rim, outline weight, shadow and palette exactly.
- Silhouettes must be instantly recognisable at 20px. The pilot hammer read as an axe (needs a clear block head with
  a split claw), the cat read as a blob (needs pointy ears, sitting body, legs and a tail clearly separated).
- People and faces: give them large white eyeballs (#f4efe6 with outline) with small black pupils, a bit
  bulgy, heavy upper lids, a clear brow line and an expressive mouth: adult-cartoon, deadpan or manic, never cute.
  Mood faces must differ mainly in the mouth and brows so they read at 20px.
- Animals: clear species silhouette from the side or front, same deadpan bulgy eye.
- LOOK AT YOUR WORK: render with `python tools/iconshot.py <out.png> <id> <id> ...` and view the PNG. It shows each
  icon at 96px on cream and dark, plus at real phone size (20px). Redraw anything that a stranger couldn't name
  at 20px. Keep iterating until every icon passes.
- Lessons from round one (these were the failures):
  - Full-body people (runner, dancer, juggler, cyclist, kneeling, swimmer...) came out as tangled stick limbs. Prefer a
    head-and-shoulders bust doing the thing (bust + the key prop: bust with a juggling ball arc, bust with a bike helmet
    and handlebars, bust in swim cap with water line). If you draw a full figure, give it a solid torso, chunky limbs,
    and a clear pose silhouette, like a TV-cartoon character, never thin stick lines.
  - Hands (wave, point, fist, peace, middle finger, palm down) were lumpy. Draw a clear cartoon hand: palm block +
    separated rounded fingers with gaps, cuff/sleeve at the wrist, 4 fingers. The gesture must be unmistakable.
  - Animals were blobs. Draw the species' defining features big (giraffe neck and spots, snail shell spiral,
    turtle shell pattern, goat horns and beard, poodle pom-poms, rooster comb and tail fan, octopus tentacles)
    with the same bulgy deadpan eye.
  - Food and objects: show the most iconic angle (hot dog: sausage in bun side view with mustard zigzag; croissant:
    crescent with ridges; sushi: rice block with fish slice and nori band; pie: slice or whole pie with lattice).
  - Abstract emoji (dash, bubbles, eyes, tongue, dotted_line_face, melting_face): exaggerate the one key idea.

## Icons (id: what it is). Redraw ALL of them (replace every existing file).
Colour words below are from v1: map them to the nearest v2 palette colour (muted brass -> mustard, sea blue -> sky blue, stone grey -> grey, rust -> orange, brick red -> red, dusty pink -> pink).
- `coin` (🪙): a worn silver-grey coin, slightly tilted, with a simple stamped emblem

- `sun` (☀️): a warm yellow sun (no face) with short chunky rays

- `moon` (🌙): a crescent moon with a tiny star

- `solo` (👤): a single person bust (head and shoulders), sea blue

- `online` (👥): two person busts, one in front of the other, sea blue

- `hammer` (🔨): a claw hammer, wooden handle, grey head, diagonal

- `map` (🗺️): a folded paper map with three panels, green land and a red location pin

- `menu` (☰): three thick rounded horizontal bars (a menu icon) in cream with the brown outline

- `close` (✕): a bold rounded X in brick red

- `check` (✓): a bold rounded tick in teal

- `done` (✅): a teal rounded square with a cream tick

- `briefcase` (💼): a brown leather briefcase with a handle

- `home` (🏠): a little house: rust roof, cream walls, wooden door, one window

- `clipboard` (📋): a clipboard with a paper sheet and lines

- `handshake` (🤝): two hands shaking, simple mitten-like shapes, two skin tones

- `target` (🎯): a dartboard (brick red and cream rings) with a dart in the bullseye

- `trophy` (🏆): a muted brass trophy cup with two handles on a small base

- `sound` (🔊): a speaker with two sound waves

- `mute` (🔇): a speaker with a red slash through it

- `sparkles` (✨): three warm-yellow four-pointed sparkles of different sizes

- `battery` (🔋): an olive-green battery, horizontal, mostly full

- `chart` (📊): a bar chart with three bars (teal, mustard, rust) on a paper card

- `brain` (🧠): a dusty-pink cartoon brain

- `link` (🔗): two chain links joined, diagonal

- `dice` (🎲): a white die in 3/4 view showing pips

- `phone` (📱): a smartphone with a teal screen

- `bus` (🚌): a mustard bus from the side with two wheels

- `mailbox` (📫): a rural mailbox on a post with a red flag up

- `party` (🎉): a party popper cone shooting confetti

- `crown` (👑): a brass crown with three points and brick-red gems

- `bin` (🗑️): a dented grey bin with lid

- `music` (🎵): two joined music notes

- `fire` (🔥): a flame, rust-orange outside and warm yellow inside

- `palette` (🎨): a painter's palette with paint blobs

- `beer` (🍺): a beer mug with foam spilling over

- `chat` (💬): a cream speech bubble with three dots

- `door` (🚪): a wooden door with a gold knob, front view

- `gift` (🎁): a gift box with a ribbon and bow

- `wrench` (🔧): a grey spanner/wrench, diagonal

- `pan` (🍳): a frying pan with a fried egg

- `heart` (❤️): a plump brick-red heart

- `star` (⭐): a plump mustard five-pointed star with rounded points

- `coffee` (☕): a cream coffee mug with steam (like the needs bar in the concept)

- `sofa` (🛋️): a cosy two-seater sofa, front view

- `picture` (🖼️): a framed picture of hills and a sun

- `broom` (🧹): a broom with straw bristles, diagonal

- `moneybag` (💰): a sack of money tied at the top with a coin symbol

- `cash` (💸): a banknote with little wings

- `water` (💧): a sea-blue water drop

- `bed` (🛏️): a bed with a pillow and blanket, side view

- `toilet` (🚽): a cream toilet, side view

- `bath` (🛁): a bathtub with bubbles

- `tv` (📺): an old-school wooden TV with antennae

- `pizza` (🍕): a slice of pizza with pepperoni

- `receipt` (🧾): a paper receipt with a zigzag bottom edge and lines

- `box` (📦): a cardboard box with tape

- `laptop` (💻): an open laptop

- `burger` (🍔): a burger with bun, lettuce, patty and cheese

- `energy` (⚡): a mustard-yellow lightning bolt

- `soap` (🧼): a dusty-pink soap bar with bubbles

- `muscle` (💪): a flexed cartoon arm/bicep

- `cool` (😎): a skin-tone face with dark sunglasses and a smirk, in the sleepy-eyed style of the concepts

- `letter` (✉️): a plain paper envelope, flap closed, slightly tilted (a letter or note, nothing romantic)

- `poo` (💩): a cartoon swirl of poo with a cheeky grin

- `peach` (🍑): a peach (bum-shaped), orange-pink with a leaf

- `plant` (🌿): a green sprig with leaves

- `tree` (🌳): a round leafy tree with a trunk

- `cat` (🐈): a sitting grey tabby cat, side view (like the sleeping cat in the concept)

- `mic` (🎤): a handheld microphone

- `duck` (🦆): a mallard duck, side view, muted colours

- `shower` (🚿): a shower head on a bent pipe with three water drops falling (the Hygiene need, as in the concept needs bar)

- `camera` (🎥): a small film camera with a lens, seen from the side (button: the camera follows your character)

- `hand` (✋): an open hand, palm facing out, skin tone (button: free camera, drag to look around)

- `roller` (🖌️): a paint roller with a rust-red roller and wooden handle, a stripe of paint under it (build mode: Floors / paint)

- `plot` (🪧): a small wooden "for sale" sign stuck in a patch of grass (build mode: buy Land)

- `bricks` (🧱): a short section of brick wall, three rows, rust bricks with cream mortar (build mode: Walls)

- `pottedplant` (🪴): a leafy plant in a terracotta pot (Decor)

- `ladder` (🪜): a wooden step ladder / short flight of stairs, 3/4 view (Stairs)

- `sprout` (🌱): a seedling with two leaves in a mound of soil (Growing)

- `face_great` (😄): MOOD FACE, very happy: a round cartoon head in the style of the concept characters (skin tone, warm outline, heavy-lidded eyes) but with a big open grin and raised brows

- `face_ok` (🙂): MOOD FACE, fine: same head, heavy-lidded sleepy eyes, small content smile (the default look of the concept characters)

- `face_meh` (😐): MOOD FACE, meh: same head, half-closed unimpressed eyes, flat straight mouth

- `face_sad` (😟): MOOD FACE, worried: same head, eyebrows tilted up in the middle, small frown, maybe a sweat drop

- `face_awful` (😫): MOOD FACE, wrecked: same head, eyes squeezed shut, open wailing mouth, bags under the eyes, a little greenish tint

- `older_woman` (👵): the "older woman" emoji, drawn as its everyday meaning

- `cherries` (🍒): the "cherries" emoji, drawn as its everyday meaning

- `uneven_eyes_and_wavy_mouth` (🥴): the "face with uneven eyes and wavy mouth" emoji, drawn as its everyday meaning

- `man_in_tuxedo` (🤵): the "man in tuxedo" emoji, drawn as its everyday meaning

- `smirking_face` (😏): the "smirking face" emoji, drawn as its everyday meaning

- `nauseated_face` (🤢): the "nauseated face" emoji, drawn as its everyday meaning

- `runner` (🏃): the "runner" emoji, drawn as its everyday meaning

- `sleeping_face` (😴): the "sleeping face" emoji, drawn as its everyday meaning

- `monocle` (🧐): the "face with monocle" emoji, drawn as its everyday meaning

- `slot_machine` (🎰): the "slot machine" emoji, drawn as its everyday meaning

- `grimacing_face` (😬): the "grimacing face" emoji, drawn as its everyday meaning

- `badger` (🦡): the "badger" emoji, drawn as its everyday meaning

- `no_good_gesture` (🙅): the "face with no good gesture" emoji, drawn as its everyday meaning

- `police_car` (🚓): the "police car" emoji, drawn as its everyday meaning

- `basket` (🧺): the "basket" emoji, drawn as its everyday meaning

- `fish` (🐟): the "fish" emoji, drawn as its everyday meaning

- `serious_face_with_symbols_co` (🤬): the "serious face with symbols covering mouth" emoji, drawn as its everyday meaning

- `bearded_person` (🧔): the "bearded person" emoji, drawn as its everyday meaning

- `splashing_sweat_symbol` (💦): the "splashing sweat symbol" emoji, drawn as its everyday meaning

- `clinking_beer_mugs` (🍻): the "clinking beer mugs" emoji, drawn as its everyday meaning

- `police_officer` (👮): the "police officer" emoji, drawn as its everyday meaning

- `raccoon` (🦝): the "raccoon" emoji, drawn as its everyday meaning

- `candle` (🕯): the "candle" emoji, drawn as its everyday meaning

- `house_with_garden` (🏡): the "house with garden" emoji, drawn as its everyday meaning

- `loudly_crying_face` (😭): the "loudly crying face" emoji, drawn as its everyday meaning

- `peeking_eye` (🫣): the "face with peeking eye" emoji, drawn as its everyday meaning

- `head_bandage` (🤕): the "face with head-bandage" emoji, drawn as its everyday meaning

- `egg` (🥚): the "egg" emoji, drawn as its everyday meaning

- `roll_of_paper` (🧻): the "roll of paper" emoji, drawn as its everyday meaning

- `dancer` (💃): the "dancer" emoji, drawn as its everyday meaning

- `cheese_wedge` (🧀): the "cheese wedge" emoji, drawn as its everyday meaning

- `pot_of_food` (🍲): the "pot of food" emoji, drawn as its everyday meaning

- `dash_symbol` (💨): the "dash symbol" emoji, drawn as its everyday meaning

- `kiss_mark` (💋): the "kiss mark" emoji, drawn as its everyday meaning

- `disguised_face` (🥸): the "disguised face" emoji, drawn as its everyday meaning

- `window` (🪟): the "window" emoji, drawn as its everyday meaning

- `look_of_triumph` (😤): the "face with look of triumph" emoji, drawn as its everyday meaning

- `chair` (🪑): the "chair" emoji, drawn as its everyday meaning

- `party_horn_and_party_hat` (🥳): the "face with party horn and party hat" emoji, drawn as its everyday meaning

- `open_mouth_vomiting` (🤮): the "face with open mouth vomiting" emoji, drawn as its everyday meaning

- `clown_face` (🤡): the "clown face" emoji, drawn as its everyday meaning

- `alembic` (⚗): the "alembic" emoji, drawn as its everyday meaning

- `jeans` (👖): the "jeans" emoji, drawn as its everyday meaning

- `athletic_shoe` (👟): the "athletic shoe" emoji, drawn as its everyday meaning

- `pick` (⛏): the "pick" emoji, drawn as its everyday meaning

- `birthday_cake` (🎂): the "birthday cake" emoji, drawn as its everyday meaning

- `boxing_glove` (🥊): the "boxing glove" emoji, drawn as its everyday meaning

- `sandwich` (🥪): the "sandwich" emoji, drawn as its everyday meaning

- `face_screaming_in_fear` (😱): the "face screaming in fear" emoji, drawn as its everyday meaning

- `zipper_mouth_face` (🤐): the "zipper-mouth face" emoji, drawn as its everyday meaning

- `halo` (😇): the "smiling face with halo" emoji, drawn as its everyday meaning

- `tomato` (🍅): the "tomato" emoji, drawn as its everyday meaning

- `bubbles` (🫧): the "bubbles" emoji, drawn as its everyday meaning

- `t_shirt` (👕): the "t-shirt" emoji, drawn as its everyday meaning

- `socks` (🧦): the "socks" emoji, drawn as its everyday meaning

- `musical_keyboard` (🎹): the "musical keyboard" emoji, drawn as its everyday meaning

- `sleeping_symbol` (💤): the "sleeping symbol" emoji, drawn as its everyday meaning

- `smiling_eyes_and_hand_coveri` (🤭): the "smiling face with smiling eyes and hand covering mouth" emoji, drawn as its everyday meaning

- `zombie` (🧟): the "zombie" emoji, drawn as its everyday meaning

- `banana` (🍌): the "banana" emoji, drawn as its everyday meaning

- `carrot` (🥕): the "carrot" emoji, drawn as its everyday meaning

- `cowboy_hat` (🤠): the "face with cowboy hat" emoji, drawn as its everyday meaning

- `selfie` (🤳): the "selfie" emoji, drawn as its everyday meaning

- `school_satchel` (🎒): the "school satchel" emoji, drawn as its everyday meaning

- `bucket` (🪣): the "bucket" emoji, drawn as its everyday meaning

- `thumbs_up_sign` (👍): the "thumbs up sign" emoji, drawn as its everyday meaning

- `dizzy_face` (😵): the "dizzy face" emoji, drawn as its everyday meaning

- `lock` (🔒): the "lock" emoji, drawn as its everyday meaning

- `white_right_pointing_backhan` (👉): the "white right pointing backhand index" emoji, drawn as its everyday meaning

- `waving_hand_sign` (👋): the "waving hand sign" emoji, drawn as its everyday meaning

- `ball_of_yarn` (🧶): the "ball of yarn" emoji, drawn as its everyday meaning

- `elephant` (🐘): the "elephant" emoji, drawn as its everyday meaning

- `telephone_receiver` (📞): the "telephone receiver" emoji, drawn as its everyday meaning

- `lemon` (🍋): the "lemon" emoji, drawn as its everyday meaning

- `chart_with_upwards_trend` (📈): the "chart with upwards trend" emoji, drawn as its everyday meaning

- `ghost` (👻): the "ghost" emoji, drawn as its everyday meaning

- `burrito` (🌯): the "burrito" emoji, drawn as its everyday meaning

- `derelict_house_building` (🏚): the "derelict house building" emoji, drawn as its everyday meaning

- `gem_stone` (💎): the "gem stone" emoji, drawn as its everyday meaning

- `newspaper` (📰): the "newspaper" emoji, drawn as its everyday meaning

- `soccer_ball` (⚽): the "soccer ball" emoji, drawn as its everyday meaning

- `robot_face` (🤖): the "robot face" emoji, drawn as its everyday meaning

- `fountain` (⛲): the "fountain" emoji, drawn as its everyday meaning

- `speaking_head_in_silhouette` (🗣): the "speaking head in silhouette" emoji, drawn as its everyday meaning

- `mirror` (🪞): the "mirror" emoji, drawn as its everyday meaning

- `folding_hand_fan` (🪭): the "folding hand fan" emoji, drawn as its everyday meaning

- `swimmer` (🏊): the "swimmer" emoji, drawn as its everyday meaning

- `pie` (🥧): the "pie" emoji, drawn as its everyday meaning

- `tooth` (🦷): the "tooth" emoji, drawn as its everyday meaning

- `sponge` (🧽): the "sponge" emoji, drawn as its everyday meaning

- `cut_of_meat` (🥩): the "cut of meat" emoji, drawn as its everyday meaning

- `onion` (🧅): the "onion" emoji, drawn as its everyday meaning

- `baby` (👶): the "baby" emoji, drawn as its everyday meaning

- `raised_hand_with_fingers_spl` (🖐): the "raised hand with fingers splayed" emoji, drawn as its everyday meaning

- `rat` (🐀): the "rat" emoji, drawn as its everyday meaning

- `bug` (🐛): the "bug" emoji, drawn as its everyday meaning

- `cricket` (🦗): the "cricket" emoji, drawn as its everyday meaning

- `bottle_with_popping_cork` (🍾): the "bottle with popping cork" emoji, drawn as its everyday meaning

- `guardsman` (💂): the "guardsman" emoji, drawn as its everyday meaning

- `cheering_megaphone` (📣): the "cheering megaphone" emoji, drawn as its everyday meaning

- `billed_cap` (🧢): the "billed cap" emoji, drawn as its everyday meaning

- `chicken` (🐔): the "chicken" emoji, drawn as its everyday meaning

- `sleuth_or_spy` (🕵): the "sleuth or spy" emoji, drawn as its everyday meaning

- `skull` (💀): the "skull" emoji, drawn as its everyday meaning

- `electric_light_bulb` (💡): the "electric light bulb" emoji, drawn as its everyday meaning

- `thermometer` (🤒): the "face with thermometer" emoji, drawn as its everyday meaning

- `crying_face` (😢): the "crying face" emoji, drawn as its everyday meaning

- `bouquet` (💐): the "bouquet" emoji, drawn as its everyday meaning

- `dog` (🐕): the "dog" emoji, drawn as its everyday meaning

- `bell` (🔔): the "bell" emoji, drawn as its everyday meaning

- `peanuts` (🥜): the "peanuts" emoji, drawn as its everyday meaning

- `french_fries` (🍟): the "french fries" emoji, drawn as its everyday meaning

- `standing_person` (🧍): the "standing person" emoji, drawn as its everyday meaning

- `yawning_face` (🥱): the "yawning face" emoji, drawn as its everyday meaning

- `left_pointing_magnifying_gla` (🔍): the "left-pointing magnifying glass" emoji, drawn as its everyday meaning

- `tumbler_glass` (🥃): the "tumbler glass" emoji, drawn as its everyday meaning

- `electric_plug` (🔌): the "electric plug" emoji, drawn as its everyday meaning

- `house_buildings` (🏘): the "house buildings" emoji, drawn as its everyday meaning

- `yellow_heart` (💛): the "yellow heart" emoji, drawn as its everyday meaning

- `finger_covering_closed_lips` (🤫): the "face with finger covering closed lips" emoji, drawn as its everyday meaning

- `video_game` (🎮): the "video game" emoji, drawn as its everyday meaning

- `round_pushpin` (📍): the "round pushpin" emoji, drawn as its everyday meaning

- `hot_springs` (♨): the "hot springs" emoji, drawn as its everyday meaning

- `coat` (🧥): the "coat" emoji, drawn as its everyday meaning

- `hiking_boot` (🥾): the "hiking boot" emoji, drawn as its everyday meaning

- `artist` (🧑‍🎨): a painter in a beret holding a palette

- `stethoscope` (🩺): the "stethoscope" emoji, drawn as its everyday meaning

- `coffin` (⚰): the "coffin" emoji, drawn as its everyday meaning

- `pedestrian` (🚶): the "pedestrian" emoji, drawn as its everyday meaning

- `admission_tickets` (🎟): the "admission tickets" emoji, drawn as its everyday meaning

- `potable_water_symbol` (🚰): the "potable water symbol" emoji, drawn as its everyday meaning

- `headphone` (🎧): the "headphone" emoji, drawn as its everyday meaning

- `horns` (😈): the "smiling face with horns" emoji, drawn as its everyday meaning

- `lower_left_crayon` (🖍): the "lower left crayon" emoji, drawn as its everyday meaning

- `purse` (👛): the "purse" emoji, drawn as its everyday meaning

- `rocket` (🚀): the "rocket" emoji, drawn as its everyday meaning

- `cup_with_straw` (🥤): the "cup with straw" emoji, drawn as its everyday meaning

- `person_with_folded_hands` (🙏): the "person with folded hands" emoji, drawn as its everyday meaning

- `relieved_face` (😌): the "relieved face" emoji, drawn as its everyday meaning

- `canned_food` (🥫): the "canned food" emoji, drawn as its everyday meaning

- `glass_of_milk` (🥛): the "glass of milk" emoji, drawn as its everyday meaning

- `toothbrush` (🪥): the "toothbrush" emoji, drawn as its everyday meaning

- `broken_heart` (💔): the "broken heart" emoji, drawn as its everyday meaning

- `cook_man` (👨‍🍳): a man in a chef hat

- `hocho` (🔪): the "hocho" emoji, drawn as its everyday meaning

- `bowl_with_spoon` (🥣): the "bowl with spoon" emoji, drawn as its everyday meaning

- `poultry_leg` (🍗): the "poultry leg" emoji, drawn as its everyday meaning

- `croissant` (🥐): the "croissant" emoji, drawn as its everyday meaning

- `cat_face_with_wry_smile` (😼): the "cat face with wry smile" emoji, drawn as its everyday meaning

- `melting_face` (🫠): the "melting face" emoji, drawn as its everyday meaning

- `bellhop_bell` (🛎): the "bellhop bell" emoji, drawn as its everyday meaning

- `water_wave` (🌊): the "water wave" emoji, drawn as its everyday meaning

- `nose` (👃): the "nose" emoji, drawn as its everyday meaning

- `joystick` (🕹): the "joystick" emoji, drawn as its everyday meaning

- `guitar` (🎸): the "guitar" emoji, drawn as its everyday meaning

- `cactus` (🌵): the "cactus" emoji, drawn as its everyday meaning

- `hugging_face` (🤗): the "hugging face" emoji, drawn as its everyday meaning

- `moyai` (🗿): the "moyai" emoji, drawn as its everyday meaning

- `books` (📚): the "books" emoji, drawn as its everyday meaning

- `wilted_flower` (🥀): the "wilted flower" emoji, drawn as its everyday meaning

- `wine_glass` (🍷): the "wine glass" emoji, drawn as its everyday meaning

- `cloud_with_rain` (🌧): the "cloud with rain" emoji, drawn as its everyday meaning

- `chopsticks` (🥢): the "chopsticks" emoji, drawn as its everyday meaning

- `cocktail_glass` (🍸): the "cocktail glass" emoji, drawn as its everyday meaning

- `thinking_face` (🤔): the "thinking face" emoji, drawn as its everyday meaning

- `hot_dog` (🌭): the "hot dog" emoji, drawn as its everyday meaning

- `smiling_eyes` (😊): the "smiling face with smiling eyes" emoji, drawn as its everyday meaning

- `orange_book` (📙): the "orange book" emoji, drawn as its everyday meaning

- `footprints` (👣): the "footprints" emoji, drawn as its everyday meaning

- `heart_shaped_eyes` (😍): the "smiling face with heart-shaped eyes" emoji, drawn as its everyday meaning

- `hedgehog` (🦔): the "hedgehog" emoji, drawn as its everyday meaning

- `pregnant_woman` (🤰): the "pregnant woman" emoji, drawn as its everyday meaning

- `prince` (🤴): the "prince" emoji, drawn as its everyday meaning

- `ring` (💍): the "ring" emoji, drawn as its everyday meaning

- `yo_yo` (🪀): the "yo-yo" emoji, drawn as its everyday meaning

- `balloon` (🎈): the "balloon" emoji, drawn as its everyday meaning

- `frog_face` (🐸): the "frog face" emoji, drawn as its everyday meaning

- `ice_cube` (🧊): the "ice cube" emoji, drawn as its everyday meaning

- `honey_pot` (🍯): the "honey pot" emoji, drawn as its everyday meaning

- `broccoli` (🥦): the "broccoli" emoji, drawn as its everyday meaning

- `soft_ice_cream` (🍦): the "soft ice cream" emoji, drawn as its everyday meaning

- `pineapple` (🍍): the "pineapple" emoji, drawn as its everyday meaning

- `cucumber` (🥒): the "cucumber" emoji, drawn as its everyday meaning

- `watermelon` (🍉): the "watermelon" emoji, drawn as its everyday meaning

- `cook` (🧑‍🍳): a cook in a chef hat with a spatula

- `weary_cat_face` (🙀): the "weary cat face" emoji, drawn as its everyday meaning

- `keyboard` (⌨): the "keyboard" emoji, drawn as its everyday meaning

- `shrug` (🤷): the "shrug" emoji, drawn as its everyday meaning

- `grapes` (🍇): the "grapes" emoji, drawn as its everyday meaning

- `poodle` (🐩): the "poodle" emoji, drawn as its everyday meaning

- `fire_extinguisher` (🧯): the "fire extinguisher" emoji, drawn as its everyday meaning

- `tangerine` (🍊): the "tangerine" emoji, drawn as its everyday meaning

- `chocolate_bar` (🍫): the "chocolate bar" emoji, drawn as its everyday meaning

- `doctor_woman` (👩‍⚕): a woman doctor with a stethoscope

- `right_anger_bubble` (🗯): the "right anger bubble" emoji, drawn as its everyday meaning

- `face_throwing_a_kiss` (😘): the "face throwing a kiss" emoji, drawn as its everyday meaning

- `foot` (🦶): the "foot" emoji, drawn as its everyday meaning

- `camera_with_flash` (📸): the "camera with flash" emoji, drawn as its everyday meaning

- `shopping_trolley` (🛒): the "shopping trolley" emoji, drawn as its everyday meaning

- `purple_heart` (💜): the "purple heart" emoji, drawn as its everyday meaning

- `palm_tree` (🌴): the "palm tree" emoji, drawn as its everyday meaning

- `older_man` (👴): the "older man" emoji, drawn as its everyday meaning

- `diving_mask` (🤿): the "diving mask" emoji, drawn as its everyday meaning

- `wheelchair_user` (🧑‍🦽): a person in a manual wheelchair

- `leg` (🦵): the "leg" emoji, drawn as its everyday meaning

- `racing_car` (🏎): the "racing car" emoji, drawn as its everyday meaning

- `vampire` (🧛): the "vampire" emoji, drawn as its everyday meaning

- `man_redhead` (👨‍🦰): a ginger man, head and shoulders

- `woman_whitehair` (👩‍🦳): a white-haired woman, head and shoulders

- `mage` (🧙): the "mage" emoji, drawn as its everyday meaning

- `man_with_gua_pi_mao` (👲): the "man with gua pi mao" emoji, drawn as its everyday meaning

- `man_with_turban` (👳): the "man with turban" emoji, drawn as its everyday meaning

- `princess` (👸): the "princess" emoji, drawn as its everyday meaning

- `gloves` (🧤): the "gloves" emoji, drawn as its everyday meaning

- `beach_with_umbrella` (🏖): the "beach with umbrella" emoji, drawn as its everyday meaning

- `penguin` (🐧): the "penguin" emoji, drawn as its everyday meaning

- `bone` (🦴): the "bone" emoji, drawn as its everyday meaning

- `ticket` (🎫): the "ticket" emoji, drawn as its everyday meaning

- `cow` (🐄): the "cow" emoji, drawn as its everyday meaning

- `woman_standing` (🧍‍♀): a woman standing, full body

- `shocked_face_with_exploding` (🤯): the "shocked face with exploding head" emoji, drawn as its everyday meaning

- `rainbow` (🌈): the "rainbow" emoji, drawn as its everyday meaning

- `open_book` (📖): the "open book" emoji, drawn as its everyday meaning

- `white_up_pointing_backhand_i` (👆): the "white up pointing backhand index" emoji, drawn as its everyday meaning

- `unamused_face` (😒): the "unamused face" emoji, drawn as its everyday meaning

- `reversed_hand_with_middle_fi` (🖕): the "reversed hand with middle finger extended" emoji, drawn as its everyday meaning

- `tear` (🥲): the "smiling face with tear" emoji, drawn as its everyday meaning

- `heart_fire` (❤‍🔥): a heart on fire

- `woman_with_bunny_ears` (👯): the "woman with bunny ears" emoji, drawn as its everyday meaning

- `full_moon_symbol` (🌕): the "full moon symbol" emoji, drawn as its everyday meaning

- `billiards` (🎱): the "billiards" emoji, drawn as its everyday meaning

- `meat_on_bone` (🍖): the "meat on bone" emoji, drawn as its everyday meaning

- `no_one_under_eighteen_symbol` (🔞): the "no one under eighteen symbol" emoji, drawn as its everyday meaning

- `speaker` (🔈): the "speaker" emoji, drawn as its everyday meaning

- `necktie` (👔): the "necktie" emoji, drawn as its everyday meaning

- `mans_shoe` (👞): the "mans shoe" emoji, drawn as its everyday meaning

- `building_construction` (🏗): the "building construction" emoji, drawn as its everyday meaning

- `cook_woman` (👩‍🍳): a woman in a chef hat

- `coder_woman` (👩‍💻): a woman typing on a laptop

- `plunger` (🪠): the "plunger" emoji, drawn as its everyday meaning

- `jar` (🫙): the "jar" emoji, drawn as its everyday meaning

- `black_scissors` (✂): the "black scissors" emoji, drawn as its everyday meaning

- `nail_polish` (💅): the "nail polish" emoji, drawn as its everyday meaning

- `shortcake` (🍰): the "shortcake" emoji, drawn as its everyday meaning

- `antenna_with_bars` (📶): the "antenna with bars" emoji, drawn as its everyday meaning

- `clapper_board` (🎬): the "clapper board" emoji, drawn as its everyday meaning

- `fork_and_knife` (🍴): the "fork and knife" emoji, drawn as its everyday meaning

- `weight_lifter` (🏋): the "weight lifter" emoji, drawn as its everyday meaning

- `e_mail_symbol` (📧): the "e-mail symbol" emoji, drawn as its everyday meaning

- `face_massage` (💆): the "face massage" emoji, drawn as its everyday meaning

- `hot_pepper` (🌶): the "hot pepper" emoji, drawn as its everyday meaning

- `jack_o_lantern` (🎃): the "jack-o-lantern" emoji, drawn as its everyday meaning

- `hyacinth` (🪻): the "hyacinth" emoji, drawn as its everyday meaning

- `mushroom` (🍄): the "mushroom" emoji, drawn as its everyday meaning

- `pager` (📟): the "pager" emoji, drawn as its everyday meaning

- `flushed_face` (😳): the "flushed face" emoji, drawn as its everyday meaning

- `seat` (💺): the "seat" emoji, drawn as its everyday meaning

- `beans` (🫘): the "beans" emoji, drawn as its everyday meaning

- `incoming_envelope` (📨): the "incoming envelope" emoji, drawn as its everyday meaning

- `tropical_fish` (🐠): the "tropical fish" emoji, drawn as its everyday meaning

- `file_cabinet` (🗄): the "file cabinet" emoji, drawn as its everyday meaning

- `sleeping_accommodation` (🛌): the "sleeping accommodation" emoji, drawn as its everyday meaning

- `heart_with_arrow` (💘): the "heart with arrow" emoji, drawn as its everyday meaning

- `lipstick` (💄): the "lipstick" emoji, drawn as its everyday meaning

- `mantelpiece_clock` (🕰): the "mantelpiece clock" emoji, drawn as its everyday meaning

- `ring_buoy` (🛟): the "ring buoy" emoji, drawn as its everyday meaning

- `olive` (🫒): the "olive" emoji, drawn as its everyday meaning

- `dango` (🍡): the "dango" emoji, drawn as its everyday meaning

- `beverage_box` (🧃): the "beverage box" emoji, drawn as its everyday meaning

- `maple_leaf` (🍁): the "maple leaf" emoji, drawn as its everyday meaning

- `top_hat` (🎩): the "top hat" emoji, drawn as its everyday meaning

- `leafy_green` (🥬): the "leafy green" emoji, drawn as its everyday meaning

- `star_eyes` (🤩): the "grinning face with star eyes" emoji, drawn as its everyday meaning

- `snail` (🐌): the "snail" emoji, drawn as its everyday meaning

- `turtle` (🐢): the "turtle" emoji, drawn as its everyday meaning

- `chequered_flag` (🏁): the "chequered flag" emoji, drawn as its everyday meaning

- `trumpet` (🎺): the "trumpet" emoji, drawn as its everyday meaning

- `teddy_bear` (🧸): the "teddy bear" emoji, drawn as its everyday meaning

- `octopus` (🐙): the "octopus" emoji, drawn as its everyday meaning

- `key` (🔑): the "key" emoji, drawn as its everyday meaning

- `saxophone` (🎷): the "saxophone" emoji, drawn as its everyday meaning

- `alarm_clock` (⏰): the "alarm clock" emoji, drawn as its everyday meaning

- `magnet` (🧲): the "magnet" emoji, drawn as its everyday meaning

- `thong_sandal` (🩴): the "thong sandal" emoji, drawn as its everyday meaning

- `anatomical_heart` (🫀): the "anatomical heart" emoji, drawn as its everyday meaning

- `lungs` (🫁): the "lungs" emoji, drawn as its everyday meaning

- `palm_down_hand` (🫳): the "palm down hand" emoji, drawn as its everyday meaning

- `sushi` (🍣): the "sushi" emoji, drawn as its everyday meaning

- `aubergine` (🍆): the "aubergine" emoji, drawn as its everyday meaning

- `baguette_bread` (🥖): the "baguette bread" emoji, drawn as its everyday meaning

- `office_worker` (🧑‍💼): an office worker in shirt and tie

- `judge` (👨‍⚖): a judge with a wig and gavel

- `one_eyebrow_raised` (🤨): the "face with one eyebrow raised" emoji, drawn as its everyday meaning

- `cat_face_with_tears_of_joy` (😹): the "cat face with tears of joy" emoji, drawn as its everyday meaning

- `hamster_face` (🐹): the "hamster face" emoji, drawn as its everyday meaning

- `goat` (🐐): the "goat" emoji, drawn as its everyday meaning

- `beetle` (🪲): the "beetle" emoji, drawn as its everyday meaning

- `ant` (🐜): the "ant" emoji, drawn as its everyday meaning

- `spider` (🕷): the "spider" emoji, drawn as its everyday meaning

- `cockroach` (🪳): the "cockroach" emoji, drawn as its everyday meaning

- `coder` (🧑‍💻): a tired person typing on a laptop

- `butterfly` (🦋): the "butterfly" emoji, drawn as its everyday meaning

- `lady_beetle` (🐞): the "lady beetle" emoji, drawn as its everyday meaning

- `doughnut` (🍩): the "doughnut" emoji, drawn as its everyday meaning

- `calendar` (📅): the "calendar" emoji, drawn as its everyday meaning

- `shrimp` (🦐): the "shrimp" emoji, drawn as its everyday meaning

- `fried_shrimp` (🍤): the "fried shrimp" emoji, drawn as its everyday meaning

- `pencil` (✏): the "pencil" emoji, drawn as its everyday meaning

- `shorts` (🩳): the "shorts" emoji, drawn as its everyday meaning

- `adhesive_bandage` (🩹): the "adhesive bandage" emoji, drawn as its everyday meaning

- `umbrella` (☂): the "umbrella" emoji, drawn as its everyday meaning

- `eyeglasses` (👓): the "eyeglasses" emoji, drawn as its everyday meaning

- `scarf` (🧣): the "scarf" emoji, drawn as its everyday meaning

- `overheated_face` (🥵): the "overheated face" emoji, drawn as its everyday meaning

- `basketball_and_hoop` (🏀): the "basketball and hoop" emoji, drawn as its everyday meaning

- `softball` (🥎): the "softball" emoji, drawn as its everyday meaning

- `handball` (🤾): the "handball" emoji, drawn as its everyday meaning

- `troll` (🧌): the "troll" emoji, drawn as its everyday meaning

- `couple_heart` (👩‍❤‍👨): a couple with a small heart between them

- `biting_lip` (🫦): the "biting lip" emoji, drawn as its everyday meaning

- `orange_heart` (🧡): the "orange heart" emoji, drawn as its everyday meaning

- `person_raising_both_hands_in` (🙌): the "person raising both hands in celebration" emoji, drawn as its everyday meaning

- `kneeling_person` (🧎): the "kneeling person" emoji, drawn as its everyday meaning

- `snake` (🐍): the "snake" emoji, drawn as its everyday meaning

- `ambulance` (🚑): the "ambulance" emoji, drawn as its everyday meaning

- `syringe` (💉): the "syringe" emoji, drawn as its everyday meaning

- `medical_mask` (😷): the "face with medical mask" emoji, drawn as its everyday meaning

- `sneezing_face` (🤧): the "sneezing face" emoji, drawn as its everyday meaning

- `lying_face` (🤥): the "lying face" emoji, drawn as its everyday meaning

- `rolling_on_the_floor_laughin` (🤣): the "rolling on the floor laughing" emoji, drawn as its everyday meaning

- `zombie_woman` (🧟‍♀): a woman zombie

- `headstone` (🪦): the "headstone" emoji, drawn as its everyday meaning

- `delivery_truck` (🚚): the "delivery truck" emoji, drawn as its everyday meaning

- `dotted_line_face` (🫥): the "dotted line face" emoji, drawn as its everyday meaning

- `amphora` (🏺): the "amphora" emoji, drawn as its everyday meaning

- `nesting_dolls` (🪆): the "nesting dolls" emoji, drawn as its everyday meaning

- `juggling` (🤹): the "juggling" emoji, drawn as its everyday meaning

- `minibus` (🚐): the "minibus" emoji, drawn as its everyday meaning

- `postbox` (📮): the "postbox" emoji, drawn as its everyday meaning

- `scooter` (🛴): the "scooter" emoji, drawn as its everyday meaning

- `person_with_headscarf` (🧕): the "person with headscarf" emoji, drawn as its everyday meaning

- `construction_worker` (👷): the "construction worker" emoji, drawn as its everyday meaning

- `hospital` (🏥): the "hospital" emoji, drawn as its everyday meaning

- `church` (⛪): the "church" emoji, drawn as its everyday meaning

- `airplane` (✈): the "airplane" emoji, drawn as its everyday meaning

- `school` (🏫): the "school" emoji, drawn as its everyday meaning

- `bank` (🏦): the "bank" emoji, drawn as its everyday meaning

- `circus_tent` (🎪): the "circus tent" emoji, drawn as its everyday meaning

- `fuel_pump` (⛽): the "fuel pump" emoji, drawn as its everyday meaning

- `horse_racing` (🏇): the "horse racing" emoji, drawn as its everyday meaning

- `automobile` (🚗): the "automobile" emoji, drawn as its everyday meaning

- `taxi` (🚕): the "taxi" emoji, drawn as its everyday meaning

- `recreational_vehicle` (🚙): the "recreational vehicle" emoji, drawn as its everyday meaning

- `pickup_truck` (🛻): the "pickup truck" emoji, drawn as its everyday meaning

- `tractor` (🚜): the "tractor" emoji, drawn as its everyday meaning

- `snowman_without_snow` (⛄): the "snowman without snow" emoji, drawn as its everyday meaning

- `service_dog` (🐕‍🦺): a dog in a hi-vis vest

- `banknote_with_dollar_sign` (💵): the "banknote with dollar sign" emoji, drawn as its everyday meaning

- `money_mouth_face` (🤑): the "money-mouth face" emoji, drawn as its everyday meaning

- `rooster` (🐓): the "rooster" emoji, drawn as its everyday meaning

- `ear_of_maize` (🌽): the "ear of maize" emoji, drawn as its everyday meaning

- `fly` (🪰): the "fly" emoji, drawn as its everyday meaning

- `face_without_mouth` (😶): the "face without mouth" emoji, drawn as its everyday meaning

- `speak_no_evil_monkey` (🙊): the "speak-no-evil monkey" emoji, drawn as its everyday meaning

- `face_savouring_delicious_foo` (😋): the "face savouring delicious food" emoji, drawn as its everyday meaning

- `drooling_face` (🤤): the "drooling face" emoji, drawn as its everyday meaning

- `family` (👨‍👩‍👧): a family: two adults and a kid

- `teacher` (🧑‍🏫): a teacher at a chalkboard

- `giraffe_face` (🦒): the "giraffe face" emoji, drawn as its everyday meaning

- `camera2` (📷): the "camera" emoji, drawn as its everyday meaning

- `tongue` (👅): the "tongue" emoji, drawn as its everyday meaning

- `postal_horn` (📯): the "postal horn" emoji, drawn as its everyday meaning

- `cane_user` (🧑‍🦯): a person walking with a white cane

- `construction_sign` (🚧): the "construction sign" emoji, drawn as its everyday meaning

- `bicyclist` (🚴): the "bicyclist" emoji, drawn as its everyday meaning

- `hear_no_evil_monkey` (🙉): the "hear-no-evil monkey" emoji, drawn as its everyday meaning

- `man_dancing` (🕺): the "man dancing" emoji, drawn as its everyday meaning

- `no_entry_sign` (🚫): the "no entry sign" emoji, drawn as its everyday meaning

- `hand_with_index_and_middle_f` (🤞): the "hand with index and middle fingers crossed" emoji, drawn as its everyday meaning

- `open_mouth_and_cold_sweat` (😅): the "smiling face with open mouth and cold sweat" emoji, drawn as its everyday meaning

- `warning_sign` (⚠): the "warning sign" emoji, drawn as its everyday meaning

- `man_standing` (🧍‍♂): a man standing, full body

- `bear_face` (🐻): the "bear face" emoji, drawn as its everyday meaning

- `man` (👨): the "man" emoji, drawn as its everyday meaning

- `bearded_man` (🧔‍♂): a bearded man, head and shoulders

- `dark_sunglasses` (🕶): the "dark sunglasses" emoji, drawn as its everyday meaning

- `nerd_face` (🤓): the "nerd face" emoji, drawn as its everyday meaning

- `haircut` (💇): the "haircut" emoji, drawn as its everyday meaning

- `information_desk_person` (💁): the "information desk person" emoji, drawn as its everyday meaning

- `rice_ball` (🍙): the "rice ball" emoji, drawn as its everyday meaning

- `cyclone` (🌀): the "cyclone" emoji, drawn as its everyday meaning

- `ribbon` (🎀): the "ribbon" emoji, drawn as its everyday meaning

- `razor` (🪒): the "razor" emoji, drawn as its everyday meaning

- `flying_saucer` (🛸): the "flying saucer" emoji, drawn as its everyday meaning

- `smiling_eyes_and_three_heart` (🥰): the "smiling face with smiling eyes and three hearts" emoji, drawn as its everyday meaning

- `four_leaf_clover` (🍀): the "four leaf clover" emoji, drawn as its everyday meaning

- `confounded_face` (😖): the "confounded face" emoji, drawn as its everyday meaning

- `diagonal_mouth` (🫤): the "face with diagonal mouth" emoji, drawn as its everyday meaning

- `saluting_face` (🫡): the "saluting face" emoji, drawn as its everyday meaning

- `spoon` (🥄): the "spoon" emoji, drawn as its everyday meaning

- `cloud` (☁): the "cloud" emoji, drawn as its everyday meaning

- `label` (🏷): the "label" emoji, drawn as its everyday meaning

- `pear` (🍐): the "pear" emoji, drawn as its everyday meaning

- `clinking_glasses` (🥂): the "clinking glasses" emoji, drawn as its everyday meaning

- `pill` (💊): the "pill" emoji, drawn as its everyday meaning

- `ninja` (🥷): the "ninja" emoji, drawn as its everyday meaning

- `popcorn` (🍿): the "popcorn" emoji, drawn as its everyday meaning

- `anticlockwise_downwards_and` (🔄): the "anticlockwise downwards and upwards open circle arrows" emoji, drawn as its everyday meaning

- `performing_arts` (🎭): the "performing arts" emoji, drawn as its everyday meaning

- `public_address_loudspeaker` (📢): the "public address loudspeaker" emoji, drawn as its everyday meaning

- `memo` (📝): the "memo" emoji, drawn as its everyday meaning

- `gorilla` (🦍): the "gorilla" emoji, drawn as its everyday meaning

- `octagonal_sign` (🛑): the "octagonal sign" emoji, drawn as its everyday meaning

- `multiple_musical_notes` (🎶): the "multiple musical notes" emoji, drawn as its everyday meaning

- `pig_face` (🐷): the "pig face" emoji, drawn as its everyday meaning

- `owl` (🦉): the "owl" emoji, drawn as its everyday meaning

- `pouting_cat_face` (😾): the "pouting cat face" emoji, drawn as its everyday meaning

- `rose` (🌹): the "rose" emoji, drawn as its everyday meaning

- `scroll` (📜): the "scroll" emoji, drawn as its everyday meaning

- `supervillain` (🦹): the "supervillain" emoji, drawn as its everyday meaning

- `white_up_pointing_index` (☝): the "white up pointing index" emoji, drawn as its everyday meaning

- `fog` (🌫): the "fog" emoji, drawn as its everyday meaning

- `open_mouth_and_cold_sweat2` (😰): the "face with open mouth and cold sweat" emoji, drawn as its everyday meaning

- `green_heart` (💚): the "green heart" emoji, drawn as its everyday meaning

- `anger_symbol` (💢): the "anger symbol" emoji, drawn as its everyday meaning

- `fork_and_knife_with_plate` (🍽): the "fork and knife with plate" emoji, drawn as its everyday meaning

- `closed_book` (📕): the "closed book" emoji, drawn as its everyday meaning

- `wood` (🪵): the "wood" emoji, drawn as its everyday meaning

- `telescope` (🔭): the "telescope" emoji, drawn as its everyday meaning

- `eyes` (👀): the "eyes" emoji, drawn as its everyday meaning

- `shinto_shrine` (⛩): the "shinto shrine" emoji, drawn as its everyday meaning

- `fisted_hand_sign` (👊): the "fisted hand sign" emoji, drawn as its everyday meaning

- `tent` (⛺): the "tent" emoji, drawn as its everyday meaning

- `office_building` (🏢): the "office building" emoji, drawn as its everyday meaning

