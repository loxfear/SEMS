// Talking: conversations with the neighbours where you pick what to say, chats they have with each other, and thoughts
// that fit how your life is going. Pure data + helpers (no DOM). One-liners live with whoever says them
// (neighbors.js, party.js, pub.js, traits.js); comments on what you're doing are in social.js.

/**
 * What they open with, then your choices: [what you say, what they say back, friendship, extras].
 * extras: r (romance) · mood (you end up feeling it) · trait (only people with that trait think of saying it)
 */
export const CONVOS = {
  gary: [
    { say: "Notice anything different about the lawn? Go on. Take your time.", re: [
      ["It's shorter?", "FOUR MILLIMETRES. You've got the eye. I knew it.", 8],
      ['Is it... grass?', "It's a ryegrass blend and you've hurt it.", -3],
      ['You need a hobby.', 'This IS the hobby. The hobby has a hobby. I polish the mower.', 1],
      ['I ate some of it once.', "That explains the patch. I respect the honesty. Stay off it.", 5, { trait: 'glutton' }]] },
    { say: "I've bought a leaf blower. My wife says it's me or the leaf blower.", re: [
      ['So how is single life?', 'Windy. Very tidy. I cry a bit.', 6],
      ['Keep the wife, Gary.', "You haven't heard it on turbo.", 2],
      ["There aren't any leaves. It's all lawn.", "That's how GOOD it is.", 5]] },
    { say: "Someone's been putting their rubbish in my bin. I dusted it for prints.", re: [
      ['It was me.', "I know. I've got your yoghurt in an evidence bag.", -4, { mood: 'guilty' }],
      ['It was Karen.', "Oh, it's ON. I've been saving a prawn for this.", 7],
      ['It was the raccoons.', "They've got thumbs, you know. And motive.", 4],
      ['I can fix you a lock for that.', "A bin lock. A BIN LOCK. Come here, you beautiful bastard.", 10, { trait: 'bodger' }]] },
    { say: "Do I look like a man who'd own a hot tub?", re: [
      ['You look like the hot tub.', "Warm, round and always on. I'll take it.", 6],
      ['Who would get in with you?', "Nobody. That's the luxury of it.", 3],
      ['Absolutely. Speedos and all.', "I've already got the Speedos. They came with the mower.", 7, { mood: 'smug' }]] },
  ],
  jen: [
    { say: 'Quick question, can you feel your legs? I stopped around Tuesday.', re: [
      ['Please sit down.', "If I sit down the thoughts catch up. Can't have that.", 5],
      ['Who needs legs?', 'EXACTLY. Legs are a mindset.', 4],
      ["What are you running from?", "...Wow. Okay. That's eighty quid with my therapist.", 2],
      ['Race you to the bus stop.', "FINALLY. I've already won but I love your energy.", 10, { trait: 'gym' }]] },
    { say: "I've gone off solid food. It slows you down on the corners.", re: [
      ['Come in, I have a sandwich.', "What kind? No. Don't tell me. ...What kind?", 7],
      ['What do you eat?', 'Gel. I eat gel. My burps are lime now.', 4],
      ['That sounds insane.', "Insane people don't have this resting heart rate.", -1]] },
    { say: 'My watch says I died at 6:40 this morning.', re: [
      ['How was it?', "Good split time, actually. Personal best.", 7],
      ['Get a new watch.', "It's never been wrong. It knew about the divorce.", 3],
      ['You look all right for it.', "That's the electrolytes. I'm 40% salt.", 5, { r: 1 }]] },
    { say: "I did a marathon for charity. Nobody asked me to. There wasn't one on.", re: [
      ['Which charity?', "I hadn't thought that far. I was going too fast.", 5],
      ["Here's a hug.", 'Is this what stopping feels like? Oh no. Oh, I like it.', 8],
      ['Twenty-six miles of nothing?', "Twenty-seven. I got lost and then I got angry.", 3]] },
  ],
  karen: [
    { say: "I've measured your hedge. We need to talk about your hedge.", re: [
      ['How big is it?', "Illegal. It's ILLEGAL big.", 2],
      ['Were you in my garden at night?', "I was in the COMMUNITY'S garden, from your side.", -2],
      ['I love what you do for this street.', "...Nobody's ever said that. I'll lose the paperwork. Once.", 9],
      ["I'll see your hedge and raise you Gary's bins.", "Photographs? You have PHOTOGRAPHS? Come closer.", 10, { trait: 'gossip' }]] },
    { say: "I've started a petition. I forget what about, but it's got eleven signatures.", re: [
      ['Give me the pen.', "Twelve! They said I couldn't organise a thing after the fire.", 8],
      ['What if it bans petitions?', "Then I'd have to petition it. Don't play with me.", 4],
      ['No.', "I've written down 'no'. And your name. And your smell.", -6]] },
    { say: "Is that music I can hear coming from your house? Or is it somebody being murdered?", re: [
      ['Bit of both.', "Well, keep it under sixty decibels. The murder too.", 3],
      ["You're welcome to come and dance.", "I don't dance. I had ONE lesson. There was an incident.", 7],
      ['It is called ART, Karen.', "So was my ex-husband. Arthur. Also too loud.", 5],
      ["I'll turn it UP.", "You wouldn't. ...Oh, you would. Finally, a worthy one.", 8, { trait: 'menace' }]] },
    { say: "People say I'm difficult. Do YOU think I'm difficult?", re: [
      ['Yes.', "Good. I've worked very hard on it.", 5],
      ['No!', "Liar. I can smell it. It smells like your recycling.", -2],
      ["You're the most fun on this street.", "Don't. I'll cry, and then I'll report myself for it.", 7, { r: 2 }]] },
  ],
  pickles: [
    { say: "You've got the old Henderson place. They never found all of Henderson.", re: [
      ['Which bits are missing?', "The good bits. Mind the loft.", 5],
      ['You are making that up.', "I'm ninety-one. I haven't got time to make things up.", 4],
      ["I've been sleeping on a lump.", "Say hello to him from me. He owes me a ladder.", 7, { mood: 'haunted' }]] },
    { say: "I was a very handsome man, you know. There's a statue. It fell on someone.", re: [
      ["You've still got it.", "I have. It's in a jar.", 7, { r: 1 }],
      ['Who did it fall on?', "The sculptor. Best reviews he ever had.", 5],
      ['I bet you were trouble.', "I'm STILL trouble. I'm just slower at the getaway.", 8]] },
    { say: "Do you want a boiled sweet? It's been in this pocket since the war.", re: [
      ['Which war?', "There was a disagreement at the bowls club.", 5],
      ['Yes please.', "Brave. Don't bite it. It bites back.", 6, { mood: 'queasy' }],
      ['No, thank you.', "Suit yourself. More fluff for me.", 0],
      ["Ooh, I'll have all of them.", "A proper appetite! They'll name a ward after you.", 11, { trait: 'glutton' }]] },
    { say: "Shh. If we don't move, the young people can't see us.", re: [
      ['...', "...Good. GOOD. You're a natural.", 8],
      ['I am the young people.', "With those knees? Pull the other one.", 4],
      ['HELLO EVERYONE!', "You've doomed us. They'll want to do a survey.", -4],
      ["I haven't spoken to anyone since Sunday.", "I was out Sunday. I saw you through the window. Beautiful work.", 10, { trait: 'loner' }]] },
  ],
  dave: [
    { say: "Quick! What year is it? Don't look at me, look natural.", re: [
      ['1994.', "Oh, thank God. I thought I'd missed my wedding.", 6],
      ['Go to bed, Dave.', "Where IS bed? They moved it. They're always moving it.", 4],
      ['It is the year of DAVE.', "I KNEW IT. *hic* I'll get my robe.", 9]] },
    { say: "I'm not drunk. I'm marinating.", re: [
      ['In what?', "Regret, mostly. Hints of cherry.", 6],
      ['For how long?', "Since the millennium. I'm going to be DELICIOUS.", 5],
      ["Here's some water.", "Wet air? No thank you. I've seen what it does to ships.", 2],
      ['Budge up, I brought two cans.', "You're my wife now. I don't make the rules.", 11, { trait: 'party', mood: 'tipsy' }]] },
    { say: "I told a lamp post everything last night. It's gone very quiet since.", re: [
      ['Lamp posts can keep a secret.', "That one's plugged in, though. Who's on the other END?", 6],
      ['What did you tell it?', "That I love it. Then I was sick on it. Classic Dave.", 7],
      ['You can talk to me, you know.', "Oh no. My eyes are leaking. Who's doing that?", 9, { r: 2 }]] },
    { say: "Have you got any trousers I could borrow? These ones are somebody's.", re: [
      ["Whose?", "Somebody tall. Somebody who'll be COLD.", 5],
      ['Take mine.', "While you're WEARING them? You're the kindest person alive.", 8],
      ['Trousers are optional on this street.', "That's what I told the bus driver! That's what I TOLD him!", 10, { trait: 'shameless' }],
      ['No, Dave.', "Fair enough. I'll ask the scarecrow again.", 0]] },
  ],
  postie: [
    { say: "I don't read your post. But if I did, I'd say ring your sister.", re: [
      ['I have a sister?', "You've got two. One's got lovely handwriting.", 5],
      ['Stop steaming open my letters.', "It's called quality control.", -2],
      ["What's next door getting?", "I couldn't possibly say. It vibrates, though.", 8, { mood: 'smug' }]] },
    { say: "Dogs I can do. It's the geese. Nobody trains you for the geese.", re: [
      ['What happened?', "I lost a parcel and a friend. Same goose.", 6],
      ['Fight the goose.', "You sound like my dad. My dad lost, too.", 5],
      ["I worry about geese as well.", "FINALLY. Somebody who reads the news.", 9, { trait: 'worrier' }]] },
    { say: "One of these is ticking. It's probably nothing. Who wants it?", re: [
      ['Give it to Karen.', "Already did. She signed for it.", 7],
      ['Me! I feel lucky.', "It's an alarm clock. You won an alarm clock. Well done.", 8, { trait: 'chancer', mood: 'lucky' }],
      ['Throw it in the hedge.', "You've got the makings of a postie.", 5]] },
  ],
  brad: [
    { say: "Bro. BRO. Who are you? No wait, don't tell me. ...Steve.", re: [
      ['Yes. I am Steve.', "I KNEW IT. Steve! Classic Steve.", 8],
      ['It is my house, Brad.', "And you've done so much with it, Steve.", 4],
      ['How much do you bench?', "The whole bench, bro. People on it. Nobody's hurt.", 8, { trait: 'gym' }]] },
    { say: "I've never told anyone this, bro. I can't read clocks.", re: [
      ['The little one is hours.', "There's a LITTLE one?", 6],
      ['Same.', "So when do WE leave, bro? Nobody leaves. Ever.", 8],
      ['That explains a lot.', "Thanks, bro. Time is heavy.", 4]] },
    { say: "Do you think a whale knows it's big, bro?", re: [
      ['It must suspect.', "That's the saddest thing I ever heard. Hold me.", 7],
      ['Compared to what?', "...Bro. I need to lie down on the dip.", 6],
      ['Are you crying?', "It's SWEAT. From my EYES. They work out.", 5]] },
  ],
  linda: [
    { say: "You remind me of my fourth husband. Not his face. His situation.", re: [
      ['What happened to him?', "Nothing proven, darling.", 7],
      ['I will take that as a compliment.', "You do that. He took it as a warning.", 5],
      ['Are you looking for a fifth?', "Sixth. Keep up. And yes. Turn around.", 8, { r: 4 }]] },
    { say: "I had that tooth this morning. It'll turn up. They always turn up.", re: [
      ['Check the dip.', "Ooh! There's two in here. I'm up one!", 7],
      ['Was it yours?', "It is NOW.", 5],
      ['I love you, Aunt Linda.', "They all do, about this time of night.", 6]] },
    { say: "Feel that. Go on. That's a man-made hip, that is. Italian.", re: [
      ['Very smooth.', "It comes out! Hold my drink.", 5],
      ['I would rather not.', "That's what the customs fella said.", 1],
      ["Does it dance?", "It dances better than the one God gave me.", 8, { trait: 'party' }]] },
  ],
  magnus: [
    { say: "You're hearing the gaps between the songs, yes? That's me. That's my work.", re: [
      ['I have never been so moved.', "Please don't clap. Applause is mainstream.", 6],
      ['It is just quiet.', "And yet you had to SAY something. It's powerful.", 2],
      ['The silence was slightly flat.', "...You heard it. Nobody ever HEARD it. Who ARE you?", 11, { trait: 'artist' }]] },
    { say: "I only have one shoe on. Ask me why.", re: [
      ['Why?', "No. You asked too fast.", 2],
      ['I will not.', "Good. GOOD. You understand me.", 7],
      ['You lost the other one.', "It's on loan. To a gallery. Under a sofa.", 5]] },
    { say: "My last album was pressed on cheese. You had to be there. Quickly.", re: [
      ['What did it sound like?', "Soft at first. Then it got strong.", 7],
      ['Any left?', "The B-side. It's mostly rind.", 5],
      ["It's a fad. Vinyl was better.", "On CRACKERS, perhaps.", 3]] },
  ],
  cop: [
    { say: "I'm going to need to see some identification. For that sausage roll.", re: [
      ['It has no name, officer.', "A John Dough. I see this too often.", 8],
      ['Take it.', "That's bribery. It's working. Carry on.", 7],
      ['Am I being detained?', "Emotionally, aren't we all.", 4],
      ["I'll split it with you.", "Partner. I've always wanted to call somebody partner.", 11, { trait: 'glutton' }]] },
    { say: "I've lost my handcuffs, my hat and, between us, the car.", re: [
      ['What colour is the car?', "Car colour. It's got a hat on it as well.", 6],
      ['I saw Dave driving something.', "That was a wheelie bin. He had the right of way.", 8],
      ["You're doing great.", "Nobody's ever said that on purpose.", 7]] },
  ],
  sheila: [
    { say: "You've a face like a dropped pie. Come on. Out with it.", re: [
      ['I have made some mistakes.', "We've all got a drawer full, love. Mine's alphabetical.", 7, { mood: 'catharsis' }],
      ['This is just my face.', "Then God had a busy day. It'll grow on somebody.", 5],
      ['You should see the other pie.', "HA! Right. You can stay.", 8]] },
    { say: "I've barred eleven people this week. Nine of them were Dave.", re: [
      ['How does he keep getting in?', "Moustaches. I let him, some of them are very good.", 7],
      ['And the other two?', "Also Dave, I think. He'd brought a ladder.", 6],
      ['Am I barred?', "Not yet. Surprise me.", 5]] },
    { say: "Ask me anything, except about the badger.", re: [
      ['What about the badger?', "...He was here before the pub. That's all you're getting.", 3, { mood: 'haunted' }],
      ['Any advice?', "Never marry a man who brings his own spoon.", 7],
      ['What is in the mystery shot?', "Hope, love. And whatever was at the bottom of the hoover.", 6],
      ["What's Karen's tab like?", "Come round this side. Nobody heard this from me.", 10, { trait: 'gossip' }]] },
  ],
};

/** Who said what last, so you don't get the same one twice until they run out. */
const told = new Map();
export function nextConvo(id, rnd = Math.random) {
  const all = CONVOS[id]; if (!all) return null;
  let seen = told.get(id) || [];
  if (seen.length >= all.length) seen = seen.slice(-1); // (not the one they've just done)
  const left = all.map((_, i) => i).filter(i => !seen.includes(i)), i = left[Math.floor(rnd() * left.length)];
  told.set(id, [...seen, i]);
  return all[i];
}

/** Overheard: guests talking to each other, taking turns. `who` = only these two, in that order. */
export const CHATS = [
  { who: ['karen', 'dave'], say: ["You owe me a gnome, David.", "He came with me willingly, Karen.", "He was CEMENTED."] },
  { who: ['dave', 'karen'], say: ["You've got kind eyes, Karen. Both of them.", "Are you trying to borrow money?", "...A bit, yeah."] },
  { who: ['gary', 'karen'], say: ["Your gate's squeaking.", "Your WIFE's squeaking, Gary.", "That's fair."] },
  { who: ['jen', 'gary'], say: ["Feel my calf. Feel it!", "Jen, I'm eating.", "It's LIKE eating. It's pure protein."] },
  { who: ['pickles', 'dave'], say: ["I knew your grandfather.", "What was he like?", "Upside down, mostly. In hedges."] },
  { who: ['linda', 'pickles'], say: ["Are you married, handsome?", "Four times. All to the same lady. She kept forgetting.", "I can work with that."] },
  { who: ['brad', 'magnus'], say: ["Play something I know, bro!", "What do you know?", "...The doorbell."] },
  { who: ['cop', 'dave'], say: ["Sir, is this your vehicle?", "That's a sofa, officer.", "And how fast were you going?"] },
  { say: ["Do you come here often?", "I live here.", "Do you?", "...No."] },
  { say: ["My doctor says I've got to cut down.", "On what?", "She just pointed at all of me."] },
  { say: ["Whose baby is that?", "That's a ham.", "It's got your nose."] },
  { say: ["I've started meditating.", "What's it like?", "Sleeping, but you're annoyed."] },
  { say: ["Smell this.", "No.", "It's getting worse though.", "...Go on, then."] },
  { say: ["I think my house is haunted.", "How do you know?", "Somebody's been doing the washing up."] },
  { say: ["I've got a date tomorrow.", "Who with?", "The council. But I'm wearing the good shirt."] },
  { say: ["Can you keep a secret?", "Absolutely not.", "Good. I need this one to get around."] },
  { say: ["I nearly drowned once.", "In the sea?", "In a soup. It was a big soup."] },
  { say: ["What do you do for a living?", "I'm between jobs.", "Which ones?", "School and death."] },
  { say: ["Is it me, or is it hot?", "It's you. You're on the radiator.", "I thought you were holding my hand."] },
  { say: ["I've stopped drinking.", "That's a pint.", "I've stopped for NOW. I'm talking to you."] },
  { say: ["My ex is here.", "Which one?", "The lamp. Long story."] },
  { say: ["Have you lost weight?", "No, I've lost my coat.", "Was it a big coat?", "It was load-bearing."] },
];
export function nextChat(a, b) {
  const own = CHATS.filter(c => c.who && c.who[0] === a && c.who[1] === b), any = CHATS.filter(c => !c.who);
  const from = own.length && Math.random() < 0.6 ? own : any;
  return from[Math.floor(Math.random() * from.length)].say;
}

/** Two avatars take turns saying these. Returns how long it takes (ms). ok() = are they both still there? */
export function exchange(a, b, lines, ok) {
  let t = 0;
  lines.forEach((l, i) => { setTimeout(() => ok() && (i % 2 ? b : a).showBubble(l, 3500, true), t); t += 1700 + l.length * 45; });
  return t + 1500;
}

/** Thoughts that fit the moment. `s`: { hour, money, due, dark, job, mess, home, done, moods: [ids], party, farm } */
export const SITUATIONS = [
  { when: s => s.dark, says: ["The dark hides the stains. Romantic.", 'I can hear the fridge dying.', "I'm not in debt, I'm camping.", "Who needs electricity? Cavemen didn't. They're all dead, but still."] },
  { when: s => s.due > 0 && !s.dark, says: ["If I don't open the bill, it isn't real.", 'The mailbox is looking at me.', "They can't cut me off. I've got a jar of candles and an attitude."] },
  { when: s => s.money < 50, says: ['I checked the sofa for change. I found a smaller sofa.', "I'm not poor, I'm exclusive. Nobody can afford me. Including me.", "My wallet is just a leather memory.", 'Is ketchup a soup? Asking for dinner.'] },
  { when: s => s.money > 5000, says: ["Money doesn't buy happiness. It does buy a second toilet, though.", "I'm rich enough to be eccentric now. Before, it was just 'odd'.", 'I should invest. In cheese.', "I've started saying 'summer' like it's a verb."] },
  { when: s => s.hour >= 1 && s.hour < 5, says: ["Nothing good happens at this hour. I'm living proof.", "That noise is the house settling. It's settling for less.", 'Three in the morning: when every mistake I ever made does a little parade.', "If I sleep NOW I get four hours. If I sleep NOW, three fifty-nine."] },
  { when: s => s.hour >= 6 && s.hour < 9, says: ["Morning. I'd like to return it.", "My eyes are open but nobody's home.", 'Birds. Screaming for sex at 6 AM. Have some class.', 'Today will be different. Lol. Anyway.'] },
  { when: s => s.hour >= 17 && s.hour < 19, says: ['Is it wine o\'clock? My watch says yes. I drew on the watch.', "I've achieved nothing today, and I did it beautifully."] },
  { when: s => !s.job && s.money < 1500, says: ["I'm not unemployed, I'm pre-famous.", 'Get a job, they said. In this bathrobe?', "I'd work, but I've got this whole lying down thing going on."] },
  { when: s => s.home && s.mess > 8, says: ['There might be a person under that pile. Hello?', "I think that bag just breathed.", "It's not a dump. Dumps have opening hours.", 'One of these stains has started a family.'] },
  { when: s => s.home && s.done, says: ["Look at this place. I barely recognise it. I've been sleeping in the wrong room.", 'I can see the floor! Hello, floor. You were brown all along.', "It's so clean I'm scared to fart."] },
  { when: s => s.moods.includes('hungover'), says: ['Who put this much LIGHT in the day?', "My hair hurts. My TEETH hurt. Somebody else's teeth hurt.", "I can hear my own eyelids."] },
  { when: s => s.moods.includes('tipsy') || s.moods.includes('hammered'), says: ['I should text my ex. ALL of them. One group.', "I'm an amazing dancer. The walls keep clapping.", "The floor's very friendly tonight."] },
  { when: s => s.moods.includes('loved') || s.moods.includes('glow'), says: ["I'm somebody's type. They've made a terrible mistake.", "I'd hum, but I don't want to look smug. *hums*", 'I think I left a sock there. And my dignity. Worth it.'] },
  { when: s => s.moods.includes('slapped') || s.moods.includes('insulted'), says: ["'Your MUM' ... no. 'Your FACE' ... no. Give me an hour.", "I'm above all this. I'm going to key something."] },
  { when: s => s.moods.includes('peed'), says: ["It's a warm day. That's all that is.", "Walk normally. Normally. That's not normal."] },
  { when: s => s.party, says: ["Who ARE these people?", 'Somebody has put a fish in the stereo.', "I'm hiding in plain sight. Nobody can find the host if the host doesn't know either."] },
];
export const situational = (s) => SITUATIONS.filter(x => x.when(s)).flatMap(x => x.says);
