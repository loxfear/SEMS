// Life events: now and then something happens at home and you choose what to do about it.
// Pure data + helpers (no DOM).
//   when(c)  only happens then. c = { hour, night, money, job, level, season, weather }
//   choices  { icon, label, cost, skill, odds, win, lose }: `odds` (0-1) goes up 5% per level of `skill`; no odds = always `win`
//   results  { text, money, needs: {…}, skill: {…}, mood, junk: 'type' }

export const EVENTS = [
  { id: 'parcel', icon: '📦', title: 'Wrong address', text: "A parcel just landed on your porch. It's addressed to Gary. It's vibrating.", choices: [
    { icon: '🚶', label: 'Take it to Gary', win: { text: "Gary went purple and gave you 🪙40 to never speak of this.", money: 40, mood: 'smug' } },
    { icon: '✂️', label: 'Open it', odds: 0.5, win: { text: 'An electric toothbrush. Eleven of them. You sold ten.', money: 90 }, lose: { text: "It was what you thought it was. Gary's watching from his window.", mood: 'guilty', needs: { fun: 10 } } },
  ] },
  { id: 'hoa', icon: '📋', title: 'Karen has a clipboard', text: 'Karen from #7 says your house "brings down the energy of the street". The fine is 🪙60.', choices: [
    { icon: '🪙', label: 'Pay the fine', cost: 60, win: { text: 'She gave you a receipt. And a pamphlet. And a look.' } },
    { icon: '😎', label: 'Talk your way out', skill: 'charisma', odds: 0.4, win: { text: "You're now on the HOA board. You didn't want this, but you did win.", mood: 'smug', skill: { charisma: 0.15 } }, lose: { text: 'She fined you twice. Once for the tone.', money: -100, mood: 'robbed' } },
    { icon: '🍑', label: 'Moon her', win: { text: "Fined for indecency: 🪙80. Worth every coin.", money: -80, needs: { fun: 35 } } },
  ] },
  { id: 'mlm', icon: '💅', title: 'An old school friend', text: "\"Heyyy hun! Long time! Want to be your OWN BOSS?\" It's leggings. It's always leggings.", choices: [
    { icon: '🪙', label: 'Buy in', cost: 100, odds: 0.25, win: { text: 'You sold the lot to Jogging Jen before the seams went.', money: 320, mood: 'lucky' }, lose: { text: 'You own 100 coins of see-through leggings.', mood: 'robbed' } },
    { icon: '🙅', label: 'Block them', win: { text: 'The most satisfying button ever made.', needs: { fun: 12, social: -4 } } },
  ] },
  { id: 'raccoon', icon: '🦝', title: 'Intruder', text: "There's a raccoon in your kitchen. It's wearing one of your socks and it's not sorry.", choices: [
    { icon: '🥊', label: 'Fight it', skill: 'fitness', odds: 0.35, win: { text: 'You won. Nobody saw. Nobody will ever believe you.', mood: 'pumped', skill: { fitness: 0.15 } }, lose: { text: 'It beat you up with your own sock.', mood: 'itchy', needs: { energy: -15, hygiene: -15 } } },
    { icon: '🥪', label: 'Feed it', win: { text: 'It left you a shiny thing, and a puddle.', money: 35, junk: 'stain', needs: { social: 10 } } },
    { icon: '🚪', label: 'Let it have the kitchen', win: { text: "It's a good kitchen. It knows what it did.", mood: 'guilty', needs: { hunger: -10 } } },
  ] },
  { id: 'ex', icon: '📱', title: '"u up?"', text: 'A text from your ex. Three letters, nine years of damage.', when: c => c.night, choices: [
    { icon: '🔥', label: '"yeah come over"', odds: 0.45, win: { text: 'That was a terrible idea, twice.', mood: 'glow', needs: { energy: -20, hygiene: -15 } }, lose: { text: 'They meant to text someone else.', mood: 'insulted', needs: { social: -15 } } },
    { icon: '🗑️', label: 'Delete the number', win: { text: 'Growth! You know it by heart, but still. Growth!', mood: 'smug' } },
  ] },
  { id: 'scratch', icon: '🎟️', title: 'The last scratch card', text: 'The corner shop has one scratch card left. The man behind the counter is nodding slowly.', choices: [
    { icon: '🪙', label: 'Buy it', cost: 20, odds: 0.3, win: { text: 'THREE CHERRIES! 🪙120!', money: 120, mood: 'lucky' }, lose: { text: 'Two cherries and a picture of a man laughing.' } },
    { icon: '🚶', label: 'Walk away', win: { text: "Dave bought it. Dave won. Dave can't find the ticket." } },
  ] },
  { id: 'pipe', icon: '🚰', title: 'That noise', text: 'A pipe in the wall is making a noise like a cow giving birth.', choices: [
    { icon: '🔧', label: 'Fix it yourself', skill: 'handy', odds: 0.4, win: { text: 'Fixed, with tape and a prayer.', mood: 'handy', skill: { handy: 0.25 } }, lose: { text: 'It was the toilet pipe. It was all the toilet pipe.', needs: { hygiene: -50 }, junk: 'stain', skill: { handy: 0.1 } } },
    { icon: '📞', label: 'Call a plumber', cost: 90, win: { text: 'He hit it once with a hammer. 🪙90.' } },
    { icon: '🎧', label: 'Turn up the music', win: { text: 'Problem solved until it very much is not.', junk: 'stain', needs: { fun: 5 } } },
  ] },
  { id: 'cult', icon: '🕯️', title: 'Such nice people', text: 'Two people in matching robes would like to talk about your aura. They brought cake.', choices: [
    { icon: '🍰', label: 'Hear them out, for the cake', odds: 0.6, win: { text: "Great cake. You're their treasurer now, apparently.", needs: { hunger: 30, social: 25 } }, lose: { text: 'You came to in a field, wearing a robe. Your wallet is lighter.', money: -70, mood: 'robbed' } },
    { icon: '😈', label: 'Try to recruit THEM', skill: 'charisma', odds: 0.3, win: { text: 'You have two followers and a tithe.', money: 110, mood: 'smug', skill: { charisma: 0.2 } }, lose: { text: "They've heard better pitches. From ducks.", mood: 'insulted' } },
  ] },
  { id: 'dave', icon: '🥴', title: 'Dave is in your hedge', text: 'Drunk Dave is asleep in your hedge with his trousers on his head.', when: c => c.night || c.hour < 9, choices: [
    { icon: '☕', label: 'Wake him with coffee', win: { text: "He cried, hugged you, and gave you 🪙30 that's still warm.", money: 30, needs: { social: 20, hygiene: -10 } } },
    { icon: '🖍️', label: 'Draw on his face', skill: 'creativity', odds: 0.5, win: { text: "Honestly your best work. Dave's keeping it.", mood: 'proud', skill: { creativity: 0.2 } }, lose: { text: 'He woke up mid-moustache and threw up on your shoes.', junk: 'puke', needs: { hygiene: -20 } } },
    { icon: '👛', label: 'Check his pockets', odds: 0.5, win: { text: '🪙45 and a fish. You kept the 🪙45.', money: 45, mood: 'guilty' }, lose: { text: 'Just the fish.', mood: 'guilty', needs: { hygiene: -10 } } },
  ] },
  { id: 'crypto', icon: '🚀', title: 'A hot tip', text: 'Your cousin says BUTTCOIN is going to the moon. He has never been right about anything.', when: c => c.money >= 200, choices: [
    { icon: '🪙', label: 'Put in 🪙150', cost: 150, skill: 'logic', odds: 0.3, win: { text: 'It went up for nine minutes and you sold on minute eight. 🪙450!', money: 450, mood: 'lucky', skill: { logic: 0.15 } }, lose: { text: "BUTTCOIN's founder was last seen on a boat.", mood: 'robbed' } },
    { icon: '🧠', label: 'Explain why not', win: { text: "He blocked you. You've never felt so clever.", mood: 'smug', skill: { logic: 0.1 } } },
  ] },
  { id: 'lemonade', icon: '🍋', title: 'Lemonade stand', text: 'Old Mr. Pickles is selling lemonade outside your house. It is not lemonade-coloured.', when: c => !c.night, choices: [
    { icon: '🥤', label: 'Drink it', cost: 5, odds: 0.5, win: { text: "It was beer. It's the best stand on the street.", needs: { fun: 25, bladder: -15 } }, lose: { text: "Don't ask. He didn't know either.", mood: 'queasy', needs: { bladder: -30 } } },
    { icon: '📈', label: 'Demand a cut', skill: 'charisma', odds: 0.35, win: { text: 'You are now extorting a pensioner. 🪙25.', money: 25, mood: 'guilty' }, lose: { text: 'He has a lawyer. The lawyer is ninety and vicious.', money: -30 } },
  ] },
  { id: 'ghost', icon: '👻', title: 'In the walls', text: 'Someone is whispering in your walls. They want to know your Wi-Fi password.', when: c => c.night, choices: [
    { icon: '📶', label: 'Give it to them', win: { text: 'The whispering stopped. Your search history has gone up a lot.', needs: { fun: 10, social: 10 } } },
    { icon: '😱', label: 'Scream back', odds: 0.5, win: { text: 'THEY got scared. You live here now. Properly.', mood: 'hyped' }, lose: { text: 'It screamed your name. Your full name.', mood: 'haunted', needs: { energy: -15 } } },
  ] },
  { id: 'camera', icon: '🎥', title: 'Reality TV', text: 'A film crew wants to shoot "Houses That Should Be Illegal" in your living room.', when: c => !c.night, choices: [
    { icon: '🎬', label: 'Let them in', win: { text: "🪙130 and national shame. They left cables and a smell.", money: 130, junk: 'cups', needs: { social: 15 } } },
    { icon: '💃', label: 'Demand to be the star', skill: 'charisma', odds: 0.35, win: { text: 'You got a spin-off! Cancelled after one episode, but they paid.', money: 260, mood: 'hyped' }, lose: { text: 'They used the footage. You know which footage.', mood: 'insulted' } },
  ] },
  { id: 'fridge', icon: '🧀', title: 'Something moved', text: 'A tub at the back of the fridge has grown fur. It may also have grown opinions.', choices: [
    { icon: '🍴', label: 'Taste it', skill: 'cooking', odds: 0.35, win: { text: "It's an artisanal cheese now. A hipster gave you 🪙80 for the rest.", money: 80, skill: { cooking: 0.2 }, needs: { hunger: 15 } }, lose: { text: "You saw colours. You've lost two hours and a sock.", mood: 'queasy', junk: 'puke', needs: { bladder: -30 } } },
    { icon: '🗑️', label: 'Throw it out', win: { text: 'It made a sad little noise on the way down.', mood: 'guilty', skill: { cooking: 0.05 } } },
  ] },
  { id: 'gym', icon: '🏋️', title: 'Jen wants a race', text: 'Jogging Jen bets you 🪙50 that you can\'t make it to the end of the street.', when: c => !c.night, choices: [
    { icon: '🏃', label: 'Race her', skill: 'fitness', odds: 0.2, win: { text: 'She tripped over a raccoon. A win is a win. 🪙50!', money: 50, mood: 'pumped', skill: { fitness: 0.25 }, needs: { energy: -15 } }, lose: { text: 'You were sick on a postbox before the first lamp post.', money: -50, junk: 'puke', skill: { fitness: 0.15 }, needs: { energy: -25 } } },
    { icon: '🛋️', label: "Say you've got a knee", win: { text: "You've got two. Neither of them has ever run.", needs: { energy: 5 } } },
  ] },
  { id: 'boss', icon: '📧', title: 'Reply all', text: 'You just sent your boss\'s nude to the whole company. It was already in the email. You only added "lol".', when: c => c.job, choices: [
    { icon: '🙏', label: 'Grovel', win: { text: 'You bought the whole office doughnuts.', money: -40, needs: { social: 10 } } },
    { icon: '🤐', label: 'Blackmail, gently', skill: 'logic', odds: 0.35, win: { text: 'A "bonus" arrived. Nobody will ever discuss it.', money: 180, mood: 'smug' }, lose: { text: 'HR is also in that photo.', money: -80, mood: 'guilty' } },
  ] },
  { id: 'art', icon: '🖼️', title: 'A critic', text: 'A man in a scarf stops outside and asks who made "the installation". He means your bins.', when: c => !c.night, choices: [
    { icon: '🎨', label: '"I did. It\'s about capitalism."', skill: 'creativity', odds: 0.45, win: { text: 'Sold! He also took the bins.', money: 140, mood: 'proud', skill: { creativity: 0.2 } }, lose: { text: 'He called it derivative. Of other bins.', mood: 'insulted' } },
    { icon: '🗑️', label: '"Those are my bins."', win: { text: '"So honest," he whispered, and left you 🪙20.', money: 20 } },
  ] },
  { id: 'massage', icon: '💆', title: 'Free massage', text: 'Old Mr. Pickles is offering free massages. "I was in the navy," he adds, for some reason.', when: c => !c.night, choices: [
    { icon: '😌', label: 'Accept', odds: 0.65, win: { text: 'Hands like warm bread. You wept.', mood: 'soaked', needs: { energy: 25, social: 15 } }, lose: { text: 'Something in your back is now in your front.', mood: 'floor', needs: { energy: -15 } } },
    { icon: '🚪', label: 'Close the door, slowly', win: { text: "He's still out there. He's oiling up.", needs: { fun: 8 } } },
  ] },
  { id: 'wallet', icon: '👛', title: 'Finders, keepers?', text: "There's a fat wallet on your lawn. The photo inside is Karen, in a swimsuit, winking.", choices: [
    { icon: '😇', label: 'Give it back', win: { text: 'She counted it in front of you. Then she almost smiled.', needs: { social: 20 }, mood: 'smug' } },
    { icon: '💸', label: 'Keep the cash', odds: 0.6, win: { text: '🪙110! You can feel your soul getting lighter.', money: 110, mood: 'guilty' }, lose: { text: 'It was a trap. She had a drone.', money: -90, mood: 'robbed' } },
  ] },
  { id: 'burrito', icon: '🌯', title: 'Meat emergency', text: 'The burrito van is closing down. Everything must go. Nothing is labelled.', choices: [
    { icon: '🌯', label: 'Eat one', cost: 8, win: { text: 'Delicious! Suspiciously so.', needs: { hunger: 45, bladder: -20 }, mood: 'fed' } },
    { icon: '🏆', label: 'Eat nine', cost: 30, odds: 0.4, win: { text: "You're on the van's Wall of Men. They painted it just for you.", needs: { hunger: 100 }, mood: 'hyped' }, lose: { text: 'Seven and a half. Then all seven and a half again.', needs: { hunger: 30, hygiene: -30 }, mood: 'queasy', junk: 'puke' } },
  ] },
  // the seasons and the weather (see weather.js)
  { id: 'pipes', icon: '🥶', title: 'The pipes froze', text: 'Nothing comes out of the taps. Something is groaning inside the wall. Possibly the house, possibly you.', when: c => c.season === 'winter', choices: [
    { icon: '💨', label: 'Thaw them with a hairdryer', skill: 'handy', odds: 0.5, win: { text: 'Steam, a bang, then water. You are a god.', mood: 'handy', skill: { handy: 0.2 } }, lose: { text: 'The pipe split. The kitchen is now an ice rink.', junk: 'stain', needs: { hygiene: -20 } } },
    { icon: '📞', label: 'Emergency plumber', cost: 120, win: { text: '🪙120 for twenty minutes and a story about his ex.' } },
    { icon: '🧊', label: 'Melt snow in a pan', win: { text: 'You washed with snow soup. Character building.', mood: 'freezing', needs: { hygiene: 10 } } },
  ] },
  { id: 'snowman', icon: '☃️', title: 'Fresh snow', text: "There's perfect snow on the lawn. Karen is watching from her window.", when: c => c.weather === 'snow', choices: [
    { icon: '🍆', label: 'Build an anatomically correct snowman', odds: 0.6, win: { text: 'Kids are photographing it. A local legend is born.', mood: 'snowball', needs: { fun: 25 } }, lose: { text: 'Karen called the council. 🪙50 fine for "the carrot".', money: -50, mood: 'snowball' } },
    { icon: '❄️', label: 'Snowball Karen', win: { text: 'Direct hit. She screamed. You ran. Worth it.', needs: { fun: 30 }, mood: 'smug' } },
  ] },
  { id: 'heatwave', icon: '🥵', title: 'Heatwave', text: "It's 34°. The tarmac is soft. You're stuck to the sofa and the fan just died.", when: c => c.season === 'summer' && c.hour > 11 && c.hour < 18, choices: [
    { icon: '🧊', label: 'Sit in the freezer', win: { text: 'Best twenty minutes of the year. Your peas will never be the same.', needs: { energy: 10, hunger: -10 } } },
    { icon: '🛒', label: 'Buy a new fan', cost: 40, win: { text: 'Bliss. You whispered "thank you" to it. Twice.', needs: { fun: 10 } } },
    { icon: '💦', label: 'Hose yourself down (hosepipe ban)', odds: 0.5, win: { text: 'Nobody saw. Cold, wet and smug.', needs: { hygiene: 30 }, mood: 'smug' }, lose: { text: 'Karen saw. 🪙60 fine. Still worth it.', money: -60, needs: { hygiene: 30 } } },
  ] },
  { id: 'gutters', icon: '🍂', title: 'Gutters', text: 'The gutters are full of leaves and a single, perfect pigeon skeleton. Water is coming in somewhere.', when: c => c.season === 'autumn', choices: [
    { icon: '🪜', label: 'Up the ladder', skill: 'fitness', odds: 0.5, win: { text: 'Cleared. You also found a frisbee from 2004.', skill: { fitness: 0.15 }, mood: 'handy' }, lose: { text: 'You fell in the bush. The bush is fine.', needs: { energy: -20, fun: -10 } } },
    { icon: '🪙', label: 'Pay a kid to do it', cost: 30, win: { text: 'The kid did it in four minutes and called you "old".' } },
    { icon: '🙈', label: 'Leave it', win: { text: 'There is now a damp patch shaped like your nan.', junk: 'stain' } },
  ] },
  { id: 'hayfever', icon: '🤧', title: 'Hay fever', text: 'Everything is in bloom and your face is trying to leave your body through your nose.', when: c => c.season === 'spring', choices: [
    { icon: '💊', label: 'Antihistamines', cost: 15, win: { text: 'Fixed. Also very, very sleepy.', needs: { energy: -15 } } },
    { icon: '😤', label: 'Tough it out', win: { text: 'You sneezed 41 times. Someone at the bus stop said "bless you" for all of them.', needs: { fun: -10, social: 5 } } },
  ] },
  { id: 'powercut', icon: '⚡', title: 'Lightning', text: "A massive crack outside and every light on the street goes out. Somewhere a car alarm is crying.", when: c => c.weather === 'storm', choices: [
    { icon: '🕯️', label: 'Candles and ghost stories', win: { text: 'You scared yourself so badly you slept with the cat.', needs: { fun: 15, social: 5 }, mood: 'haunted' } },
    { icon: '🔦', label: 'Go and check the fuse box', skill: 'handy', odds: 0.6, win: { text: 'Flipped it back. The whole street cheered. Well, Gary did.', mood: 'handy' }, lose: { text: "It wasn't the fuse box. You got a small shock and a big fright.", needs: { energy: -15 } } },
  ] },
];

/** How likely a choice is to go well for you (0..1). */
export function oddsOf(choice, levelOf) {
  if (choice.odds == null) return 1;
  return Math.min(0.95, choice.odds + (choice.skill ? 0.05 * levelOf(choice.skill) : 0));
}

/** Something that fits right now and hasn't happened lately. */
export function pickEvent(c, recent = [], rnd = Math.random) {
  const ok = EVENTS.filter(e => !recent.includes(e.id) && (!e.when || e.when(c)));
  return ok[Math.floor(rnd() * ok.length)] || null;
}
