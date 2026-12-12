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
  { id: 'crypto', icon: '🚀', title: 'A hot tip', text: 'Your cousin says BUTTCOIN is going to the moon. He has never been right about anything.', when: c => c.money >= 200, choices: [
    { icon: '🪙', label: 'Put in 🪙150', cost: 150, skill: 'logic', odds: 0.3, win: { text: 'It went up for nine minutes and you sold on minute eight. 🪙450!', money: 450, mood: 'lucky', skill: { logic: 0.15 } }, lose: { text: "BUTTCOIN's founder was last seen on a boat.", mood: 'robbed' } },
    { icon: '🧠', label: 'Explain why not', win: { text: "He blocked you. You've never felt so clever.", mood: 'smug', skill: { logic: 0.1 } } },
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
  // ---- more, so the same few don't keep coming round (a lot of them for evenings and nights) ----
  { id: 'foxes', icon: '🦊', title: 'Screaming in the garden', text: 'Two foxes are screaming in your garden. It sounds like a murder. It might be romance.', when: c => c.night, choices: [
    { icon: '📢', label: 'Shout out the window', win: { text: 'They stopped, looked up at you, and carried on. Louder.', needs: { energy: -5, fun: 5 } } },
    { icon: '📱', label: 'Film it', odds: 0.4, win: { text: 'A nature channel bought it. 🪙40, and they bleeped most of it.', money: 40, mood: 'lucky' }, lose: { text: 'Your phone fell out of the window. The foxes took it somewhere.', money: -30, mood: 'robbed' } },
    { icon: '🛏️', label: 'Pillow over your head', win: { text: 'You dreamt you were a fox. It was a lot.', needs: { energy: -10 } } },
  ] },
  { id: 'kebab', icon: '🥙', title: 'The 2am question', text: 'The kebab shop shuts in twenty minutes. You can hear it calling your name.', when: c => c.hour >= 23 || c.hour < 3, choices: [
    { icon: '🥙', label: 'Go', cost: 12, odds: 0.7, win: { text: 'Chilli sauce on everything, including you. Perfect.', needs: { hunger: 45, hygiene: -10 }, mood: 'fed' }, lose: { text: 'The meat had a texture. Your bathroom has a story.', needs: { hunger: 30, bladder: -30 }, mood: 'queasy', junk: 'puke' } },
    { icon: '🍞', label: 'Make something', skill: 'cooking', odds: 0.5, win: { text: 'Toast with crisps in it. Michelin should call.', needs: { hunger: 35 }, skill: { cooking: 0.15 } }, lose: { text: 'The smoke alarm went off. So did Karen.', junk: 'stain', needs: { hunger: 10 } } },
    { icon: '😤', label: 'Go to bed hungry', win: { text: 'Discipline! Your stomach is writing a complaint.', needs: { hunger: -10 }, mood: 'smug' } },
  ] },
  { id: 'terry', icon: '☎️', title: 'Is that Big Terry?', text: 'A man keeps ringing, asking for "Big Terry". You are not Big Terry. He doesn\'t believe you.', choices: [
    { icon: '😎', label: 'Be Big Terry', odds: 0.4, win: { text: 'You agreed to "the usual". 🪙70 came through the letterbox in a sock. Don\'t ask.', money: 70, mood: 'guilty' }, lose: { text: 'The real Big Terry rang. He is not happy. He sounded close.', mood: 'haunted', needs: { energy: -10 } } },
    { icon: '🪦', label: '"Big Terry\'s dead"', skill: 'charisma', odds: 0.5, win: { text: 'He cried. He sent flowers. You kept them.', needs: { fun: 20 } }, lose: { text: 'Big Terry answered the next call himself. "Am I?" he said.', mood: 'haunted' } },
    { icon: '📵', label: 'Block him', win: { text: 'He rang from a different number to say "rude".', needs: { fun: 3 } } },
  ] },
  { id: 'wifiname', icon: '📶', title: 'A new Wi-Fi network', text: 'Someone on the street has renamed their Wi-Fi "WE CAN HEAR YOU HAVING SEX".', choices: [
    { icon: '⌨️', label: 'Rename yours "STOP LISTENING THEN"', win: { text: 'The street group chat has been going for six hours.', needs: { fun: 15, social: 5 }, mood: 'smug' } },
    { icon: '🚪', label: 'Knock on doors till you find them', skill: 'charisma', odds: 0.35, win: { text: 'It was Gary. Gary has apologised, with a quiche.', needs: { hunger: 20 }, mood: 'smug' }, lose: { text: 'It was Karen. She has notes. Timings, mostly.', mood: 'insulted' } },
    { icon: '🤫', label: 'Just be quieter', win: { text: 'It said "THANK YOU" the next morning.', mood: 'guilty' } },
  ] },
  { id: 'seagull', icon: '🕊️', title: 'Daylight robbery', text: 'A seagull took your sandwich out of your hand. It\'s eating it on your roof, making eye contact.', when: c => !c.night, choices: [
    { icon: '👟', label: 'Throw a shoe', skill: 'fitness', odds: 0.35, win: { text: 'Direct hit. It dropped the sandwich. You ate it anyway.', needs: { hunger: 15 }, mood: 'pumped' }, lose: { text: 'The shoe is on the roof now as well. The seagull is standing on it.', mood: 'robbed' } },
    { icon: '🥨', label: 'Offer it crisps', win: { text: 'It accepted, and came back with friends. And left you something on the step.', needs: { fun: 10 }, junk: 'poop' } },
    { icon: '😔', label: 'Let it go', win: { text: 'It finished, belched and flew off. You stood there with an empty hand for a while.', needs: { hunger: -10 } } },
  ] },
  { id: 'chirp', icon: '🔔', title: 'The chirp', text: 'A smoke alarm is chirping. Once a minute. Forever. You can\'t tell which one.', when: c => c.night, choices: [
    { icon: '🪜', label: 'Get the ladder', skill: 'handy', odds: 0.55, win: { text: 'Found it, fixed it, and stood up there for a bit feeling powerful.', mood: 'handy', skill: { handy: 0.15 } }, lose: { text: 'You fell off the ladder into the laundry. The chirping goes on.', needs: { energy: -15 } } },
    { icon: '🧹', label: 'Hit it with a broom', win: { text: 'Silence. Also no smoke alarm, and a dent in the ceiling.', needs: { fun: 10 } } },
    { icon: '😩', label: 'Live with it', win: { text: 'You chirp now too. Quietly. Once a minute.', needs: { energy: -20 }, mood: 'haunted' } },
  ] },
  { id: 'doorcam', icon: '📹', title: 'You\'re in the group chat', text: 'Someone\'s doorbell camera caught you dancing on your own in your front garden. The street group chat has it.', choices: [
    { icon: '💃', label: 'Own it', skill: 'charisma', odds: 0.5, win: { text: 'You posted the longer version. Standing ovation from number 4.', needs: { social: 20 }, mood: 'smug' }, lose: { text: 'Someone put music on it. The wrong music.', mood: 'insulted' } },
    { icon: '👯', label: 'Blame your twin', skill: 'logic', odds: 0.35, win: { text: 'They bought it. You now have to keep a twin going.', mood: 'smug' }, lose: { text: 'Your mum is in the group. She replied "you haven\'t got a twin".', mood: 'guilty' } },
    { icon: '🚪', label: 'Leave the group', win: { text: 'They made a new group without you to talk about it.', needs: { social: -10, fun: 5 } } },
  ] },
  { id: 'lawnlicence', icon: '✉️', title: 'Final demand', text: 'A brown envelope: "FINAL DEMAND". From a company you\'ve never heard of, for your "lawn licence".', choices: [
    { icon: '🪙', label: 'Pay it', cost: 35, win: { text: 'They sent a certificate. Your lawn is legal now. Frame it.' } },
    { icon: '✍️', label: 'Write back, furious', skill: 'creativity', odds: 0.5, win: { text: 'Your letter was so good they framed it, dropped the fee and sent 🪙25.', money: 25, mood: 'proud', skill: { creativity: 0.1 } }, lose: { text: 'They wrote back. It was longer, and better. You lost.', mood: 'insulted' } },
    { icon: '🗑️', label: 'Bin it', odds: 0.6, win: { text: 'Nothing happened. It was a scam. Probably.', mood: 'smug' }, lose: { text: 'A man came and photographed your grass. 🪙60.', money: -60, mood: 'robbed' } },
  ] },
  { id: 'pigeon', icon: '🐦', title: 'Squatter', text: 'A pigeon has built a nest by your front door. It hisses at you every time you leave the house.', when: c => c.season === 'spring' || c.season === 'summer', choices: [
    { icon: '📛', label: 'Name it', win: { text: 'You called it Clive. Clive hates you. You love Clive.', needs: { social: 10, fun: 10 } } },
    { icon: '📦', label: 'Move it to Karen\'s', odds: 0.5, win: { text: 'Lovely new home. Karen thinks it chose her. She\'s knitting it something.', mood: 'smug' }, lose: { text: 'Clive followed you back in. He lives here now. He has thoughts about the sofa.', junk: 'poop', mood: 'ick' } },
  ] },
  { id: 'titanic', icon: '🎤', title: 'Karaoke, somewhere', text: 'Somebody down the street is doing karaoke. It\'s "My Heart Will Go On". It\'s the fourth time.', when: c => c.night || c.hour >= 19, choices: [
    { icon: '🎶', label: 'Sing along out of the window', skill: 'creativity', odds: 0.5, win: { text: 'A duet! The whole street came in on the key change.', needs: { fun: 25, social: 10 }, mood: 'hyped' }, lose: { text: 'You went for the high note. A dog went for it too. The dog won.', mood: 'insulted' } },
    { icon: '🎧', label: 'Earplugs', win: { text: 'Bliss. You can still feel the key change in your teeth.', needs: { energy: 10 } } },
    { icon: '📞', label: 'Ring the council', win: { text: 'They said it was "within reason". It went round a fifth time.', needs: { fun: -5 } } },
  ] },
  { id: 'cat', icon: '🐈', title: 'A cat has moved in', text: 'A cat you\'ve never seen is sitting in your kitchen like it pays the rent.', choices: [
    { icon: '🐟', label: 'Feed it', win: { text: 'It ate, stretched, and moved in. It\'s your cat now. It came with a scratched-up cat tree and no intention of leaving.', pet: 'cat', needs: { social: 10 } } },
    { icon: '📸', label: 'Post it on the street group', odds: 0.5, win: { text: 'Its owner came for it, gave you 🪙30 and a very long hug.', money: 30, needs: { social: 10 } }, lose: { text: 'Three people said it was theirs. There was a fight on your lawn. You lost a plant.', mood: 'haunted' } },
    { icon: '👋', label: 'Shoo it', win: { text: 'It looked at you like you were the one who\'d wandered in.', mood: 'insulted' } },
  ] },
  { id: 'parked', icon: '🚗', title: 'A car on your lawn', text: 'Someone has parked a car on your lawn. Not near it. On it.', when: c => !c.night, choices: [
    { icon: '📝', label: 'Leave a note', skill: 'creativity', odds: 0.5, win: { text: 'It was so passive-aggressive the owner cried and paid 🪙40 for the grass.', money: 40, mood: 'smug' }, lose: { text: 'They left a note back. It was better than yours.', mood: 'insulted' } },
    { icon: '🪙', label: 'Charge for parking', skill: 'charisma', odds: 0.4, win: { text: 'You ran a car park for an hour. 🪙60, and a man paid in sausages.', money: 60, needs: { hunger: 10 } }, lose: { text: 'They drove off. Over your foot.', needs: { energy: -10 }, mood: 'floor' } },
    { icon: '🎈', label: 'Let the tyres down', odds: 0.5, win: { text: 'Mysterious justice. Nobody suspects a thing.', needs: { fun: 25 }, mood: 'smug' }, lose: { text: 'It was an unmarked police car. 🪙80.', money: -80, mood: 'robbed' } },
  ] },
  { id: 'bonk', icon: '🔨', title: 'Bonk', text: 'You can\'t sleep. Something in the attic is going "bonk". You haven\'t got an attic.', when: c => c.night, choices: [
    { icon: '🔦', label: 'Go and look', odds: 0.5, win: { text: 'A pigeon with a walnut. It was very proud of the walnut.', needs: { fun: 10 } }, lose: { text: 'Nothing there. It\'s still bonking.', mood: 'haunted', needs: { energy: -10 } } },
    { icon: '🔨', label: 'Bonk back', win: { text: 'You bonked the ceiling. Something bonked back, louder. You both stopped.', needs: { fun: 15 }, mood: 'haunted' } },
    { icon: '😴', label: 'Ignore it', win: { text: 'Bonk. Bonk. Bonk. Asleep.', needs: { energy: 10 } } },
  ] },
  { id: 'nan', icon: '💌', title: 'A card from your nan', text: 'Your nan has sent you a birthday card. It isn\'t your birthday. There\'s 🪙20 in it and a note: "don\'t tell your mother".', choices: [
    { icon: '🪙', label: 'Keep it quiet', win: { text: 'Your secret. Yours and Nan\'s.', money: 20, mood: 'lucky' } },
    { icon: '📞', label: 'Ring her to say thanks', win: { text: 'Forty minutes about her hip. You love her. You want to lie down.', money: 20, needs: { social: 25, energy: -10 } } },
  ] },
  // ---- the newer neighbours, off-stage ----
  { id: 'tedvan', icon: '🚐', title: "Ted's van", text: "Tradesman Ted's van is parked across your path. Ted is nowhere. The van is playing Phil Collins, loudly.", when: c => !c.night, choices: [
    { icon: '🎶', label: 'Sing along', win: { text: 'You did the drum fill on the bonnet. A small crowd clapped.', needs: { fun: 20 } } },
    { icon: '🔧', label: 'Have a look in the back', odds: 0.5, win: { text: 'Your own missing hedge trimmer, from 2021. You took it back.', mood: 'smug' }, lose: { text: 'Ted came back while you were in the van. You\'ve agreed to buy a sink.', money: -40, mood: 'robbed' } },
  ] },
  { id: 'thursday', icon: '🔮', title: 'A warning', text: 'A note through the door in purple ink: "BEWARE THE THURSDAY. — Mags". You check. It\'s Thursday.', choices: [
    { icon: '🛏️', label: 'Stay in bed', win: { text: 'Nothing happened. Mags says that\'s because you listened.', needs: { energy: 15 } } },
    { icon: '🚶', label: 'Go out anyway', odds: 0.5, win: { text: 'You found 🪙30 in a puddle. Mags says that was the Thursday.', money: 30, mood: 'lucky' }, lose: { text: 'A pigeon got you. Twice. Mags texted "told you".', needs: { hygiene: -20 }, mood: 'ick' } },
  ] },
  { id: 'ferret', icon: '🦦', title: 'Baby is in your kitchen', text: "Wendy's ferret, Baby, is in your kitchen. It has your keys and it isn't giving them back.", choices: [
    { icon: '🏃', label: 'Chase it', skill: 'fitness', odds: 0.4, win: { text: 'Got it! Keys back. Baby respects you now.', skill: { fitness: 0.1 }, mood: 'pumped' }, lose: { text: 'Baby went under the fridge. The keys live there now.', needs: { energy: -15 }, mood: 'robbed' } },
    { icon: '🌭', label: 'Swap it a sausage', win: { text: 'Fair trade. Baby is a businessman.', needs: { hunger: -5 } } },
    { icon: '📞', label: 'Ring Wendy', win: { text: 'She came round in her dressing gown and called it "Mummy\'s little criminal".', needs: { social: 10 } } },
  ] },
  { id: 'knitting', icon: '🧶', title: "Terry's knitting circle", text: 'Big Terry has added you to a group chat called "TERRY\'S KNITTING CIRCLE". There are 46 new messages. They are all photos of scarves.', choices: [
    { icon: '🧣', label: 'Post your own knitting', skill: 'creativity', odds: 0.4, win: { text: 'Terry replied with nine heart emojis and a voice note of him crying.', mood: 'proud', needs: { social: 15 } }, lose: { text: 'Terry said "that\'s a sock with ambition". Gently. It still hurt.', mood: 'insulted' } },
    { icon: '👍', label: 'Like every scarf', win: { text: 'Took you forty minutes. Terry has never been happier.', needs: { social: 10, energy: -5 } } },
    { icon: '🔕', label: 'Mute it', win: { text: 'You can feel Terry knowing.', needs: { social: -5 } } },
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
