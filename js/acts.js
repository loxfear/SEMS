// The life events (events.js), acted out on the lot: whoever's in it walks up, the raccoon really is in the kitchen,
// the van really is across the path. `start(s)` when the event comes up, `then(s, i, won)` once you've picked choice i.
// `s` is the stage (see makeStage in main.js); everything on it is tidied away when the scene's over.
//   s.npc(id, where, line, { van, then })   someone walks up (from the street, or out of their van)
//   s.say(who, text)    who: 'me', someone's id, or a critter          s.leave(id, line)   they say it and go
//   s.critter(kind, where, line)   an animal (raccoon, fox, cat, ferret, seagull, pigeon)
//   s.van(kind, paint, o, where)   a car or van pulls up                 s.prop(type, where)   something on the ground
//   s.noise(lines, where)   a sound from somewhere (in the walls, down the street), every few seconds
//   s.me(anim, secs, line)   you do something    s.walk(where, then)   you go somewhere    s.phone(line)   you look at your phone
//   s.later(ms, fn)   then this                  s.focus(where)   where the camera goes when you open the event
// where: 'door', 'step', 'gate', 'kerb', 'lawn', 'kitchen', 'inside', 'wall', 'ceiling', 'far', or a point.

/** People who only turn up for these. */
export const EXTRAS = [
  { id: 'critic', traits: ['artist', 'genius'], name: 'A man in a scarf', look: { skin: 0, hair: 0, shirt: 4, pants: 2, style: 5, glasses: 2, face: 1 } },
  { id: 'crew', traits: ['party', 'chancer'], name: 'The camera man', look: { skin: 2, hair: 1, shirt: 3, pants: 1, style: 5, hat: 2, face: 3, build: 1 } },
  { id: 'presenter', traits: ['charmer', 'shameless'], name: 'The presenter', look: { skin: 1, hair: 3, shirt: 2, pants: 2, style: 1, form: 1, glasses: 1 } },
  { id: 'plumber', traits: ['bodger', 'glutton'], name: 'The plumber', look: { skin: 1, hair: 5, shirt: 7, pants: 1, style: 5, hat: 1, face: 2, build: 2 } },
  { id: 'ex', traits: ['romantic', 'shameless'], name: 'Your ex', look: { skin: 2, hair: 0, shirt: 4, pants: 2, style: 0, glasses: 1 } },
  { id: 'catlady', traits: ['worrier', 'romantic'], name: 'The cat\'s owner', look: { skin: 3, hair: 5, shirt: 6, pants: 0, style: 2, form: 1, glasses: 2 } },
  { id: 'inspector', traits: ['neat', 'menace'], name: 'A man with a clipboard', look: { skin: 0, hair: 5, shirt: 1, pants: 3, style: 5, glasses: 2 } },
  { id: 'vendor', traits: ['glutton', 'chancer'], name: 'The burrito man', look: { skin: 3, hair: 0, shirt: 1, pants: 0, style: 5, face: 2, build: 2 } },
];

const one = (a) => a[Math.floor(Math.random() * a.length)];

export const ACTS = {
  parcel: {
    start: (s) => { s.focus('door'); s.npc('postie', 'door', 'Parcel for Gary. Well. For you now.', { van: { kind: 'van', paint: '#c0392b', o: { sign: '#f2c230' } }, then: () => { s.prop('parcel', 'step', { shake: true }); s.later(2500, () => s.leave('postie', "Don't shake it.")); } }); },
    then: (s, i, won) => {
      s.walk('step', () => {
        s.take('parcel');
        if (i === 0) { s.npc('gary', 'gate', null, { then: () => { s.say('gary', 'That is NOT MINE. ...How much do you want?'); s.later(3000, () => s.leave('gary', '*goes purple*')); } }); }
        else s.me('use', 2.5, won ? '🪥🪥🪥🪥🪥🪥' : '...oh. OH.');
      });
    },
  },
  mlm: {
    start: (s) => { s.focus('me'); s.phone('📱 "Heyyy hun!! 💅💅"'); },
    then: (s, i, won) => {
      if (i === 1) { s.phone('*block* 😌'); return; }
      s.van('van', '#e58fb8', { sign: '#ffffff' }, 'gate', () => { s.prop('boxes', 'step'); s.later(1500, () => s.say('me', won ? 'Leggings for EVERYONE.' : 'I can see through them.')); });
    },
  },
  raccoon: {
    start: (s) => { s.focus('kitchen'); s.critter('raccoon', 'kitchen', '🧦 *hiss*'); },
    then: (s, i, won) => s.walk(s.near('raccoon'), () => {
      if (i === 0) { s.me('slap', 1.5, 'COME HERE.'); s.later(1600, () => won ? s.runOff('raccoon', '*squeak*') : (s.say('raccoon', '*SOCK ATTACK*'), s.me('cry', 3, 'it had my sock'))); }
      else if (i === 1) { s.say('raccoon', '🥪 *nom*'); s.later(2500, () => s.runOff('raccoon', '✨ *leaves you a shiny thing*')); }
      else { s.me('wave', 1.5, 'Fine. Have the kitchen.'); s.say('raccoon', '*opens the fridge*'); }
    }),
  },
  ex: {
    start: (s) => { s.focus('me'); s.phone('📱 "u up?"'); },
    then: (s, i, won) => {
      if (i === 1) { s.phone('*delete* 💪'); return; }
      if (!won) { s.phone('📱 "sorry wrong person lol"'); s.later(2500, () => s.me('cry', 3)); return; }
      s.npc('ex', 'door', 'Hey. ...Hey.', { then: () => { s.walk('door', () => { s.say('me', 'This is a terrible idea.'); s.later(3000, () => s.leave('ex', '*leaves at 6am, with your hoodie*')); }); } });
      return 14000;
    },
  },
  scratch: {
    start: (s) => { s.focus('me'); s.say('me', '🎟️ One left, he said...'); },
    then: (s, i, won) => {
      if (i === 1) { s.me('wave', 1.5, 'Nope.'); return; }
      s.walk('far', () => s.later(800, () => s.walk('gate', () => s.me(won ? 'dance' : 'cry', 4, won ? '🍒🍒🍒!!!' : '🍒🍒😂')))); return 20000;
    },
  },
  pipe: {
    start: (s) => { s.focus('wall'); s.noise(['MOOOOOOOO', '*groooan*', 'MRRRRAAAAAAH'], 'wall'); },
    then: (s, i, won) => {
      if (i === 1) { s.quiet(); s.npc('plumber', 'wall', null, { van: { kind: 'van', paint: '#3d6b8a', o: { sign: '#f2c230', ladder: true } }, then: () => { s.say('plumber', '*BONK*'); s.later(2200, () => s.leave('plumber', "That'll be ninety.")); } }); return 30000; }
      if (i === 2) { s.me('dance', 6, '🎧 can\'t hear it can\'t hear it'); return; }
      s.walk('wall', () => { s.me('use', 3, '🔧 tape... and a prayer'); s.later(3200, () => { s.quiet(); s.say('me', won ? 'Fixed. I am a god.' : '...why is it brown?'); }); });
    },
  },
  crypto: {
    start: (s) => { s.focus('me'); s.phone('📱 "BUTTCOIN 🚀🚀🚀 trust me"'); },
    then: (s, i, won) => {
      if (i === 1) { s.phone('*types for 20 minutes*'); s.later(3000, () => s.me('flex', 2.5, 'Blocked. Correctly.')); return; }
      s.phone(won ? '📈📈📈 SELL SELL SELL' : '📉📉📉'); s.later(3500, () => s.me(won ? 'dance' : 'cry', 4));
    },
  },
  ghost: {
    start: (s) => { s.focus('wall'); s.noise(['psst...', "what's the wifi...", '*whispers*', "...password?"], 'wall', 3500); },
    then: (s, i, won) => {
      if (i === 0) { s.walk('wall', () => { s.say('me', 'It\'s "Password123".'); s.later(1500, () => { s.quiet(); s.noise(['thank youuu...'], 'wall', 99999); }); }); return; }
      s.walk('wall', () => { s.me('wave', 2, 'AAAAAAAAAAAH'); s.later(2000, () => { s.quiet(); if (!won) s.noise([`${s.name().toUpperCase()}...`], 'wall', 99999); }); });
    },
  },
  camera: {
    start: (s) => {
      s.focus('gate');
      const van = { kind: 'van', paint: '#4a4d52', o: { sign: '#d8392f', dish: true } };
      s.npc('presenter', 'door', 'Houses That Should Be Illegal! Can we come in?', { van });
      s.later(1200, () => s.npc('crew', 'lawn', '*filming your bins*'));
    },
    then: (s, i, won) => {
      if (i === 0) { for (const id of ['presenter', 'crew']) s.goIn(id, 'inside', id === 'crew' ? '*filming the mould*' : 'And THIS is the living room. Somehow.'); s.later(14000, () => { s.leave('presenter', 'Lovely. Horrific.'); s.leave('crew', '*leaves cables*'); }); return 22000; }
      s.walk('door', () => { s.me('dance', 5, 'Get my good side!'); s.later(5000, () => s.say('presenter', won ? "You're a STAR." : "...we'll use that.")); });
      return 16000;
    },
  },
  fridge: {
    start: (s) => { s.focus('kitchen'); s.noise(['*squelch*', "I have opinions.", '*bubbling*'], 'kitchen', 4500); },
    then: (s, i, won) => s.walk('kitchen', () => {
      if (i === 0) { s.me('use', 2.5, '🍴 *tastes it*'); s.later(2600, () => { s.quiet(); s.say('me', won ? '...artisanal.' : '🌈🌈🌈'); }); }
      else { s.me('use', 2, '🗑️ Bye.'); s.later(2000, () => { s.quiet(); s.noise(['*sad little noise*'], 'kitchen', 99999); }); }
    }),
  },
  gym: {
    start: (s) => { s.focus('gate'); s.npc('jen', 'gate', '🪙50 says you can\'t make it to the end of the street.'); },
    then: (s, i, won) => {
      if (i === 1) { s.say('me', "I've got a knee."); s.later(1500, () => s.leave('jen', 'Pathetic! 🏃‍♀️')); return; }
      s.run('jen', 'far'); s.walk('far', () => s.me(won ? 'flex' : 'cry', 4, won ? 'WINNER!' : '🤮'), true);
      s.later(9000, () => s.leave('jen', won ? 'I TRIPPED on a RACCOON!' : 'See you next year!'));
      return 18000;
    },
  },
  boss: {
    start: (s) => { s.focus('me'); s.phone('📧 Sent to: ALL STAFF. "lol"'); s.later(2500, () => s.me('cry', 3)); },
    then: (s, i, won) => { s.phone(i === 0 ? '🍩🍩🍩 "sorry everyone"' : won ? '📧 "Re: your bonus 😉"' : '📧 "HR would like a word"'); },
  },
  art: {
    start: (s) => { s.focus('lawn'); s.npc('critic', 'lawn', 'Who made this... installation?'); },
    then: (s, i, won) => s.walk(s.near('critic'), () => {
      s.say('me', i === 0 ? "It's about capitalism." : 'Those are my bins.');
      s.later(2500, () => s.leave('critic', i === 1 ? 'So honest. 🪙' : won ? "SOLD. I'm taking the bins." : 'Derivative. Of other bins.'));
    }),
  },
  massage: {
    start: (s) => { s.focus('door'); s.npc('pickles', 'door', 'Free massage? I was in the navy.'); },
    then: (s, i, won) => {
      if (i === 1) { s.later(1500, () => s.say('pickles', '*oils up*')); s.later(7000, () => s.leave('pickles', "I'll be here.")); return 14000; }
      s.walk(s.near('pickles'), () => { s.me('sleep', 5, won ? '😌' : '*CRACK*'); s.say('pickles', won ? 'Hands like warm bread, they say.' : 'Oop.'); s.later(5500, () => s.leave('pickles', 'Same time next week.')); });
      return 16000;
    },
  },
  wallet: {
    start: (s) => { s.focus('lawn'); s.prop('wallet', 'lawn'); },
    then: (s, i, won) => s.walk(s.at('wallet'), () => {
      s.take('wallet'); s.me('use', 1.5);
      if (i === 0) s.npc('karen', 'gate', null, { then: () => { s.say('karen', '*counts it in front of you*'); s.later(3000, () => s.leave('karen', '...thank you. I suppose.')); } });
      else if (!won) s.npc('karen', 'gate', null, { then: () => { s.say('karen', 'I HAVE A DRONE.'); s.later(3000, () => s.leave('karen', "That's 🪙90.")); } });
      else s.me('dance', 3, '🪙🪙🪙');
    }),
  },
  burrito: {
    start: (s) => { s.focus('kerb'); s.van('van', '#f2c230', { sign: '#d8392f', stripe: '#d8392f', hatch: true }, 'kerb', () => s.npc('vendor', 'kerb', 'EVERYTHING MUST GO. 🌯', { from: 'van' })); },
    then: (s, i, won) => s.walk('kerb', () => {
      s.say('vendor', i === 0 ? 'One meat. Of some kind.' : 'NINE? Respect.'); s.me('use', 3, '🌯');
      s.later(3500, () => s.say('me', i === 0 ? 'Suspiciously good.' : won ? 'WALL OF MEN!' : '🤮'));
    }),
  },
  foxes: {
    start: (s) => { s.critter('fox', 'lawn', 'AAAAAEEEEE'); s.critter('fox', 'fox', 'EEEEYAAAA'); s.focus('fox'); },
    then: (s, i, won) => {
      if (i === 0) { s.walk('door', () => { s.say('me', 'OI! SHUT UP!'); s.later(1500, () => s.say('fox', '*stares*')); }); return; }
      if (i === 1) { s.walk('door', () => { s.phone(won ? '🎥 nature channel material' : '*drops phone*'); s.later(3000, () => { s.quiet(); s.runOff('fox'); s.later(500, () => s.runOff('fox')); }); }); return; }
      s.me('sleep', 6, '🛏️');
    },
  },
  kebab: {
    start: (s) => { s.focus('me'); s.noise([`🥙 ...${s.name()}...`, '🥙 come to me...'], 'far', 4000); },
    then: (s, i, won) => {
      s.quiet();
      if (i === 0) { s.walk('far', () => s.later(900, () => s.walk('gate', () => s.me(won ? 'dance' : 'cry', 3, won ? '🥙🌶️ perfect' : '🤢')))); return 22000; }
      if (i === 1) { s.walk('kitchen', () => { s.me('use', 3, '🍞 + crisps'); if (!won) s.later(3000, () => s.noise(['BEEP BEEP BEEP'], 'kitchen', 2000)); }); return 12000; }
      s.me('flex', 2.5, 'Discipline.');
    },
  },
  terry: {
    start: (s) => { s.focus('me'); s.phone('📞 "Is that Big Terry?"'); },
    then: (s, i, won) => {
      if (i === 2) { s.phone('*block*'); s.later(2500, () => s.phone('📞 "rude"')); return; }
      if (i === 0) { s.phone('📞 "...yeah. Big Terry. The usual."'); if (won) s.later(3000, () => s.prop('sock', 'step')); else s.later(3000, () => s.npc('terry', 'gate', "You're not Big Terry.")); return 15000; }
      s.phone('📞 "Big Terry\'s dead."'); if (!won) s.later(3000, () => s.npc('terry', 'gate', 'Am I?')); return 15000;
    },
  },
  wifiname: {
    start: (s) => { s.focus('me'); s.phone('📶 WE CAN HEAR YOU HAVING SEX'); },
    then: (s, i, won) => {
      if (i !== 1) { s.phone(i === 0 ? '⌨️ STOP LISTENING THEN' : '🤫'); return; }
      const who = won ? 'gary' : 'karen';
      s.walk('gate', () => s.npc(who, 'gate', null, { then: () => { s.say(who, won ? "It was me. Sorry. Quiche? 🥧" : 'I have NOTES. Timings, mostly.'); s.later(3500, () => s.leave(who)); } }));
      return 16000;
    },
  },
  seagull: {
    start: (s) => { s.focus('step'); s.critter('seagull', 'step', '🥪 *makes eye contact*'); },
    then: (s, i, won) => {
      if (i === 0) { s.walk(s.near('seagull'), () => { s.me('slap', 1.2, '👟 OI!'); s.later(1200, () => won ? s.flyOff('seagull', 'SKRAAA') : s.say('seagull', '*stands on your shoe*')); }); return; }
      if (i === 1) { s.critter('seagull', 'lawn', 'SKRAA'); s.critter('seagull', 'lawn', 'SKRAA'); s.later(5000, () => { s.prop('poop', 'step'); s.flyOff('seagull'); }); return 14000; }
      s.later(2000, () => s.flyOff('seagull', '*belch*'));
    },
  },
  chirp: {
    start: (s) => { s.focus('ceiling'); s.noise(['*chirp*'], 'ceiling', 5000); },
    then: (s, i, won) => {
      if (i === 2) { s.me('cry', 4, '*chirp*'); return; }
      s.walk('ceiling', () => { s.me(i === 1 ? 'slap' : 'use', 2.5, i === 1 ? '🧹 DIE' : '🪜'); s.later(2600, () => { if (i === 1 || won) s.quiet(); s.say('me', i === 1 ? '...silence.' : won ? 'I am POWERFUL.' : '*falls in the laundry*'); }); });
    },
  },
  doorcam: {
    start: (s) => { s.focus('me'); s.phone('📹 *you, dancing, in the group chat*'); },
    then: (s, i, won) => {
      if (i === 0) { s.walk('lawn', () => s.me('dance', 8, won ? 'Extended cut.' : '*wrong music*')); return 14000; }
      s.phone(i === 1 ? (won ? '"That was my twin."' : 'Mum: "you haven\'t got a twin"') : '*left the group*');
    },
  },
  lawnlicence: {
    start: (s) => { s.focus('door'); s.npc('postie', 'door', 'Brown envelope. Never good.', { then: () => { s.prop('letter', 'step'); s.later(1500, () => s.leave('postie')); } }); },
    then: (s, i, won) => s.walk('step', () => {
      s.take('letter');
      if (i === 2 && !won) s.later(2000, () => s.npc('inspector', 'lawn', '*photographs your grass*', { then: () => s.later(3500, () => s.leave('inspector', 'Unlicensed. 🪙60.')) }));
      else s.me('use', 2, i === 0 ? '🪙 *pays*' : i === 1 ? '✍️ *furious writing*' : '🗑️');
    }),
  },
  pigeon: {
    start: (s) => { s.focus('step'); s.prop('nest', 'step'); s.critter('pigeon', 'step', 'HSSSSS'); },
    then: (s, i, won) => s.walk(s.near('pigeon'), () => {
      if (i === 0) { s.say('me', "You're Clive."); s.later(1500, () => s.say('pigeon', 'HSSSSS')); return; }
      s.take('nest'); s.say('me', "You're Karen's now.");
      s.later(1500, () => won ? s.flyOff('pigeon', '*off to Karen\'s*') : s.say('pigeon', '*follows you back in*'));
    }),
  },
  titanic: {
    start: (s) => { s.focus('me'); s.noise(['♪ near... far... ♪', '♪ wherever you aaaare ♪', '♪ MY HEART WILL GO ONNN ♪'], 'far', 3500); },
    then: (s, i, won) => {
      if (i === 0) { s.walk('door', () => s.me('dance', 6, won ? '♪ AND ONNNNN ♪' : '♪ AAAAAH- *cough*')); s.later(6000, () => s.quiet()); return 14000; }
      if (i === 1) { s.quiet(); s.say('me', '😌'); return; }
      s.phone('📞 the council'); s.later(4000, () => s.noise(['♪ near... far... ♪ (5th time)'], 'far', 4000));
    },
  },
  cat: {
    start: (s) => { s.focus('kitchen'); s.critter('cat', 'kitchen', '*stares*'); },
    then: (s, i, won) => s.walk(s.near('cat'), () => {
      if (i === 0) { s.say('cat', '🐟 *nom*'); s.later(3000, () => s.runOff('cat', '*moves in*', true)); return; } // (and it's yours: the real one turns up by its cat tree)
      if (i === 2) { s.me('wave', 1.5, 'Shoo!'); s.later(1500, () => s.runOff('cat', '😒', true)); return; }
      s.phone('📸 "Whose cat?"');
      if (won) s.later(3000, () => s.npc('catlady', 'gate', 'MITTENS!! 😭', { then: () => s.later(2500, () => { s.runOff('cat'); s.leave('catlady', 'Thank you thank you'); }) }));
      else s.later(3000, () => { for (const id of ['gary', 'karen', 'joan']) s.npc(id, 'lawn', one(["It's MINE.", "That's MY cat!", 'Mine!'])); s.later(9000, () => { s.runOff('cat'); for (const id of ['gary', 'karen', 'joan']) s.leave(id); }); });
    }),
  },
  parked: {
    start: (s) => { s.focus('car'); s.van(one(['small', 'estate']), one(['#b8433a', '#3d6b8a', '#7a8a4a', '#d9a441']), {}, 'lawn'); },
    then: (s, i, won) => s.walk(s.near('car'), () => {
      if (i === 0) { s.me('use', 2, '📝'); s.later(2500, () => s.prop('note', s.near('car'))); }
      else if (i === 1) s.say('me', won ? '🪙5 an hour! Form a queue!' : 'Oi! OI!');
      else { s.me('use', 2.5, '🎈 *psssssss*'); s.later(2600, () => s.sink('car')); if (!won) s.later(3500, () => s.npc('cop', 'lawn', "That's a police car, that.")); return 20000; }
    }),
  },
  bonk: {
    start: (s) => { s.focus('ceiling'); s.noise(['bonk', 'bonk.', '*bonk*'], 'ceiling', 3000); },
    then: (s, i, won) => {
      if (i === 2) { s.me('sleep', 6, '💤'); return; }
      s.walk('ceiling', () => {
        if (i === 1) { s.me('slap', 1.5, 'BONK!'); s.later(1500, () => { s.quiet(); s.noise(['BONK.'], 'ceiling', 99999); }); return; }
        s.me('use', 2.5, '🔦'); s.later(2600, () => { if (won) s.quiet(); s.say('me', won ? '...a pigeon with a walnut.' : 'Nothing. Nothing at all.'); });
      });
    },
  },
  nan: {
    start: (s) => { s.focus('door'); s.npc('postie', 'door', 'Card for you! Feels like money. 😉', { then: () => { s.prop('card', 'step'); s.later(1500, () => s.leave('postie')); } }); },
    then: (s, i) => s.walk('step', () => { s.take('card'); if (i === 1) s.phone('📞 "...and then my HIP..."'); else s.me('dance', 3, '💌 🪙20'); }),
  },
  tedvan: {
    start: (s) => { s.focus('gate'); s.van('van', '#e8e2d4', { sign: '#3d6b8a', ladder: true }, 'path'); s.noise(['♪ Su-Su-Sudio ♪', '♪ IN THE AIR TONIGHT ♪', '*drum fill*'], 'car', 3500); },
    then: (s, i, won) => s.walk(s.near('car'), () => {
      if (i === 0) { s.me('dance', 5, '🥁 *drum fill on the bonnet*'); return; }
      s.me('use', 3, '🔧 *rummage*'); if (!won) s.later(2500, () => s.npc('ted', 'gate', "Lovely sink, that. Forty quid.", { then: () => s.later(3000, () => s.leave('ted')) }));
      else s.later(3000, () => s.say('me', 'MY hedge trimmer!'));
    }),
  },
  thursday: {
    start: (s) => { s.focus('door'); s.npc('mags', 'door', 'BEWARE... the Thursday.', { then: () => { s.prop('letter', 'step'); s.later(2000, () => s.leave('mags', '🔮')); } }); },
    then: (s, i, won) => {
      if (i === 0) { s.me('sleep', 6, '🛏️ not today, Thursday'); return; }
      s.walk('far', () => s.later(600, () => s.walk('gate', () => s.say('me', won ? '🪙 found in a puddle!' : '💩 twice.')))); return 20000;
    },
  },
  ferret: {
    start: (s) => { s.focus('kitchen'); s.critter('ferret', 'kitchen', '🔑 *jingle jingle*'); },
    then: (s, i, won) => {
      if (i === 2) { s.phone('📞 Wendy'); s.later(2500, () => s.npc('wendy', 'door', "Mummy's little CRIMINAL!", { then: () => s.later(2500, () => { s.runOff('ferret'); s.leave('wendy'); }) })); return 22000; }
      s.walk(s.near('ferret'), () => {
        if (i === 1) { s.say('ferret', '🌭 *deal*'); s.later(2000, () => s.runOff('ferret', '*businessman*')); return; }
        s.me('run', 2, 'GIVE THEM BACK'); s.scurry('ferret'); s.later(2500, () => won ? s.runOff('ferret', '*respects you*') : s.say('ferret', '*under the fridge*'));
      });
    },
  },
  knitting: {
    start: (s) => { s.focus('me'); s.phone('🧶 46 new messages. All scarves.'); },
    then: (s, i, won) => { s.phone(i === 0 ? (won ? 'Terry: ❤️❤️❤️❤️❤️❤️❤️❤️❤️' : 'Terry: "a sock with ambition"') : i === 1 ? '👍👍👍👍👍👍' : '🔕'); },
  },
  pipes: {
    start: (s) => { s.focus('wall'); s.noise(['*groooooan*', '*clunk*', '🥶'], 'wall', 4000); },
    then: (s, i, won) => {
      if (i === 1) { s.quiet(); s.npc('plumber', 'wall', null, { van: { kind: 'van', paint: '#3d6b8a', o: { sign: '#f2c230', ladder: true } }, then: () => { s.say('plumber', 'So my ex...'); s.later(3000, () => s.leave('plumber', '🪙120, ta.')); } }); return 30000; }
      s.walk(i === 0 ? 'wall' : 'kitchen', () => { s.me('use', 3, i === 0 ? '💨 *hairdryer*' : '🍲 snow soup'); s.later(3000, () => { s.quiet(); if (i === 0) s.say('me', won ? '*BANG* ...water!' : '🧊 ice rink'); }); });
    },
  },
  snowman: {
    start: (s) => { s.focus('lawn'); s.npc('karen', 'kerb', '*watching*'); },
    then: (s, i, won) => {
      if (i === 0) { s.walk('lawn', () => { s.me('use', 4, '☃️'); s.later(4000, () => { s.prop('snowman', s.near('me')); s.say('karen', won ? '*takes photos, furious*' : "I'm calling the council."); s.later(3000, () => s.leave('karen')); }); }); return 24000; }
      s.walk(s.near('karen'), () => { s.me('slap', 1.2, '❄️'); s.later(1200, () => s.leave('karen', 'AAAAAAH!')); });
    },
  },
  heatwave: {
    start: (s) => { s.focus('me'); s.me('lounge', 4, '🥵'); },
    then: (s, i, won) => {
      if (i === 0) { s.walk('kitchen', () => s.me('use', 4, '🧊 ahhhh')); return; }
      if (i === 1) { s.van('van', '#e8e2d4', { sign: '#3d6b8a' }, 'gate', () => { s.prop('boxes', 'step'); s.say('me', '😍 a fan'); }); return; }
      s.walk('lawn', () => { s.me('dance', 4, '💦'); if (!won) s.npc('karen', 'gate', 'HOSEPIPE BAN. 🪙60.', { then: () => s.later(3000, () => s.leave('karen')) }); }); return 18000;
    },
  },
  gutters: {
    start: (s) => { s.focus('door'); s.noise(['*drip*', '*drip drip*'], 'door', 3000); },
    then: (s, i, won) => {
      if (i === 1) { s.npc('kyle', 'door', 'Four minutes. Easy.', { then: () => s.later(3500, () => { s.quiet(); s.leave('kyle', 'Bye, old person.'); }) }); return 20000; }
      if (i === 2) return;
      s.walk('door', () => { s.me('use', 3, '🪜'); s.later(3000, () => { if (won) s.quiet(); s.say('me', won ? 'A frisbee from 2004!' : '*falls in the bush*'); }); });
    },
  },
  hayfever: {
    start: (s) => { s.focus('me'); s.say('me', 'AAAA...'); s.later(1200, () => s.say('me', 'CHOOO! 🤧')); },
    then: (s, i) => { if (i === 0) s.me('sleep', 5, '💊 so... sleepy'); else for (let k = 0; k < 4; k++) s.later(k * 1500, () => s.say('me', one(['ACHOO!', 'AAACHOO!', '*sniff*', 'HAAA-CHOO']))); },
  },
  powercut: {
    start: (s) => { s.focus('kerb'); s.noise(['⚡ *CRACK*'], 'far', 99999); s.van(one(['small', 'estate']), '#4a4d52', {}, 'kerb', null, { alarm: true }); s.noise(['WEE-OO WEE-OO', '*car alarm, crying*'], 'car', 3000); },
    then: (s, i, won) => {
      if (i === 0) { s.walk('inside', () => s.me('chat', 5, '🕯️ ...and the call was coming from INSIDE the house')); return 12000; }
      s.walk('wall', () => { s.me('use', 3, '🔦'); s.later(3000, () => { if (won) { s.quiet(); s.npc('gary', 'gate', '*cheers*', { then: () => s.later(2500, () => s.leave('gary')) }); } else s.me('cry', 3, '⚡ ow'); }); });
      return 20000;
    },
  },
};
