// Visitors: instead of a pop-up, the neighbours come round. They walk up the path and knock (or are already
// in your hedge), and what you pick plays out with them there: they storm off, come in and sit on your sofa, fall
// asleep in your bath, dig up your lawn. Pure data + helpers (no DOM); main.js walks them about.
//   who     the neighbours who come (ids from LOCALS, CRASHERS, COP or VISITORS below), all of them together
//   at      'door' (they knock), 'hedge' (asleep in it, no knock), 'path' (set up at the end of your path)
//   when(c) only then. c = { hour, night, day, money, heat, stash, season, has(type), rel(id) → { f, r }, partied, pet, gossip }
//   knock   what the button says while they wait · text: the rest of the story, when you open the door
//   choices like events.js: { icon, label, cost, skill, odds, win, lose }, plus `need(c)` to offer it at all
//   results like events.js ({ text, money, needs, skill, mood, junk }), and:
//     rel     how they take it: { f, r } (everyone who came) or { id: { f, r } } (one each)
//     say     what they say about it · then: what they do next (see main.js `visitThen`): leave, storm, in, sofa,
//             bath, loo, fridge, dig, party, lodge, stretch, film, sing, nap · ms: how long they stay
//     gossip  the street hears about it (someone may come round for "your side of the story")
//     present a parcel: one of the doorstep presents · flush: the stash goes · lodger: { rent } a day
//   ignore  if you leave them standing there (the same as a result)

export const VISITORS = [
  { id: 'brother', traits: ['romantic', 'chancer'], name: 'Brother Kevin', look: { skin: 1, hair: 5, shirt: 5, pants: 5, style: 3, glasses: 2, top: 1, inner: 5 },
    lines: ['Your aura is beige. We can fix beige.', 'The cake is free. Everything after the cake is not.', "We don't call it a cult. We call it a club with a lake."] },
  { id: 'sister', traits: ['charmer', 'worrier'], name: 'Sister Moonbeam', look: { skin: 3, hair: 4, shirt: 5, pants: 5, style: 3, form: 1, top: 1, inner: 5, earrings: 1 },
    lines: ["I can see your inner child. It's crying.", 'Do you have a bath we could bless? Or just borrow.', 'Shoes off. Souls on.'] },
  { id: 'drifter', traits: ['loner', 'chancer'], name: 'Malcolm (one suitcase)', look: { skin: 1, hair: 2, shirt: 2, pants: 1, style: 1, hat: 3, build: -1, face: 2, top: 3 },
    lines: ["I'll only be here a night. I said that in 2019.", "Don't mind the bag. It's a cat. It's not a cat.", 'I can pay. In what is the question.'] },
];

const has = (...t) => (c) => t.some(x => c.has(x));
const day = (c) => !c.night && c.hour >= 8;

export const VISITS = [
  // ---- the old pop-ups, now with people in them ----
  { id: 'hoa', who: ['karen'], icon: '📋', title: 'Karen has a clipboard', at: 'door', when: (c) => day(c) && c.hour < 19 && c.rel('karen').f > -15,
    knock: 'Karen from #7 is at the door. She has a clipboard.',
    text: 'She says your house "brings down the energy of the street". The fine is 🪙60.', choices: [
      { icon: '🪙', label: 'Pay the fine', cost: 60, win: { text: 'She gave you a receipt. And a pamphlet. And a look.', rel: { f: 2 }, say: 'Lovely. I\'ll be watching. Normally.', then: 'leave' } },
      { icon: '😎', label: 'Talk your way out', skill: 'charisma', odds: 0.4, win: { text: "You're now on the HOA board. You didn't want this, but you did win.", mood: 'smug', skill: { charisma: 0.15 }, rel: { f: 5 }, say: 'Meetings are Tuesdays. Bring a pen. Not that one.', then: 'leave' },
        lose: { text: 'She fined you twice. Once for the tone.', money: -100, mood: 'robbed', rel: { f: -4 }, say: 'Tone. Noted. Fined.', then: 'leave' } },
      { icon: '🍑', label: 'Moon her', win: { text: 'Fined for indecency: 🪙80. Worth every coin.', money: -80, needs: { fun: 35 }, rel: { f: -12 }, say: 'I have SEEN it. I will never UNSEE it.', then: 'storm', gossip: 'mooned Karen from #7' } },
    ], ignore: { text: 'Karen pushed the fine through the letterbox anyway: 🪙30. And a pamphlet about letterboxes.', money: -30, rel: { f: -3 }, then: 'storm' } },

  { id: 'dave', who: ['dave'], icon: '🥴', title: 'Dave is in your hedge', at: 'hedge', when: (c) => c.night || c.hour < 9,
    knock: 'Drunk Dave is asleep in your hedge. His trousers are on his head.',
    text: 'He is snoring like a moped. Somebody has drawn a moustache on him already, badly.', choices: [
      { icon: '☕', label: 'Wake him with coffee', win: { text: 'He cried, hugged you, and gave you 🪙30 that\'s still warm. Then he took your sofa.', money: 30, needs: { social: 20, hygiene: -10 }, rel: { f: 8 }, say: 'You\'re my best friend. What\'s your name?', then: 'sofa', ms: 150000 } },
      { icon: '🖍️', label: 'Draw on his face', skill: 'creativity', odds: 0.5, win: { text: "Honestly your best work. Dave's keeping it.", mood: 'proud', skill: { creativity: 0.2 }, rel: { f: 2 }, say: 'Do I look distinguished? I FEEL distinguished.', then: 'leave', gossip: 'drew a willy on Drunk Dave' },
        lose: { text: 'He woke up mid-moustache and threw up on your shoes.', junk: 'puke', needs: { hygiene: -20 }, rel: { f: -3 }, say: 'Was that... in me?', then: 'leave' } },
      { icon: '👛', label: 'Check his pockets', odds: 0.5, win: { text: '🪙45 and a fish. You kept the 🪙45.', money: 45, mood: 'guilty', rel: { f: -2 }, then: 'leave' },
        lose: { text: 'Just the fish. And he woke up.', mood: 'guilty', needs: { hygiene: -10 }, rel: { f: -6 }, say: 'Are you... are you robbing me? I respect it.', then: 'leave' } },
    ], ignore: { text: 'Dave woke up, waved at your window and wandered off. He left the fish.', junk: 'puke', then: 'leave' } },

  { id: 'lemonade', who: ['pickles'], icon: '🍋', title: 'Lemonade stand', at: 'path', when: (c) => day(c) && c.hour < 17,
    knock: 'Old Mr. Pickles has set up a lemonade stand at the end of your path.',
    text: 'It is not lemonade-coloured. He is nodding at you very slowly.', choices: [
      { icon: '🥤', label: 'Drink it', cost: 5, odds: 0.5, win: { text: "It was beer. It's the best stand on the street.", needs: { fun: 25, bladder: -15 }, rel: { f: 5 }, say: 'Same time tomorrow. Bring a bigger cup.', then: 'leave' },
        lose: { text: "Don't ask. He didn't know either.", mood: 'queasy', needs: { bladder: -30 }, rel: { f: 2 }, say: 'Oh. That was the OTHER jug.', then: 'leave' } },
      { icon: '📈', label: 'Demand a cut', skill: 'charisma', odds: 0.35, win: { text: 'You are now extorting a pensioner. 🪙25.', money: 25, mood: 'guilty', rel: { f: -6 }, say: 'This is how it starts. Then it\'s the bins.', then: 'leave', gossip: 'shook down Mr. Pickles for lemonade money' },
        lose: { text: 'He has a lawyer. The lawyer is ninety and vicious.', money: -30, rel: { f: -3 }, then: 'leave' } },
    ], ignore: { text: 'Mr. Pickles packed up his stand. He sold four cups to your bins.', then: 'leave' } },

  { id: 'cult', who: ['brother', 'sister'], icon: '🕯️', title: 'Such nice people', at: 'door', when: (c) => day(c),
    knock: "Two people in matching robes are at your door. They've brought cake.",
    text: 'They would like to talk about your aura. The cake has a face on it. It\'s your face.', choices: [
      { icon: '🍰', label: 'Let them in, for the cake', odds: 0.6, win: { text: "Great cake. You're their treasurer now, apparently. They've moved onto your sofa.", needs: { hunger: 30, social: 25 }, rel: { f: 5 }, say: 'We sense a lot of beige in here.', then: 'in', ms: 120000 },
        lose: { text: 'You came to on your own lawn, in a robe. Your wallet is lighter. They are still on your sofa.', money: -70, mood: 'robbed', say: 'Welcome, sibling. We took the fee.', then: 'in', ms: 90000 } },
      { icon: '😈', label: 'Try to recruit THEM', skill: 'charisma', odds: 0.3, win: { text: 'You have two followers and a tithe.', money: 110, mood: 'smug', skill: { charisma: 0.2 }, rel: { f: 6 }, say: 'All hail the beige one!', then: 'leave' },
        lose: { text: "They've heard better pitches. From ducks.", mood: 'insulted', say: 'We will pray for your hair.', then: 'leave' } },
      { icon: '🚪', label: 'Shut the door', win: { text: 'They left the cake on the step. It is watching you.', needs: { hunger: 10 }, then: 'leave' } },
    ], ignore: { text: "They chanted at your letterbox for a while and left. Your house feels 4% more beige.", then: 'leave' } },

  // ---- people who only make sense in person ----
  { id: 'loo', who: ['joan'], icon: '🚽', title: 'Nana Joan needs the loo', at: 'door', when: (c) => day(c) && c.hour < 17 && c.has('toilet', 'broken_toilet'),
    knock: 'Nana Joan is at the door, doing a little dance.',
    text: '"Can I use your toilet, love? It\'s an emergency." It\'s always an emergency with Nana Joan.', choices: [
      { icon: '🚽', label: 'Let her in', win: { text: 'She was in there forty minutes. She took the bog roll. And the little soap.', mood: 'ick', rel: { f: 8 }, say: "Don't go in there for a bit. Or ever.", then: 'loo' } },
      { icon: '🌳', label: 'Point at the hedge', win: { text: 'She used the hedge. She made eye contact the whole time.', mood: 'haunted', rel: { f: -6 }, say: "I've done worse in nicer hedges.", then: 'leave', gossip: 'made Nana Joan wee in a hedge' } },
      { icon: '🪙', label: "Charge her a quid", cost: 0, win: { text: 'She paid 🪙1 in pennies, warm ones, and went. In every sense.', money: 1, rel: { f: -2 }, say: 'Daylight robbery. Lovely loo though.', then: 'loo' } },
    ], ignore: { text: 'Nana Joan stopped knocking. Then she stopped dancing. Check your front garden. Actually, don\'t.', junk: 'poop', rel: { f: -4 }, then: 'leave' } },

  { id: 'tea', who: ['bob'], icon: '☕', title: 'The Reverend pops round', at: 'door', when: (c) => day(c) && c.hour < 18,
    knock: 'Reverend Bob is at the door with a smile and an empty biscuit tin.',
    text: '"Just passing! Just popping in! Just checking you\'re not doing anything... interesting." He\'s already got one foot inside.', choices: [
      { icon: '☕', label: 'Put the kettle on', win: { text: 'He ate everything in the fridge and blessed the telly. You feel oddly forgiven.', needs: { hunger: -15, social: 20 }, mood: 'saint', rel: { f: 8 }, say: 'Is that a shrine? To the telly? Fair enough.', then: 'fridge', ms: 100000 } },
      { icon: '🙏', label: 'Confess something', skill: 'charisma', odds: 0.5, win: { text: "He laughed so hard he had to sit down. You're forgiven, and he's keeping the story.", mood: 'saint', needs: { fun: 15 }, rel: { f: 10 }, say: "I've heard worse. Not much worse.", then: 'in', ms: 60000, gossip: 'confessed something filthy to the Reverend' },
        lose: { text: "He went very pale and said he'd pray for you. Twice. Out loud.", mood: 'guilty', rel: { f: -4 }, say: 'I need to lie down. In a church.', then: 'leave' } },
      { icon: '🙈', label: 'Hide behind the sofa', win: { text: 'He knew. He said "God sees you, and so do I," through the letterbox.', mood: 'guilty', then: 'leave' } },
    ], ignore: { text: 'Reverend Bob left a leaflet: "SINNERS WELCOME (BISCUITS PROVIDED)". He took your milk off the step.', rel: { f: -2 }, then: 'leave' } },

  { id: 'derek', who: ['derek'], icon: '🪙', title: 'Detector Derek wants your lawn', at: 'door', when: (c) => day(c) && c.hour < 17 && c.season !== 'winter',
    knock: 'Detector Derek is at the door, already beeping.',
    text: '"There\'s something under your lawn. Big signal. Could be Roman. Could be a drain. Can I dig?"', choices: [
      { icon: '⛏️', label: 'Go on then (half each)', odds: 0.4, win: { text: 'He found a Roman coin. Probably Roman. Definitely a coin. 🪙70 each, and three holes in your lawn.', money: 70, mood: 'lucky', rel: { f: 8 }, say: 'ROME! Or Woolworths. Either way!', then: 'dig' },
        lose: { text: 'A ring pull, a spoon and three big holes in your lawn.', rel: { f: 4 }, say: 'Ring pull. Classic ring pull.', then: 'dig' } },
      { icon: '🙅', label: 'Not my lawn', win: { text: 'He went off to dig up Gary\'s lawn instead. You can hear Gary screaming.', rel: { f: -3 }, needs: { fun: 10 }, then: 'leave' } },
    ], ignore: { text: 'Derek took that as a yes. There is a hole in your lawn and a note that says "IOU one Roman".', junk: 'hole', then: 'dig' } },

  { id: 'bath', who: ['roxy'], icon: '🛁', title: 'Nurse Roxy, off a night shift', at: 'door', when: (c) => c.hour >= 6 && c.hour < 11 && c.has('bathtub', 'clawtub', 'shower', 'rainshower', 'broken_shower'),
    knock: 'Nurse Roxy is at the door, still in her scrubs, swaying slightly.',
    text: '"Twelve hours. Two bites. One man with a lightbulb where it shouldn\'t be. Can I use your bath? Mine\'s... got evidence in it."', choices: [
      { icon: '🛁', label: 'Run her a bath', win: { text: 'She fell asleep in it in about four seconds. She snores like a kettle.', rel: { f: 10 }, mood: 'saint', say: 'You are a saint. A grubby saint.', then: 'bath', ms: 150000 } },
      { icon: '🩺', label: 'Ask about the lightbulb', win: { text: 'She told you. All of it. With hand movements. You need a lie down.', needs: { fun: 20, energy: -10 }, rel: { f: 4 }, say: 'Still on. That was the worst part.', then: 'leave' } },
      { icon: '🚪', label: 'Not today', win: { text: 'She nodded, and fell asleep standing up on the step for a minute.', rel: { f: -3 }, then: 'leave' } },
    ], ignore: { text: 'Roxy fell asleep on your doorstep for an hour, then went home. She left a glove. A rubber one.', then: 'leave' } },

  { id: 'tour', who: ['tash'], icon: '📱', title: 'Tash wants to film your house', at: 'door', when: (c) => day(c) && c.hour < 20,
    knock: 'Tash the Influencer is at the door, already filming.',
    text: '"Hi guys! I\'m outside a STRANGER\'S HOUSE! Can I do a house tour? For my followers? It\'s for a series called Homes That Need Help."', choices: [
      { icon: '🎥', label: 'Let her film', win: { text: 'She filmed every room and rated it out loud. You\'ll find out what she said.', rel: { f: 6 }, say: 'Okay so this is... a choice. Let\'s go!', then: 'film', ms: 90000 } },
      { icon: '🤳', label: 'Get in the shot', skill: 'charisma', odds: 0.5, win: { text: "You went viral. Someone made a remix. 🪙60 from a brand of hummus.", money: 60, mood: 'smug', rel: { f: 8 }, say: 'You are SO content!', then: 'film', ms: 60000 },
        lose: { text: 'You did a little wave and froze. 40,000 people have seen you freeze.', mood: 'insulted', rel: { f: 2 }, say: 'Okay we can cut that. We can\'t cut that.', then: 'leave' } },
      { icon: '🚪', label: 'Shut the door on her', win: { text: 'She filmed you shutting the door. "Rude Neighbour Moment" has 90,000 views.', mood: 'insulted', rel: { f: -5 }, then: 'leave', gossip: 'slammed the door on Tash, live' } },
    ], ignore: { text: 'Tash filmed your front door for ten minutes and called it "Haunted House Mystery". It did numbers.', then: 'leave' } },

  { id: 'jen', who: ['jen'], icon: '💧', title: 'Jen needs water', at: 'door', when: (c) => c.hour >= 6 && c.hour < 11,
    knock: 'Jogging Jen is at the door, jogging on the spot.',
    text: '"WATER. Please. I\'m on mile twenty. I can\'t feel my nipples. Is that normal?"', choices: [
      { icon: '💧', label: 'Give her water', win: { text: 'She drank it, then did her stretches in your living room for twenty minutes. Loudly.', rel: { f: 8 }, say: 'Do you mind if I just stretch? You don\'t. Good.', then: 'stretch', ms: 80000 } },
      { icon: '🏃', label: 'Join her for a mile', skill: 'fitness', odds: 0.4, win: { text: 'You kept up! For a bit! Then you sat in a bush.', skill: { fitness: 0.3 }, needs: { energy: -20, hygiene: -15 }, mood: 'pumped', rel: { f: 10 }, then: 'leave' },
        lose: { text: 'You made it to the gate and lay down.', needs: { energy: -15 }, mood: 'floor', rel: { f: 3 }, say: 'Same time tomorrow? Joking. Unless?', then: 'leave' } },
      { icon: '🚰', label: 'Point at the hose', win: { text: 'She drank from the hose like a Labrador and ran off.', rel: { f: 1 }, then: 'leave' } },
    ], ignore: { text: 'Jen ran on the spot on your doorstep for ten minutes, then sprinted off. She left a sweat print on the glass.', then: 'leave' } },

  { id: 'cop', who: ['cop'], icon: '🚓', title: 'Officer Dunk has some questions', at: 'door', when: (c) => c.heat >= 25,
    knock: "Officer Dunk is at the door. He says it's routine. He's sniffing.",
    text: '"Just a few routine questions. Have you, or anyone you know, been growing... anything? Smells lovely in there. Lovely."', choices: [
      { icon: '🗣️', label: 'Stall him on the step', skill: 'charisma', odds: 0.5, need: (c) => c.stash, win: { text: 'You talked about his knees for ten minutes while the stash went down the loo.', flush: true, heat: -30, mood: 'smug', say: 'Right. Well. Get that knee looked at. Mine.', then: 'leave' },
        lose: { text: 'He saw you wink at the toilet. He took the stash, and your yoghurt.', flush: true, heat: -15, money: -50, mood: 'robbed', say: "I'm confiscating this. And this. And this yoghurt.", then: 'leave' } },
      { icon: '🍩', label: 'Offer him a snack', win: { text: 'He ate four things and forgot why he came.', heat: -20, needs: { hunger: -10 }, say: "What was I... oh, these are nice.", then: 'fridge', ms: 40000 } },
      { icon: '🚪', label: 'Let him look around', odds: 0.5, win: { text: 'He looked in every cupboard and found nothing. He took a yoghurt anyway.', heat: -40, say: "Clean. Suspiciously clean. Nice yoghurt.", then: 'in', ms: 40000 },
        lose: { text: 'He found it. All of it. And the yoghurt. 🪙80 fine.', flush: true, money: -80, heat: -50, mood: 'robbed', say: 'Bingo. Yoghurt.', then: 'leave' } },
    ], ignore: { text: 'Officer Dunk looked through every window and wrote "suspiciously quiet" in his notebook.', heat: 10, then: 'leave' } },

  { id: 'parcel', who: ['postie'], icon: '📦', title: 'A parcel too big for the box', at: 'door', when: (c) => day(c) && c.hour < 14,
    knock: 'The Postie is at the door, holding a parcel the size of a dog.',
    text: '"Too big for the box. Sign here. Don\'t shake it. Or do. I did."', choices: [
      { icon: '✍️', label: 'Sign for it', win: { present: true, rel: { f: 2 }, say: "Rather you than me.", then: 'leave' } },
      { icon: '🔍', label: 'Ask what\'s in it', win: { present: true, needs: { fun: 5 }, rel: { f: 4 }, say: "I've had a feel. Couldn't tell you. Sign here.", then: 'leave' } },
    ], ignore: { text: 'A card through the door: "WE MISSED YOU." They kept the parcel. They\'re probably using it.', then: 'leave' } },

  { id: 'jacket', who: ['brad'], icon: '🧥', title: 'Brad is back for his jacket', at: 'door', when: (c) => c.partied,
    knock: "Brad from the party is at the door. Nobody still knows Brad.",
    text: '"Bro! I left my jacket. And my dignity. And I think I live here now? I slept in your shed. You haven\'t got a shed."', choices: [
      { icon: '🧥', label: 'Give him a jacket', win: { text: "It wasn't his jacket. It was yours. He's wearing it to the gym.", rel: { f: 6 }, say: 'Bro. Bro. BRO.', then: 'leave' } },
      { icon: '🛏️', label: 'Rent him the spare room', need: (c) => c.has('bed', 'broken_bed'), win: { text: 'Brad is your lodger now. He pays 🪙35 a day in coins and protein powder.', mood: 'smug', rel: { f: 10 }, say: 'Roomies! I\'ll be no trouble, bro.', lodger: { rent: 35 }, then: 'lodge' } },
      { icon: '😎', label: 'Explain he doesn\'t live here', skill: 'charisma', odds: 0.6, win: { text: 'He understood. He shook your hand for two minutes.', rel: { f: 3 }, say: "Respect, bro. Where DO I live?", then: 'leave' },
        lose: { text: "He doesn't believe you. He's on your sofa. He's explaining your own house to you.", rel: { f: 2 }, say: 'Nah bro, I definitely live here.', then: 'sofa', ms: 120000 } },
    ], ignore: { text: 'Brad climbed in through a window, took a jacket and climbed out. It was your coat.', then: 'leave' } },

  { id: 'pet', who: ['gary'], icon: '🐾', title: 'Gary has your pet', at: 'door', when: (c) => c.pet && day(c),
    knock: 'Gary is at the door, holding your pet at arm\'s length.',
    text: '"This was in my greenhouse. On my tomatoes. Eating my tomatoes. Is this... yours?"', choices: [
      { icon: '🙏', label: 'Apologise', win: { text: 'He accepted the apology and gave you a leaflet about leads.', rel: { f: 4 }, say: 'Keep it. Away. From the tomatoes.', then: 'leave' } },
      { icon: '🤷', label: 'Never seen it before', odds: 0.4, win: { text: 'He believed you, and kept it. Your pet came home an hour later, fatter.', mood: 'smug', rel: { f: -2 }, then: 'leave' },
        lose: { text: 'It ran into your house and sat on your lap. Gary just looked at you.', mood: 'guilty', rel: { f: -6 }, say: 'Unbelievable. And yet.', then: 'storm' } },
      { icon: '🍅', label: 'Ask how the tomatoes were', win: { text: 'Gary went purple and said a word he\'ll be praying about.', needs: { fun: 20 }, rel: { f: -8 }, then: 'storm', gossip: 'let their pet eat Gary\'s tomatoes' } },
    ], ignore: { text: 'Gary put your pet through the letterbox. It was fine. It was furious.', rel: { f: -2 }, then: 'leave' } },

  // ---- the neighbours have lives too ----
  { id: 'sofa', who: ['gary'], icon: '🛋️', title: 'Gary needs a hand', at: 'door', when: (c) => day(c) && c.hour < 18 && c.rel('gary').f > -10,
    knock: 'Gary is at the door in his "lifting" gloves.',
    text: '"Got a new sofa. Leather. Well, leather-adjacent. Can you give us a hand getting it in? It won\'t take a minute. It will take an hour."', choices: [
      { icon: '💪', label: 'Go round to Gary\'s', win: { text: "You're going round to Gary's. Nobody's ever been inside Gary's.", rel: { f: 4 }, say: 'Shoes off. Feet off. Breathing optional.', then: 'gary' } },
      { icon: '🤕', label: 'Say you\'ve got a bad back', win: { text: 'He asked Karen. They dropped it on the hedge. You heard all of it.', needs: { fun: 15 }, rel: { f: -4 }, then: 'leave' } },
    ], ignore: { text: 'You watched Gary try to get it in alone through your curtains. It was the best thing you\'ve ever seen.', needs: { fun: 25 }, rel: { f: -2 }, then: 'leave' } },

  { id: 'feud', who: ['karen', 'gary'], icon: '⚔️', title: 'The hedge war', at: 'door', when: (c) => day(c) && c.hour < 19,
    knock: 'Karen AND Gary are at the door. Neither is looking at the other.',
    text: 'Gary: "Her hedge is four inches over the line." Karen: "His gnome is facing my bedroom." Both: "Tell them."', choices: [
      { icon: '📋', label: 'Side with Karen', win: { text: 'Karen wrote you down as "a reasonable person". Gary will never lend you his ladder again.', rel: { karen: { f: 12 }, gary: { f: -12 } }, say: 'Justice.', then: 'leave' } },
      { icon: '🌳', label: 'Side with Gary', win: { text: 'Gary nodded, once, like a man in a war film. Karen is filing something.', rel: { gary: { f: 12 }, karen: { f: -12 } }, say: 'Edges matter.', then: 'leave' } },
      { icon: '😈', label: 'Make it worse', skill: 'charisma', odds: 0.6, win: { text: 'Now they\'re both angry at the Reverend. You\'ve never been so entertained.', needs: { fun: 35 }, mood: 'smug', then: 'storm', gossip: 'started a hedge war between Karen and Gary' },
        lose: { text: 'They worked out what you were doing and teamed up. Against you.', rel: { f: -8 }, mood: 'insulted', then: 'storm' } },
    ], ignore: { text: 'They argued on your doorstep for half an hour. Gary cried. Karen filmed it.', needs: { fun: 10 }, then: 'storm' } },

  { id: 'birthday', who: ['dave'], icon: '🎂', title: 'Dave, sober, in a suit', at: 'door', when: (c) => c.hour >= 17 && c.hour < 22,
    knock: "Dave is at the door. He's sober. He's in a suit. Something is very wrong.",
    text: '"It\'s my birthday. I booked a room at the pub. Nobody came. Not even me. I went home first." He\'s holding one balloon.', choices: [
      { icon: '🎉', label: 'Throw him a party, right now', need: (c) => c.has('stereo'), win: { text: "SURPRISE! (He knew.) The whole street came round. Dave cried into the dip.", rel: { f: 20 }, mood: 'saint', say: 'This is the best day of my life. What day is it?', then: 'party' } },
      { icon: '🎂', label: 'Sing him happy birthday', win: { text: "You sang it on the step. He cried, hugged you, and went to the pub to tell everyone.", rel: { f: 12 }, needs: { social: 15 }, say: "Nobody's ever... in key, though.", then: 'leave' } },
      { icon: '🍺', label: 'Get him drunk', win: { text: "Dave is back. Normal Dave. You've restored the balance.", rel: { f: 6 }, needs: { fun: 15 }, say: 'There he is! Me! I\'m back!', then: 'in', ms: 90000 } },
    ], ignore: { text: 'Dave left the balloon tied to your door. It says "1 TODAY". Someone has crossed out the 1.', mood: 'guilty', rel: { f: -4 }, then: 'leave' } },

  { id: 'lockedout', who: ['pickles'], icon: '🔑', title: 'Mr. Pickles is locked out', at: 'door', when: (c) => day(c) && c.hour < 18 && c.has('sofa', 'broken_sofa', 'chair'),
    knock: 'Old Mr. Pickles is at the door in his slippers.',
    text: '"Locked out. Nephew\'s coming with the key. Eventually. He\'s in Spain. Can I wait in here? I won\'t touch anything." He\'s already touching things.', choices: [
      { icon: '🛋️', label: 'Let him wait inside', win: { text: 'He fell asleep in your chair, woke up, and told you a story about the war. Which war? He wasn\'t sure. You learned something, though.', skill: { logic: 0.15, creativity: 0.15 }, rel: { f: 10 }, mood: 'saint', say: 'Back in my day, we got locked out properly.', then: 'nap', ms: 160000 } },
      { icon: '🔓', label: 'Break into his house for him', skill: 'handy', odds: 0.5, win: { text: "You got in through the cat flap. You're slightly worried how easy that was.", skill: { handy: 0.2 }, rel: { f: 12 }, say: "You'd make a fine burglar. That's a compliment.", then: 'leave' },
        lose: { text: "You got stuck in the cat flap. He took a photo. It's on his fridge now.", rel: { f: 5 }, needs: { hygiene: -10 }, mood: 'insulted', then: 'leave', gossip: 'got stuck in Mr. Pickles\' cat flap' } },
    ], ignore: { text: 'Mr. Pickles sat on your step for an hour and sang. Very slowly. Every verse.', rel: { f: -4 }, then: 'leave' } },

  { id: 'tyre', who: ['roxy'], icon: '🛞', title: 'A knock at 4am', at: 'door', when: (c) => c.hour >= 1 && c.hour < 5,
    knock: "Someone is knocking at four in the morning. It's Nurse Roxy.",
    text: '"Flat tyre. On the way to a shift. There\'s a man in A&E with a whole trumpet in him and he can\'t wait." She looks at you hopefully.', choices: [
      { icon: '🔧', label: 'Change the tyre', skill: 'handy', odds: 0.6, win: { text: 'Done in ten minutes, in your pants. She\'ll never forget it. You\'ll never be allowed to.', skill: { handy: 0.25 }, needs: { energy: -15 }, rel: { f: 15 }, mood: 'saint', say: 'My hero. In pants.', then: 'leave' },
        lose: { text: 'You put the spare on backwards. She called a taxi. She hugged you anyway.', needs: { energy: -15 }, rel: { f: 6 }, then: 'leave' } },
      { icon: '😴', label: 'Pretend to be asleep', win: { text: "You heard her say 'I can see you' through the letterbox. Then she walked.", mood: 'guilty', rel: { f: -6 }, then: 'leave' } },
    ], ignore: { text: 'The knocking stopped. In the morning there was a note: "Thanks for nothing. The trumpet was fine."', rel: { f: -4 }, then: 'leave' } },

  { id: 'lost', who: ['joan'], icon: '🧭', title: 'Nana Joan is "lost"', at: 'path', when: (c) => c.hour >= 18 && c.hour < 23,
    knock: 'Nana Joan is standing at the end of your path, looking lost. She\'s looking at your wallet.',
    text: '"I\'ve lost my way home, love. I live... somewhere. A taxi would be 🪙20. Or the bookies. The bookies is on the way."', choices: [
      { icon: '🫴', label: 'Walk her home', win: { text: 'She lives two doors down. She knew. She made you carry her shopping, which was gin.', needs: { energy: -5, social: 15 }, rel: { f: 10 }, say: 'Such a nice young person. Gullible. Nice.', then: 'leave' } },
      { icon: '🪙', label: 'Give her 🪙20 for a taxi', cost: 20, win: { text: 'She walked straight into the bookies. Came out with 🪙200. Gave you 🪙5.', money: 5, rel: { f: 6 }, say: 'Always back the grey one.', then: 'leave' } },
      { icon: '🕵️', label: '"You live at number 3, Joan"', skill: 'logic', odds: 0.6, win: { text: '"Clever clogs," she said, and pinched your cheek hard enough to bruise.', skill: { logic: 0.1 }, rel: { f: 3 }, say: 'Clever clogs.', then: 'leave' },
        lose: { text: 'She doesn\'t live at number 3. She\'s now going to live at number 3.', mood: 'guilty', then: 'leave' } },
    ], ignore: { text: 'Nana Joan found her own way home. Via your garden. She took a gnome.', rel: { f: -2 }, then: 'leave' } },

  { id: 'lodger', who: ['drifter'], icon: '🧳', title: 'A man with one suitcase', at: 'door', when: (c) => c.hour >= 16 && c.has('bed', 'broken_bed', 'mattress'),
    knock: 'A man with one suitcase and a cat-shaped bag is at the door.',
    text: '"Malcolm. Hello. I hear you\'ve got a room. I need it for one night. Possibly longer. I can pay 🪙40 a day, in real money and only some fish."', choices: [
      { icon: '🔑', label: 'Rent him a room', win: { text: 'Malcolm has moved in. He\'s unpacked one sock and a framed photo of a different man.', mood: 'smug', rel: { f: 8 }, say: "Lovely. I'll be no trouble. I'll be a little trouble.", lodger: { rent: 40 }, then: 'lodge' } },
      { icon: '🙅', label: 'No vacancies', win: { text: 'He nodded and went next door. Karen screamed.', needs: { fun: 10 }, then: 'leave' } },
    ], ignore: { text: 'Malcolm slept on your doorstep. In the morning he was gone, and so was your doormat.', then: 'leave' } },

  // ---- the time of year ----
  { id: 'trick', who: ['kyle', 'jen', 'tash'], icon: '🎃', title: 'Trick or treat', at: 'door', when: (c) => c.season === 'autumn' && c.hour >= 17 && c.hour < 22,
    knock: 'Three neighbours in rubbish costumes are at the door. Kyle is "a scooter".',
    text: '"Trick or treat!" They are all adults. Tash is filming. Kyle has brought eggs, "for later".', choices: [
      { icon: '🍬', label: 'Hand out sweets', cost: 15, win: { text: 'They took all of them, and the bowl.', rel: { f: 5 }, say: 'Same time next year! We know where you live!', then: 'leave' } },
      { icon: '👻', label: 'Jump out and scare them', skill: 'charisma', odds: 0.5, win: { text: 'Kyle screamed so hard he fell over. Tash got it all. You\'re a legend.', needs: { fun: 30 }, mood: 'hyped', rel: { f: 4 }, then: 'storm', gossip: 'made Kyle wet himself at Halloween' },
        lose: { text: 'Nobody flinched. Kyle egged you anyway.', junk: 'stain', mood: 'insulted', then: 'storm' } },
      { icon: '🚪', label: 'Give them nothing', win: { text: 'They chose trick. Your windows are egg now.', junk: 'stain', rel: { f: -4 }, then: 'storm' } },
    ], ignore: { text: 'They egged the house and left a turnip with a face on it. It looks like you.', junk: 'stain', then: 'storm' } },

  { id: 'carols', who: ['bob', 'joan', 'gary'], icon: '🎶', title: 'Carol singers', at: 'door', when: (c) => c.season === 'winter' && c.hour >= 16 && c.hour < 22,
    knock: 'Carol singers at the door: the Reverend, Nana Joan and Gary, in that order of volume.',
    text: 'They\'re singing a carol. Nana Joan knows different words to it. Worse words.', choices: [
      { icon: '🪙', label: 'Give them a tenner', cost: 10, win: { text: 'They sang another one as a thank you. You didn\'t want another one.', rel: { f: 4 }, needs: { social: 10 }, then: 'sing', ms: 25000 } },
      { icon: '🎤', label: 'Join in', skill: 'charisma', odds: 0.5, win: { text: 'Four-part harmony on your doorstep. The street clapped. Karen did not.', needs: { fun: 25, social: 20 }, mood: 'saint', skill: { charisma: 0.15 }, rel: { f: 8 }, then: 'sing', ms: 30000 },
        lose: { text: "You did Nana Joan's words. The Reverend has had to sit down.", needs: { fun: 30 }, rel: { bob: { f: -5 }, joan: { f: 10 } }, then: 'leave', gossip: "sang Nana Joan's rude carol in front of the Reverend" } },
      { icon: '🚪', label: 'Shut the door', win: { text: 'They sang louder. Through the letterbox. For ten minutes.', mood: 'insulted', rel: { f: -3 }, then: 'sing', ms: 20000 } },
    ], ignore: { text: 'They sang to your door for a while and moved on. Nana Joan stayed and finished the rude verse alone.', then: 'leave' } },

  { id: 'bbq', who: ['gary'], icon: '🍔', title: 'Gary brought burgers', at: 'door', when: (c) => c.season === 'summer' && c.hour >= 12 && c.hour < 20 && c.rel('gary').f > -10,
    knock: 'Gary is at the door with a plate of burgers and a smoke alarm going off behind him.',
    text: '"Barbecue! Made too many! Made them all a bit too much, actually. These are the best ones. These are the ones that aren\'t on fire."', choices: [
      { icon: '🍔', label: 'Eat one', odds: 0.6, win: { text: 'Charcoal outside, raw inside, and somehow delicious.', needs: { hunger: 40, fun: 10 }, rel: { f: 6 }, say: 'Secret ingredient is the fire.', then: 'leave' },
        lose: { text: 'It was raw. It was really raw. You will be spending some time in the bathroom.', needs: { hunger: 20, bladder: -40 }, mood: 'queasy', rel: { f: 3 }, then: 'leave' } },
      { icon: '🔥', label: 'Tell him his garden\'s on fire', win: { text: 'He ran. You ate all the burgers.', needs: { hunger: 50 }, rel: { f: 2 }, then: 'storm' } },
    ], ignore: { text: 'Gary left the burgers on the step. A fox got them. The fox is not well.', then: 'leave' } },

  { id: 'spring', who: ['gary'], icon: '🧹', title: 'Spring cleaning', at: 'door', when: (c) => c.season === 'spring' && day(c) && c.rel('gary').f >= 10,
    knock: 'Gary is at the door in rubber gloves. He has the look.',
    text: '"Spring clean. I\'ve done mine. Twice. I\'ve done the street. Let me do yours. I need this."', choices: [
      { icon: '🧹', label: 'Let him loose', win: { text: 'He bagged up your junk, hummed the whole time, and cried a bit at the bathroom.', rel: { f: 6 }, mood: 'saint', say: 'Oh, you poor house.', then: 'clean' } },
      { icon: '🙅', label: 'I like it like this', win: { text: '"Nobody likes it like this," he whispered, and left.', rel: { f: -3 }, then: 'leave' } },
    ], ignore: { text: 'Gary cleaned your front step with a toothbrush and left, satisfied.', rel: { f: 2 }, then: 'leave' } },

  // ---- they remember ----
  { id: 'cake', who: 'friend', icon: '🎂', title: 'A friendly face', at: 'door', when: (c) => day(c),
    knock: '{name} is at the door with a cake.',
    text: '"Thought I\'d pop round. Made you a cake. It\'s mostly cake." They smile at you like you\'re mates. You are mates.', choices: [
      { icon: '☕', label: 'Come in, have a cuppa', win: { text: 'You had tea and cake and slagged off Karen for an hour. Perfect.', needs: { hunger: 30, social: 30, fun: 10 }, mood: 'loved', rel: { f: 4 }, then: 'in', ms: 120000 } },
      { icon: '🎂', label: 'Take the cake, shut the door', win: { text: "You ate the whole thing in the hallway. They heard you. They're fine with it.", needs: { hunger: 45 }, mood: 'fed', then: 'leave' } },
    ], ignore: { text: '{name} left the cake on the step with a note: "Love you, weirdo."', needs: { hunger: 20 }, then: 'leave' } },

  { id: 'karen2', who: ['karen'], icon: '📋', title: "Karen's back", at: 'door', when: (c) => day(c) && c.rel('karen').f <= -15,
    knock: "Karen is at the door. She's laminated the clipboard.",
    text: '"Since our LAST conversation, I\'ve logged forty-one violations. I have photos. I have a folder. I have a SECOND folder." The fine is 🪙120.', choices: [
      { icon: '🪙', label: 'Pay up', cost: 120, win: { text: 'She took it and said "this changes nothing". It changes a little.', rel: { f: 6 }, then: 'leave' } },
      { icon: '🍑', label: 'Moon her again', win: { text: 'Sequels are never as good. She took a photo this time. Fined 🪙150.', money: -150, needs: { fun: 40 }, rel: { f: -10 }, then: 'storm', gossip: 'mooned Karen AGAIN' } },
      { icon: '🤝', label: 'Offer her a cuppa and a truce', skill: 'charisma', odds: 0.4, win: { text: 'She came in. She cried. Turns out the HOA is all she has. You\'re… friends now? Maybe?', rel: { f: 25 }, mood: 'saint', say: 'Nobody ever asks me in.', then: 'in', ms: 90000 },
        lose: { text: 'She wrote "attempted bribery" in the second folder.', money: -60, mood: 'insulted', rel: { f: -3 }, then: 'storm' } },
    ], ignore: { text: 'She stapled the fine to your door: 🪙60.', money: -60, then: 'storm' } },

  { id: 'kyle', who: ['kyle'], icon: '🛴', title: 'Kyle "slipped"', at: 'path', when: (c) => c.hour >= 15 && c.hour < 23 && c.rel('kyle').f <= -10,
    knock: 'Scooterless Kyle has just crashed into your bins. On purpose. He\'s lying in them.',
    text: '"Total accident, bruv! Brakes went! They\'re not my brakes!" Your bins are all over the front garden.', choices: [
      { icon: '🤝', label: 'Help him up', win: { text: 'He shook your hand, apologised and nicked your bin lid. Truce, sort of.', rel: { f: 10 }, junk: 'trash', then: 'leave' } },
      { icon: '😤', label: 'Make him tidy it', skill: 'charisma', odds: 0.5, win: { text: 'He tidied it! Badly! But he did!', rel: { f: 3 }, then: 'leave' },
        lose: { text: 'He laughed and rode off on your wheelie bin.', junk: 'trash', rel: { f: -4 }, mood: 'robbed', then: 'storm' } },
    ], ignore: { text: 'Kyle left. The bins did not get back in by themselves.', junk: 'trash', then: 'storm' } },

  { id: 'dave2', who: ['dave'], icon: '🤮', title: 'Dave wants a word', at: 'door', when: (c) => (c.night || c.hour < 4) && c.rel('dave').f <= -10,
    knock: 'Drunk Dave is at the door, and he\'s very upset with you.',
    text: '"You! You... YOU." He has forgotten the rest of the sentence but not the feeling. He looks greenish.', choices: [
      { icon: '🫂', label: 'Hug it out', odds: 0.5, win: { text: 'He forgave you, then fell asleep on you. Standing up.', rel: { f: 15 }, needs: { social: 10, hygiene: -10 }, then: 'leave' },
        lose: { text: 'He forgave you and then threw up on you.', junk: 'puke', needs: { hygiene: -30 }, rel: { f: 8 }, then: 'leave' } },
      { icon: '🚪', label: 'Shut the door', win: { text: 'He threw up on the door. Then apologised to the door.', junk: 'puke', then: 'leave' } },
    ], ignore: { text: 'Dave threw up through the letterbox. That is a skill.', junk: 'puke', then: 'leave' } },

  { id: 'gossip', who: ['tash', 'bob'], icon: '🗞️', title: 'They heard what you did', at: 'door', when: (c) => !!c.gossip && day(c),
    knock: 'Tash and the Reverend are at the door. They\'ve heard something.',
    text: '"So," says Tash, phone up. "The street says you {gossip}. Would you like to give your side of the story?"', choices: [
      { icon: '🙅', label: 'Deny everything', skill: 'charisma', odds: 0.5, win: { text: 'They believed you. Nobody else will, but they did.', rel: { f: 3 }, mood: 'smug', story: 'deny', then: 'leave' },
        lose: { text: '"That\'s exactly what someone who did it would say," said the Reverend. Tash put it in the caption.', mood: 'insulted', story: 'busted', then: 'leave' } },
      { icon: '🎭', label: 'Make it worse', win: { text: 'You added a chase, a fire and a goat. Tash is crying. It\'s the best thing she\'s ever posted.', needs: { fun: 25 }, mood: 'smug', rel: { tash: { f: 8 }, bob: { f: -4 } }, story: 'legend', then: 'leave' } },
      { icon: '👉', label: 'Blame Gary', win: { text: '"Gary? GARY did that?" The street now believes Gary did it. Gary is going to find out.', needs: { fun: 15 }, story: 'gary', rel: { gary: { f: -6 } }, then: 'leave' } },
    ], ignore: { text: 'They went round the whole street asking. Everyone has a version now. Yours is the worst one.', story: 'busted', then: 'leave' } },
  // ---- more for evenings and nights (so it isn't always Dave in the hedge) ----
  { id: 'noise', who: ['karen'], icon: '🧖', title: 'Karen, in a face mask', at: 'door', when: (c) => c.hour >= 22 || c.hour < 1,
    knock: 'Karen from #7 is at the door in a dressing gown and a green face mask.',
    text: '"Is that YOUR music? It\'s coming through my teeth."', choices: [
      { icon: '🔉', label: 'Turn it down', win: { text: 'She thanked you. It sounded like it hurt.', rel: { f: 3 }, say: 'Thank you. Was that so hard. Don\'t answer.', then: 'leave' } },
      { icon: '🍷', label: 'Invite her in', odds: 0.35, win: { text: 'She stayed till three and cried about her ex-husband. You\'re her best friend now, apparently.', needs: { social: 25, energy: -15 }, rel: { f: 12 }, say: 'He took the good colander.', then: 'in', ms: 90000 },
        lose: { text: 'She inspected your skirting boards and fined you 🪙20.', money: -20, rel: { f: -3 }, say: 'Dust. Everywhere. Logged.', then: 'leave' } },
      { icon: '🤷', label: '"What music?"', win: { text: 'She stared at you through the mask for a long time.', needs: { fun: 10 }, rel: { f: -5 }, say: 'The music that\'s... the music you... I\'ll be back.', then: 'storm' } },
    ], ignore: { text: 'She stood there for a while. Then a note came through the letterbox: "NOISE. LOGGED."', rel: { f: -4 }, then: 'storm' } },

  { id: 'sleepwalk', who: ['pickles'], icon: '🌙', title: 'Mr. Pickles, fast asleep', at: 'path', when: (c) => c.hour >= 1 && c.hour < 5,
    knock: 'Old Mr. Pickles is standing at the end of your path in his pyjamas, fast asleep, holding a trowel.',
    text: 'He\'s mumbling about "the good soil". His slippers are on the wrong feet.', choices: [
      { icon: '🤝', label: 'Walk him home', win: { text: 'He woke at his own door, said "Ah, Margaret," and went in. You don\'t know who Margaret is.', rel: { f: 8 }, mood: 'saint', then: 'leave' } },
      { icon: '❓', label: 'Ask him things', odds: 0.5, win: { text: 'Asleep, he told you where he hides his money. 🪙50 under his gnome. You monster.', money: 50, mood: 'guilty', rel: { f: -2 }, then: 'leave' },
        lose: { text: 'He woke up mid-question and screamed. So did you. So did a fox.', mood: 'haunted', rel: { f: -1 }, say: 'WHO PUT ME HERE', then: 'leave' } },
      { icon: '🙈', label: 'Leave him be', win: { text: 'He dug a hole in your lawn, planted his slipper and wandered off.', junk: 'hole', then: 'leave' } },
    ], ignore: { text: 'In the morning there\'s a hole in your lawn with a slipper in it.', junk: 'hole', then: 'leave' } },

  { id: 'shift', who: ['roxy'], icon: '☕', title: 'Nurse Roxy needs coffee', at: 'door', when: (c) => c.hour >= 20 && c.hour < 23,
    knock: 'Nurse Roxy is at the door in her scrubs, car keys in her teeth.',
    text: '"Coffee. Any coffee. I\'m on till eight and the machine at work has started making noises like a patient."', choices: [
      { icon: '☕', label: 'Make her a flask', win: { text: 'She hugged you with one arm, already running.', rel: { f: 8 }, mood: 'saint', say: 'If you\'re ever stabbed, ask for me.', then: 'leave' } },
      { icon: '🥄', label: 'Give her the jar of instant', win: { text: 'She ate it dry, off a spoon, on your step. Respect.', rel: { f: 4 }, needs: { fun: 10 }, say: 'Don\'t look at me. Don\'t tell anyone.', then: 'leave' } },
      { icon: '😬', label: '"I\'ve only got decaf"', win: { text: 'She looked at you like you were a wound.', rel: { f: -4 }, say: 'Then you\'ve got nothing.', then: 'storm' } },
    ], ignore: { text: 'She went to Gary\'s. You heard Gary say "is decaf all right?" and then a door slam.', then: 'leave' } },

  { id: 'song', who: ['dave'], icon: '🎸', title: 'Dave wrote you a song', at: 'door', when: (c) => (c.night || c.hour >= 20) && c.rel('dave').f > -10,
    knock: 'Drunk Dave is on your doorstep with a guitar he can\'t play.',
    text: '"I wrote you a song. It\'s about you. And your bins. Mostly your bins."', choices: [
      { icon: '🎶', label: 'Let him play it', odds: 0.5, win: { text: 'It was about your bins and it was beautiful. You cried a bit.', needs: { fun: 20, social: 15 }, rel: { f: 8 }, say: 'Verse two\'s about your recycling.', then: 'sing', ms: 60000 },
        lose: { text: 'Eleven minutes long. It rhymed "neighbour" with "neighbour" nine times.', needs: { energy: -15 }, rel: { f: 4 }, say: 'Encore? ENCORE.', then: 'sing', ms: 60000 } },
      { icon: '🎤', label: 'Sing the harmony', skill: 'creativity', odds: 0.4, win: { text: 'You found the harmony. The street lights flickered. Gary opened a window to clap.', mood: 'hyped', skill: { creativity: 0.15 }, rel: { f: 10 }, then: 'sing', ms: 60000 },
        lose: { text: 'You hit a note that set off a car alarm. Dave said it was "brave".', mood: 'insulted', rel: { f: 3 }, then: 'leave' } },
      { icon: '🪟', label: 'Close the curtains', win: { text: 'He played it to the curtains. The curtains took it well.', rel: { f: -4 }, say: 'Everyone\'s a critic. Even fabric.', then: 'leave' } },
    ], ignore: { text: 'Dave sang it to your letterbox, twice, then wandered off humming.', then: 'leave' } },

  { id: 'towel', who: ['gary'], icon: '🛁', title: 'Gary, in a towel', at: 'door', when: (c) => c.hour >= 22 || c.hour < 1,
    knock: 'Gary is at the door in nothing but a small towel.',
    text: '"Locked out. Long story. It involves the bins and a moth. Please don\'t look at the towel."', choices: [
      { icon: '🛋️', label: 'Let him in', win: { text: 'He slept on your sofa. The towel did not stay on. You\'ll never sit there again.', mood: 'ick', rel: { f: 8 }, say: 'You\'re a good neighbour. Don\'t look down.', then: 'sofa', ms: 120000 } },
      { icon: '👖', label: 'Lend him some trousers', win: { text: 'He took your best ones. You\'ll never see them again.', rel: { f: 5 }, say: 'They\'re a bit snug. I\'m keeping them.', then: 'leave' } },
      { icon: '📸', label: 'Take a photo', win: { text: 'The street group chat has never been so active.', needs: { fun: 20 }, rel: { f: -8 }, say: 'This breaks the hedge treaty.', then: 'storm', gossip: 'photographed Gary in just a towel' } },
    ], ignore: { text: 'Gary went round the back. You heard the cat flap. Gary is not a small man.', rel: { f: -3 }, then: 'leave' } },

  { id: 'nightdig', who: ['derek'], icon: '🔦', title: 'Derek, by moonlight', at: 'door', when: (c) => c.night && c.season !== 'winter',
    knock: 'Detector Derek is at the door with a head torch on, whispering.',
    text: '"Night\'s when the good stuff comes up. Can I do your lawn? Half each. Don\'t tell the moon."', choices: [
      { icon: '⛏️', label: 'Hold the torch for him', odds: 0.4, win: { text: 'A gold ring. Derek cried. 🪙50 each.', money: 50, mood: 'lucky', rel: { f: 8 }, say: 'MOON GOLD!', then: 'dig' },
        lose: { text: 'You found a bone. You both agreed never to talk about the bone.', mood: 'haunted', rel: { f: 4 }, say: 'Chicken. Big chicken.', then: 'dig' } },
      { icon: '🚿', label: 'Turn the hose on him', win: { text: 'He ran off beeping.', needs: { fun: 20 }, rel: { f: -8 }, say: 'I\'m telling the Romans!', then: 'storm' } },
    ], ignore: { text: 'Derek dug three holes anyway and left a note: "SORRY, MOON WAS WRONG".', junk: 'hole', then: 'dig' } },
  // ---- the newer lot: Ted, Mags, Wendy and Big Terry ----
  { id: 'quote', who: ['ted'], icon: '🔧', title: 'Ted has seen your gutter', at: 'door', when: (c) => day(c) && c.hour < 15,
    knock: 'Tradesman Ted is at the door, sucking his teeth at your house.',
    text: '"Saw your gutter from the road. That\'s a job, that is. I could do it now, cash, no questions. Well, one question: biscuits?"', choices: [
      { icon: '🪙', label: 'Hire him', cost: 80, odds: 0.5, win: { text: 'He fixed the gutter. And the fence. And somehow your tax return.', mood: 'handy', rel: { f: 6 }, say: "Lovely job. Ring me when the next thing breaks. It will.", then: 'leave' },
        lose: { text: 'He took the money, ate your biscuits and said "back Tuesday". It is never Tuesday.', mood: 'robbed', rel: { f: -2 }, say: 'Tuesday! Definitely Tuesday.', then: 'fridge', ms: 60000 } },
      { icon: '🤝', label: 'Haggle', skill: 'charisma', odds: 0.4, win: { text: 'Done for 🪙30 and a bacon sandwich. He even swept up.', money: -30, mood: 'handy', rel: { f: 4 }, say: "You drive a hard bargain. Softer than my last one.", then: 'leave' },
        lose: { text: 'He doubled the price for "attitude" and you paid it, somehow.', money: -60, mood: 'robbed', say: "Attitude's extra. Says so on the van.", then: 'leave' } },
      { icon: '🙅', label: 'No thanks', win: { text: 'He shook his head very slowly all the way to his van.', rel: { f: -2 }, say: 'Your funeral. Literally, if that gutter goes.', then: 'leave' } },
    ], ignore: { text: 'Ted left a quote through the door for 🪙900. Under "work done" it says "looked at it".', then: 'leave' } },

  { id: 'reading', who: ['mags'], icon: '🔮', title: 'Mystic Mags is at the door', at: 'door', when: (c) => c.hour >= 17 || c.hour < 1,
    knock: 'Mystic Mags is on your step with a crystal ball and a card machine.',
    text: '"I was passing and the ball went cloudy. It only goes cloudy for interesting people. Or damp. Reading? Fifteen. I take contactless."', choices: [
      { icon: '🔮', label: 'Get a reading', cost: 15, odds: 0.5, win: { text: 'She said you\'d come into money. Ten minutes after she sat down, you found 🪙50 down the sofa.', money: 50, mood: 'lucky', rel: { f: 6 }, say: 'Told you. The ball is never wrong. Except about Terry.', then: 'in', ms: 60000 },
        lose: { text: 'She looked into the ball, went white, gave you a refund and a long hug.', money: 15, mood: 'haunted', rel: { f: 4 }, say: "Just... be careful on Thursdays. And near ducks.", then: 'leave' } },
      { icon: '✋', label: 'Read HER palm', skill: 'creativity', odds: 0.4, win: { text: 'You said "a tall, dark stranger". She went bright red. Big Terry is very tall.', mood: 'smug', rel: { f: 10 }, say: 'You\'ve got the gift. Don\'t tell anyone. Specially not Terry.', then: 'leave' },
        lose: { text: 'You said she\'d fall off something. She fell off your step.', rel: { f: -4 }, say: "I SAW that coming. I didn't think you'd see it too.", then: 'storm' } },
      { icon: '🚪', label: 'No thanks', win: { text: '"I knew you\'d say that," she said, and left.', then: 'leave' } },
    ], ignore: { text: 'A card came through the door: "I KNEW YOU WOULDN\'T ANSWER. — M".', then: 'leave' } },

  { id: 'babysit', who: ['wendy'], icon: '🍼', title: 'Wendy needs a babysitter', at: 'door', when: (c) => day(c) && c.hour < 18,
    knock: 'Wendy is at the door, rocking her pram.',
    text: '"Could you mind Baby for an hour? I\'ve got Zumba. He\'s no trouble. He\'s a bit of trouble. He\'s a ferret."', choices: [
      { icon: '🍼', label: 'Mind Baby', odds: 0.5, win: { text: 'Baby slept in your sock drawer the whole time. Wendy gave you 🪙25 and a look of deep trust.', money: 25, rel: { f: 8 }, say: "He likes you! He only bit you once!", then: 'leave' },
        lose: { text: 'Baby got out. Baby ate a cable. Baby is fine. Your telly is not.', junk: 'stain', mood: 'haunted', rel: { f: 4 }, say: "He's never done that before. He's done that loads.", then: 'leave' } },
      { icon: '👀', label: 'Look in the pram', win: { text: 'A ferret in a bonnet. It looked back at you. You both understood something.', needs: { fun: 15 }, rel: { f: 2 }, then: 'leave' } },
      { icon: '🙅', label: 'Say no', win: { text: 'Baby hissed at you as the pram went past.', rel: { f: -4 }, say: 'Baby will remember this.', then: 'storm' } },
    ], ignore: { text: 'Wendy left Baby on your step with a note: "BACK AT 4". The pram is empty now. Baby is somewhere in your house.', junk: 'poop', then: 'leave' } },

  { id: 'scones', who: ['terry'], icon: '🧁', title: 'Big Terry, with scones', at: 'door', when: (c) => c.night || c.hour >= 20,
    knock: 'Big Terry is at the door. He is enormous. He is holding a tray of scones.',
    text: '"Evening. Someone\'s been telling people I\'m dead. Just popping round to say I\'m not. Scone?"', choices: [
      { icon: '🧁', label: 'Take a scone', win: { text: 'Best scone of your life. He watched you eat it, very pleased.', needs: { hunger: 20 }, rel: { f: 6 }, say: "Jam first. I'm not an animal.", then: 'leave' } },
      { icon: '☕', label: 'Invite him in for tea', odds: 0.7, win: { text: 'He stayed for tea, knitted you half a scarf and told you about his feelings. Best night in ages.', needs: { social: 30 }, rel: { f: 12 }, say: "This is nice. This is really nice. Can I come again?", then: 'in', ms: 100000 },
        lose: { text: 'He sat in your armchair and it gave way. He cried. You hugged. It\'s fine.', mood: 'ick', rel: { f: 8 }, say: "I'll buy you a new one. A strong one.", then: 'in', ms: 60000 } },
      { icon: '🙈', label: 'Pretend you\'re out', win: { text: 'He left the scones on the step with a note: "I know you\'re in. Enjoy x"', needs: { hunger: 10 }, rel: { f: -3 }, then: 'leave' } },
    ], ignore: { text: 'Big Terry left the scones on the step with a note: "I know you\'re in. Enjoy x"', needs: { hunger: 10 }, then: 'leave' } },

  // ---- so everyone comes round at least twice ----
  { id: 'tedsink', who: ['ted'], icon: '🔧', title: "Tradesman Ted's back", at: 'door', when: (c) => day(c) && c.hour < 16,
    knock: "Tradesman Ted is at the door with a toolbox. You didn't call him.",
    text: '"Morning! I was passing, and I heard your boiler. From the road. It\'s crying out for me, that boiler."', choices: [
      { icon: '🪙', label: 'Let him have a look', cost: 40, odds: 0.6, win: { text: 'He hit it twice with a spanner and it works better than ever. He took a biscuit for the road. And the tin.', mood: 'handy', rel: { f: 5 }, say: "Told you. It just wanted a man who listens.", then: 'in', ms: 50000 },
        lose: { text: 'He took the front off, sucked his teeth, and put it back on. Different. Worse. "That\'s a Tuesday job, that."', mood: 'robbed', rel: { f: -2 }, say: "I'll be back Tuesday. Don't touch it. Don't LOOK at it.", then: 'leave' } },
      { icon: '☕', label: 'Just make him a tea', win: { text: 'He drank three, told you about his hernia, and left without looking at anything. Lovely bloke.', needs: { social: 20 }, rel: { f: 6 }, say: 'Two sugars next time. I\'ll be back Tuesday.', then: 'in', ms: 70000 } },
      { icon: '😬', label: '*suck your teeth at him*', win: { text: 'He stared at you. You stared back. He went pale and gave YOU 🪙10.', money: 10, mood: 'smug', rel: { f: 4 }, say: "...Who trained you? Respect.", then: 'leave', gossip: "out-sucked Tradesman Ted's teeth" } },
    ], ignore: { text: 'Ted left a card: "CALLED. BOILER SOUNDS BAD. QUOTE: 🪙900. BACK TUESDAY."', then: 'leave' } },

  { id: 'seance', who: ['mags'], icon: '🕯️', title: 'Mystic Mags wants your lounge', at: 'door', when: (c) => c.night || c.hour >= 19,
    knock: 'Mystic Mags is at the door with a bag of candles and a Ouija board.',
    text: '"Your house has a presence. A strong one. I think it\'s a Victorian. Or damp. Can I do a séance? It\'s free. Mostly."', choices: [
      { icon: '👻', label: 'Let her do the séance', odds: 0.5, win: { text: 'The glass spelled out "B-I-N-S T-U-E-S-D-A-Y". She says it was your great-gran. Very practical woman.', needs: { fun: 30 }, mood: 'glow', rel: { f: 8 }, say: "She says you need to eat more greens. And move the sofa.", then: 'in', ms: 80000 },
        lose: { text: 'A candle got the curtains. Mags says the ghost did it. The ghost has got very good aim.', needs: { fun: 15 }, mood: 'ick', rel: { f: 3 }, say: "Spirits can be spicy. That's normal. That's fine.", then: 'leave' } },
      { icon: '🔮', label: 'Ask about your love life', win: { text: '"I see someone tall. Or short. In a house. Possibly yours." It was the best 🪙5 you\'ve ever spent.', money: -5, mood: 'loved', rel: { f: 5 }, say: "Wear blue on Thursday. Trust me.", then: 'leave' } },
      { icon: '🚫', label: '"I don\'t believe in it"', win: { text: 'She looked at you with deep pity and gave you a crystal "for later".', rel: { f: -2 }, say: "That's exactly what the last lot said. Before.", then: 'storm' } },
    ], ignore: { text: 'Mags lit a candle on your step and chanted at the letterbox. A fox watched the whole thing.', then: 'leave' } },

  { id: 'pramrace', who: ['wendy'], icon: '🛒', title: 'Wendy needs a pusher', at: 'path', when: (c) => day(c) && c.hour < 18,
    knock: "Wendy and Baby are at the end of your path with the pram. She's wearing a racing number.",
    text: '"It\'s the street pram race! My pusher pulled a hamstring. Baby\'s raring to go. LOOK at him. Raring."', choices: [
      { icon: '🏁', label: 'Push the pram', skill: 'fitness', odds: 0.5, win: { text: 'You WON. Baby stood up in the pram the whole way like a little captain. You got a medal made of a jam lid.', mood: 'proud', skill: { fitness: 0.15 }, needs: { energy: -20, fun: 30 }, rel: { f: 10 }, say: 'He loves you. He bit you, but that means love.', then: 'leave', gossip: 'won the pram race with a ferret' },
        lose: { text: 'You hit the kerb. Baby went airborne and landed in Karen\'s hanging basket. He\'s fine. The basket isn\'t.', needs: { energy: -15, fun: 15 }, rel: { f: 2 }, say: "He's had worse. He's been in a bin lorry.", then: 'leave' } },
      { icon: '🍌', label: 'Give Baby a snack', win: { text: 'He took your whole sandwich and went into the pram with it. Wendy cried a little.', needs: { hunger: -10 }, rel: { f: 5 }, say: "He's never shared with anyone. Except the postman's glove.", then: 'leave' } },
      { icon: '🙅', label: '"I\'m busy"', win: { text: 'Wendy pushed the pram herself and came last. Baby glared at your window as they went past.', rel: { f: -4 }, say: 'We will remember this, won\'t we, Baby.', then: 'storm' } },
    ], ignore: { text: 'Wendy entered your name anyway. You came last. Baby did it alone and still beat you.', rel: { f: -2 }, then: 'leave' } },

  { id: 'terryhide', who: ['terry'], icon: '🫣', title: 'Big Terry is hiding', at: 'hedge', when: (c) => c.night || c.hour >= 21,
    knock: 'Big Terry is crouching behind your hedge. Most of him is still visible.',
    text: '"Shh. Don\'t look. Mags has done my reading and it says I\'m meeting someone special tonight. I panicked."', choices: [
      { icon: '💌', label: 'Give him a pep talk', skill: 'charisma', odds: 0.6, win: { text: 'He stood up, all seven foot of him, and marched off towards the pub. You heard cheering. Or screaming. Good cheering.', mood: 'proud', skill: { charisma: 0.1 }, rel: { f: 10 }, say: "Right. RIGHT. I'm going. Hold my scone.", then: 'leave' },
        lose: { text: 'He got more nervous and ate the hedge. Not all of it. A good bit, though.', rel: { f: 4 }, say: 'Sorry. Sorry. Stress hedge.', then: 'leave' } },
      { icon: '🛋️', label: 'Let him hide in yours', win: { text: 'He hid on your sofa under a cushion. It did not cover him. You watched telly together. Nice, actually.', needs: { social: 25 }, rel: { f: 8 }, say: "If anyone special knocks, I'm not in.", then: 'sofa', ms: 90000 } },
      { icon: '📣', label: 'Shout "TERRY\'S HERE!"', win: { text: 'He stood up very slowly, looked at you, and walked away. Nobody has ever looked so let down.', rel: { f: -10 }, mood: 'guilty', say: '...Why.', then: 'storm', gossip: 'grassed up Big Terry' } },
    ], ignore: { text: 'Terry stayed in the hedge till 3am. The hedge has a Terry-shaped hole in it now.', then: 'leave' } },

  { id: 'dunkcake', who: ['cop'], icon: '🍰', title: 'Officer Dunk smells cake', at: 'door', when: (c) => day(c) && c.heat < 25,
    knock: "Officer Dunk is at the door. He's off duty. He's very on duty about something.",
    text: '"Afternoon. I\'ve had a report. Of cake. Coming from this address. I\'ll need to check it. For safety."', choices: [
      { icon: '🍰', label: 'Give him some cake', need: (c) => c.has('fridge'), win: { text: 'He had three slices and wrote you a glowing character reference.', heat: -15, needs: { hunger: -10 }, rel: { f: 8 }, say: 'All in order. Very much in order. Any custard?', then: 'fridge', ms: 40000 } },
      { icon: '🚫', label: '"There\'s no cake"', odds: 0.5, win: { text: 'He looked crushed, then suspicious, then crushed again.', rel: { f: -2 }, say: "No cake. Right. I'll be making a note.", then: 'leave' },
        lose: { text: "He saw crumbs on your top. That's a 🪙20 fine for wasting police cake.", money: -20, heat: 5, mood: 'robbed', rel: { f: -4 }, say: 'Crumbs. CRUMBS. You think I was born yesterday?', then: 'leave' } },
      { icon: '🧁', label: 'Bake with him', skill: 'cooking', odds: 0.6, win: { text: 'You made a lemon drizzle together. He wept. "Just like the exam one."', mood: 'proud', skill: { cooking: 0.15 }, rel: { f: 12 }, say: "You'd have made a cracking copper.", then: 'in', ms: 80000 },
        lose: { text: 'It came out flat. He ate it anyway, out of respect.', rel: { f: 5 }, say: "It's about the effort. And the sugar.", then: 'leave' } },
    ], ignore: { text: 'Officer Dunk stood at your window, staring at the kitchen, for an uncomfortable amount of time.', heat: 5, then: 'leave' } },

  { id: 'postread', who: ['postie'], icon: '✉️', title: 'The Postie has read your post', at: 'door', when: (c) => day(c) && c.hour < 15,
    knock: "The Postie is at the door, holding a letter that's already been opened.",
    text: '"This came for you. I\'ve read it. Don\'t worry, it\'s good news. Mostly. Well. Have a look."', choices: [
      { icon: '📬', label: 'Read it', odds: 0.5, win: { text: 'A cheque for 🪙40 from a competition you don\'t remember entering. The Postie says you\'re welcome.', money: 40, mood: 'lucky', rel: { f: 3 }, say: "I'd frame it. I wouldn't cash it. I'd cash it.", then: 'leave' },
        lose: { text: 'A parking fine. 🪙25. The Postie has written "OUCH" on it.', money: -25, mood: 'robbed', rel: { f: 1 }, say: 'Sorry. I did say mostly.', then: 'leave' } },
      { icon: '😠', label: '"You can\'t read people\'s post!"', win: { text: '"I don\'t READ it. I skim it. Very different." He told you who on the street gets the most letters from solicitors.', needs: { fun: 10 }, rel: { f: -1 }, say: "It's Linda. It's always Linda.", then: 'leave' } },
      { icon: '🍵', label: 'Ask what else he\'s read', win: { text: 'He came in and told you everything over a cuppa. You know things about Gary now that you can\'t unknow.', needs: { social: 25, fun: 15 }, mood: 'smug', rel: { f: 8 }, say: "You didn't hear it from me. You heard it from the post.", then: 'in', ms: 60000 } },
    ], ignore: { text: 'The letter came through the door with "READ IT, IT\'S GOOD" written on the back. It was a pizza menu.', then: 'leave' } },

  { id: 'bradgym', who: ['brad'], icon: '💪', title: 'Brad wants a spotter', at: 'door', when: (c) => day(c),
    knock: 'Brad is at the door in a vest. He is holding a fridge.',
    text: '"Steve! Bro! I need a spotter. My gym banned me. For bringing my own fridge. This is the fridge."', choices: [
      { icon: '🏋️', label: 'Spot him', skill: 'fitness', odds: 0.6, win: { text: 'He lifted the fridge forty times on your lawn. You lifted it once. He cried with pride.', mood: 'pumped', skill: { fitness: 0.15 }, needs: { energy: -20 }, rel: { f: 8 }, say: 'BRO. You are a BEAST, Steve.', then: 'stretch', ms: 50000 },
        lose: { text: 'The fridge went on your foot. Brad carried you round the garden like a bride to make up for it.', needs: { energy: -10 }, mood: 'ick', rel: { f: 5 }, say: 'Walk it off, Steve. Or I will.', then: 'leave' } },
      { icon: '🥤', label: 'Make him a protein shake', win: { text: 'You used yoghurt, a banana and a raw egg. He said it was the best of his life.', needs: { hunger: -10 }, rel: { f: 6 }, say: "Steve, you're a chef. A gym chef.", then: 'leave' } },
      { icon: '🙄', label: '"My name isn\'t Steve"', win: { text: 'He looked confused for a full minute. "...Okay, Steve."', rel: { f: 1 }, say: 'Whatever you say, Steve.', then: 'leave' } },
    ], ignore: { text: 'Brad left the fridge on your step. It has a note on it: "SPOT ME LATER STEVE".', then: 'leave' } },

  { id: 'lindahusband', who: ['linda'], icon: '💍', title: 'Aunt Linda is shopping', at: 'door', when: (c) => c.hour >= 10 && c.hour < 22,
    knock: 'Aunt Linda is at the door in a fur coat. She is looking you up and down.',
    text: '"Hello, darling. I\'m between husbands. I\'m just doing the rounds. Measuring up. Turn round for me?"', choices: [
      { icon: '💃', label: 'Give her a twirl', win: { text: 'She wrote something in a little book and gave you a 6. "Out of ten, darling. That\'s a good six."', needs: { fun: 15 }, mood: 'smug', rel: { f: 5, r: 3 }, say: "I'll be in touch. My lawyer will be in touch.", then: 'leave' } },
      { icon: '🍷', label: 'Invite her in for a drink', odds: 0.5, win: { text: 'She drank your wine and told you about husband number four. You laughed till you cried. She cried for different reasons.', needs: { social: 30 }, mood: 'tipsy', rel: { f: 8, r: 4 }, say: "You're a good listener. They never listen. Well. They can't, now.", then: 'sofa', ms: 90000 },
        lose: { text: 'She went through your drawers "looking for the loo" and took your nice spoons.', mood: 'robbed', rel: { f: 2 }, say: 'Spoons are a sign of a good husband. I\'m keeping these.', then: 'leave' } },
      { icon: '🏃', label: 'Close the door', win: { text: 'She shouted "PLAYING HARD TO GET!" through the letterbox. She sounded thrilled.', rel: { f: 1, r: 2 }, say: 'I LIKE a chase, darling!', then: 'leave' } },
    ], ignore: { text: 'Linda posted her number through the letterbox. It has a lipstick kiss on it. And her lawyer\'s number.', then: 'leave' } },

  { id: 'lindawill', who: ['linda'], icon: '📜', title: "Aunt Linda's will", at: 'door', when: (c) => day(c) && c.rel('linda').f >= 10,
    knock: 'Aunt Linda is at the door with a pen and a very long document.',
    text: '"Darling! I\'m putting you in my will. Don\'t get excited. You\'re getting the parrot. Sign here. And here. And initial there."', choices: [
      { icon: '✍️', label: 'Sign it', win: { text: 'You are now the future owner of a parrot that only says "HE HAD IT COMING". She gave you 🪙20 for its seed.', money: 20, mood: 'loved', rel: { f: 8 }, say: "He's ninety. He'll outlive us all. He outlived Gerald.", then: 'leave' } },
      { icon: '🔍', label: 'Read the small print', skill: 'logic', odds: 0.5, win: { text: 'Small print: you also get husband number five. He\'s in a shed. He\'s fine. She took that page out and laughed.', mood: 'smug', skill: { logic: 0.1 }, rel: { f: 5 }, say: "Clever. I like clever. Gerald wasn't.", then: 'leave' },
        lose: { text: 'You couldn\'t read it. It\'s in French. She says it\'s fine. You\'ve agreed to something in Monaco.', mood: 'guilty', rel: { f: 3 }, say: 'Pack light, darling. Bring a shovel.', then: 'leave' } },
    ], ignore: { text: 'A letter from Linda\'s lawyer: you\'ve been written OUT of her will. You were never in it. "Still," she wrote.', then: 'leave' } },

  { id: 'magnusgig', who: ['magnus'], icon: '🎧', title: 'DJ Magnus needs a venue', at: 'door', when: (c) => c.night || c.hour >= 18,
    knock: 'DJ Magnus is at the door with a speaker the size of a wardrobe.',
    text: '"Your front room has the right... acoustics. And by that I mean it has a plug. One night. Intimate. Very underground."', choices: [
      { icon: '🎉', label: 'Let him play', odds: 0.5, win: { text: 'He played one song for forty minutes. It was a fridge humming. People came. People wept. You were a venue.', needs: { fun: 40, energy: -15 }, mood: 'hyped', rel: { f: 10 }, say: "That was... adequate. Rare praise.", then: 'party', gossip: 'had DJ Magnus play their front room' },
        lose: { text: 'Nobody came except Dave, who fell asleep in the speaker. Magnus called it "a statement".', needs: { fun: 15 }, rel: { f: 4 }, say: 'Small crowd. Perfect crowd. One man in a box.', then: 'leave' } },
      { icon: '🎵', label: 'Give him notes on his music', skill: 'creativity', odds: 0.4, win: { text: '"Fewer fridges." He was silent for a long time. Then he said you were a genius and left to rethink everything.', mood: 'proud', skill: { creativity: 0.15 }, rel: { f: 12 }, say: 'I have so much to unlearn.', then: 'leave' },
        lose: { text: 'He listened to your notes and played them back to you as a song. It was humiliating. It had a beat.', mood: 'insulted', rel: { f: -3 }, say: 'Thank you. I\'ll be performing that. Without you.', then: 'storm' } },
      { icon: '🚪', label: '"Not tonight, Magnus"', win: { text: 'He played his set on your step anyway, to nobody. It went on till two.', needs: { energy: -10 }, rel: { f: -2 }, say: 'Your loss. Literally. It was about loss.', then: 'storm' } },
    ], ignore: { text: 'Magnus recorded your closed door for twenty minutes. It\'s on his new EP, "Unanswered".', then: 'leave' } },

  { id: 'magnusart', who: ['magnus'], icon: '🖼️', title: 'DJ Magnus wants to film your wall', at: 'door', when: (c) => day(c),
    knock: "DJ Magnus is at the door with a camera and his sunglasses on. It's cloudy.",
    text: '"I\'m doing a music video. About walls. Yours is the most ordinary wall I\'ve ever seen. It\'s perfect. Nobody will get it."', choices: [
      { icon: '🎬', label: 'Be in the video', skill: 'creativity', odds: 0.5, win: { text: 'You leaned on the wall for three hours. He said it was "devastating". It got eleven views. Ten of them were Magnus.', mood: 'proud', skill: { creativity: 0.1 }, rel: { f: 8 }, say: "You were born to lean.", then: 'leave', gossip: 'was in a DJ Magnus music video, leaning' },
        lose: { text: 'You smiled. He said smiling "ruins it" and cut you out. You\'re still in the credits as "Wall".', mood: 'insulted', rel: { f: 3 }, say: 'The wall was better. No offence. Some offence.', then: 'leave' } },
      { icon: '🪙', label: 'Charge him a fee', skill: 'charisma', odds: 0.5, win: { text: 'He paid 🪙35 in cash and a signed vinyl of a fridge.', money: 35, mood: 'smug', rel: { f: 2 }, say: 'Art costs. Fine. I respect a wall with a manager.', then: 'leave' },
        lose: { text: 'He said real art can\'t be bought, and filmed your neighbour\'s wall instead. It was a worse wall. He knew it.', rel: { f: -3 }, say: "Their wall's more honest anyway.", then: 'storm' } },
    ], ignore: { text: 'Magnus filmed your wall anyway, through the hedge. It\'s called "Shut".', then: 'leave' } },

  { id: 'sheiladave', who: ['sheila'], icon: '🍺', title: "Big Sheila's looking for Dave", at: 'door', when: (c) => c.night || c.hour >= 17,
    knock: "Big Sheila from the pub is at the door. She's got a rolled-up tab in her fist.",
    text: '"Is Dave here? Don\'t lie to me. He owes me for eleven pints, a pickled egg and a window. I\'ve tried his house. I\'ve tried his hedge. I\'m trying yours."', choices: [
      { icon: '👉', label: 'Point her to the hedge', win: { text: 'She found Dave. You heard everything. You heard Dave apologise to the window.', needs: { fun: 20 }, rel: { f: 6 }, say: "Ta, love. First one's on the house. Second one's on Dave.", then: 'leave', gossip: 'grassed Drunk Dave up to Big Sheila' } },
      { icon: '🪙', label: 'Pay Dave\'s tab', cost: 30, win: { text: 'She looked at you very strangely and took the money. Dave will never know. Dave will know.', mood: 'proud', rel: { f: 10 }, say: "You're either a saint or an idiot. Pint's on me.", then: 'leave' } },
      { icon: '🤐', label: '"Never heard of him"', skill: 'charisma', odds: 0.5, win: { text: 'She believed you. She doesn\'t believe anyone. You\'ve got a gift.', mood: 'smug', rel: { f: 3 }, say: "Hm. If he turns up, send him round. In a bag.", then: 'leave' },
        lose: { text: 'She sniffed the air. "He\'s been here. I can smell the egg." You\'re barred now too. Briefly.', mood: 'insulted', rel: { f: -5 }, say: "Two weeks. And you're not getting the good crisps.", then: 'storm' } },
    ], ignore: { text: 'Big Sheila taped Dave\'s tab to your door, "for your information".', then: 'leave' } },

  { id: 'sheilarest', who: ['sheila'], icon: '🧦', title: 'Big Sheila has a night off', at: 'door', when: (c) => day(c) && c.hour >= 11,
    knock: 'Big Sheila is at the door in slippers. You have never seen her outside the pub. It feels wrong.',
    text: '"My first day off in nine years. I don\'t know what people DO. Do you lot just... sit? Show me how you sit."', choices: [
      { icon: '🛋️', label: 'Show her the sofa', win: { text: 'She sat. She lay down. She was asleep in a minute and snored like a brewery.', needs: { social: 15 }, rel: { f: 8 }, say: "Oh, this is nice. Is this what you all do? Every day?", then: 'nap', ms: 90000 } },
      { icon: '🍺', label: 'Pour her a pint', odds: 0.5, win: { text: 'She said it was the worst pint she\'s ever had, and the best, because she didn\'t pour it.', needs: { social: 25 }, mood: 'proud', rel: { f: 10 }, say: "Too much head. I love you. Don't tell anyone.", then: 'in', ms: 70000 },
        lose: { text: 'She took over, pulled it properly, and charged you 🪙6 out of habit.', money: -6, rel: { f: 4 }, say: "Sorry, love. Can't switch it off.", then: 'leave' } },
      { icon: '🍻', label: '"Shouldn\'t you be at the pub?"', win: { text: 'She went pale and went straight back to work. Dave was behind the bar. Pouring for himself.', rel: { f: -3 }, say: "You're right. You're right. He'll be in the till.", then: 'storm' } },
    ], ignore: { text: 'Sheila stood on your step for ten minutes, then went back to the pub. She says she enjoyed it.', then: 'leave' } },
];

/** What the street says about the gossip, depending on your side of the story (neighbours say it in passing). */
export const STORY_LINES = {
  deny: ['I heard you {gossip}. I also heard you didn\'t. I know which one I like.', 'You never {gossip}? Course you didn\'t. Wink.'],
  busted: ['Is it true you {gossip}? It is, isn\'t it. It\'s all over the street.', "Hello, it's the one who {gossip}!", "Tash put you on the internet. The one where you {gossip}."],
  legend: ["Did you REALLY {gossip}? With a GOAT?", 'LEGEND. The one who {gossip}! Can I touch you?', "My nan heard you {gossip}. She wants to meet you."],
  gary: ["Can you believe GARY {gossip}? Gary!", "I always knew Gary was the type to... you know.", "Don't tell Gary I told you, but Gary {gossip}."],
};

/** A visit for right now, or null. recent: ids of the last few (don't repeat them). */
export function pickVisit(c, recent = [], rnd = Math.random) {
  const ok = VISITS.filter(v => !recent.includes(v.id) && (!v.when || v.when(c)));
  // the ones about you in particular (they remember, or it's the season for it) come round first
  const special = ok.filter(v => ['karen2', 'kyle', 'dave2', 'gossip', 'trick', 'carols', 'bbq', 'spring', 'cake', 'jacket', 'cop', 'bottle'].includes(v.id));
  const from = special.length && rnd() < 0.5 ? special : ok;
  return from.length ? from[Math.floor(rnd() * from.length)] : null;
}
/** A choice's odds, the same way as events.js (5% a skill level). */
export { oddsOf } from './events.js';

/** Going round to theirs (☰ the mailbox → "Go round to a neighbour's"). Once a game day each. */
export const CALLS = {
  hi: { icon: '👋', label: 'Just say hi', when: () => true,
    good: { text: '{name} was pleased to see you. You talked about bins for twenty minutes. Lovely.', needs: { social: 20 }, rel: { f: 4 } },
    bad: { text: '{name} opened the door, saw it was you, and closed it again. Slowly.', needs: { social: -5 }, mood: 'insulted', rel: { f: 1 } } },
  sugar: { icon: '🥣', label: 'Borrow a cup of sugar', when: () => true,
    good: { text: '{name} gave you sugar, a teabag, and a long story about their hip. You ate the sugar on the way back.', needs: { hunger: 15, fun: 5 }, rel: { f: 3 } },
    bad: { text: '{name} gave you salt "by accident". You found out the hard way.', needs: { hunger: 5 }, mood: 'insulted', rel: { f: -1 } } },
  found: { icon: '🧤', label: 'Return something you "found"', when: () => true, odds: 0.6,
    good: { text: '{name} has been looking for that for weeks! They gave you 🪙15. You did take it off their washing line, but still.', money: 15, rel: { f: 6 } },
    bad: { text: '"That\'s MINE. You took that off my washing line. I SAW you." {name} is keeping an eye on you now.', mood: 'guilty', rel: { f: -6 } } },
  bag: { icon: '🔥', label: 'Leave a flaming bag on the step', when: (c) => c.hour >= 20 || c.hour < 5, odds: 0.7,
    good: { text: 'You knocked and ran. {name} stamped it out in their slippers. You heard every word.', needs: { fun: 40 }, mood: 'hyped', rel: { f: -12 }, heat: 5, gossip: "left a flaming bag of poo on {name}'s step" },
    bad: { text: "{name} opened the door before you could run. You've never been looked at like that.", needs: { fun: 10 }, mood: 'guilty', rel: { f: -15 }, gossip: "left a flaming bag of poo on {name}'s step" } },
};

/** The bits of your history the visits need: { gossip, story, boarder, calls, n }. */
export function sanitizeVis(v) {
  const o = v && typeof v === 'object' ? v : {}, s = (x) => String(x || '').slice(0, 90), n = (x) => Math.max(0, Math.round(+x) || 0);
  const ID = /^[a-z]{2,12}$/;
  return {
    gossip: o.gossip?.t ? { t: s(o.gossip.t), day: n(o.gossip.day) } : null, // something the street's talking about, not yet asked about
    story: o.story?.t && Object.hasOwn(STORY_LINES, o.story.k) ? { t: s(o.story.t), k: o.story.k, day: n(o.story.day) } : null, // and the version they settled on
    boarder: o.boarder && ID.test(o.boarder.id) ? { id: o.boarder.id, rent: Math.min(60, n(o.boarder.rent)), until: n(o.boarder.until), day: n(o.boarder.day) } : null, // someone staying in the spare room
    calls: Object.fromEntries(Object.entries(o.calls && typeof o.calls === 'object' ? o.calls : {}).filter(([k]) => ID.test(k)).slice(0, 30).map(([k, d]) => [k, n(d)])), // the day you last went round to each
    n: n(o.n), // doors answered
  };
}
