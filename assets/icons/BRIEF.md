# Little Lives icon set

Hand-drawn SVG icons that replace emojis in the game's interface (top bar, menus, buttons, toasts).
Little Lives is a cheerful, crude-humoured cartoon life sim. Icons should feel like one family, toy-like and friendly.

## Style: match the concept art (attached images)
The look comes from the user's concept art: a warm, slightly grungy adult cartoon (think hand-inked indie
comic), muted earthy colours, cosy rather than shiny. The top bar and needs icons in the game-screen concept
(coin, sun, two people, hammer, folded map with a red pin, burger, lightning, toilet, shower, steaming mug,
speech bubble) are exactly the kind of icon wanted — draw your own versions in that spirit.

- One file per icon: `assets/icons/src/<id>.svg`, `viewBox="0 0 48 48"`, no width/height attributes.
- Hand-inked outline: `stroke="#3a2a20"` (warm dark brown, never pure black), `stroke-width="2.5"`,
  `stroke-linejoin="round"`, `stroke-linecap="round"` on main shapes; inner detail lines 1.5–2 in the same brown.
  Slight wobble/imperfection in shapes is good; perfect geometric shapes are not.
- Flat fills plus ONE darker shade per colour for a simple shadow side (cel shading, like the clothes in the
  concepts). A small cream highlight (#fbf3e4, opacity .6) is allowed. No gradients, filters, text, <image>,
  <style>, classes or external refs.
- Muted earthy palette only (from the concepts):
  outline #3a2a20 · cream #f3e8d6 · paper #fbf3e4 · teal #3f6f6a / shade #2f5550 · sea blue #5b8fa8 / #46748a
  · rust #b5562f / #8f4123 · brick red #c0473a / #98352b · mustard #d19a3a / #a87a26 · warm yellow #e8b94a
  · olive #6f7d3c / #57622d · leaf green #7d9a4a / #617a36 · wood #a8743f / #7f5530 · dark wood #6b4528
  · skin #e8b48a / #c98f66 · stone grey #a59e94 / #7f786f · charcoal #4a4440 · pink #d98a8a / #b86d6d.
  No neon or saturated primaries. Metal (coin, hammer head, wrench) is stone grey or muted brass.
- Fill most of the 48×48 box (about 3px margin) and keep silhouettes simple (max ~14 shapes) so they read
  at 18–20px on a phone. Slight 3/4 angle is fine where it helps (mug, die, box), like the concepts.
- They sit on dark charcoal pills in the top bar and on cream/white sheets elsewhere: must read on both —
  avoid large areas of #3a2a20 or #4a4440 fill.
- Don't copy any existing icon set or emoji design. Draw original shapes.

## Icons (id: what it is). Draw only the ones with no file in assets/icons/src yet.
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
