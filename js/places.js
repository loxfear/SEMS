// More places in town, on the 🗺️ map: the gym, the park, the corner shop and the club on the High Street, and the
// launderette, the café, the bakery and the charity shop on Market Square. Like the pub,
// each is built from here (nothing in it is saved, nobody can rebuild it), anyone online can meet there, and someone
// behind the counter sells you things. Pure data + helpers (no DOM).
import { BASE_W, BASE_H, padLayout } from './world.js';

/** A building (or just a bit of land): floor codes per tile, walls on the outside with a gap at the front for the
 *  path in, and any inner walls. inside(x, z) -> floor code or null (outdoors). */
function lot({ box, floor, inner = [], path = (x, z) => x === 6 || x === 7 }, items, roof) {
  const [X0, X1, Z0, Z1] = box || [99, -1, 99, -1], inBox = (x, z) => x >= X0 && x <= X1 && z >= Z0 && z <= Z1;
  const tiles = Array.from({ length: BASE_H }, (_, z) => Array.from({ length: BASE_W }, (_, x) => (inBox(x, z) ? floor(x, z) : path(x, z) && z > Z1 ? 'p' : floor.out?.(x, z) || 'g')).join(''));
  const h = Array.from({ length: BASE_H + 1 }, () => Array(BASE_W).fill('0')), v = Array.from({ length: BASE_H }, () => Array(BASE_W + 1).fill('0'));
  if (box) {
    for (let x = X0; x <= X1; x++) { h[Z0][x] = '1'; if (x !== 6 && x !== 7) h[Z1 + 1][x] = '1'; }
    for (let z = Z0; z <= Z1; z++) { v[z][X0] = '1'; v[z][X1 + 1] = '1'; }
  }
  for (const [kind, a, b0, b1] of inner) for (let b = b0; b <= b1; b++) (kind === 'h' ? h[a][b] = '1' : v[b][a] = '1'); // ['h', z, x0, x1] / ['v', x, z0, z1]
  return { ...padLayout({ v: 2, rev: 0, tiles, walls: { h: h.map(r => r.join('')), v: v.map(r => r.join('')) },
    items: items.map(([type, x, z, face], i) => ({ uid: 'pl' + i, type, x, z, face })) }), meta: null, ...(roof ? { roof } : {}) };
}

export const PLACES = {
  gym: {
    name: 'Pump & Dump Gym', icon: '🏋️', where: 'at the gym 🏋️', sub: 'No pain, no... no.', crowd: false,
    hello: '🏋️ Pump & Dump. Run, punch things, take a shower that isn\'t yours. Gaz on the desk sells shakes and personal training.',
    nobuild: "🔨 Gaz says you can lift the weights but you can't move them. Build at your own place.",
    layout: () => lot({ box: [3, 18, 3, 14], floor: (x, z) => (x >= 15 && z <= 6 ? 't' : 'c'), inner: [['v', 15, 3, 6], ['h', 7, 16, 18]] }, [
      ['treadmill', 4, 3, 'S'], ['treadmill', 6, 3, 'S'], ['treadmill', 8, 3, 'S'], ['treadmill', 10, 3, 'S'], ['treadmill', 12, 3, 'S'],
      ['punchbag', 4, 8, 'S'], ['punchbag', 6, 8, 'S'], ['punchbag', 8, 8, 'S'],
      ['bench', 11, 8, 'S'], ['bench', 11, 10, 'S'],
      ['shower', 16, 3, 'S'], ['shower', 17, 3, 'S'], ['toilet', 18, 3, 'S'], ['bsink', 18, 5, 'W'], ['towels', 16, 6, 'N'],
      ['counter', 14, 12, 'S'], ['counter', 15, 12, 'S'], ['counter', 16, 12, 'S'], ['minifridge', 17, 11, 'W'], ['plant', 18, 14, 'N'],
      ['floorlamp', 3, 14, 'N'], ['stereo', 14, 3, 'S'], ['bigwindow', 10, 14, 'N'], ['bigwindow', 13, 14, 'N'], ['window', 4, 14, 'N'], ['window', 3, 10, 'E'],
      ['tree', 1, 4, 'S'], ['tree', 20, 9, 'S'], ['bush', 2, 17, 'S'], ['bush', 19, 17, 'S'], ['bench', 10, 17, 'S'],
    ], { s: 'flat', c: 3 }),
    staff: { id: 'gaz', name: 'Gaz', till: 'counter', at: [15, 11], traits: ['gym', 'menace'], look: { skin: 2, hair: 1, shirt: 3, pants: 1, style: 0, form: 0, build: 2, height: 1, top: 0 },
      hi: ['You lifting or just looking?', 'Never skip leg day. I skip it every day.', "Protein? Protein. Protein.", "Don't grunt at me. Grunt at the weights.", 'That treadmill has seen things.', 'Spot me, bro. Not literally. Bro.'],
      serve: ["Get it down you, champ.", 'Gains incoming.', "Shake it. No, the bottle.", "That's 40% protein, 60% regret."] },
    menu: {
      shake: { name: 'Protein shake (chocolate-ish)', icon: '🥤', cost: 8, gain: { hunger: 6, energy: 1 } },
      pre: { name: 'Pre-workout (probably legal)', icon: '⚡', cost: 6, gain: { energy: 10, fun: 1 }, mood: 'wired' },
      pt: { name: 'Personal training with Gaz', icon: '🏋️', cost: 40, dur: 12, anim: 'run', gain: { energy: -2, hygiene: -1.5, fun: 0.5 }, skill: { fitness: 0.45 }, mood: 'pumped' },
    },
  },
  park: {
    name: 'Pigeon Park', icon: '🌳', where: 'in the park 🌳', sub: 'Mind the pigeons', crowd: true,
    hello: '🌳 Pigeon Park. Benches, a lido nobody heats, and Derek in the kiosk. Try not to get arrested.',
    nobuild: "🔨 It's a public park. The council would have you shot. Build at your own place.",
    layout: () => lot({ floor: () => 'g', path: (x, z) => x === 6 || x === 7 || z === 11 }, [
      ['pool', 13, 2, 'S'], ['lounger', 17, 3, 'W'], ['lounger', 17, 5, 'W'],
      ['statue', 9, 5, 'S'], ['bench', 3, 9, 'S'], ['bench', 9, 9, 'S'], ['bench', 3, 13, 'N'], ['bench', 10, 13, 'N'],
      ['bbq', 15, 13, 'N'], ['firepit', 18, 14, 'S'], ['telescope', 2, 3, 'S'], ['easel', 4, 5, 'S'], ['gnome', 8, 15, 'S'],
      ['counter', 13, 9, 'S'], ['counter', 14, 9, 'S'], ['minifridge', 15, 9, 'S'],
      ['tree', 1, 1, 'S'], ['tree', 4, 1, 'S'], ['tree', 10, 1, 'S'], ['tree', 20, 1, 'S'], ['tree', 1, 7, 'S'], ['tree', 12, 6, 'S'], ['tree', 20, 9, 'S'],
      ['tree', 1, 16, 'S'], ['tree', 12, 17, 'S'], ['tree', 20, 18, 'S'], ['tree', 16, 16, 'S'],
      ['bush', 3, 7, 'S'], ['bush', 9, 7, 'S'], ['bush', 2, 15, 'S'], ['bush', 10, 16, 'S'], ['bush', 18, 11, 'S'], ['bush', 19, 7, 'S'], ['bush', 4, 18, 'S'],
    ]),
    staff: { id: 'derek', name: 'Derek', till: 'counter', at: [14, 8], traits: ['gossip', 'slob'], look: { skin: 0, hair: 2, shirt: 0, pants: 2, style: 2, form: 0, build: 1, height: 0, top: 0 },
      hi: ['Lovely day for it. For what, I\'m not saying.', "The ducks are unionised now. Don't feed them without a receipt.", "Don't ask what's in the hot dogs. I don't.", "I've been in this kiosk since 1997. It's a lifestyle.", 'The pigeons know your face now.'],
      serve: ['There you go, my love.', "Don't let the pigeons see.", 'Eat it before the seagulls do.', 'No refunds. No questions. No.'] },
    menu: {
      ice: { name: '99 with a flake', icon: '🍦', cost: 4, gain: { fun: 4, hunger: 3 } },
      dog: { name: 'Hot dog of no fixed origin', icon: '🌭', cost: 5, gain: { hunger: 9 }, dodgy: 0.25 },
      cans: { name: 'Four cans for the bench', icon: '🍺', cost: 8, booze: 20, gain: { fun: 4, bladder: -3 } },
      bread: { name: 'Bread for the ducks', icon: '🍞', cost: 2, dur: 8, anim: 'use', gain: { fun: 4, social: 1 }, mood: 'element' },
    },
  },
  shop: {
    name: 'Booze & Bits', icon: '🏪', where: 'at the corner shop 🏪', sub: 'Open till late-ish', crowd: false,
    hello: "🏪 Booze & Bits. Meal deals, energy drinks and scratchcards. Bev's at the till. Don't make eye contact.",
    nobuild: "🔨 Bev's had this shop the same way since 1986. Build at your own place.",
    layout: () => lot({ box: [4, 17, 5, 14], floor: () => 'm' }, [
      ['barshelf', 12, 5, 'S'], ['barshelf', 13, 5, 'S'], ['barshelf', 14, 5, 'S'], ['wallshelf', 15, 5, 'S'],
      ['counter', 12, 7, 'S'], ['counter', 13, 7, 'S'], ['counter', 14, 7, 'S'],
      ['fridge', 4, 5, 'E'], ['fridge', 4, 6, 'E'], ['winefridge', 4, 7, 'E'], ['minifridge', 4, 8, 'E'],
      ['pantry', 7, 7, 'S'], ['pantry', 8, 7, 'S'], ['pantry', 9, 7, 'S'], ['pantry', 7, 10, 'S'], ['pantry', 8, 10, 'S'], ['pantry', 9, 10, 'S'],
      ['bookshelf', 17, 9, 'W'], ['bookshelf', 17, 10, 'W'], ['plant', 17, 14, 'N'], ['floorlamp', 4, 14, 'N'],
      ['bigwindow', 10, 14, 'N'], ['bigwindow', 13, 14, 'N'], ['window', 4, 12, 'E'],
      ['bench', 10, 16, 'S'], ['bush', 2, 16, 'S'], ['bush', 19, 16, 'S'], ['tree', 1, 3, 'S'], ['tree', 20, 4, 'S'], ['tree', 20, 12, 'S'], ['tree', 1, 11, 'S'],
    ], { s: 'flat', c: 1 }),
    staff: { id: 'bev', name: 'Bev', till: 'counter', at: [13, 6], traits: ['gossip', 'neat'], look: { skin: 1, hair: 3, shirt: 5, pants: 1, style: 4, form: 1, build: 1, height: -1, top: 1 },
      hi: ["You buying or browsing? Because this isn't a library.", "Scratchcards are on the left. Your dignity's on the right.", "We don't do cashback. We don't do cash forward either.", "If it's out of date, it's vintage.", "I know what you did. Everyone knows. Small town."],
      serve: ['That all, love?', 'Bag? Five pence. No, I am not joking.', 'Mind how you go.', "Don't open it in here."] },
    menu: {
      deal: { name: 'Meal deal (sad sandwich, crisps, drink)', icon: '🥪', cost: 7, gain: { hunger: 12, fun: 0.5 } },
      energy: { name: 'Energy drink (banned in 4 countries)', icon: '⚡', cost: 4, gain: { energy: 14, bladder: -4 }, mood: 'wired' },
      wine: { name: 'Wine (£3.99, screw top)', icon: '🍷', cost: 9, booze: 28, gain: { fun: 5 } },
      scratch: { name: 'Scratchcard', icon: '🎫', cost: 5, dur: 3, gain: { fun: 2 }, scratch: true },
    },
  },
  club: {
    name: 'Club Sticky', icon: '🪩', where: 'at Club Sticky 🪩', sub: 'Shoes optional. Floor sticky.', crowd: true,
    hello: '🪩 Club Sticky. The floor is sticky, the music is loud, and Tonya at the bar is overcharging everyone. Go and dance.',
    nobuild: "🔨 The bouncer has asked you to stop touching the walls. Build at your own place.",
    layout: () => lot({ box: [3, 18, 3, 14], floor: (x, z) => (x <= 5 && z <= 5 ? 't' : 'x'), inner: [['v', 6, 3, 5], ['h', 6, 3, 4]] }, [
      ['toilet', 3, 3, 'S'], ['toilet', 4, 3, 'S'], ['bsink', 5, 4, 'W'],
      ['stereo', 10, 3, 'S'], ['floorlamp', 8, 3, 'S'], ['floorlamp', 13, 3, 'S'], ['karaoke', 12, 3, 'S'],
      ['rug', 8, 6, 'S'], ['rug', 10, 6, 'S'], ['rug', 12, 6, 'S'],
      ['bar', 16, 5, 'W'], ['bar', 16, 6, 'W'], ['bartaps', 16, 7, 'W'], ['bar', 16, 8, 'W'], ['bar', 16, 9, 'W'], ['barshelf', 18, 6, 'W'], ['barshelf', 18, 8, 'W'],
      ['barstool', 15, 6, 'E'], ['barstool', 15, 8, 'E'],
      ['sofa', 3, 11, 'E'], ['coffeetable', 5, 12, 'S'], ['hottub', 16, 12, 'N'], ['plant', 18, 14, 'N'], ['arcade', 9, 14, 'N'], ['fruit', 11, 14, 'N'],
      ['bush', 4, 16, 'S'], ['bush', 12, 16, 'S'], ['floorlamp', 8, 15, 'S'], ['floorlamp', 5, 15, 'S'], ['tree', 1, 4, 'S'], ['tree', 20, 9, 'S'], ['tree', 1, 13, 'S'],
    ], { s: 'flat', c: 4 }),
    staff: { id: 'tonya', name: 'Tonya', till: 'bartaps', at: [17, 7], traits: ['menace', 'party'], look: { skin: 3, hair: 4, shirt: 7, pants: 0, style: 5, form: 1, build: 0, height: 0, top: 1 },
      hi: ['WHAT? I CAN\'T HEAR YOU. JUST POINT.', "Water's a fiver. It's a club.", "If you're going to cry, do it in the toilets like everyone else.", 'The hot tub is VIP. VIP means "very inadvisable".', 'Card machine is down. Card machine is always down.'],
      serve: ['Enjoy. Or don\'t.', 'Next!', "That'll be the rent.", "Drink it fast, it's warm."] },
    menu: {
      bomb: { name: 'Stag Bomb', icon: '🦌', cost: 10, booze: 30, gain: { fun: 7, energy: 4 } },
      blue: { name: 'The blue one', icon: '🧊', cost: 8, booze: 20, gain: { fun: 6 } },
      water: { name: 'Tap water (it\'s a club)', icon: '💧', cost: 5, booze: -18, gain: { bladder: -2 } },
    },
  },
  // ----- Market Square -----
  laundry: {
    name: 'Wash & Fold', icon: '🧺', where: 'at the launderette 🧺', sub: 'Lost socks found here', crowd: false,
    hello: "🧺 Wash & Fold. Eight machines, three work. Pat's behind the counter reading everyone's pants like tea leaves.",
    nobuild: "🔨 Pat says if you touch the machines you're paying for the machines. Build at your own place.",
    layout: () => lot({ box: [4, 17, 5, 14], floor: () => 'l' }, [
      ['washer', 4, 5, 'S'], ['washer', 5, 5, 'S'], ['washer', 6, 5, 'S'], ['washer', 7, 5, 'S'], ['washer', 8, 5, 'S'], ['washer', 9, 5, 'S'], ['washer', 10, 5, 'S'],
      ['washer', 4, 8, 'E'], ['washer', 4, 9, 'E'], ['washer', 4, 10, 'E'],
      ['wallshelf', 13, 5, 'S'], ['towels', 14, 5, 'S'], ['pantry', 15, 5, 'S'],
      ['counter', 13, 7, 'S'], ['counter', 14, 7, 'S'], ['counter', 15, 7, 'S'],
      ['chair', 8, 9, 'S'], ['chair', 9, 9, 'S'], ['chair', 10, 9, 'S'], ['coffeetable', 9, 11, 'S'],
      ['minifridge', 17, 9, 'W'], ['plant', 17, 14, 'N'], ['floorlamp', 4, 14, 'N'],
      ['bigwindow', 10, 14, 'N'], ['bigwindow', 13, 14, 'N'], ['window', 17, 11, 'W'],
      ['bench', 10, 16, 'S'], ['bush', 2, 16, 'S'], ['bush', 19, 16, 'S'], ['tree', 1, 3, 'S'], ['tree', 20, 4, 'S'], ['tree', 20, 12, 'S'], ['tree', 1, 11, 'S'],
    ], { s: 'flat', c: 2 }),
    staff: { id: 'pat', name: 'Pat', till: 'counter', at: [14, 6], traits: ['gossip', 'neat'], look: { skin: 0, hair: 3, shirt: 6, pants: 2, style: 4, form: 1, build: 2, height: -1, top: 1 },
      hi: ["Number four eats socks. It's had eleven this week.", "I can tell a lot about a person from their skid marks, love.", "Don't put trainers in. I will hear it and I will find you.", "Your neighbour's been washing a lot of bedsheets lately. Just saying.", "It's not a laundrette, it's a community. A damp community."],
      serve: ['Fresh as a daisy. A damp daisy.', "I didn't look. I looked.", "Folded with love. And judgement.", 'Next time separate your colours, you animal.'] },
    menu: {
      service: { name: 'Service wash (Pat sniffs it first)', icon: '🧺', cost: 6, dur: 10, gain: { hygiene: 9 }, mood: 'fresh' },
      dryer: { name: 'Lean on a hot dryer for warmth', icon: '🔥', cost: 1, dur: 12, anim: 'idle', gain: { energy: 1.5, fun: 1 } },
      vend: { name: 'Crisps from the machine (it keeps the change)', icon: '🍟', cost: 2, gain: { hunger: 5 } },
    },
  },
  cafe: {
    name: 'Early Bird', icon: '☕', where: 'at the café ☕', sub: 'All-day breakfast', crowd: true,
    hello: "☕ The Early Bird. Grease you can see from space. Maureen does a full English that's been linked to three divorces.",
    nobuild: "🔨 Maureen threw the last person who moved a table into the bins. Build at your own place.",
    layout: () => lot({ box: [4, 17, 4, 14], floor: () => 'k' }, [
      ['stove', 11, 4, 'S'], ['coffeemaker', 12, 4, 'S'], ['fridge', 13, 4, 'S'], ['ksink', 14, 4, 'S'], ['microwave', 15, 4, 'S'], ['wallshelf', 16, 4, 'S'],
      ['counter', 11, 6, 'S'], ['counter', 12, 6, 'S'], ['counter', 13, 6, 'S'], ['counter', 14, 6, 'S'],
      ['bistro', 6, 7, 'S'], ['chair', 5, 7, 'E'], ['chair', 7, 7, 'W'],
      ['bistro', 6, 11, 'S'], ['chair', 5, 11, 'E'], ['chair', 7, 11, 'W'],
      ['bistro', 11, 10, 'S'], ['chair', 10, 10, 'E'], ['chair', 12, 10, 'W'],
      ['bistro', 15, 10, 'S'], ['chair', 14, 10, 'E'], ['chair', 16, 10, 'W'],
      ['plant', 4, 14, 'N'], ['plant', 17, 14, 'N'], ['floorlamp', 4, 4, 'S'], ['stereo', 17, 7, 'W'],
      ['bigwindow', 10, 14, 'N'], ['bigwindow', 13, 14, 'N'], ['window', 4, 9, 'E'], ['window', 17, 12, 'W'],
      ['bistro', 10, 16, 'S'], ['chair', 9, 16, 'E'], ['chair', 11, 16, 'W'], ['bush', 2, 16, 'S'], ['bush', 19, 16, 'S'], ['tree', 1, 3, 'S'], ['tree', 20, 4, 'S'], ['tree', 20, 12, 'S'],
    ], { s: 'gable', c: 1 }),
    staff: { id: 'maureen', name: 'Maureen', till: 'counter', at: [12, 5], traits: ['gossip', 'menace'], look: { skin: 1, hair: 4, shirt: 4, pants: 1, style: 4, form: 1, build: 2, height: -1, top: 1 },
      hi: ["Sit down, you're making the place look untidy.", "Eggs are runny. Everything's runny. It's a café.", "We don't do oat milk. We do milk.", "Cutlery's on the side. Wipe it yourself if you're fussy.", "I've seen you in here hungover more times than my husband."],
      serve: ['Get that down you, petal.', 'Mind, the plate is hot. And sticky.', "If you want ketchup you'll fight for it.", "That'll put hairs on your chest. More hairs."] },
    menu: {
      fry: { name: 'Full English (yes, all of it)', icon: '🍳', cost: 12, dur: 8, gain: { hunger: 20, fun: 1 }, mood: 'fed', dodgy: 0.08 },
      butty: { name: 'Bacon butty, brown sauce', icon: '🥪', cost: 6, gain: { hunger: 11, fun: 1 } },
      tea: { name: "Builder's tea (teabag still in)", icon: '🥤', cost: 3, gain: { energy: 6, fun: 1 } },
      flat: { name: 'Flat white ("the posh one")', icon: '☕', cost: 5, gain: { energy: 10 }, mood: 'wired' },
    },
  },
  bakery: {
    name: 'The Crumb', icon: '🥐', where: 'at the bakery 🥐', sub: 'Warm buns. Grow up.', crowd: false,
    hello: "🥐 The Crumb. It smells like heaven and Ken's armpits. The sausage rolls are warm. Don't ask why.",
    nobuild: "🔨 Ken says there's flour on everything and he likes it that way. Build at your own place.",
    layout: () => lot({ box: [4, 17, 5, 14], floor: () => 't' }, [
      ['rangecooker', 11, 5, 'S'], ['pantry', 13, 5, 'S'], ['pantry', 14, 5, 'S'], ['island', 15, 5, 'S'], ['wallshelf', 10, 5, 'S'],
      ['cakecase', 10, 7, 'S'], ['cakecase', 11, 7, 'S'], ['cakecase', 12, 7, 'S'], ['counter', 13, 7, 'S'], ['counter', 14, 7, 'S'],
      ['bistro', 6, 11, 'S'], ['chair', 5, 11, 'E'], ['chair', 7, 11, 'W'], ['bistro', 15, 11, 'S'], ['chair', 14, 11, 'E'], ['chair', 16, 11, 'W'],
      ['plant', 4, 5, 'S'], ['plant', 17, 14, 'N'], ['floorlamp', 4, 14, 'N'], ['bookshelf', 4, 7, 'E'],
      ['bigwindow', 10, 14, 'N'], ['bigwindow', 13, 14, 'N'], ['window', 4, 10, 'E'], ['window', 17, 9, 'W'],
      ['bench', 10, 16, 'S'], ['bush', 2, 16, 'S'], ['bush', 19, 16, 'S'], ['bush', 5, 16, 'S'], ['bush', 16, 16, 'S'], ['tree', 1, 3, 'S'], ['tree', 20, 4, 'S'], ['tree', 20, 12, 'S'],
    ], { s: 'flat', c: 0 }),
    staff: { id: 'ken', name: 'Ken', till: 'cakecase', at: [12, 6], traits: ['slob', 'party'], look: { skin: 2, hair: 0, shirt: 0, pants: 2, style: 1, form: 0, build: 2, height: 0, top: 0 },
      hi: ["Get your hands off my buns. Unless you're buying.", "Been up since four. Kneading. It's all I know.", "The doughnuts are yesterday's. So am I.", "I put a bit of love in every loaf. And a bit of Ken.", "Gluten free? Get out."],
      serve: ["Fresh out the oven. Well, out of an oven.", 'Mind, the jam is lava.', "Don't eat it in the car. Do eat it in the car.", 'One for you, two for me.'] },
    menu: {
      roll: { name: 'Sausage roll (suspiciously warm)', icon: '🌭', cost: 3, gain: { hunger: 8 } },
      bun: { name: 'Iced bun', icon: '🍩', cost: 3, gain: { hunger: 4, fun: 3 }, mood: 'sugar' },
      bake: { name: 'Steak bake (molten core)', icon: '🥧', cost: 5, gain: { hunger: 13 }, dodgy: 0.15 },
      cake: { name: 'A whole cake. For one.', icon: '🎂', cost: 18, dur: 10, gain: { hunger: 14, fun: 6 }, mood: 'sugar' },
    },
  },
  charity: {
    name: 'Second Hand', icon: '👕', where: 'in the charity shop 👕', sub: "Dead men's clothes", crowd: false,
    hello: "👕 Second Hand. Everything smells of somebody's nan. Hilary volunteers here so she can judge you for free.",
    nobuild: "🔨 Hilary says the furniture is for sale, not for moving. Build at your own place.",
    layout: () => lot({ box: [4, 17, 5, 14], floor: () => 'w' }, [
      ['wallshelf', 13, 5, 'S'], ['bookshelf', 14, 5, 'S'], ['bookshelf', 15, 5, 'S'], ['stereo', 16, 5, 'S'],
      ['counter', 13, 7, 'S'], ['counter', 14, 7, 'S'], ['counter', 15, 7, 'S'],
      ['clothesrail', 6, 7, 'S'], ['clothesrail', 8, 7, 'S'], ['clothesrail', 6, 10, 'S'], ['clothesrail', 8, 10, 'S'], ['clothesrail', 10, 10, 'S'],
      ['wardrobe', 4, 6, 'E'], ['bookshelf', 17, 9, 'W'], ['bookshelf', 17, 10, 'W'],
      ['armchair', 12, 12, 'N'], ['floorlamp', 11, 12, 'N'], ['rug_lilac', 12, 10, 'S'], ['plant', 17, 14, 'N'], ['plant', 4, 14, 'N'],
      ['bigwindow', 10, 14, 'N'], ['bigwindow', 13, 14, 'N'], ['window', 4, 11, 'E'],
      ['bench', 10, 16, 'S'], ['bush', 2, 16, 'S'], ['bush', 19, 16, 'S'], ['tree', 1, 3, 'S'], ['tree', 20, 4, 'S'], ['tree', 20, 12, 'S'], ['tree', 1, 11, 'S'],
    ], { s: 'gable', c: 3 }),
    staff: { id: 'hilary', name: 'Hilary', till: 'counter', at: [14, 6], traits: ['neat', 'gossip'], look: { skin: 0, hair: 2, shirt: 1, pants: 0, style: 2, form: 1, build: 0, height: 0, top: 1 },
      hi: ["Everything's a pound. Except the things that aren't.", "That jumper belonged to a lovely man. He died in it.", "We don't take mattresses. Stop asking. Gary.", "I volunteer here for the community. And the gossip.", "Try it on, the curtain mostly covers you."],
      serve: ["It's for a good cause. Probably cats.", 'No returns. He certainly isn\'t.', 'Wear it in good health. He didn\'t.', "Bag? We've got about four hundred."] },
    menu: {
      bag: { name: 'Mystery bin bag', icon: '🗑️', cost: 5, dur: 6, gain: { fun: 2 }, bag: true },
      suit: { name: "Try on a dead man's suit", icon: '👔', cost: 8, dur: 8, gain: { fun: 3 }, mood: 'deadmans', suit: true },
      book: { name: 'A paperback with notes in the margin', icon: '📕', cost: 2, dur: 12, anim: 'idle', gain: { fun: 3 }, skill: { creativity: 0.05 } },
      donate: { name: 'Donate a bag of your old tat', icon: '🎁', cost: 0, dur: 4, gain: { social: 3 }, mood: 'saint' },
    },
  },
  // Not on the map: you only get in when Gary asks for a hand with his new sofa (see visits.js)
  gary: {
    name: "Gary's House", icon: '🏡', where: "round at Gary's 🏡", sub: 'Shoes off', crowd: false, hidden: true,
    hello: "🏡 Gary's house. It's spotless. The carpet has been hoovered into stripes. The new sofa is in the middle of the room, in plastic. Tap it.",
    nobuild: '🔨 Gary has gone pale. Put that down. Build at your own place.',
    layout: () => lot({ box: [4, 17, 4, 13], floor: (x, z) => (x >= 13 ? 't' : 'w'), inner: [['v', 13, 4, 8]] }, [
      ['sofa', 7, 8, 'S'], ['armchair', 5, 6, 'E'], ['tv', 8, 4, 'S'], ['rug_lilac', 8, 6, 'S'], ['floorlamp', 4, 4, 'S'], ['plant', 11, 4, 'S'], ['bookshelf', 12, 4, 'S'],
      ['fridge', 14, 4, 'S'], ['stove', 15, 4, 'S'], ['ksink', 16, 4, 'S'], ['table', 15, 7, 'S'], ['chair', 14, 7, 'E'], ['chair', 17, 7, 'W'],
      ['bigwindow', 10, 13, 'N'], ['window', 4, 10, 'E'], ['window', 17, 10, 'W'], ['floorlamp', 12, 12, 'N'],
      ['gnome', 9, 15, 'S'], ['gnome', 4, 15, 'S'], ['bush', 2, 15, 'S'], ['bush', 19, 15, 'S'], ['bush', 2, 9, 'S'], ['bush', 19, 9, 'S'], ['tree', 1, 2, 'S'], ['tree', 20, 2, 'S'],
    ], { s: 'gable', c: 1 }),
    staff: { id: 'gary', name: 'Gary', till: 'sofa', at: [10, 9], traits: ['neat', 'bodger'], look: { skin: 1, hair: 5, shirt: 3, pants: 1, style: 5, face: 1, build: 2, top: 0 },
      hi: ['Lift with your legs. Not those legs. Your other legs.', "Mind the carpet. I've just done the stripes.", 'Coaster. COASTER.', "It's leather. It's leather-ish. It's from a leather family.", "Don't look in the spare room. It's for the trains."],
      serve: ['Lovely. Lovely. Mind the skirting.', "Now THAT is teamwork.", "Don't tell Karen you've been in.", "I'll never forget this. I've written it down."] },
    menu: {
      lift: { name: 'Help Gary lift the sofa', icon: '💪', cost: 0, dur: 12, anim: 'use', gain: { energy: -2, hygiene: -1 }, skill: { fitness: 0.25, handy: 0.1 }, earn: 40, rel: { f: 8 }, mood: 'pumped', once: true },
      tea: { name: "Have a cup of tea (he's got the good biscuits)", icon: '☕', cost: 0, dur: 10, anim: 'idle', gain: { hunger: 2, social: 4, fun: 1 }, rel: { f: 2 } },
      edges: { name: 'Compliment his edges', icon: '📐', cost: 0, dur: 5, anim: 'chat', gain: { social: 3 }, skill: { charisma: 0.05 }, rel: { f: 4 } },
      plastic: { name: 'Take the plastic off the sofa', icon: '😱', cost: 0, dur: 4, gain: { fun: 8 }, rel: { f: -10 }, mood: 'smug' },
    },
  },
};
export const placeOf = (room) => (Object.hasOwn(PLACES, room) ? PLACES[room] : null);

/** A mystery bin bag from the charity shop: what's in it. */
export function binBag(rand = Math.random()) {
  if (rand < 0.3) return { money: 10 + Math.floor(rand * 150), text: (m) => `💷 There was 🪙${m} in a coat pocket. Finders keepers.` };
  if (rand < 0.55) return { mood: 'deadmans', suit: true, text: () => "👔 A dead man's suit. Fits like a glove. Like his glove. You're wearing it now (change in ☰ → Look)." };
  if (rand < 0.8) return { mood: 'ick', text: () => "🧦 Somebody's used socks. Still warm." };
  return { mood: 'bargain', text: () => '🎸 A guitar with two strings. Absolute bargain.' };
}

/** Scratchcards: mostly nothing, now and then something. */
export function scratch(rand = Math.random()) {
  if (rand < 0.01) return 250;
  if (rand < 0.06) return 50;
  if (rand < 0.2) return 10;
  if (rand < 0.35) return 5;
  return 0;
}

/** Lodgers: when you move in with your other half, your empty house is let out to one of these, and the rent
 *  comes to you every game day. They live there (you can visit, but you can't rebuild it) until you move back. */
export const TENANTS = {
  steve: { name: 'Steve the lodger', traits: ['slob', 'loner'], look: { skin: 1, hair: 2, shirt: 2, pants: 1, style: 1, form: 0, build: 1, height: 0, top: 0 },
    lines: ["Rent's on the side. It's mostly in 2p coins.", "I've labelled my food. And yours. It's all mine now.", "Don't go in the bathroom for a bit.", "I've been growing something in the fridge. It's a pet now.", 'Your cat and I have an understanding.'] },
  mags: { name: 'Mags the lodger', traits: ['gossip', 'neat'], look: { skin: 2, hair: 3, shirt: 6, pants: 2, style: 4, form: 1, build: 1, height: -1, top: 1 },
    lines: ["I've moved your furniture. It had bad energy.", 'Your neighbour Karen and I are best friends now. Sorry.', 'I hoovered the cat. By accident. Mostly.', 'Rent paid, love. Now go away.', "I've read all your post. Your bank hates you."] },
  dez: { name: 'Dez the lodger', traits: ['party', 'chancer'], look: { skin: 3, hair: 1, shirt: 4, pants: 0, style: 0, form: 0, build: 0, height: 1, top: 0 },
    lines: ['Small party last night. Twelve people. Maybe forty.', "There's a man asleep in your bath. He's fine.", "Rent's here. Don't ask where it came from.", 'I sublet your wardrobe. Passive income, babe.', 'The police were very understanding.'] },
};
export function pickTenant(seed) { let h = 7; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const ids = Object.keys(TENANTS); return ids[h % ids.length]; }
/** A day's rent for a house worth `value` (more than your half of the bills where you live now). */
export const rentFor = (value) => Math.max(40, Math.min(300, Math.round(value * 0.006)));
