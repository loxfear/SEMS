// More things to fill a house with: what they are, what you can do with them, and what they're built from.
// (The catalog's older pieces live in world.js, which adds these to it.)
//   like  works like that piece for anything that looks for one (somewhere to sleep, somewhere to watch TV from)
//   hung  hangs on the wall behind its tile, and goes when that wall's cut away
const ROUND = [[0, 1], [-1, 0], [1, 0], [0, -1]], WIDE = [[0, 1], [1, 1]];
const act = (id, label, icon, anim, dur, gain, more) => ({ id, label, icon, anim, dur, gain, ...more });
const sit = (id, label, icon, gain, more) => act(id, label, icon, 'sit', 15, gain, { seat: true, ...more });
const TV = act('tv_watch', 'Watch trashy TV', '📺', 'sit', 20, { fun: 5 }, { seat: true });
const BED = (w) => ({
  like: 'bed', w, d: 2, use: w > 1 ? [[0, 2], [1, 2], [-1, 1], [2, 1], [-1, 0], [2, 0]] : [[0, 2], [-1, 1], [1, 1], [-1, 0], [1, 0]], seat: { p: [0, 0.8], y: 0.72, face: 'front' },
});

export const FURNITURE = {
  // ----- kitchen -----
  island: { name: 'Kitchen island', icon: '🔪', cat: 'kitchen', price: 220, w: 2, use: [[0, 1], [1, 1], [0, -1], [1, -1]], actions: [
    act('chop', 'Chop things aggressively', '🔪', 'use', 10, { hunger: 3, fun: 2 }, { skill: { cooking: 0.07 } })] },
  microwave: { name: 'Microwave', icon: '📟', cat: 'kitchen', price: 130, actions: [
    act('nuke', 'Nuke a mystery burrito', '🌯', 'use', 6, { hunger: 6, hygiene: -0.5 })] },
  pantry: { name: 'Pantry', icon: '🥫', cat: 'kitchen', price: 190, actions: [
    act('cereal', 'Eat cereal out of the box', '🥣', 'use', 6, { hunger: 5, fun: 1 })] },
  pedalbin: { name: 'Kitchen bin', icon: '🗑️', cat: 'kitchen', price: 35, use: ROUND, actions: [
    act('binsnack', "Eat something off the top (it's fine)", '🍗', 'use', 4, { hunger: 5, hygiene: -5 })] },
  bistro: { name: 'Breakfast table', icon: '🥐', cat: 'kitchen', price: 90 },
  // ----- bathroom -----
  bathtub: { name: 'Bathtub', icon: '🛁', cat: 'bath', price: 420, d: 2, use: [[1, 0], [1, 1], [-1, 0], [-1, 1], [0, 2]], seat: { p: [0, -0.35], y: -0.08, face: 'front' }, actions: [
    sit('bathsoak', 'Have a bubble bath', '🛁', { hygiene: 8, fun: 2, energy: 1 }, { untilFull: 'hygiene' }),
    sit('bathfart', 'Make your own jacuzzi', '🫧', { fun: 6, hygiene: 1 }, { dur: 6 })] },
  washer: { name: 'Washing machine', icon: '🧺', cat: 'bath', price: 260, actions: [
    act('laundry', 'Wash the one good shirt', '👕', 'use', 8, { hygiene: 4 }),
    act('washersit', 'Lean on it during the spin cycle', '😳', 'twerk', 8, { fun: 7 })] },
  bidet: { name: 'Bidet', icon: '⛲', cat: 'bath', price: 170, seat: { p: [0, 0.1], y: 0, face: 'front' }, actions: [
    sit('bidet', 'Blast off', '⛲', { hygiene: 9, fun: 3 }, { dur: 6 })] },
  towels: { name: 'Towel shelf', icon: '🧻', cat: 'bath', price: 60 },
  // ----- living room -----
  armchair: { name: 'Armchair', icon: '💺', cat: 'living', price: 180, like: 'sofa', use: ROUND, seat: { p: [0, 0.22], y: 0, face: 'front', lounge: true }, actions: [TV,
    sit('throne', 'Sit like a Bond villain', '😼', { fun: 3, energy: 1 })] },
  loveseat: { name: 'Loveseat', icon: '❤️', cat: 'living', price: 260, like: 'sofa', w: 2, use: WIDE, seat: { p: [0, 0.2], y: 0, face: 'front', xs: [-0.38, 0.38], lounge: true }, actions: [TV,
    sit('relax', 'Rot on the couch', '🛋️', { energy: 2, fun: 2 })] },
  beanbag: { name: 'Beanbag', icon: '🫘', cat: 'living', price: 70, like: 'sofa', use: ROUND, seat: { p: [0, 0], y: -0.12, face: 'front' }, actions: [TV,
    sit('beanbag', 'Sink in and never get up', '🫠', { energy: 2, fun: 2 })] },
  bigtv: { name: 'Stupidly big TV', icon: '📺', cat: 'living', price: 900, w: 2, use: WIDE, actions: [{ ...TV, via: 'sofa', gain: { fun: 7 } }] },
  fireplace: { name: 'Fireplace', icon: '🔥', cat: 'living', price: 480, w: 2, light: 0.7, use: WIDE, actions: [
    act('fire', 'Stare into the flames', '🔥', 'idle', 12, { fun: 3, energy: 1 }),
    act('burnmail', 'Burn the junk mail', '📨', 'use', 5, { fun: 5 })] },
  aquarium: { name: 'Aquarium', icon: '🐠', cat: 'pets', price: 320, w: 2, use: WIDE, actions: [
    act('fish', 'Tell the fish your secrets', '🐟', 'chat', 10, { social: 4, fun: 2 })] },
  sidetable: { name: 'Side table and lamp', icon: '🛎️', cat: 'living', price: 75, light: 1.05 },
  mediaunit: { name: 'Sideboard', icon: '🗄️', cat: 'living', price: 160, w: 2, use: WIDE },
  // ----- bedroom -----
  singlebed: { name: 'Single bed', icon: '🛌', cat: 'bedroom', price: 220, ...BED(1), actions: [
    act('sleep', 'Sleep like the dead', '😴', 'sleep', 45, { energy: 5 }, { seat: true, untilFull: 'energy' })] },
  waterbed: { name: 'Heart-shaped waterbed', icon: '💘', cat: 'bedroom', price: 950, ...BED(2), actions: [
    act('sleep', 'Sleep like the dead', '😴', 'sleep', 45, { energy: 7, fun: 0.3 }, { seat: true, untilFull: 'energy' }),
    act('slosh', 'Slosh about', '🌊', 'sleep', 8, { fun: 6 }, { seat: true })] },
  dresser: { name: 'Chest of drawers', icon: '🧦', cat: 'bedroom', price: 140, actions: [
    act('outfit', 'Change outfit', '👕', 'idle', 0, {}, { outfit: 'clothes' })] },
  vanity: { name: 'Dressing table', icon: '💄', cat: 'bedroom', price: 210, actions: [
    act('mirror', 'Hype yourself up in the mirror', '🗣️', 'chat', 12, { fun: 0.5 }, { skill: { charisma: 0.09 } }),
    act('look', 'Change your look', '🪞', 'idle', 0, {}, { outfit: 'body' })] },
  hamper: { name: 'Laundry mountain', icon: '🧦', cat: 'bedroom', price: 15, use: ROUND, actions: [
    act('sniff', 'Do the sniff test', '👃', 'use', 4, { fun: 3, hygiene: -1 })] },
  // ----- hobbies -----
  piano: { name: 'Piano', icon: '🎹', cat: 'hobby', price: 750, w: 2, use: WIDE, seat: { p: [0, 0.95], y: 0.04, face: 'back' }, actions: [
    act('piano', 'Play the only song you know', '🎹', 'sitwork', 18, { fun: 5 }, { seat: true, skill: { creativity: 0.09 } })] },
  arcade: { name: 'Arcade machine', icon: '🕹️', cat: 'hobby', price: 520, actions: [
    act('arcade', 'Chase the high score', '🕹️', 'use', 15, { fun: 8, energy: -0.5 }, { skill: { logic: 0.03 } })] },
  guitar: { name: 'Electric guitar', icon: '🎸', cat: 'hobby', price: 240, use: ROUND, actions: [
    act('guitar', 'Play that one riff again', '🎸', 'use', 14, { fun: 6, social: -0.5 }, { skill: { creativity: 0.07 } })] },
  punchbag: { name: 'Punchbag', icon: '🥊', cat: 'hobby', price: 190, use: ROUND, actions: [
    act('punch', 'Punch it and name names', '🥊', 'slap', 12, { fun: 4, energy: -1.5, hygiene: -1 }, { skill: { fitness: 0.09 } })] },
  // ----- decor -----
  monstera: { name: 'Big leafy plant', icon: '🌿', cat: 'decor', price: 55 },
  cactus: { name: 'Cactus', icon: '🌵', cat: 'decor', price: 25, use: ROUND, actions: [
    act('cactus', 'Hug it', '🤗', 'hug', 3, { social: 4, fun: -3 })] },
  statue: { name: 'Tasteful nude statue', icon: '🗿', cat: 'decor', price: 380, use: ROUND, actions: [
    act('statue', 'Appreciate the art', '🧐', 'idle', 6, { fun: 4 })] },
  grandclock: { name: 'Grandfather clock', icon: '🕰️', cat: 'decor', price: 270 },
  lavalamp: { name: 'Lava lamp', icon: '🫠', cat: 'decor', price: 65, light: 0.95 },
  screen: { name: 'Folding screen', icon: '🪭', cat: 'decor', price: 110, w: 2 },
  rug_round: { name: 'Round rug', icon: '🔴', cat: 'decor', price: 70, w: 2, d: 2, block: false },
  painting: { name: 'Landscape painting', icon: '🖼️', cat: 'decor', price: 90, hung: true, block: false },
  portrait: { name: 'Portrait of your own arse', icon: '🍑', cat: 'decor', price: 140, hung: true, block: false },
  wallshelf: { name: 'Wall shelf', icon: '📚', cat: 'decor', price: 45, hung: true, block: false },
  // ----- posh (luxury houses come with these; anyone can buy them) -----
  kingbed: { name: 'Four-poster king bed', icon: '👑', cat: 'bedroom', price: 1400, ...BED(2), actions: [
    act('sleep', 'Sleep like royalty', '😴', 'sleep', 45, { energy: 8 }, { seat: true, untilFull: 'energy' }),
    act('lieabout', 'Lie there like a Victorian widow', '🥀', 'sleep', 12, { fun: 4, energy: 2 }, { seat: true })] },
  chesterfield: { name: 'Chesterfield sofa', icon: '🛋️', cat: 'living', price: 1100, like: 'sofa', w: 3, use: [[1, 1], [0, 1], [2, 1]], seat: { p: [0, 0.2], y: 0, face: 'front', xs: [-0.82, 0.82, 0], lounge: true }, actions: [{ ...TV, gain: { fun: 6 } },
    sit('relax', 'Recline like an MP', '🛋️', { energy: 3, fun: 2 }),
    sit('doze', 'Nod off with a cigar face', '💤', { energy: 5 }, { dur: 20 })] },
  winefridge: { name: 'Wine fridge', icon: '🍷', cat: 'kitchen', price: 650, actions: [
    act('wine', 'Pour something with a French name', '🍷', 'use', 6, { fun: 5, bladder: -3 }),
    act('sommelier', 'Pretend to know about wine', '🧐', 'chat', 10, { fun: 1 }, { skill: { charisma: 0.08 } })] },
  rangecooker: { name: 'Range cooker', icon: '🍲', cat: 'kitchen', price: 1200, w: 2, use: WIDE, actions: [
    act('cook', 'Cook something fancy', '🍲', 'use', 12, { hunger: 9, fun: 2 }, { skill: { cooking: 0.11 } }),
    act('flambe', 'Flambé it (stand back)', '🔥', 'use', 6, { fun: 6, hunger: 2, hygiene: -1 }, { skill: { cooking: 0.05 } })] },
  clawtub: { name: 'Clawfoot tub', icon: '🛁', cat: 'bath', price: 950, d: 2, use: [[1, 0], [1, 1], [-1, 0], [-1, 1], [0, 2]], seat: { p: [0, -0.35], y: -0.04, face: 'front' }, actions: [
    sit('bathsoak', 'Soak with a glass of wine', '🛁', { hygiene: 10, fun: 3, energy: 1 }, { untilFull: 'hygiene' }),
    sit('bathfart', 'Make your own jacuzzi', '🫧', { fun: 6, hygiene: 1 }, { dur: 6 })] },
  rainshower: { name: 'Rain shower', icon: '🌧️', cat: 'bath', price: 800, seat: { p: [0, 0], y: 0.08, face: 'front' }, actions: [
    act('shower', 'Stand under the rain like a music video', '🌧️', 'shower', 12, { hygiene: 13, fun: 1 }, { seat: true, untilFull: 'hygiene' }),
    act('showercry', 'Cry in the expensive shower', '😭', 'shower', 12, { hygiene: 9, fun: 2 }, { seat: true })] },
  grandpiano: { name: 'Grand piano', icon: '🎹', cat: 'hobby', price: 2400, w: 2, d: 2, use: [[0, 2], [1, 2]], seat: { p: [-0.3, 1.25], y: 0.04, face: 'back' }, actions: [
    act('piano', 'Play something moody', '🎹', 'sitwork', 18, { fun: 6 }, { seat: true, skill: { creativity: 0.12 } }),
    act('chopsticks', 'Play chopsticks, loudly', '🥢', 'sitwork', 8, { fun: 7, social: -1 }, { seat: true })] },
  barcart: { name: 'Drinks trolley', icon: '🍸', cat: 'living', price: 340, use: ROUND, actions: [
    act('cocktail', 'Mix a cocktail you saw in a film', '🍸', 'use', 7, { fun: 6, bladder: -3, hunger: 1 })] },
  pool: { name: 'Swimming pool', icon: '🏊', cat: 'outdoor', price: 4500, w: 3, d: 5, use: [[1, 5], [0, 5], [2, 5], [-1, 2], [3, 2], [1, -1]], seat: { p: [0, 0.4], y: 0.12, face: 'front' }, actions: [
    act('swim', 'Do lengths (badly)', '🏊', 'shower', 14, { fun: 4, hygiene: 3, energy: -1 }, { seat: true, skill: { fitness: 0.1 } }),
    act('float', 'Float about like a lilo', '🛟', 'sleep', 16, { fun: 5, energy: 2 }, { seat: true }),
    act('poolpee', 'Pee in the pool', '🫣', 'sleep', 6, { bladder: 25, fun: 3, hygiene: -2 }, { seat: true })] },
  olivetree: { name: 'Potted olive tree', icon: '🫒', cat: 'decor', price: 260 },
  modernart: { name: 'Very expensive modern art', icon: '🟥', cat: 'decor', price: 1800, hung: true, block: false, use: [[0, 1]], actions: [
    act('artgaze', 'Pretend to understand it', '🤔', 'idle', 8, { fun: 2 }, { skill: { creativity: 0.05 } })] },
  firepit: { name: 'Fire pit', icon: '🔥', cat: 'outdoor', price: 300, light: 1.2, use: ROUND, actions: [
    act('marshmallow', 'Toast marshmallows', '🍡', 'use', 8, { hunger: 3, fun: 4 }),
    act('firestare', 'Stare into the fire and reflect', '🔥', 'idle', 12, { fun: 3, energy: 1 })] },
  // ----- skint (what the cheap houses come with) -----
  futon: { name: 'Futon', icon: '🛏️', cat: 'living', price: 120, like: 'sofa', w: 2, use: WIDE, seat: { p: [0, 0.2], y: -0.08, face: 'front', xs: [-0.45, 0.45], lounge: true }, actions: [TV,
    sit('relax', 'Sit on it (it was a bed a minute ago)', '🛋️', { energy: 2, fun: 1 }),
    act('sleep', 'Sleep on the futon', '😴', 'sleep', 45, { energy: 3.5 }, { seat: true, untilFull: 'energy' })] },
  minifridge: { name: 'Mini fridge', icon: '🧃', cat: 'kitchen', price: 90, actions: [
    act('snack', 'Eat a cold sausage', '🌭', 'use', 4, { hunger: 4 }),
    act('beer', 'Crack open a warmish one', '🍺', 'use', 5, { hunger: 1, fun: 3, bladder: -4 })] },
  hotplate: { name: 'Hot plate', icon: '🍳', cat: 'kitchen', price: 60, actions: [
    act('cook', 'Fry an egg on the hot plate', '🍳', 'use', 10, { hunger: 5 }, { skill: { cooking: 0.05 } })] },
  cratetable: { name: 'Crate table', icon: '📦', cat: 'living', price: 15 },
  // ----- shop fittings (the bakery, the charity shop) -----
  cakecase: { name: 'Cake display', icon: '🍰', cat: 'kitchen', price: 380, actions: [
    act('glassface', 'Press your face on the glass', '🤤', 'use', 5, { fun: 2 })] },
  clothesrail: { name: 'Clothes rail', icon: '👕', cat: 'bedroom', price: 140, actions: [
    act('rummage', 'Rummage through it', '👕', 'use', 8, { fun: 3 }),
    act('sniffcoat', "Sniff a stranger's coat", '🧥', 'use', 4, { fun: 1, hygiene: -0.5 })] },
  // ----- pets (the animal comes with it: see pets.js) -----
  dogbed: { art: 'pet_dogbed', name: 'Dog bed (comes with a dog)', icon: '🐕', cat: 'pets', price: 350, block: false, use: ROUND },
  raccoonbin: { art: 'pet_raccoonbin', name: 'Dented bin (a raccoon lives in it)', icon: '🦝', cat: 'pets', price: 120, use: ROUND },
  perch: { art: 'pet_perch', name: 'Parrot perch (comes with a rude parrot)', icon: '🦜', cat: 'pets', price: 280, use: ROUND },
  hamstercage: { art: 'pet_hamstercage', name: 'Hamster cage (Gerald included)', icon: '🐹', cat: 'pets', price: 110, use: ROUND, actions: [
    act('hamsterwatch', 'Watch Gerald go nowhere', '🐹', 'idle', 8, { fun: 3 }),
    act('hamstersnack', 'Give Gerald a sunflower seed', '🌻', 'use', 3, { fun: 2, social: 1 }, { wakeHamster: true })] },
  cattree: { art: 'pet_cattree', name: 'Cat tree (comes with a cat)', icon: '🐈', cat: 'pets', price: 160, use: ROUND },
  litterbox: { art: 'pet_litterbox', name: 'Litter box', icon: '💩', cat: 'pets', price: 40, block: false, use: ROUND, actions: [
    act('scoop', 'Scoop the poop', '💩', 'use', 5, { hygiene: -3, fun: -1 }, { scoop: true })] },
  // ----- the street (what the start screen's painting has: see assets/splash/street.webp) -----
  streetlamp: { name: 'Street lamp', icon: '🏮', cat: 'outdoor', price: 160, light: 2.9, use: ROUND, actions: [
    act('lamplean', 'Lean on it like a 1950s gangster', '🚬', 'idle', 8, { fun: 2, social: 0.5 })] },
  porchlamp: { name: 'Porch lamp', icon: '🏮', cat: 'outdoor', price: 55, hung: true, block: false, light: 1.9 },
  wheeliebin: { name: 'Wheelie bin', icon: '🗑️', cat: 'outdoor', price: 40, use: ROUND, actions: [
    act('binsout', 'Put the bins out (the street is watching)', '🗑️', 'use', 4, { fun: 1, social: 0.5 }),
    act('binrummage', "Rummage in it for anything good", '🍌', 'use', 5, { hunger: 3, hygiene: -5, fun: 1 })] },
  // (fences and low walls are drawn with the wall tool now: these two aren't in the shop any more, but the ones already
  // out there stay, and a mended falling-down fence still turns into one)
  fence: { name: 'Garden fence', icon: '🪵', cat: 'retired', price: 25, use: [[0, 1], [0, -1]] },
  gardenwall: { name: 'Low brick wall', icon: '🧱', cat: 'retired', price: 45, use: [[0, 1], [0, -1]], actions: [
    sit('wallsit', 'Sit on the wall and judge passers-by', '🧐', { fun: 2, social: 1 }, { dur: 12 })], seat: { p: [0, 0.05], y: 0.18, face: 'front' } },
  // (the gate that goes in a fence is fencegate, in world.js: this free-standing one isn't in the shop any more; placed ones stay)
  gardengate: { name: 'Garden gate', icon: '🚪', cat: 'retired', price: 60, block: false, use: [[0, 1], [0, -1]] },
  rottenfence: { name: 'Falling-down fence', icon: '🪵', cat: 'junk', junk: true, haul: 20, price: 0, fixTo: 'fence', fixCost: 10, use: [[0, 1], [0, -1]], yard: true, actions: [
    { id: 'repair', label: 'Nail it back up · 🪙10 for nails and a plank', icon: '🔧', anim: 'use', dur: 8, gain: { fun: -0.3 }, skill: { handy: 0.08 }, fix: true, cost: 10, parts: 'nails and a plank', fixed: "It's standing. Don't lean on it." }] },
  // a hole in the roof right above it (the tarp on the roof's drawn by world.js: see roofExtras), and a bucket under the drip
  roofleak: { name: 'Leaky roof', icon: '☔', cat: 'junk', junk: true, haul: 20, price: 0, block: false, leak: true, indoor: true, use: ROUND, actions: [
    { id: 'clean', label: 'Get up a ladder and patch the roof', icon: '🪜', anim: 'use', dur: 10, gain: { hygiene: -2, fun: -0.5 }, skill: { handy: 0.06 }, clean: true },
    act('leakdrink', 'Have a sip from the bucket', '🪣', 'use', 3, { hunger: 1, hygiene: -3, fun: -1 })] },
  // What's wrong with the house itself, as things you can see and tap (they used to be rotten floor tiles, damp-coloured
  // walls and gaps in walls, all fixed in build mode, which nobody could work out). mend: fixing it takes it away;
  // worth: what it knocks off the house's value. The two on walls hang on them but sit low, so they show on cut-down walls.
  rotfloor: { name: 'Rotten floorboards', icon: '🪵', cat: 'junk', junk: true, mend: true, tintBy: 'floor', worth: -40, haul: 30, price: 0, block: false, use: ROUND, actions: [
    { id: 'repair', label: 'Rip up this rotten patch and lay new boards · 🪙20 for planks', icon: '🔨', anim: 'use', dur: 10, gain: { fun: -0.3 }, skill: { handy: 0.08 }, fix: true, cost: 20, parts: 'planks', fixed: ['Done.', 'Solid.', 'New boards. Nice.', "That'll hold.", 'Floor: fixed.', 'One less hole.', "Your foot won't go through this one.", 'Stamped on it. Still there.'] }] },
  damp: { name: 'Damp and mould', icon: '🦠', cat: 'junk', junk: true, mend: true, worth: -30, haul: 20, price: 0, hung: true, lowhung: true, block: false, use: [[0, 0], [0, 1], [-1, 0], [1, 0]], actions: [
    { id: 'repair', label: 'Scrub the mould off this wall and repaint · 🪙10 for spray and paint', icon: '🖌️', anim: 'use', dur: 8, gain: { hygiene: -1, fun: -0.3 }, skill: { handy: 0.06 }, fix: true, cost: 10, parts: 'mould spray and paint', fixed: ['Clean.', 'Mould: gone.', 'Fresh paint.', 'Better.', 'It smells of paint now. Improvement.', 'The wall can breathe. So can you.'] }] },
  wallhole: { name: 'Hole in the wall', icon: '🕳️', cat: 'junk', junk: true, mend: true, tintBy: 'wall', worth: -60, haul: 30, price: 0, hung: true, lowhung: true, block: false, use: [[0, 0], [0, 1], [-1, 0], [1, 0]], actions: [
    { id: 'repair', label: 'Patch it up · 🪙25 for plasterboard and filler', icon: '🔨', anim: 'use', dur: 12, gain: { fun: -0.3 }, skill: { handy: 0.1 }, fix: true, cost: 25, parts: 'plasterboard and filler', fixed: ['Patched.', 'Hole: gone.', 'Done.', 'Smooth.', "You can't see next door any more. Shame, really.", 'Filled. Sanded. Nobody will ever know.'] }] },
  petbowl: { art: 'pet_petbowl', name: 'Pet food bowl', icon: '🥣', cat: 'pets', price: 25, block: false, use: ROUND, actions: [
    act('fillbowl', 'Fill the bowl (🪙10)', '🥣', 'use', 4, { fun: 1 }, { fillbowl: true })] },
};

const OAK = '#b98a5a', WALNUT = '#6f4a32', CREAM = '#f1e6d0', STEEL = '#b8c0c8', INK = '#2b2d35', GOLD = '#d8b24a', PORCELAIN = '#f5f5f0';
const TEAL = '#3f8f8a', MUSTARD = '#e0a63c', RUST = '#c9623f', NAVY = '#39527d', SAGE = '#86a17a', BLUSH = '#e3a59b';

/** The models, from the same building blocks as the rest of the furniture: front faces +z, centred on the footprint. */
export function furnitureModels({ box, cyl, blob, mat }) {
  const lit = (m, c) => { m.material = mat(c, { emissive: c, emissiveIntensity: 0.5 }); m.castShadow = false; return m; }; // it glows
  const glow = (g, w, h, d, c, x, y, z) => lit(box(g, w, h, d, c, x, y, z), c);
  const disc = (g, r, c, x, y, z, t = 0.03, seg = 20) => { const m = cyl(g, r, r, t, c, x, y, z, seg); m.rotation.x = Math.PI / 2; return m; }; // facing you
  const legs = (g, w, d, h, c = WALNUT, t = 0.06) => { for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) box(g, t, h, t, c, x, h / 2, z); };
  const blobs = (g, c, list) => { for (const [x, y, z, r] of list) blob(g, r, c, x, y, z, 1); };
  const counter = (g) => { box(g, 0.98, 0.82, 0.75, '#c99566', 0, 0.41, -0.1); box(g, 1.0, 0.06, 0.8, '#e9e4da', 0, 0.85, -0.1); box(g, 0.3, 0.03, 0.02, '#7a5236', 0, 0.66, 0.28); }; // (same as the plain one)
  const frame = (g, w, h, c) => { box(g, w, h, 0.05, c, 0, 1.5, -0.39); box(g, w - 0.1, h - 0.1, 0.02, CREAM, 0, 1.5, -0.36); };
  /** Something with arms to sit on: w metres wide, n cushions. */
  const couch = (g, w, n, c, dark, light) => {
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.3, 0.3]) box(g, 0.06, 0.1, 0.06, WALNUT, x, 0.05, z);
    box(g, w, 0.26, 0.8, c, 0, 0.22, 0); box(g, w, 0.56, 0.2, dark, 0, 0.62, -0.32);
    for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) box(g, 0.18, 0.36, 0.82, dark, x, 0.46, 0);
    const cw = (w - 0.34) / n;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * cw; box(g, cw - 0.02, 0.12, 0.6, light, x, 0.4, 0.08); box(g, cw - 0.04, 0.34, 0.14, light, x, 0.62, -0.18).rotation.x = -0.12; }
  };
  return {
    island(g) {
      box(g, 1.8, 0.72, 0.66, NAVY, 0, 0.45, 0); box(g, 1.72, 0.08, 0.58, INK, 0, 0.04, 0); box(g, 1.94, 0.07, 0.86, OAK, 0, 0.85, 0);
      for (const x of [-0.6, 0, 0.6]) { box(g, 0.54, 0.6, 0.02, '#45618f', x, 0.46, 0.34); box(g, 0.2, 0.025, 0.03, GOLD, x, 0.68, 0.36); }
      box(g, 0.42, 0.03, 0.28, WALNUT, -0.45, 0.9, 0.05); box(g, 0.2, 0.012, 0.05, STEEL, -0.45, 0.92, 0.08); box(g, 0.1, 0.02, 0.035, INK, -0.3, 0.925, 0.08);
      blobs(g, '#d8392f', [[-0.52, 0.94, -0.02, 0.045]]);
      cyl(g, 0.16, 0.1, 0.1, CREAM, 0.5, 0.93, 0, 12); blobs(g, '#e58a2a', [[0.44, 0.99, 0.02, 0.06], [0.55, 0.99, 0.04, 0.06]]); blobs(g, '#7fb04a', [[0.5, 1.0, -0.06, 0.06]]);
    },
    microwave(g) {
      counter(g); box(g, 0.64, 0.36, 0.42, '#d9dde0', 0, 1.07, -0.18); box(g, 0.42, 0.26, 0.02, INK, -0.08, 1.07, 0.035);
      glow(g, 0.1, 0.05, 0.01, '#6fe07a', 0.22, 1.17, 0.035); for (const y of [1.08, 1.02, 0.96]) box(g, 0.1, 0.03, 0.01, '#8d949b', 0.22, y, 0.035);
    },
    pantry(g) {
      box(g, 0.96, 1.95, 0.62, SAGE, 0, 0.99, -0.16);
      for (const x of [-0.235, 0.235]) { box(g, 0.43, 1.1, 0.02, '#97b18b', x, 1.32, 0.155); box(g, 0.43, 0.6, 0.02, '#97b18b', x, 0.4, 0.155); }
      for (const x of [-0.06, 0.06]) for (const y of [1.1, 0.55]) box(g, 0.025, 0.16, 0.03, GOLD, x, y, 0.18);
      box(g, 1.0, 0.05, 0.66, CREAM, 0, 1.98, -0.16); box(g, 0.24, 0.2, 0.2, OAK, -0.24, 2.1, -0.15); cyl(g, 0.08, 0.08, 0.18, RUST, 0.2, 2.09, -0.15, 10);
    },
    pedalbin(g) {
      cyl(g, 0.2, 0.18, 0.52, STEEL, 0, 0.28, 0, 14); cyl(g, 0.21, 0.21, 0.05, INK, 0, 0.56, 0, 14); cyl(g, 0.19, 0.19, 0.04, INK, 0, 0.02, 0, 14);
      box(g, 0.1, 0.03, 0.1, INK, 0, 0.04, 0.2); box(g, 0.16, 0.05, 0.1, '#e8c15a', 0.05, 0.6, 0.02).rotation.z = 0.4;
    },
    bistro(g) {
      cyl(g, 0.42, 0.42, 0.05, CREAM, 0, 0.74, 0, 20); cyl(g, 0.04, 0.05, 0.7, INK, 0, 0.37, 0, 8); cyl(g, 0.22, 0.25, 0.04, INK, 0, 0.02, 0, 14);
      cyl(g, 0.12, 0.09, 0.02, '#ffffff', -0.1, 0.78, 0.08, 12); blobs(g, '#d9a14e', [[-0.1, 0.81, 0.08, 0.05]]); cyl(g, 0.045, 0.035, 0.08, RUST, 0.14, 0.81, -0.04, 10);
    },
    bathtub(g) {
      blobs(g, GOLD, [[-0.3, 0.06, -0.7, 0.07], [0.3, 0.06, -0.7, 0.07], [-0.3, 0.06, 0.7, 0.07], [0.3, 0.06, 0.7, 0.07]]);
      box(g, 0.8, 0.14, 1.7, PORCELAIN, 0, 0.16, 0); // the bottom, then the four sides (higher behind your back)
      for (const s of [-1, 1]) { box(g, 0.1, 0.46, 1.82, PORCELAIN, s * 0.41, 0.36, 0); const h = s < 0 ? 0.62 : 0.46; box(g, 0.8, h, 0.1, PORCELAIN, 0, 0.13 + h / 2, s * 0.87); }
      box(g, 0.74, 0.03, 1.66, '#8ed3e6', 0, 0.46, 0);
      blobs(g, '#ffffff', [[-0.2, 0.5, 0.5, 0.12], [0.1, 0.5, 0.62, 0.14], [0.24, 0.49, 0.36, 0.1], [-0.05, 0.49, 0.4, 0.09], [-0.26, 0.49, 0.2, 0.08]]);
      cyl(g, 0.025, 0.025, 0.3, GOLD, 0, 0.72, 0.88, 8); box(g, 0.04, 0.04, 0.16, GOLD, 0, 0.86, 0.82);
      box(g, 0.1, 0.07, 0.07, '#f3c623', 0.26, 0.52, 0.06); blobs(g, '#f3c623', [[0.29, 0.59, 0.06, 0.04]]); // a duck
    },
    washer(g) {
      box(g, 0.86, 0.9, 0.7, PORCELAIN, 0, 0.45, -0.1); box(g, 0.84, 0.14, 0.02, '#cfd6da', 0, 0.8, 0.255);
      disc(g, 0.27, STEEL, 0, 0.42, 0.26, 0.04); disc(g, 0.21, NAVY, 0, 0.42, 0.275, 0.04); blobs(g, RUST, [[-0.06, 0.36, 0.27, 0.07]]); blobs(g, CREAM, [[0.07, 0.34, 0.27, 0.07]]);
      disc(g, 0.045, INK, 0.28, 0.8, 0.28, 0.03, 10); glow(g, 0.1, 0.03, 0.01, '#6fe07a', 0.1, 0.8, 0.27);
      box(g, 0.2, 0.26, 0.14, '#3aa0ff', -0.24, 1.03, -0.2); box(g, 0.08, 0.05, 0.08, '#ffffff', -0.24, 1.18, -0.2);
    },
    bidet(g) {
      cyl(g, 0.15, 0.13, 0.34, PORCELAIN, 0, 0.17, 0, 12); cyl(g, 0.24, 0.19, 0.1, PORCELAIN, 0, 0.39, 0.03, 16); cyl(g, 0.16, 0.16, 0.02, '#8ed3e6', 0, 0.445, 0.06, 14);
      cyl(g, 0.02, 0.02, 0.14, GOLD, 0, 0.5, -0.16, 8); blobs(g, GOLD, [[-0.09, 0.47, -0.16, 0.03], [0.09, 0.47, -0.16, 0.03]]);
    },
    towels(g) {
      for (const x of [-0.36, 0.36]) box(g, 0.05, 1.3, 0.3, OAK, x, 0.65, -0.3);
      [0.12, 0.5, 0.88, 1.26].forEach((y, i) => {
        box(g, 0.72, 0.04, 0.3, OAK, 0, y, -0.3);
        if (i < 3) for (let k = 0; k < 3; k++) box(g, 0.5, 0.07, 0.24, [CREAM, MUSTARD, TEAL][(i + k) % 3], -0.06, y + 0.06 + k * 0.075, -0.29);
      });
      cyl(g, 0.07, 0.07, 0.12, '#ffffff', -0.2, 1.34, -0.3, 12); cyl(g, 0.05, 0.05, 0.2, SAGE, 0.1, 1.38, -0.3, 10);
    },
    armchair(g) { couch(g, 0.92, 1, MUSTARD, '#c78f2c', '#ecb855'); },
    loveseat(g) {
      couch(g, 1.84, 2, BLUSH, '#cb8a80', '#efbab1');
      box(g, 0.3, 0.28, 0.1, CREAM, -0.6, 0.62, -0.02).rotation.set(-0.2, 0, 0.3); box(g, 0.3, 0.28, 0.1, RUST, 0.6, 0.62, -0.02).rotation.set(-0.2, 0, -0.35);
    },
    beanbag(g) { blob(g, 0.42, NAVY, 0, 0.2, 0.02, 2).scale.set(1, 0.62, 1); blob(g, 0.3, '#45618f', 0, 0.42, -0.22, 2).scale.set(1.1, 0.9, 0.6); },
    bigtv(g) {
      box(g, 1.7, 0.34, 0.42, WALNUT, 0, 0.23, -0.22); for (const x of [-0.42, 0.42]) box(g, 0.78, 0.24, 0.02, '#83583c', x, 0.23, 0);
      box(g, 1.5, 0.08, 0.3, INK, 0, 0.04, -0.22); box(g, 0.5, 0.04, 0.24, INK, 0, 0.42, -0.25); box(g, 1.86, 1.06, 0.06, '#1d1d1f', 0, 0.98, -0.28);
      g.userData.screen = box(g, 1.76, 0.96, 0.01, '#0d1117', 0, 0.98, -0.245, { unique: true, mat: { emissive: '#000000' } }).material;
    },
    fireplace(g) {
      const brick = '#b5654a';
      for (const x of [-0.72, 0.72]) box(g, 0.4, 1.0, 0.5, brick, x, 0.5, -0.22);
      box(g, 1.84, 0.28, 0.5, brick, 0, 1.0, -0.22); box(g, 1.1, 0.9, 0.06, INK, 0, 0.45, -0.44); box(g, 1.84, 0.06, 0.78, '#8d949b', 0, 0.03, -0.08); box(g, 1.96, 0.08, 0.6, WALNUT, 0, 1.18, -0.18);
      for (const [x, y] of [[-0.8, 0.3], [-0.64, 0.6], [0.66, 0.4], [0.8, 0.75], [-0.4, 1.02], [0.3, 0.95]]) box(g, 0.2, 0.08, 0.02, '#9d533b', x, y, 0.035);
      for (const s of [-1, 1]) cyl(g, 0.07, 0.07, 0.6, '#5a3820', 0, 0.13, -0.2, 8).rotation.set(0, s * 0.3, Math.PI / 2);
      for (const [x, h, c, z] of [[-0.16, 0.34, '#ff7a1a', -0.2], [0.14, 0.42, '#ff7a1a', -0.22], [0, 0.3, '#ffd05a', -0.14]]) glow(g, 0.16, h, 0.1, c, x, 0.2 + h / 2, z).rotation.z = x * 0.8;
      cyl(g, 0.07, 0.05, 0.2, TEAL, -0.7, 1.32, -0.2, 10); box(g, 0.2, 0.26, 0.03, GOLD, 0.6, 1.35, -0.2).rotation.x = -0.15; box(g, 0.14, 0.2, 0.02, CREAM, 0.6, 1.35, -0.18).rotation.x = -0.15;
    },
    aquarium(g) {
      box(g, 1.5, 0.6, 0.5, WALNUT, 0, 0.3, -0.15); for (const x of [-0.36, 0.36]) { box(g, 0.66, 0.48, 0.02, '#83583c', x, 0.3, 0.11); blob(g, 0.025, GOLD, x * 0.2, 0.34, 0.13, 1); }
      glow(g, 1.4, 0.56, 0.36, '#4fb5d8', 0, 0.92, -0.17); box(g, 1.46, 0.06, 0.48, INK, 0, 1.23, -0.15); box(g, 1.42, 0.07, 0.42, '#e6cf96', 0, 0.65, -0.15);
      for (const [x, y, c] of [[-0.4, 1.0, '#ff8a2a'], [0.1, 0.85, '#f3c623'], [0.42, 1.04, '#ff8a2a']]) { box(g, 0.15, 0.09, 0.03, c, x, y, 0.03); box(g, 0.06, 0.12, 0.02, c, x - 0.1, y, 0.03); }
      for (const [x, h] of [[-0.58, 0.3], [-0.5, 0.2], [0.58, 0.26]]) box(g, 0.05, h, 0.02, '#4f9d4a', x, 0.68 + h / 2, 0.03);
    },
    sidetable(g) {
      cyl(g, 0.28, 0.28, 0.04, OAK, 0, 0.54, 0, 16); for (let i = 0; i < 3; i++) { const a = i * 2.1; box(g, 0.045, 0.52, 0.045, WALNUT, Math.sin(a) * 0.17, 0.26, Math.cos(a) * 0.17); }
      blob(g, 0.11, TEAL, 0, 0.66, 0, 2); cyl(g, 0.015, 0.015, 0.12, GOLD, 0, 0.8, 0, 6); lit(cyl(g, 0.12, 0.19, 0.22, CREAM, 0, 0.94, 0, 14), '#ffe2a0');
    },
    mediaunit(g) {
      box(g, 1.84, 0.56, 0.46, OAK, 0, 0.46, -0.2); for (const x of [-0.8, 0.8]) for (const z of [-0.36, -0.04]) box(g, 0.06, 0.2, 0.06, WALNUT, x, 0.1, z);
      for (const x of [-0.6, 0, 0.6]) { box(g, 0.56, 0.46, 0.02, x ? '#a67849' : CREAM, x, 0.46, 0.04); blob(g, 0.022, GOLD, x + 0.18, 0.5, 0.06, 1); }
      cyl(g, 0.09, 0.06, 0.2, RUST, -0.6, 0.84, -0.2, 12); for (const [x, h] of [[-0.64, 0.2], [-0.57, 0.26], [-0.6, 0.16]]) box(g, 0.02, h, 0.02, SAGE, x, 0.92 + h / 2, -0.2);
      [NAVY, MUSTARD, SAGE].forEach((c, i) => box(g, 0.3 - i * 0.03, 0.04, 0.2, c, 0.5, 0.76 + i * 0.042, -0.2));
    },
    singlebed(g) {
      box(g, 0.9, 0.26, 1.9, OAK, 0, 0.17, 0); box(g, 0.84, 0.2, 1.82, '#f5f1e8', 0, 0.4, 0); box(g, 0.6, 0.12, 0.32, '#ffffff', 0, 0.55, -0.7);
      box(g, 0.9, 0.08, 1.2, TEAL, 0, 0.5, 0.32); box(g, 0.91, 0.085, 0.16, CREAM, 0, 0.502, -0.22); box(g, 0.94, 0.85, 0.08, OAK, 0, 0.43, -0.95);
    },
    waterbed(g) { // two round lobes at the pillow end, coming to a point at the foot
      const red = '#a8324a', pink = '#e0526c';
      for (const x of [-0.45, 0.45]) { cyl(g, 0.5, 0.5, 0.36, red, x, 0.18, -0.42, 22); cyl(g, 0.46, 0.46, 0.2, pink, x, 0.44, -0.42, 22); cyl(g, 0.18, 0.2, 0.12, '#ffd6dc', x, 0.58, -0.55, 14); }
      box(g, 1.27, 0.35, 1.27, red, 0, 0.176, 0.02).rotation.y = Math.PI / 4; box(g, 1.2, 0.19, 1.2, pink, 0, 0.438, 0.02).rotation.y = Math.PI / 4;
    },
    dresser(g) {
      box(g, 0.94, 0.9, 0.5, '#c99566', 0, 0.53, -0.2); box(g, 0.86, 0.08, 0.42, WALNUT, 0, 0.04, -0.2);
      for (const y of [0.26, 0.53, 0.8]) { box(g, 0.84, 0.23, 0.02, '#dbab7d', 0, y, 0.06); blobs(g, WALNUT, [[-0.22, y, 0.08, 0.025], [0.22, y, 0.08, 0.025]]); }
      box(g, 0.2, 0.04, 0.1, BLUSH, 0.02, 0.9, 0.04).rotation.z = 0.1; cyl(g, 0.05, 0.05, 0.14, TEAL, -0.28, 1.05, -0.2, 10); box(g, 0.2, 0.22, 0.03, GOLD, 0.25, 1.08, -0.25).rotation.x = -0.15;
    },
    vanity(g) {
      box(g, 0.94, 0.14, 0.48, '#f7efe4', 0, 0.7, -0.2); for (const x of [-0.41, 0.41]) for (const z of [-0.38, -0.02]) box(g, 0.05, 0.64, 0.05, '#f7efe4', x, 0.32, z);
      blobs(g, GOLD, [[-0.23, 0.7, 0.05, 0.022], [0.23, 0.7, 0.05, 0.022]]); disc(g, 0.36, GOLD, 0, 1.18, -0.4, 0.03, 24); disc(g, 0.32, '#cfe8f5', 0, 1.18, -0.38, 0.03, 24);
      for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; glow(g, 0.06, 0.06, 0.06, '#fff0b8', Math.sin(a) * 0.36, 1.18 + Math.cos(a) * 0.36, -0.36); }
      box(g, 0.04, 0.12, 0.04, '#d8392f', -0.3, 0.83, -0.15); cyl(g, 0.04, 0.05, 0.1, BLUSH, 0.3, 0.82, -0.15, 8); box(g, 0.14, 0.03, 0.1, INK, 0.12, 0.785, -0.08);
    },
    hamper(g) {
      cyl(g, 0.32, 0.25, 0.46, '#d9b98a', 0, 0.23, 0, 14); cyl(g, 0.33, 0.33, 0.05, OAK, 0, 0.44, 0, 14);
      for (const [x, y, z, r, c] of [[0, 0.52, 0, 0.22, NAVY], [0.14, 0.6, 0.06, 0.15, RUST], [-0.12, 0.62, -0.04, 0.15, CREAM], [0.02, 0.72, 0, 0.13, MUSTARD]]) blob(g, r, c, x, y, z, 1).scale.y = 0.7;
      box(g, 0.09, 0.2, 0.03, '#ffffff', 0.28, 0.42, 0.14).rotation.z = 0.2; box(g, 0.3, 0.05, 0.14, SAGE, -0.3, 0.03, 0.3).rotation.y = 0.5;
    },
    piano(g) {
      box(g, 1.7, 1.1, 0.36, WALNUT, 0, 0.6, -0.28); box(g, 1.76, 0.06, 0.42, '#5a3a26', 0, 1.18, -0.28); box(g, 1.64, 0.12, 0.3, WALNUT, 0, 0.66, 0.02);
      box(g, 1.5, 0.03, 0.2, '#fffaf0', 0, 0.735, 0.05); for (let i = 0; i < 15; i++) if (i % 7 !== 2 && i % 7 !== 6) box(g, 0.045, 0.03, 0.11, INK, -0.7 + i * 0.1, 0.76, 0);
      for (const x of [-0.76, 0.76]) box(g, 0.08, 0.62, 0.08, WALNUT, x, 0.31, 0.1); box(g, 0.5, 0.3, 0.02, CREAM, 0, 0.98, -0.07).rotation.x = -0.15;
      box(g, 0.7, 0.08, 0.34, RUST, 0, 0.46, 0.95); for (const x of [-0.28, 0.28]) box(g, 0.06, 0.42, 0.28, WALNUT, x, 0.21, 0.95); // the stool's on the tile in front
    },
    arcade(g) {
      box(g, 0.76, 0.86, 0.66, '#5b3f8f', 0, 0.43, -0.1); box(g, 0.76, 1.0, 0.4, '#5b3f8f', 0, 1.32, -0.24); box(g, 0.76, 0.1, 0.36, INK, 0, 0.92, 0.1).rotation.x = 0.18;
      glow(g, 0.6, 0.48, 0.02, '#35c4d8', 0, 1.3, -0.03); glow(g, 0.7, 0.18, 0.04, '#ff5fa2', 0, 1.72, -0.03);
      for (const [x, y, c] of [[-0.16, 1.42, '#f3c623'], [0.02, 1.42, '#f3c623'], [0.2, 1.42, '#f3c623'], [-0.07, 1.32, '#d8392f'], [0.11, 1.32, '#d8392f'], [0.02, 1.14, '#ffffff']]) box(g, 0.08, 0.06, 0.01, c, x, y, -0.012);
      cyl(g, 0.015, 0.015, 0.12, STEEL, -0.18, 1.02, 0.14, 6); blob(g, 0.04, '#d8392f', -0.18, 1.1, 0.14, 1); for (const [x, c] of [[0.06, '#f3c623'], [0.18, '#6fe07a']]) cyl(g, 0.035, 0.035, 0.04, c, x, 0.98, 0.12, 10);
      box(g, 0.24, 0.2, 0.02, INK, 0, 0.4, 0.235);
    },
    guitar(g) {
      box(g, 0.3, 0.04, 0.3, INK, -0.12, 0.02, -0.02); box(g, 0.04, 0.5, 0.04, INK, -0.12, 0.25, -0.14);
      disc(g, 0.2, '#d8392f', -0.12, 0.36, 0.02, 0.07, 16); disc(g, 0.15, '#d8392f', -0.12, 0.58, 0, 0.07, 16); box(g, 0.13, 0.24, 0.02, CREAM, -0.1, 0.44, 0.06);
      box(g, 0.06, 0.66, 0.04, OAK, -0.12, 0.98, -0.02); box(g, 0.1, 0.16, 0.04, WALNUT, -0.12, 1.37, -0.02);
      box(g, 0.36, 0.36, 0.24, INK, 0.27, 0.18, -0.2); box(g, 0.3, 0.24, 0.02, '#6b6055', 0.27, 0.15, -0.07); box(g, 0.1, 0.03, 0.01, GOLD, 0.27, 0.32, -0.075); // and the amp
    },
    punchbag(g) {
      cyl(g, 0.3, 0.36, 0.12, INK, 0, 0.06, 0, 16); cyl(g, 0.05, 0.05, 0.3, STEEL, 0, 0.26, 0, 8);
      cyl(g, 0.2, 0.18, 0.95, '#b5302a', 0, 0.88, 0, 16); for (const y of [0.5, 1.26]) cyl(g, 0.205, 0.205, 0.07, CREAM, 0, y, 0, 16); blob(g, 0.2, '#b5302a', 0, 1.35, 0, 2).scale.y = 0.5;
      for (const x of [-0.07, 0.07]) box(g, 0.05, 0.05, 0.02, '#ffffff', x, 1.08, 0.19); box(g, 0.14, 0.025, 0.02, '#ffffff', 0, 0.95, 0.195); // somebody drew a face on it
    },
    monstera(g) {
      cyl(g, 0.22, 0.16, 0.34, CREAM, 0, 0.17, 0, 12); cyl(g, 0.19, 0.19, 0.02, '#4a3325', 0, 0.335, 0, 12);
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4, h = 0.7 + (i % 4) * 0.2, r = 0.16 + (i % 3) * 0.07, x = Math.sin(a) * r, z = Math.cos(a) * r, tilt = Math.atan2(r * 1.3, h - 0.3);
        box(g, 0.02, h - 0.3, 0.02, '#3f7d3a', x * 0.65, 0.3 + (h - 0.3) / 2, z * 0.65).rotation.set(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt);
        const l = blob(g, 0.19, i % 2 ? '#4f9d4a' : '#3f8a44', x * 1.3, h, z * 1.3, 1); l.scale.set(1, 0.16, 1.25); l.rotation.set(0.4 * Math.cos(a), a, -0.4 * Math.sin(a));
      }
    },
    cactus(g) {
      cyl(g, 0.17, 0.12, 0.24, RUST, 0, 0.12, 0, 12); cyl(g, 0.11, 0.11, 0.6, '#5c9a52', 0, 0.52, 0, 10); blob(g, 0.11, '#5c9a52', 0, 0.82, 0, 1);
      for (const [s, y] of [[-1, 0.5], [1, 0.6]]) { box(g, 0.16, 0.09, 0.09, '#5c9a52', s * 0.16, y, 0); box(g, 0.09, 0.26, 0.09, '#5c9a52', s * 0.24, y + 0.1, 0); } blob(g, 0.05, '#ff7aa2', 0.03, 0.94, 0.02, 1);
    },
    statue(g) {
      const M = '#e9e7e0';
      box(g, 0.56, 0.5, 0.56, '#cfcabf', 0, 0.25, 0); box(g, 0.64, 0.06, 0.64, M, 0, 0.52, 0);
      for (const x of [-0.07, 0.07]) { cyl(g, 0.07, 0.055, 0.44, M, x, 0.76, 0, 10); blob(g, 0.1, M, x, 1.0, -0.03, 2); }
      cyl(g, 0.15, 0.11, 0.36, M, 0, 1.22, 0, 12); blob(g, 0.11, M, 0, 1.56, 0, 2);
      box(g, 0.06, 0.34, 0.06, M, 0.2, 1.24, 0).rotation.z = 0.35; box(g, 0.06, 0.34, 0.06, M, -0.21, 1.5, 0).rotation.z = 0.5;
      box(g, 0.13, 0.1, 0.02, '#6fae5a', 0, 0.97, 0.1); // (the council insisted on the leaf)
    },
    grandclock(g) {
      box(g, 0.5, 0.3, 0.34, WALNUT, 0, 0.15, -0.28); box(g, 0.38, 1.1, 0.26, '#83583c', 0, 0.85, -0.3); box(g, 0.5, 0.5, 0.34, WALNUT, 0, 1.62, -0.28); box(g, 0.58, 0.06, 0.4, WALNUT, 0, 1.9, -0.28);
      disc(g, 0.19, '#fffaf0', 0, 1.62, -0.1, 0.02); box(g, 0.025, 0.14, 0.01, INK, 0, 1.68, -0.085); box(g, 0.1, 0.025, 0.01, INK, 0.04, 1.62, -0.085);
      box(g, 0.24, 0.8, 0.01, INK, 0, 0.85, -0.165); box(g, 0.02, 0.5, 0.02, GOLD, 0, 0.95, -0.155); disc(g, 0.07, GOLD, 0, 0.66, -0.15, 0.02, 14);
    },
    lavalamp(g) {
      box(g, 0.5, 0.05, 0.44, WALNUT, 0, 0.5, 0); legs(g, 0.4, 0.34, 0.48); cyl(g, 0.07, 0.11, 0.14, STEEL, 0, 0.6, 0, 12);
      lit(cyl(g, 0.06, 0.1, 0.34, CREAM, 0, 0.84, 0, 14), '#ff5fa2'); blobs(g, '#ffd05a', [[0, 0.76, 0.065, 0.05], [0.02, 0.9, 0.055, 0.035]]); cyl(g, 0.03, 0.07, 0.1, STEEL, 0, 1.06, 0, 12);
    },
    screen(g) {
      [-0.6, 0, 0.6].forEach((x, i) => {
        const r = i % 2 ? -0.3 : 0.3;
        for (const [w, h, d, c, y] of [[0.62, 1.6, 0.04, WALNUT, 0.82], [0.52, 1.46, 0.05, CREAM, 0.82], [0.2, 0.2, 0.06, [RUST, TEAL, MUSTARD][i], 1.1 - i * 0.12]]) box(g, w, h, d, c, x, y, 0).rotation.y = r;
      });
    },
    rug_round(g) { [[0.94, RUST], [0.76, CREAM], [0.58, TEAL], [0.3, MUSTARD]].forEach(([r, c], i) => { cyl(g, r, r, 0.012, c, 0, 0.008 + i * 0.004, 0, 32).castShadow = false; }); },
    painting(g) {
      frame(g, 0.86, 0.62, GOLD); box(g, 0.74, 0.5, 0.01, '#9fd3ee', 0, 1.5, -0.345);
      for (const [x, s] of [[-0.16, 0.2], [0.12, 0.24]]) box(g, s, s, 0.008, '#7d8ba0', x, 1.43, -0.34).rotation.z = Math.PI / 4;
      box(g, 0.74, 0.18, 0.01, '#6aa84f', 0, 1.34, -0.334); disc(g, 0.05, '#f7d774', 0.26, 1.66, -0.338, 0.01, 12);
    },
    portrait(g) {
      frame(g, 0.66, 0.8, WALNUT); box(g, 0.54, 0.68, 0.01, NAVY, 0, 1.5, -0.345);
      for (const x of [-0.095, 0.095]) { blob(g, 0.13, '#f0b48c', x, 1.46, -0.335, 2).scale.set(0.9, 1.1, 0.25); box(g, 0.11, 0.2, 0.01, '#f0b48c', x, 1.26, -0.338); } box(g, 0.3, 0.12, 0.01, '#d8392f', 0, 1.66, -0.338);
    },
    wallshelf(g) {
      for (const y of [1.25, 1.65]) box(g, 0.86, 0.04, 0.22, OAK, 0, y, -0.31);
      [NAVY, RUST, SAGE, MUSTARD, CREAM].forEach((c, i) => { const h = 0.2 + (i % 3) * 0.03; box(g, 0.06, h, 0.14, c, -0.34 + i * 0.07, 1.27 + h / 2, -0.31); });
      cyl(g, 0.07, 0.05, 0.1, RUST, 0.26, 1.32, -0.3, 10); blob(g, 0.11, '#4f9d4a', 0.26, 1.43, -0.3, 1); cyl(g, 0.05, 0.05, 0.12, TEAL, -0.2, 1.73, -0.3, 10); box(g, 0.14, 0.16, 0.03, GOLD, 0.16, 1.75, -0.3);
    },
    kingbed(g) {
      box(g, 1.7, 0.32, 1.95, WALNUT, 0, 0.18, 0); box(g, 1.62, 0.24, 1.86, '#fbf6ec', 0, 0.44, 0);
      for (const x of [-0.42, 0.42]) box(g, 0.62, 0.14, 0.32, '#ffffff', x, 0.62, -0.7);
      box(g, 1.66, 0.09, 1.2, '#7d2c3a', 0, 0.58, 0.32); box(g, 1.67, 0.095, 0.16, GOLD, 0, 0.585, -0.22);
      for (const x of [-0.82, 0.82]) for (const z of [-0.94, 0.94]) { box(g, 0.09, 2.1, 0.09, WALNUT, x, 1.05, z); blob(g, 0.07, GOLD, x, 2.14, z, 1); }
      for (const z of [-0.94, 0.94]) box(g, 1.72, 0.08, 0.08, WALNUT, 0, 2.06, z); for (const x of [-0.82, 0.82]) box(g, 0.08, 0.08, 1.94, WALNUT, x, 2.06, 0);
      box(g, 1.66, 1.1, 0.08, '#5a3a26', 0, 0.95, -0.94); for (const x of [-0.85, 0.85]) box(g, 0.05, 1.6, 0.5, '#9b3445', x, 1.25, -0.7);
    },
    chesterfield(g) {
      const L = '#5e2a22', D = '#4a2019';
      for (const x of [-1.3, 1.3]) for (const z of [-0.3, 0.3]) blob(g, 0.06, GOLD, x, 0.05, z, 1);
      box(g, 2.8, 0.3, 0.84, L, 0, 0.25, 0); box(g, 2.8, 0.42, 0.2, D, 0, 0.6, -0.33);
      for (const x of [-1.32, 1.32]) { box(g, 0.24, 0.44, 0.86, D, x, 0.5, 0); cyl(g, 0.13, 0.13, 0.86, D, x, 0.74, 0, 12).rotation.x = Math.PI / 2; }
      for (const x of [-0.82, 0, 0.82]) box(g, 0.8, 0.1, 0.62, L, x, 0.44, 0.08);
      for (let i = 0; i < 9; i++) blob(g, 0.022, '#2e120d', -1.1 + i * 0.275, 0.68 + (i % 2) * 0.12, -0.22, 0); // the buttons
    },
    winefridge(g) {
      box(g, 0.66, 1.4, 0.6, INK, 0, 0.7, -0.1); box(g, 0.56, 1.24, 0.02, '#1c1e24', 0, 0.72, 0.205);
      lit(box(g, 0.5, 1.16, 0.01, '#3c4a5c', 0, 0.72, 0.21), '#26384d');
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) disc(g, 0.05, ['#6b1424', '#d9c46a', '#6b1424'][(r + c) % 3], -0.15 + c * 0.15, 0.3 + r * 0.21, 0.22, 0.02, 10);
      box(g, 0.04, 0.5, 0.04, STEEL, 0.25, 0.9, 0.24);
    },
    rangecooker(g) {
      box(g, 1.9, 0.88, 0.7, '#7a1f2b', 0, 0.46, -0.1); box(g, 1.94, 0.05, 0.74, INK, 0, 0.93, -0.1);
      for (const x of [-0.5, 0.5]) { box(g, 0.78, 0.5, 0.02, '#8f2a37', x, 0.42, 0.26); box(g, 0.5, 0.26, 0.01, INK, x, 0.42, 0.275); box(g, 0.62, 0.04, 0.05, STEEL, x, 0.72, 0.3); }
      for (let i = 0; i < 6; i++) cyl(g, 0.035, 0.035, 0.04, STEEL, -0.75 + i * 0.3, 0.8, 0.28, 10).rotation.x = Math.PI / 2;
      for (const [x, z] of [[-0.6, -0.25], [-0.6, 0.05], [0, -0.25], [0, 0.05], [0.6, -0.1]]) cyl(g, 0.13, 0.13, 0.03, '#3a3a40', x, 0.96, z, 14);
      cyl(g, 0.14, 0.12, 0.16, STEEL, 0.6, 1.05, -0.1, 14); box(g, 1.9, 0.9, 0.08, '#e9e2d4', 0, 1.4, -0.42); box(g, 1.2, 0.5, 0.5, STEEL, 0, 2.0, -0.2);
    },
    clawtub(g) {
      for (const x of [-0.28, 0.28]) for (const z of [-0.62, 0.62]) { cyl(g, 0.04, 0.06, 0.14, GOLD, x, 0.07, z, 8); blob(g, 0.05, GOLD, x, 0.02, z + 0.03, 1); }
      box(g, 0.78, 0.5, 1.7, '#2f4b47', 0, 0.39, 0); box(g, 0.66, 0.06, 1.56, PORCELAIN, 0, 0.62, 0);
      for (const s of [-1, 1]) { box(g, 0.08, 0.1, 1.72, PORCELAIN, s * 0.38, 0.66, 0); box(g, 0.78, 0.1, 0.08, PORCELAIN, 0, 0.66, s * 0.84); }
      box(g, 0.6, 0.02, 1.5, '#9fd6e4', 0, 0.63, 0); blobs(g, '#ffffff', [[-0.15, 0.66, 0.4, 0.12], [0.12, 0.66, 0.55, 0.13], [0.2, 0.66, 0.25, 0.09]]);
      cyl(g, 0.025, 0.025, 0.5, GOLD, 0, 0.9, 0.86, 8); box(g, 0.04, 0.04, 0.18, GOLD, 0, 1.14, 0.78);
    },
    rainshower(g) {
      box(g, 0.98, 0.1, 0.98, '#3b3a42', 0, 0.05, 0); for (const z of [-0.47]) box(g, 0.98, 2.2, 0.04, '#d8d4cc', 0, 1.1, z);
      box(g, 0.04, 2.2, 0.98, '#cfe8f2', 0.47, 1.1, 0, { unique: true, mat: { transparent: true, opacity: 0.35 } });
      cyl(g, 0.02, 0.02, 0.4, GOLD, 0, 2.15, -0.25, 8).rotation.x = Math.PI / 2; cyl(g, 0.22, 0.22, 0.03, GOLD, 0, 2.06, 0, 18);
      for (let i = 0; i < 7; i++) box(g, 0.012, 0.3, 0.012, '#a8dcec', Math.sin(i * 2.4) * 0.14, 1.75 - (i % 3) * 0.25, Math.cos(i * 2.4) * 0.14);
      box(g, 0.2, 0.08, 0.06, CREAM, -0.3, 1.2, -0.43);
    },
    grandpiano(g) {
      const B = '#1d1c21';
      box(g, 1.3, 0.3, 1.0, B, -0.2, 0.86, 0.35); cyl(g, 0.55, 0.55, 0.3, B, 0.1, 0.86, -0.3, 24); box(g, 0.8, 0.3, 0.8, B, -0.4, 0.86, -0.3);
      for (const [x, z] of [[-0.75, 0.75], [0.4, 0.75], [0.15, -0.7]]) cyl(g, 0.05, 0.04, 0.72, B, x, 0.36, z, 10);
      box(g, 1.2, 0.04, 0.2, '#fffaf0', -0.2, 0.92, 0.88); for (let i = 0; i < 12; i++) if (i % 7 !== 2 && i % 7 !== 6) box(g, 0.04, 0.03, 0.1, INK, -0.75 + i * 0.1, 0.95, 0.85);
      const lid = box(g, 1.3, 0.03, 1.5, B, -0.2, 1.35, 0.05); lid.rotation.z = 0.55; lid.position.x = 0.05; box(g, 0.02, 0.5, 0.02, B, 0.35, 1.1, 0.2);
      box(g, 0.7, 0.08, 0.36, B, -0.5, 0.48, 1.45); for (const x of [-0.78, -0.22]) box(g, 0.06, 0.44, 0.3, B, x, 0.22, 1.45);
    },
    barcart(g) {
      for (const y of [0.25, 0.72]) box(g, 0.7, 0.03, 0.42, GOLD, 0, y, 0); for (const x of [-0.33, 0.33]) for (const z of [-0.19, 0.19]) cyl(g, 0.015, 0.015, 0.8, GOLD, x, 0.42, z, 6);
      for (const x of [-0.33, 0.33]) disc(g, 0.08, INK, x, 0.08, 0.22, 0.03, 12);
      for (const [x, c, h] of [[-0.24, '#6b1424', 0.3], [-0.1, '#d9c46a', 0.26], [0.04, '#3f8f8a', 0.34]]) { cyl(g, 0.04, 0.045, h, c, x, 0.74 + h / 2, -0.05, 10); cyl(g, 0.015, 0.015, 0.08, c, x, 0.78 + h, -0.05, 6); }
      for (const x of [0.18, 0.28]) cyl(g, 0.035, 0.02, 0.1, '#cfe8f2', x, 0.79, 0.08, 10); box(g, 0.2, 0.1, 0.14, STEEL, 0.2, 0.31, 0);
    },
    pool(g) {
      box(g, 3.0, 0.3, 5.0, '#e8e2d4', 0, 0.15, 0); // the paving round it
      box(g, 2.5, 0.02, 4.5, '#4fb4d4', 0, 0.3, 0, { unique: true, mat: { emissive: '#1d6f86', emissiveIntensity: 0.3 } });
      for (let i = 0; i < 5; i++) box(g, 0.6 + (i % 2) * 0.4, 0.005, 0.03, '#bfeaf5', -0.6 + (i % 3) * 0.5, 0.315, -1.8 + i * 0.85);
      for (const x of [0.9, 1.1]) { box(g, 0.03, 0.7, 0.03, STEEL, x, 0.55, 2.2); } box(g, 0.25, 0.03, 0.03, STEEL, 1.0, 0.85, 2.2);
      const ring = cyl(g, 0.24, 0.24, 0.07, '#e5533d', -0.6, 0.34, -0.8, 16); ring.scale.set(1, 1, 1); cyl(g, 0.12, 0.12, 0.08, '#4fb4d4', -0.6, 0.345, -0.8, 12);
    },
    olivetree(g) {
      box(g, 0.5, 0.42, 0.5, '#7d7a72', 0, 0.21, 0); box(g, 0.44, 0.03, 0.44, '#4a3325', 0, 0.42, 0);
      for (const [r, y] of [[0.05, 0.75], [0.035, 1.15]]) cyl(g, r, r + 0.015, 0.45, '#6e5a46', 0, y, 0, 8);
      for (const [x, y, z, r] of [[0, 1.55, 0, 0.32], [0.22, 1.45, 0.1, 0.22], [-0.2, 1.48, -0.08, 0.24], [0.05, 1.75, -0.05, 0.22]]) blob(g, r, '#8a9a6a', x, y, z, 1);
      for (const [x, y, z] of [[0.18, 1.35, 0.25], [-0.25, 1.42, 0.15], [0.1, 1.6, 0.28]]) blob(g, 0.03, '#3d3a28', x, y, z, 0);
    },
    modernart(g) {
      box(g, 1.0, 1.0, 0.05, '#f3f1ea', 0, 1.5, -0.4); box(g, 0.5, 0.62, 0.01, '#d8392f', -0.18, 1.6, -0.37); box(g, 0.28, 0.28, 0.01, '#2c5fa8', 0.25, 1.24, -0.37);
      box(g, 0.06, 0.9, 0.012, INK, 0.12, 1.5, -0.365); box(g, 0.9, 0.06, 0.012, INK, 0, 1.3, -0.365); box(g, 0.22, 0.2, 0.01, '#f3c623', 0.3, 1.78, -0.37);
    },
    firepit(g) {
      cyl(g, 0.42, 0.46, 0.26, '#7d7a72', 0, 0.13, 0, 16); cyl(g, 0.34, 0.34, 0.03, '#2b2420', 0, 0.26, 0, 16);
      for (let i = 0; i < 4; i++) box(g, 0.5, 0.07, 0.07, '#5a3a26', 0, 0.3, 0).rotation.y = i * 0.8;
      for (const [x, z, h] of [[0, 0, 0.36], [0.08, 0.06, 0.26], [-0.08, -0.04, 0.24]]) lit(cyl(g, 0.01, 0.09, h, '#ff8a2a', x, 0.3 + h / 2, z, 8), '#ff8a2a');
    },
    futon(g) {
      box(g, 1.9, 0.12, 0.85, '#8b6b4a', 0, 0.12, 0); for (const x of [-0.85, 0.85]) box(g, 0.08, 0.3, 0.85, '#8b6b4a', x, 0.15, 0);
      box(g, 1.76, 0.16, 0.8, '#55606e', 0, 0.26, 0.02); box(g, 1.76, 0.5, 0.14, '#4b5562', 0, 0.55, -0.33).rotation.x = -0.25;
      box(g, 0.5, 0.06, 0.3, '#c9b48a', 0.5, 0.36, 0.1).rotation.y = 0.3; blob(g, 0.08, '#d9d2c0', -0.6, 0.38, 0.1, 1); // a sock and something else
    },
    minifridge(g) {
      box(g, 0.56, 0.62, 0.56, '#e8e6df', 0, 0.31, -0.05); box(g, 0.5, 0.56, 0.02, '#f2f0ea', 0, 0.32, 0.24); box(g, 0.03, 0.16, 0.03, STEEL, 0.2, 0.42, 0.26);
      for (const [x, c] of [[-0.12, '#e5533d'], [0.06, '#3f8f8a']]) box(g, 0.08, 0.08, 0.01, c, x, 0.5, 0.255); cyl(g, 0.035, 0.035, 0.12, '#7fb04a', 0.12, 0.68, -0.05, 8);
    },
    hotplate(g) {
      for (const x of [-0.3, 0.3]) box(g, 0.08, 0.7, 0.4, '#a07850', x, 0.35, -0.1); box(g, 0.75, 0.04, 0.45, '#a07850', 0, 0.72, -0.1);
      box(g, 0.44, 0.06, 0.3, '#d8d4cc', 0, 0.77, -0.1); cyl(g, 0.09, 0.09, 0.015, '#3a3a40', -0.1, 0.81, -0.1, 12); lit(cyl(g, 0.06, 0.06, 0.012, '#e5533d', 0.12, 0.81, -0.1, 12), '#e5533d');
      cyl(g, 0.11, 0.09, 0.04, INK, -0.1, 0.84, -0.1, 12); blob(g, 0.04, '#ffffff', -0.1, 0.87, -0.1, 0); blob(g, 0.022, '#f3c623', -0.1, 0.89, -0.1, 0);
    },
    cakecase(g) {
      box(g, 0.96, 0.78, 0.7, WALNUT, 0, 0.39, -0.05); box(g, 0.9, 0.06, 0.02, GOLD, 0, 0.7, 0.305); box(g, 0.98, 0.04, 0.72, CREAM, 0, 0.8, -0.05);
      box(g, 0.94, 0.46, 0.68, '#cfe8f2', 0, 1.05, -0.05, { unique: true, mat: { transparent: true, opacity: 0.3 } });
      box(g, 0.98, 0.03, 0.72, GOLD, 0, 1.29, -0.05); box(g, 0.9, 0.02, 0.6, '#f5f5f0', 0, 1.04, -0.08);
      cyl(g, 0.14, 0.14, 0.14, BLUSH, -0.26, 0.89, -0.05, 16); cyl(g, 0.145, 0.145, 0.03, '#fffaf0', -0.26, 0.97, -0.05, 16); blob(g, 0.03, '#d8392f', -0.26, 1.0, -0.05, 1);
      cyl(g, 0.12, 0.12, 0.12, '#6b3e26', 0.06, 0.88, -0.05, 16); cyl(g, 0.125, 0.125, 0.02, '#f5f5f0', 0.06, 0.95, -0.05, 16);
      for (const [x, z, c] of [[0.3, 0.05, '#e58ab0'], [0.3, -0.15, '#f3c623'], [0.18, 0.12, '#8ed3e6']]) { cyl(g, 0.05, 0.04, 0.06, CREAM, x, 0.85, z, 10); blob(g, 0.055, c, x, 0.9, z, 1); }
      for (const [x, z] of [[-0.28, -0.05], [-0.08, 0.02], [0.14, -0.08], [0.32, 0.0]]) blob(g, 0.08, '#d9a14e', x, 1.09, z, 1).scale.set(1.4, 0.6, 0.8);
    },
    clothesrail(g) {
      for (const x of [-0.44, 0.44]) { box(g, 0.04, 1.5, 0.04, STEEL, x, 0.78, 0); box(g, 0.06, 0.04, 0.5, STEEL, x, 0.05, 0); }
      cyl(g, 0.02, 0.02, 0.92, STEEL, 0, 1.52, 0, 8).rotation.z = Math.PI / 2;
      [MUSTARD, NAVY, '#7d2c3a', SAGE, CREAM, '#5e4b3c', TEAL, RUST].forEach((c, i) => {
        const x = -0.36 + i * 0.103, long = i % 3 === 1;
        box(g, 0.05, long ? 0.95 : 0.72, 0.44, c, x, long ? 1.02 : 1.14, 0); box(g, 0.012, 0.08, 0.012, STEEL, x, 1.5, 0);
      });
      box(g, 0.2, 0.05, 0.1, '#ffffff', 0.38, 1.3, 0.24); // a price tag
    },
    cratetable(g) {
      box(g, 0.6, 0.45, 0.45, '#c9a46a', 0, 0.225, 0); for (const y of [0.08, 0.22, 0.36]) box(g, 0.62, 0.03, 0.47, '#b18b55', 0, y, 0);
      cyl(g, 0.05, 0.05, 0.2, '#7fb04a', 0.12, 0.55, 0, 8); box(g, 0.2, 0.02, 0.14, '#e5533d', -0.12, 0.46, 0.02);
    },
    // ----- pets -----
    dogbed(g) {
      const b = cyl(g, 0.4, 0.42, 0.14, '#7d3b3b', 0, 0.07, 0, 20); b.scale.z = 0.8;
      const c = cyl(g, 0.32, 0.32, 0.06, CREAM, 0, 0.12, 0, 20); c.scale.z = 0.75;
      for (const x of [-0.07, 0.07]) blob(g, 0.035, '#f3ead8', x + 0.2, 0.17, 0.12, 1); box(g, 0.14, 0.03, 0.03, '#f3ead8', 0.2, 0.17, 0.12); // a bone
    },
    raccoonbin(g) {
      cyl(g, 0.27, 0.23, 0.6, '#8a8f99', 0, 0.3, 0, 14); cyl(g, 0.285, 0.285, 0.04, '#6c7079', 0, 0.6, 0, 14);
      for (const y of [0.18, 0.42]) cyl(g, 0.262, 0.262, 0.025, '#6c7079', 0, y, 0, 14);
      const lid = cyl(g, 0.3, 0.3, 0.04, '#7a7f88', 0.32, 0.18, 0.12, 14); lid.rotation.set(0.2, 0, 1.25); // knocked off, obviously
      cyl(g, 0.21, 0.21, 0.02, '#3a3328', 0, 0.56, 0, 14); // it's dark in there
      box(g, 0.14, 0.02, 0.05, '#f0d64a', -0.3, 0.01, 0.2).rotation.y = 0.6; // banana skin
    },
    perch(g) {
      cyl(g, 0.24, 0.26, 0.05, WALNUT, 0, 0.025, 0, 16); cyl(g, 0.025, 0.03, 1.3, OAK, 0, 0.67, 0, 8);
      cyl(g, 0.02, 0.02, 0.5, OAK, 0, 1.34, 0, 8).rotation.z = Math.PI / 2;
      cyl(g, 0.07, 0.05, 0.06, TEAL, 0.22, 1.3, 0, 10); blob(g, 0.04, '#d9b45a', 0.22, 1.33, 0, 0);
      blob(g, 0.05, '#e8e2d2', 0.05, 0.06, 0.12, 0); // what comes out of a parrot
    },
    hamstercage(g) {
      box(g, 0.76, 0.08, 0.52, NAVY, 0, 0.04, 0); box(g, 0.72, 0.03, 0.48, '#e6cf96', 0, 0.09, 0);
      for (const x of [-0.37, -0.25, -0.12, 0, 0.12, 0.25, 0.37]) for (const z of [-0.25, 0.25]) cyl(g, 0.006, 0.006, 0.4, STEEL, x, 0.29, z, 4);
      for (const z of [-0.12, 0, 0.12]) for (const x of [-0.37, 0.37]) cyl(g, 0.006, 0.006, 0.4, STEEL, x, 0.29, z, 4);
      box(g, 0.78, 0.03, 0.54, STEEL, 0, 0.5, 0); box(g, 0.18, 0.1, 0.12, RUST, -0.22, 0.15, 0.05); // a little house
      cyl(g, 0.05, 0.05, 0.03, TEAL, -0.24, 0.115, -0.14, 10);
    },
    cattree(g) {
      box(g, 0.7, 0.06, 0.7, '#c9b89a', 0, 0.03, 0);
      for (const [x, z, h] of [[-0.18, -0.18, 1.1], [0.2, 0.15, 0.6]]) cyl(g, 0.07, 0.07, h, '#d9c29a', x, h / 2, z, 10);
      const a = cyl(g, 0.3, 0.3, 0.06, '#8a6aa8', 0.12, 0.62, 0.1, 18); a.scale.z = 0.85;
      cyl(g, 0.27, 0.27, 0.06, '#8a6aa8', -0.12, 1.12, -0.1, 18);
      box(g, 0.01, 0.25, 0.01, CREAM, 0.34, 0.47, 0.25); blob(g, 0.04, BLUSH, 0.34, 0.33, 0.25, 0); // dangly mouse
    },
    litterbox(g) {
      // a tray with walls and the litter inside, below the rim (not level with the top: the two would flicker)
      box(g, 0.58, 0.03, 0.42, TEAL, 0, 0.015, 0);
      for (const z of [-0.21, 0.21]) box(g, 0.62, 0.14, 0.04, TEAL, 0, 0.07, z);
      for (const x of [-0.285, 0.285]) box(g, 0.04, 0.14, 0.38, TEAL, x, 0.07, 0);
      box(g, 0.52, 0.08, 0.36, '#d8cdb5', 0, 0.07, 0); // (top at 0.11, 3 cm under the rim)
      [[-0.1, 0.05], [0.12, -0.08], [0.02, 0.1], [-0.17, -0.09], [0.18, 0.09], [-0.03, -0.04]].forEach(([x, z], i) => { blob(g, 0.035, '#6b4a2b', x, 0.12, z, 0).userData.level = 'poo' + i; }); // ... (as many as it's been used: see petLevels in main.js)
      box(g, 0.08, 0.02, 0.2, '#4a4a4c', 0.38, 0.014, 0.1).rotation.y = 0.4; // the scoop (just off the floor)
    },
    streetlamp(g) {
      cyl(g, 0.09, 0.12, 0.24, '#2f3237', 0, 0.12, 0, 12); // (the foot)
      cyl(g, 0.045, 0.06, 2.9, '#3a3d42', 0, 1.55, 0, 10);
      box(g, 0.06, 0.06, 0.62, '#3a3d42', 0, 2.98, 0.28); // the arm out over the pavement
      box(g, 0.34, 0.1, 0.24, '#2f3237', 0, 2.94, 0.56);
      glow(g, 0.26, 0.05, 0.18, '#ffd27a', 0, 2.87, 0.56);
    },
    porchlamp(g) {
      box(g, 0.08, 0.2, 0.06, '#2f3237', 0, 1.78, -0.41);
      box(g, 0.04, 0.04, 0.16, '#2f3237', 0, 1.86, -0.33);
      box(g, 0.18, 0.05, 0.18, '#2f3237', 0, 1.88, -0.25); // its little roof
      glow(g, 0.13, 0.17, 0.13, '#ffd27a', 0, 1.76, -0.25);
      box(g, 0.15, 0.03, 0.15, '#2f3237', 0, 1.66, -0.25);
    },
    wheeliebin(g) {
      box(g, 0.56, 0.86, 0.6, '#3f5a3a', 0, 0.5, 0);
      box(g, 0.62, 0.06, 0.66, '#35502f', 0, 0.96, -0.01); // the lid
      box(g, 0.5, 0.04, 0.06, '#2b3b27', 0, 0.98, -0.34); // its handle
      for (const x of [-0.24, 0.24]) { const w = cyl(g, 0.08, 0.08, 0.06, '#1e1f22', x, 0.08, -0.26, 12); w.rotation.z = Math.PI / 2; }
      box(g, 0.2, 0.14, 0.01, '#f1e6d0', 0, 0.72, 0.305); // the house number, in marker pen
    },
    fence(g) {
      box(g, 1.0, 0.06, 0.04, '#7a4f2e', 0, 0.3, -0.03); box(g, 1.0, 0.06, 0.04, '#7a4f2e', 0, 0.78, -0.03);
      for (let i = 0; i < 6; i++) box(g, 0.112, 0.98 + (i % 2) * 0.04, 0.03, i % 3 ? '#9a6a42' : '#8a5c38', -0.42 + i * 0.168, 0.5, 0).userData.plank = true; // (fences drawn with the Fences tab lean each plank a little, see _buildLevel)
    },
    rottenfence(g) {
      box(g, 1.0, 0.06, 0.04, '#5e4b3a', 0, 0.3, -0.03).rotation.z = 0.12;
      [[-0.42, 0.18], [-0.25, -0.05], [0.09, 0.32], [0.26, -0.22], [0.42, 0.5]].forEach(([x, r], i) => { const b = box(g, 0.13, 0.9 - (i % 2) * 0.25, 0.03, i % 2 ? '#6e5a46' : '#7b6650', x, 0.42, 0); b.rotation.z = r; });
      box(g, 0.14, 0.9, 0.03, '#6e5a46', -0.05, 0.04, 0.3).rotation.x = -Math.PI / 2; // (one's fallen off)
    },
    gardenwall(g) {
      for (let r = 0; r < 4; r++) for (let i = 0; i < 4 + (r % 2); i++) {
        const w = r % 2 ? (i === 0 || i === 4 ? 0.12 : 0.245) : 0.245, x = r % 2 ? (i === 0 ? -0.44 : i === 4 ? 0.44 : -0.255 + (i - 1) * 0.25) : -0.375 + i * 0.25;
        box(g, w - 0.012, 0.115, 0.26, ['#a85a42', '#b8664a', '#9a4f3a'][(r * 3 + i) % 3], x, 0.065 + r * 0.125, 0, { sharp: true });
      }
      box(g, 1.02, 0.06, 0.32, '#c9b8a0', 0, 0.53, 0); // capstones
    },
    gardengate(g) {
      for (const x of [-0.46, 0.46]) { box(g, 0.1, 1.05, 0.1, '#7a4f2e', x, 0.52, 0); box(g, 0.13, 0.04, 0.13, '#6a4226', x, 1.06, 0); }
      const gate = new g.constructor(); gate.position.set(-0.4, 0, 0); gate.rotation.y = -1.1; g.add(gate); // (left open, swung in)
      box(gate, 0.78, 0.06, 0.04, '#9a6a42', 0.39, 0.3, 0); box(gate, 0.78, 0.06, 0.04, '#9a6a42', 0.39, 0.78, 0);
      for (let i = 0; i < 5; i++) box(gate, 0.11, 0.85, 0.03, '#a8774f', 0.08 + i * 0.155, 0.54, 0.02);
      box(gate, 0.06, 0.06, 0.04, '#2f3237', 0.74, 0.6, 0.04); // the latch
    },
    roofleak(g) {
      cyl(g, 0.16, 0.13, 0.26, '#8a9aa6', 0.05, 0.13, 0.05, 14); // a bucket
      cyl(g, 0.15, 0.15, 0.01, '#7fb4d6', 0.05, 0.24, 0.05, 14);
      const p = cyl(g, 0.36, 0.36, 0.006, '#8cc1e0', -0.1, 0.004, -0.08, 20); p.scale.z = 0.7; // and the bit it missed
      for (const [y, r] of [[0.9, 0.025], [1.45, 0.022], [1.95, 0.02]]) blob(g, r, '#7fb4d6', 0.05, y, 0.05, 1); // drips on the way down
    },
    rotfloor(g) { // split, sagging boards over a dark hole: some gone, one snapped and sticking up, one sagging in. The boards
      // are tinted to the floor they're in (tint: how light, see buildModel), gone grey and dull with rot
      const tint = (m, k) => { m.userData.tint = k; return m; };
      box(g, 0.86, 0.02, 0.62, '#1f1712', 0, 0.006, 0.02); // (the hole under them)
      [[-0.36, 0, 1], [-0.18, 0, 0.82], [0.18, -0.16, 0.9], [0.36, 0, 0.75]].forEach(([x, sag, k], i) => {
        const b = tint(box(g, 0.17, 0.035, i === 2 ? 0.6 : 0.92, '#888', x, 0.028, i === 2 ? -0.16 : 0), k); b.rotation.x = sag;
      });
      const snap = tint(box(g, 0.17, 0.035, 0.42, '#888', 0.01, 0.1, 0.26), 1.08); snap.rotation.x = -0.45; snap.rotation.z = 0.08; // (snapped, its end up)
      tint(box(g, 0.16, 0.03, 0.2, '#888', 0.02, 0.02, -0.36), 0.65);
      for (const [x, z, r] of [[-0.05, 0.05, 0.7], [0.1, -0.05, -0.4], [-0.02, 0.15, 1.6]]) { const sp = tint(box(g, 0.02, 0.015, 0.13, '#888', x, 0.025, z), 1.15); sp.rotation.y = r; } // splinters
      for (const [x, z, s] of [[-0.42, 0.38, 1], [-0.33, 0.41, 0.7]]) { cyl(g, 0.012 * s, 0.015 * s, 0.07 * s, '#efe2c6', x, 0.06 * s, z, 6); blob(g, 0.035 * s, '#b07a4a', x, 0.1 * s, z, 1).scale.y = 0.5; } // a couple of toadstools
    },
    damp(g) { // blotches of mould on the wall, a tide mark and a strip of wallpaper peeling off, all below knee height
      const spot = (x, y, r, c, z) => { const m = cyl(g, r, r, 0.006, c, x, y, z, 14); m.rotation.x = Math.PI / 2; m.scale.x = 1 + ((x * 7) % 0.3); };
      for (const [x, y, r] of [[-0.18, 0.4, 0.2], [0.12, 0.3, 0.24], [0.3, 0.52, 0.12], [-0.02, 0.52, 0.13], [-0.34, 0.28, 0.11], [0.27, 0.16, 0.1], [-0.08, 0.18, 0.12]]) spot(x, y, r, '#a6a273', -0.405); // (the stained halo: lumpy)
      for (const [x, y, r] of [[-0.22, 0.34, 0.08], [-0.1, 0.47, 0.05], [0.08, 0.24, 0.11], [0.2, 0.4, 0.05], [0.31, 0.55, 0.05], [-0.04, 0.16, 0.04], [-0.33, 0.24, 0.04], [0.16, 0.12, 0.03], [-0.15, 0.27, 0.03]]) spot(x, y, r, '#3f4630', -0.398);
      for (const [x, y, r] of [[-0.14, 0.33, 0.04], [0.14, 0.24, 0.05], [0.24, 0.4, 0.03]]) spot(x, y, r, '#26291d', -0.392);
      const peel = box(g, 0.2, 0.26, 0.008, '#efe2c6', -0.36, 0.56, -0.37); peel.rotation.x = 0.5; peel.rotation.z = -0.25; // (curling off the wall)
      box(g, 0.21, 0.27, 0.004, '#cbb994', -0.36, 0.6, -0.41); // (where it was)
      box(g, 0.9, 0.03, 0.006, '#8f8a5e', 0, 0.1, -0.404); // tide mark
      // (and coming through on the other side of the wall, so it shows whichever way you look: the wall's 0.16 thick)
      for (const [x, y, r] of [[0.15, 0.36, 0.2], [-0.12, 0.3, 0.22]]) spot(x, y, r, '#a6a273', -0.595);
      for (const [x, y, r] of [[0.16, 0.36, 0.1], [-0.1, 0.28, 0.12], [-0.2, 0.42, 0.06], [0.02, 0.2, 0.05]]) spot(x, y, r, '#3f4630', -0.602);
      box(g, 0.9, 0.03, 0.006, '#8f8a5e', 0, 0.1, -0.596);
    },
    wallhole(g) { // the wall's boards smashed through: a dark hole, snapped-off board ends above and below it (in the wall's own
      // colour: tint, see buildModel), one hanging off across it, bits of board on the floor. Both faces: it goes right through
      const tint = (m, k) => { m.userData.tint = k; return m; };
      for (const side of [1, -1]) {
        const zf = (dz) => (side > 0 ? -0.4 : -0.6) + side * dz, X = (x) => x * side; // (forward off that face; mirrored round the back)
        for (const [x, y, w, h] of [[0, 0.45, 0.4, 0.26], [-0.04, 0.36, 0.3, 0.16], [0.06, 0.55, 0.28, 0.14]]) box(g, w, h, 0.006, '#15100c', X(x), y, zf(0.002), { sharp: true });
        [[-0.22, 0.6, 0.27], [-0.11, 0.66, 0.31], [0, 0.6, 0.25], [0.11, 0.68, 0.33], [0.22, 0.62, 0.28]].forEach(([x, top, bot], i) => {
          const a = tint(box(g, 0.1, 0.78 - top, 0.018, '#888', X(x), (0.78 + top) / 2, zf(0.011)), [0.92, 1.05, 0.97, 1.08, 0.9][i]); // (from the cut line down to where it snapped)
          a.rotation.z = (i % 2 ? 0.05 : -0.04) * side;
          const b = tint(box(g, 0.1, bot - 0.1, 0.018, '#888', X(x), (bot + 0.1) / 2, zf(0.011)), [0.95, 0.88, 1.04, 0.93, 1.0][i]); // (and up from the skirting)
          b.rotation.z = (i % 2 ? -0.04 : 0.05) * side;
          for (const [y, d] of [[top, -1], [bot, 1]]) { const sp = tint(box(g, 0.035, 0.07, 0.014, '#888', X(x + (i % 2 ? 0.025 : -0.025)), y + d * 0.03, zf(0.012)), 0.8); sp.rotation.z = (i % 2 ? 0.5 : -0.5); } // splintered ends
        }
        );
        if (side > 0) { const hang = tint(box(g, 0.1, 0.42, 0.02, '#888', 0.05, 0.45, zf(0.03)), 0.85); hang.rotation.z = 0.95; } // one hanging off by a nail
      }
      for (const [x, z, r, k] of [[-0.12, -0.26, 0.4, 0.9], [0.1, -0.2, -0.7, 1.05], [0.02, -0.3, 1.4, 0.8]]) { const p = tint(box(g, 0.08, 0.02, 0.22, '#888', x, 0.012, z), k); p.rotation.y = r; } // bits on the floor
      const dust = cyl(g, 0.3, 0.3, 0.004, '#cfc4b0', 0, 0.003, -0.24, 16); dust.scale.z = 0.5;
    },
    petbowl(g) {
      box(g, 0.56, 0.015, 0.34, BLUSH, 0, 0.008, 0);
      for (const [x, c] of [[-0.13, '#c9623f'], [0.13, '#4a8fc4']]) { cyl(g, 0.1, 0.08, 0.07, c, x, 0.045, 0, 14); if (x < 0) { cyl(g, 0.085, 0.085, 0.004, '#8f4128', x, 0.082, 0, 14); cyl(g, 0.08, 0.08, 0.01, '#8a5a32', x, 0.086, 0, 14).userData.level = 'food'; } else cyl(g, 0.085, 0.085, 0.006, '#9fd0ee', x, 0.085, 0, 14); } // (water just above the rim's top: level with it, the two flickered) // (the inside of the empty bowl, then the kibble)
      const heap = blob(g, 0.075, '#8a5a32', -0.13, 0.088, 0, 1); heap.scale.y = 0.45; heap.userData.level = 'heap'; // (a mound of kibble when it's full)
    },
  };
}
