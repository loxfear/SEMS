// What happens between the rounds of a work shift (jobgames.js): situations, each with a choice. Pure data + helpers (no DOM).
import { fresh } from './lines.js';
// Choices: { icon, label, odds, win, lose }: `odds` (0-1) goes up 5% per level of your career's skill; no odds = always `win`.
// Results: { text, pay: % more or less pay this shift, perf: job performance points, mood }

const ANY = [
  { text: 'Your boss asks if you have "a quick minute". Nothing good has ever taken a quick minute.', choices: [
    { icon: '🏃', label: 'Hide in the toilet', odds: 0.6, win: { text: 'Forty minutes, full pay, two levels of Candy Goblin.', pay: 5 }, lose: { text: 'Your boss was already in there.', perf: -6 } },
    { icon: '🫡', label: 'Yes, boss', win: { text: 'It took three hours. You are now "project lead".', perf: 8 } } ] },
  { text: "Someone's stolen your lunch from the fridge. It had your name on it. It had a THREAT on it.", choices: [
    { icon: '🕵️', label: 'Investigate', odds: 0.45, win: { text: 'It was HR. HR now owes you.', perf: 10, mood: 'smug' }, lose: { text: "You accused Doris. It was Doris's last day. There was a cake.", perf: -5, mood: 'guilty' } },
    { icon: '🥪', label: "Steal someone else's", win: { text: 'Egg salad. Crime has its own punishment.', mood: 'queasy', pay: 3 } } ] },
  { text: 'It\'s somebody\'s birthday and everyone has to sing. Everyone is looking at you to start.', choices: [
    { icon: '🎤', label: 'Give it everything', odds: 0.5, win: { text: 'Key change. Standing ovation. A woman from Accounts fainted.', perf: 9, mood: 'hyped' }, lose: { text: 'You sang the wrong name. With feeling.', perf: -4 } },
    { icon: '🤐', label: 'Mouth the words', win: { text: 'Nobody noticed. Nobody ever notices.', perf: 1 } } ] },
  { text: 'You find an envelope of cash in the supply cupboard marked "NOT BRIBES".', choices: [
    { icon: '💸', label: 'Take a little', odds: 0.6, win: { text: 'Definitely bribes. Delicious bribes.', pay: 35, mood: 'guilty' }, lose: { text: 'It was a trust exercise. It was filmed.', pay: -20, perf: -8 } },
    { icon: '😇', label: 'Hand it in', win: { text: 'Your boss said "what envelope?" and winked for too long.', perf: 10 } } ] },
  { text: "You've been on a video call for an hour. You have just noticed your camera is on. And your trousers aren't.", choices: [
    { icon: '💪', label: 'Own it', odds: 0.4, win: { text: 'They called it "disruptive leadership".', perf: 14, mood: 'smug' }, lose: { text: "There's a new policy. It has your name in it.", perf: -8 } },
    { icon: '🔌', label: 'Unplug the building', win: { text: 'Everyone got the afternoon off. Nobody can prove a thing.', pay: -8, perf: 3 } } ] },
  { text: 'The fire alarm goes off. It smells like popcorn. It smells like YOUR popcorn.', choices: [
    { icon: '🧯', label: 'Be a hero', odds: 0.5, win: { text: 'You saved the building from yourself. There was a medal.', perf: 12 }, lose: { text: 'You foamed the intern. Head to toe.', perf: -5 } },
    { icon: '👉', label: 'Blame the intern', win: { text: 'They believed you. The intern believed you.', perf: 4, mood: 'guilty' } } ] },
];
const BY_CAREER = {
  chef: [
    { text: 'A customer sends back the soup because it is "too wet".', choices: [
      { icon: '🍲', label: 'Make a drier soup', odds: 0.4, win: { text: 'You have invented gravel. He gave it five stars.', pay: 25, perf: 8 }, lose: { text: 'He chipped a tooth on it.', pay: -10, perf: -5 } },
      { icon: '🥄', label: 'Stir it and send it back', win: { text: '"Much better," he says.', perf: 5 } } ] },
    { text: 'The health inspector is at the door, and the kitchen rat has just put on its tiny hat.', choices: [
      { icon: '🐀', label: 'Introduce him as the sous chef', odds: 0.35, win: { text: 'He passed. You passed. The rat got a raise.', pay: 30, perf: 10 }, lose: { text: 'The rat froze under questioning.', perf: -8 } },
      { icon: '🧀', label: 'Create a diversion', win: { text: 'You threw a whole brie. Nobody was ready.', perf: 5 } } ] },
    { text: 'You dropped the steak. Nobody saw. The floor has... a flavour.', choices: [
      { icon: '🥩', label: 'Serve it', odds: 0.65, win: { text: '"Earthy," said the critic. Two stars!', pay: 25, perf: 8, mood: 'guilty' }, lose: { text: 'He found a plaster. It was not your plaster.', pay: -15, perf: -8 } },
      { icon: '🍳', label: 'Cook another one', win: { text: 'Slow, expensive and correct. Boring.', perf: 6 } } ] },
  ],
  tech: [
    { text: "Production is down. It's Friday. The last commit says \"lol trust me\" and it's yours.", choices: [
      { icon: '🔧', label: 'Fix it live', odds: 0.4, win: { text: "Fixed! You deleted a file called 'important_old_2'. Works great now.", pay: 30, perf: 10 }, lose: { text: 'Now the car park barriers are down too.', perf: -8 } },
      { icon: '☁️', label: '"It\'s a cloud issue"', win: { text: 'Everybody nodded. Nobody knows what the cloud is.', perf: 5 } } ] },
    { text: 'The CEO wants you to "put some AI in it". It is a stapler.', choices: [
      { icon: '🤖', label: 'Put AI in the stapler', odds: 0.45, win: { text: 'The stapler has raised four million in funding.', pay: 40, perf: 10 }, lose: { text: 'The stapler refuses to staple "on principle".', perf: -5 } },
      { icon: '🏷️', label: 'Put an AI sticker on it', win: { text: 'Launch party on Thursday.', perf: 7 } } ] },
    { text: 'A 2,000-line pull request lands on your desk titled "small fix".', choices: [
      { icon: '🔍', label: 'Actually read it', odds: 0.5, win: { text: "Line 1,412 was mining crypto. You're a hero, and you kept the coins.", pay: 25, perf: 12 }, lose: { text: 'You understood the code. You can never go back.', perf: 3, mood: 'haunted' } },
      { icon: '👍', label: 'LGTM', win: { text: 'Looks Good To Me. It did not look good to anyone else.', perf: -1, pay: 5 } } ] },
  ],
  art: [
    { text: 'A collector asks what your blank canvas "means". You just forgot to paint it.', choices: [
      { icon: '🧐', label: '"It means you\'re afraid."', odds: 0.5, win: { text: "He's crying. He's buying.", pay: 40, perf: 9 }, lose: { text: '"No," he said, and leaned on it, and it fell over.', perf: -4 } },
      { icon: '🎨', label: 'Quickly paint a horse', win: { text: 'It is a dog. People like dogs.', perf: 5, pay: 5 } } ] },
    { text: "The gallery's nude model has called in sick. Everyone has turned to look at you.", choices: [
      { icon: '🍇', label: 'Drop the robe', odds: 0.6, win: { text: 'Fourteen portraits. All of them very kind.', pay: 25, perf: 8, mood: 'hyped' }, lose: { text: 'They asked if you could put it back on. In unison.', mood: 'insulted', pay: 10 } },
      { icon: '🍐', label: 'Suggest a nice pear', win: { text: 'The pear was brilliant. The pear has an agent now.', perf: 5 } } ] },
    { text: "Your rival's show opens tonight. You're holding a permanent marker.", choices: [
      { icon: '🖍️', label: 'Add a tiny moustache', odds: 0.5, win: { text: 'Critics called the moustache "the only honest part".', perf: 12, mood: 'smug' }, lose: { text: 'It was a self-portrait of security.', perf: -8, pay: -10 } },
      { icon: '🥂', label: 'Drink all the free wine', win: { text: 'Fourteen glasses. That is also a kind of review.', mood: 'smug' } } ] },
  ],
  sport: [
    { text: "The mascot's passed out. It's 34 degrees. The suit is still warm, and damp.", choices: [
      { icon: '🦆', label: 'BE the duck', odds: 0.5, win: { text: 'You started a fight with a man dressed as a crab and the crowd LOVED it.', pay: 25, perf: 10 }, lose: { text: 'Never ask what was in the beak.', mood: 'itchy', perf: 3 } },
      { icon: '🪑', label: 'Prop him up on a chair', win: { text: 'Best mascot performance this season.', perf: 5 } } ] },
    { text: 'Coach hands you a "vitamin". It is the size of a lightbulb, and humming.', choices: [
      { icon: '💊', label: 'Swallow it', odds: 0.45, win: { text: 'You can see through the ball. You ARE the ball.', perf: 14, mood: 'pumped' }, lose: { text: 'It was the lightbulb.', mood: 'queasy' } },
      { icon: '🪴', label: 'Feed it to the plant', win: { text: 'The plant made the first team.', perf: 4 } } ] },
    { text: 'Last minute, one-all, and the ball is at your feet. This is not your sport.', choices: [
      { icon: '🦵', label: 'Kick it', odds: 0.4, win: { text: 'GOAL! In off a pigeon. The pigeon gets the assist.', pay: 35, perf: 12 }, lose: { text: 'Great contact. Wrong net. Wrong pitch.', perf: -6 } },
      { icon: '🤕', label: 'Fall over, screaming', win: { text: 'Penalty! You rolled for eleven minutes.', perf: 7 } } ] },
  ],
  media: [
    { text: 'You posted on the company account instead of your own. It says "feet pics later".', choices: [
      { icon: '🦶', label: 'Follow through', odds: 0.5, win: { text: 'Record engagement. The bank has never been so popular.', pay: 40, perf: 10 }, lose: { text: 'The comments were constructive. Brutally so.', mood: 'insulted', perf: -4 } },
      { icon: '🥷', label: '"We were hacked"', win: { text: "You've issued a statement about the hacker's lovely feet.", perf: 4 } } ] },
    { text: 'A brand will pay you to say you love their soup. You have tried their soup.', choices: [
      { icon: '🥣', label: 'Love the soup', odds: 0.55, win: { text: 'Not a single gag on camera. A professional.', pay: 35 }, lose: { text: 'The gag went viral.', perf: 5, pay: -5, mood: 'queasy' } },
      { icon: '🗣️', label: 'Tell the truth', win: { text: "You're trending. The soup is suing.", perf: 8 } } ] },
    { text: 'Someone has made a 40-minute video about why you are a fraud. It is very well edited.', choices: [
      { icon: '🥊', label: 'Make a 4-hour reply', odds: 0.4, win: { text: 'Nobody watched it, so everybody assumed you won.', perf: 13, mood: 'smug' }, lose: { text: 'He replied to the reply. He has charts.', perf: -5 } },
      { icon: '🍿', label: 'React to it, live', win: { text: 'You agreed with most of it.', pay: 15 } } ] },
  ],
  plumber: [
    { text: 'The customer wants to "help". He has brought his own hammer and a snorkel.', choices: [
      { icon: '🤿', label: 'Send him down', odds: 0.5, win: { text: 'He found the blockage. It was his other snorkel.', pay: 20, perf: 8 }, lose: { text: 'He is in the system now. He rings when it rains.', perf: -6 } },
      { icon: '☕', label: 'Ask him for a tea', win: { text: 'Eleven teas. You have never needed a plumber more.', perf: 4 } } ] },
    { text: 'You bend over to look under the sink. The whole family has come to watch.', choices: [
      { icon: '🍑', label: 'Give them the full moon', odds: 0.6, win: { text: 'They took a photo. It is their Christmas card.', pay: 30, mood: 'smug' }, lose: { text: 'Grandad tried to park his bike in it.', mood: 'insulted' } },
      { icon: '👖', label: 'Pull them up', win: { text: 'You have been thrown out of the Plumbers\' Union.', perf: 5 } } ] } ],
  doctor: [
    { text: 'A man has come in with something stuck somewhere. "I fell on it," he says. It is a lava lamp.', choices: [
      { icon: '🧤', label: 'Pull', odds: 0.5, win: { text: 'It still works! He asked for a minute alone with it.', pay: 25, perf: 9 }, lose: { text: 'You switched it on. He glows now.', perf: -5 } },
      { icon: '😌', label: 'Say it happens a lot', win: { text: 'He cried. He will be back on Thursday with a traffic cone.', perf: 6 } } ] },
    { text: 'You have forgotten which patient is the patient. Both are asleep. One is the cleaner.', choices: [
      { icon: '🎲', label: 'Guess', odds: 0.5, win: { text: 'Correct! The cleaner got a free tonsil check too.', perf: 10, mood: 'lucky' }, lose: { text: 'The cleaner has a wonderful new hip.', pay: -10, perf: -7 } },
      { icon: '📋', label: 'Read the chart', win: { text: 'It was a menu. You have diagnosed lasagne.', perf: 3 } } ] } ],
  funeral: [
    { text: "The family would like an open coffin. You've just put him in the wrong way up.", choices: [
      { icon: '🍑', label: 'Go with it', odds: 0.45, win: { text: '"That\'s how he\'d want to be remembered," said his wife.', pay: 30, perf: 8 }, lose: { text: 'People queued to kiss him goodbye.', perf: -8, mood: 'guilty' } },
      { icon: '🔄', label: 'Flip him during a hymn', win: { text: 'Some of them thought he was dancing.', perf: 6 } } ] },
    { text: 'You are told to say a few words. You have never met the man.', choices: [
      { icon: '🎭', label: 'Make it all up', odds: 0.5, win: { text: 'He is now a war hero with a trapeze. Not a dry eye.', pay: 25, perf: 10 }, lose: { text: 'He was a woman.', perf: -7 } },
      { icon: '🤐', label: '"A few words."', win: { text: 'Brief. Accurate. Somebody clapped.', perf: 3 } } ] } ],
  post: [
    { text: 'The parcel is buzzing. The label says "PRIVATE". The customer is the vicar.', choices: [
      { icon: '🔋', label: 'Take the batteries out', odds: 0.55, win: { text: 'It was an electric toothbrush. You still got a huge tip.', pay: 30 }, lose: { text: 'It was bees.', mood: 'itchy', perf: -3 } },
      { icon: '📢', label: 'Shout what it is at the door', win: { text: 'The whole street knows. Church is full on Sunday.', perf: 4, mood: 'guilty' } } ] },
    { text: 'There is a dog behind the gate. The sign says "Beware of the wife".', choices: [
      { icon: '🏃', label: 'Run for it', odds: 0.5, win: { text: 'In, out, only one buttock bitten.', perf: 9, pay: 10 }, lose: { text: 'The dog was lovely. The sign was right.', mood: 'slapped', perf: -3 } },
      { icon: '📝', label: '"Sorry we missed you"', win: { text: 'She was standing right there. You handed it to her.', perf: 2 } } ] } ],
  police: [
    { text: 'You have pulled over a car. There are nine clowns in it and none of them are driving.', choices: [
      { icon: '🤡', label: 'Arrest them all', odds: 0.45, win: { text: 'You only needed one cell.', pay: 20, perf: 11 }, lose: { text: 'Your handcuffs turned into a string of hankies.', perf: -5 } },
      { icon: '👋', label: 'Wave them on', win: { text: 'The car fell apart. Everybody bowed.', perf: 4 } } ] },
    { text: 'The evidence room smells amazing. There is a brownie in a bag marked "EXHIBIT B".', choices: [
      { icon: '🍫', label: 'Eat the evidence', odds: 0.4, win: { text: 'No evidence, no paperwork. Everybody went home early.', perf: 8, pay: 15 }, lose: { text: 'You spent three hours interviewing a chair.', mood: 'high', perf: -5 } },
      { icon: '🔒', label: 'Lock the door', win: { text: 'You could hear it calling your name.', perf: 6 } } ] } ],
  zoo: [
    { text: 'Two penguins have swapped enclosures with two toddlers. Nobody has complained.', choices: [
      { icon: '🐧', label: 'Swap them back', odds: 0.55, win: { text: 'You got three toddlers back. That is a problem for tomorrow.', perf: 9 }, lose: { text: 'You have sent a penguin to nursery. It is doing well.', perf: -4 } },
      { icon: '🐟', label: 'Feed everybody fish', win: { text: 'Both families left five stars.', pay: 12 } } ] },
    { text: "The gorilla's got your phone. It is texting your ex.", choices: [
      { icon: '🍌', label: 'Trade it a banana', odds: 0.5, win: { text: 'You got it back. You also have a date on Friday.', mood: 'hyped', perf: 6 }, lose: { text: 'It kept the banana, the phone and the ex.', mood: 'insulted' } },
      { icon: '🦍', label: 'Let it finish', win: { text: 'Honestly, it said it better than you did.', perf: 4 } } ] } ],
  bus: [
    { text: 'A passenger has fallen asleep on the bell. It has been ringing since Tuesday.', choices: [
      { icon: '🛑', label: 'Brake. HARD.', odds: 0.5, win: { text: 'He landed on his own stop. On his own feet.', perf: 10 }, lose: { text: 'Everybody is now sitting one row further forward.', perf: -6 } },
      { icon: '🎶', label: 'Sing along', win: { text: 'The top deck did the harmonies.', perf: 5 } } ] },
    { text: 'Somebody wants to pay with a live chicken.', choices: [
      { icon: '🐔', label: 'Ask for a bigger chicken', odds: 0.5, win: { text: 'He HAD one. You are up two chickens.', pay: 25, mood: 'lucky' }, lose: { text: 'The chicken is driving now.', perf: -5 } },
      { icon: '🥚', label: 'Give change in eggs', win: { text: 'Exact money. Very professional.', perf: 6, pay: 5 } } ] } ],
};

// ---- more of them, so a shift doesn't keep giving you the same few ----
const MORE = {
  any: [
    { text: 'The printer says "PC LOAD LETTER". Nobody knows what it means. Everyone is looking at you.', choices: [
      { icon: '🔨', label: 'Hit it', odds: 0.5, win: { text: 'It printed four hundred copies of somebody\'s divorce papers. But it printed.', perf: 7 }, lose: { text: 'It ate your lanyard. You are now part of the printer.', perf: -5 } },
      { icon: '🚶', label: 'Walk away slowly', win: { text: 'It jammed for the next person. That is the way of things.', perf: 1 } } ] },
    { text: "It's the team-building day. You've been blindfolded and told to trust Gavin.", choices: [
      { icon: '🙈', label: 'Fall backwards', odds: 0.5, win: { text: 'Gavin caught you. You have a bond now. You hate it.', perf: 8, mood: 'loved' }, lose: { text: 'Gavin was on his phone.', perf: -3, mood: 'slapped' } },
      { icon: '🍩', label: 'Sneak off to the buffet', win: { text: 'You won the doughnut round. There was no doughnut round.', mood: 'fed' } } ] },
    { text: 'The office microwave has a queue of nine people. The man at the front is heating fish.', choices: [
      { icon: '😤', label: 'Say something', odds: 0.45, win: { text: 'The whole queue applauded. He ate it cold, in shame.', perf: 6, mood: 'smug' }, lose: { text: 'He is your new boss. He starts Monday. He remembers faces.', perf: -6 } },
      { icon: '🥶', label: 'Eat yours cold', win: { text: 'Cold lasagne. Honestly? Not bad.', mood: 'fed' } } ] },
    { text: 'Someone has replied-all to the whole company with "who is this?". Four hundred people are replying "stop replying all".', choices: [
      { icon: '📧', label: 'Reply-all "STOP"', odds: 0.3, win: { text: 'It worked. You are a legend in Accounts.', perf: 10, mood: 'legend' }, lose: { text: 'You were reply number 401. IT has your name.', perf: -6 } },
      { icon: '🍿', label: 'Watch it burn', win: { text: 'Best afternoon of the year.', mood: 'hyped' } } ] },
    { text: 'Your boss is doing a "fun" quiz about the company values. You do not know the company values.', choices: [
      { icon: '🎲', label: 'Guess confidently', odds: 0.5, win: { text: '"Synergy, but kind." That WAS one. You won a mug.', perf: 8 }, lose: { text: 'You said "money". The room went quiet.', perf: -5 } },
      { icon: '🤒', label: 'Fake a cough', win: { text: 'You were sent home. You are not paid for home.', pay: -10, mood: 'rested' } } ] },
    { text: 'There is a cake in the kitchen with no card. There is a knife next to it. It feels like a trap.', choices: [
      { icon: '🍰', label: 'Have a slice', odds: 0.6, win: { text: 'It was free cake. The best kind.', mood: 'sugar' }, lose: { text: "It was Linda's retirement cake. Linda's retirement is tomorrow.", perf: -6, mood: 'guilty' } },
      { icon: '📸', label: 'Post it in the group chat', win: { text: 'Gone in four minutes. You are a hero of the people.', perf: 4 } } ] },
    { text: "You've just called your boss \"Mum\".", choices: [
      { icon: '😐', label: "Carry on like it didn't happen", odds: 0.5, win: { text: "She didn't notice. Or she did and she liked it.", perf: 3 }, lose: { text: 'She said "yes, sweetie?" and everyone heard.', perf: -2, mood: 'flop' } },
      { icon: '🤗', label: 'Lean into it', win: { text: 'She brought you a packed lunch the next day. Ham, no crusts.', perf: 5, mood: 'loved' } } ] },
    { text: 'The Wi-Fi is down and everyone has started talking to each other. It is terrifying.', choices: [
      { icon: '🔌', label: 'Fix the router', odds: 0.5, win: { text: 'Off and on again. You are a wizard.', perf: 9, mood: 'handy' }, lose: { text: 'Now the lights are off too.', perf: -4 } },
      { icon: '🗣️', label: 'Make conversation', win: { text: 'You learned Steve has a boat. Nobody wanted to know Steve has a boat.', perf: 2 } } ] },
    { text: "You've fallen asleep at your desk. You wake up with a keyboard printed on your face and three people watching.", choices: [
      { icon: '🧘', label: '"I was meditating"', odds: 0.5, win: { text: "Now there's a lunchtime meditation club and you run it.", perf: 8, mood: 'rested' }, lose: { text: 'You were drooling on the quarterly report.', perf: -6 } },
      { icon: '😴', label: 'Go back to sleep', win: { text: 'Twenty more minutes. Worth every penny they docked.', pay: -8, mood: 'rested' } } ] },
    { text: 'A man in a suit you have never seen before asks you what you do here.', choices: [
      { icon: '💼', label: 'Explain your job with confidence', odds: 0.45, win: { text: 'He was the owner. You got a raise for "clarity".', pay: 20, perf: 10 }, lose: { text: "You couldn't actually explain it. Neither could he. He's looking into it.", perf: -7 } },
      { icon: '🤷', label: '"Honestly? No idea."', win: { text: 'He nodded. "Same." You\'re friends now.', perf: 3 } } ] },
    { text: "Someone's brought a dog to work. It's sat on your chair. It's not moving.", choices: [
      { icon: '🐶', label: 'Work on the floor with it', win: { text: 'Best shift of your life. You got nothing done.', perf: -2, mood: 'loved' } },
      { icon: '🦴', label: 'Bribe it off with a sausage roll', odds: 0.6, win: { text: 'It moved. It took the sausage roll. It took the cushion.', perf: 4 }, lose: { text: "Now it's sat on you.", perf: -2, mood: 'loved' } } ] },
    { text: 'Your work crush has asked if you want to "grab a coffee".', choices: [
      { icon: '☕', label: 'Play it cool', odds: 0.5, win: { text: 'Smooth. Charming. Nobody saw you trip over the bin.', perf: 3, mood: 'loved' }, lose: { text: 'They said "enjoy your coffee". You said "you too".', mood: 'flop' } },
      { icon: '📋', label: '"Is this a meeting?"', win: { text: "It is now. There's an agenda. You did this.", perf: 6 } } ] },
    { text: 'Payroll has accidentally paid you twice this month.', choices: [
      { icon: '🤫', label: 'Say nothing', odds: 0.5, win: { text: 'Nobody noticed. You bought a nice lamp.', pay: 40, mood: 'lucky' }, lose: { text: 'They noticed. They took it back. Plus "admin".', pay: -20 } },
      { icon: '😇', label: 'Tell them', win: { text: "They said thank you and took it back. That's it. That's the story.", perf: 6, mood: 'saint' } } ] },
    { text: 'The vending machine has your crisps stuck on the edge. They are dangling. They are mocking you.', choices: [
      { icon: '👊', label: 'Shake the machine', odds: 0.5, win: { text: 'Crisps AND a free Twix. Justice.', mood: 'lucky' }, lose: { text: "The machine fell on you. HR has a form for this now. You're why.", perf: -5 } },
      { icon: '🪙', label: 'Buy another to knock it down', win: { text: 'Now there are two stuck. This is how it gets you.', pay: -2, mood: 'robbed' } } ] },
  ],
  chef: [
    { text: "A food blogger at table four photographs every course for twenty minutes. Then complains it's cold.", choices: [
      { icon: '🔥', label: 'Bring the next one out on fire', odds: 0.45, win: { text: 'It went viral. "Theatrical." Booked up for a year.', pay: 30, perf: 12, mood: 'hyped' }, lose: { text: 'Their eyebrows went viral.', perf: -8 } },
      { icon: '📵', label: 'Hide their phone in a soufflé', win: { text: 'They found it on bite three. Five stars, for "surprise".', perf: 6 } } ] },
    { text: 'You have run out of chips. It is a chip shop.', choices: [
      { icon: '🥔', label: 'Cut potatoes really fast', odds: 0.5, win: { text: 'Like lightning. Still nine fingers, which is fine.', perf: 10 }, lose: { text: 'You served crisps and called them "chips, Belgian".', pay: -10, perf: -4 } },
      { icon: '🍝', label: 'Serve spaghetti, but chunky', win: { text: 'Nobody noticed. Nobody ever notices.', perf: 3 } } ] },
    { text: 'The head chef is crying into the bouillabaisse. It is too salty now. It was already too salty.', choices: [
      { icon: '🫂', label: 'Comfort him', win: { text: 'He told you about his divorce. And his secret gravy. You know the gravy now.', perf: 8, mood: 'loved' } },
      { icon: '🍞', label: 'Add bread till it soaks it up', odds: 0.5, win: { text: "It's soup-bread now. On the menu at 🪙14.", pay: 20, perf: 6 }, lose: { text: "Now it's a salty brick.", perf: -4 } } ] },
    { text: 'A man has asked for his steak "well done, but pink".', choices: [
      { icon: '🥩', label: 'Do your best', odds: 0.4, win: { text: 'You found the exact moment. Science. He wept.', pay: 25, perf: 10 }, lose: { text: 'It is grey. It is also, somehow, raw.', perf: -6 } },
      { icon: '🎨', label: 'Paint it pink', win: { text: 'Beetroot juice. "Exactly how I like it."', perf: 5, mood: 'smug' } } ] },
    { text: "You've set fire to a tea towel. It's spreading to another tea towel.", choices: [
      { icon: '🧯', label: 'Put it out like a pro', odds: 0.55, win: { text: "One hand. Didn't even look. The whole kitchen saw.", perf: 9, mood: 'proud' }, lose: { text: 'You used the oil. The OIL.', perf: -9, mood: 'ick' } },
      { icon: '🥩', label: 'Flambé something on it', win: { text: "Steak Tea Towel. It's on the specials board now.", perf: 4 } } ] },
  ],
  tech: [
    { text: 'The CEO wants "AI" in the toaster. You make banking software.', choices: [
      { icon: '🤖', label: 'Put AI in the toaster', odds: 0.4, win: { text: 'The toaster writes poems on the bread now. Investors are FRANTIC.', pay: 40, perf: 12 }, lose: { text: 'The toaster has opinions. It hates the CEO.', perf: -8 } },
      { icon: '🏷️', label: 'Just put a sticker on it', win: { text: '"Now with AI." Sales up 300%.', perf: 6, mood: 'smug' } } ] },
    { text: 'Someone has asked you to "quickly" fix their printer. You are a software engineer.', choices: [
      { icon: '🖨️', label: 'Fix it anyway', odds: 0.5, win: { text: 'It works. You are the printer person forever now.', perf: 5, mood: 'handy' }, lose: { text: 'It printed your search history.', perf: -6, mood: 'ick' } },
      { icon: '🙅', label: '"Have you tried turning it off?"', win: { text: 'They did. It worked. You are a god.', perf: 4 } } ] },
    { text: "You've been in a stand-up meeting for ninety minutes. Nobody's sat down. Gavin is talking about his weekend.", choices: [
      { icon: '🪑', label: 'Sit down in protest', odds: 0.4, win: { text: "Everyone sat. It's a sit-down now. It ended in four minutes.", perf: 9, mood: 'smug' }, lose: { text: "You sat on the CTO's dog.", perf: -6 } },
      { icon: '😐', label: 'Nod for another hour', win: { text: 'Gavin went to the coast. The coast was fine.', perf: 2 } } ] },
    { text: "Your code works and you don't know why.", choices: [
      { icon: '🔍', label: 'Find out why', odds: 0.35, win: { text: 'Brilliant. Elegant. You understand computers now.', perf: 10, mood: 'proud' }, lose: { text: 'You looked too hard. It stopped working.', perf: -8 } },
      { icon: '🚢', label: 'Ship it', win: { text: '"// don\'t touch this". It\'ll outlive you.', perf: 5 } } ] },
    { text: "There's a bug only on the CEO's phone. His phone is from 2009.", choices: [
      { icon: '📱', label: 'Fix it for one phone', odds: 0.5, win: { text: 'He said "perfect". It is still broken for everyone else.', perf: 10 }, lose: { text: "Now it's broken for HIM and everyone else.", perf: -6 } },
      { icon: '🎁', label: 'Buy him a new phone', win: { text: "He loves it. You're out of pocket and a legend.", pay: -15, perf: 9 } } ] },
  ],
  art: [
    { text: "A man wants a portrait of his cat as a Tudor king. He's paying cash. Upfront. A lot.", choices: [
      { icon: '🐈', label: 'Paint His Majesty', odds: 0.6, win: { text: "King Biscuits the Eighth. Your finest work. It's in a museum (his house).", pay: 40, perf: 8 }, lose: { text: 'The cat looks like Henry. Henry looks like a cat. Refunded.', pay: -15 } },
      { icon: '🙄', label: "Say that's beneath you", win: { text: 'He went to the next artist. That artist has a pool now.', perf: 2 } } ] },
    { text: "Somebody leaned on your sculpture and now it's a different sculpture.", choices: [
      { icon: '🗿', label: 'Say it was meant to', odds: 0.6, win: { text: '"Interactive." The price went up.', pay: 25, perf: 6 }, lose: { text: "It falls over again. And again. They're timing it.", perf: -5 } },
      { icon: '😭', label: 'Cry in public', win: { text: "Somebody filmed it. It's your most popular work yet.", perf: 7, mood: 'catharsis' } } ] },
    { text: "Your gallery has hung your painting upside down. It's selling better that way.", choices: [
      { icon: '🔄', label: 'Turn it the right way', win: { text: 'Nobody bought it. Integrity is expensive.', perf: 3, mood: 'proud' } },
      { icon: '🙃', label: 'Paint everything upside down now', odds: 0.5, win: { text: 'A new period. Critics call it your "flip".', pay: 30, perf: 10 }, lose: { text: 'They hung those the right way up. Everything is wrong.', perf: -5 } } ] },
    { text: "You've run out of blue. The painting is of the sea.", choices: [
      { icon: '🟢', label: 'Make it a green sea', odds: 0.5, win: { text: '"Bold. Toxic. Now." Sold to a man in a cape.', pay: 25, perf: 8 }, lose: { text: "It looks like soup. It IS soup now. You've renamed it.", perf: -3 } },
      { icon: '🫐', label: 'Crush some blueberries', win: { text: 'Smells nice. Wasps everywhere.', perf: 4 } } ] },
    { text: 'A child at your gallery says "I could do that".', choices: [
      { icon: '🖌️', label: 'Hand them a brush', odds: 0.4, win: { text: "They could not do that. You're vindicated. You also feel bad.", perf: 7, mood: 'smug' }, lose: { text: "They could do that. Better. Their mum's selling it.", perf: -6, mood: 'flop' } },
      { icon: '🍦', label: 'Bribe them with ice cream', win: { text: '"Actually, this is very hard to do."', perf: 3 } } ] },
  ],
  sport: [
    { text: 'The coach says you need to "want it more". You have no idea what "it" is.', choices: [
      { icon: '😤', label: 'Want it more', odds: 0.5, win: { text: 'You wanted it so hard you won something. A cup? A small one.', perf: 10, mood: 'pumped' }, lose: { text: 'You pulled something wanting it.', perf: -5 } },
      { icon: '🥤', label: 'Want a squash', win: { text: 'Orange. Lovely. The coach is disappointed again.', mood: 'fed' } } ] },
    { text: 'The team mascot has had a few and is starting a fight with the other mascot.', choices: [
      { icon: '🥊', label: 'Back up your mascot', odds: 0.45, win: { text: 'The badger beat the eagle. Morale is through the roof.', perf: 9, mood: 'hyped' }, lose: { text: 'You got bitten by a man in a badger suit.', perf: -5 } },
      { icon: '📸', label: 'Film it', win: { text: 'Best thing that happened all season.', perf: 4 } } ] },
    { text: "It's the drug test. You had a cold and flu tablet this morning. And a pre-workout. And something Brad gave you.", choices: [
      { icon: '🧪', label: 'Go in confident', odds: 0.5, win: { text: "Clean! Brad's thing was a Tic Tac.", perf: 8 }, lose: { text: "Brad's thing was NOT a Tic Tac.", pay: -20, perf: -10 } },
      { icon: '🏃', label: 'Run', win: { text: "Fastest you've ever run. They've offered you a contract.", perf: 6, mood: 'wired' } } ] },
    { text: "You've been subbed on with two minutes left. Your shorts are on backwards.", choices: [
      { icon: '⚽', label: 'Play anyway', odds: 0.4, win: { text: 'You scored with your knee. Nobody mentions the shorts.', perf: 14, mood: 'legend' }, lose: { text: 'You touched the ball once. Into your own net.', perf: -8 } },
      { icon: '🩳', label: 'Fix them on the pitch', win: { text: 'The crowd went wild. For the wrong reasons.', perf: 2, mood: 'flop' } } ] },
    { text: 'Your sponsor is a pie company and you have to eat one on camera. At half time.', choices: [
      { icon: '🥧', label: 'Eat the whole pie', odds: 0.5, win: { text: '"Mmm, steak." You played the second half beautifully. Heavily.', pay: 30, perf: 5 }, lose: { text: 'You saw it again in the second half.', perf: -6, mood: 'queasy' } },
      { icon: '😋', label: 'Fake a bite', win: { text: 'They noticed. "Our pies are FOR EATING."', pay: -5, perf: 2 } } ] },
  ],
  media: [
    { text: 'Your post is going viral for the wrong reason: a crumb on your top lip. The crumb has its own account now.', choices: [
      { icon: '🍪', label: 'Embrace the crumb', odds: 0.5, win: { text: "Crumb merch. You've made more than in your whole career.", pay: 40, perf: 10 }, lose: { text: "The crumb's got a better agent than you.", perf: -5, mood: 'flop' } },
      { icon: '🧻', label: 'Delete everything', win: { text: 'The internet never forgets. But it moves on fast.', perf: 2 } } ] },
    { text: "You're live. Your mum has wandered into shot in her dressing gown.", choices: [
      { icon: '👋', label: '"Say hi, Mum!"', odds: 0.6, win: { text: "She's more popular than you now. Book deal pending.", perf: 9, mood: 'loved' }, lose: { text: 'She told everyone about the bed-wetting.', perf: -6 } },
      { icon: '📴', label: 'End the stream', win: { text: '"Bye guys!" She waved anyway.', perf: 1 } } ] },
    { text: 'A brand has sent you a hoverboard to review. You have never been on a hoverboard.', choices: [
      { icon: '🛹', label: 'Review it live', odds: 0.4, win: { text: 'You did a flip. It was an accident. 2 million views.', pay: 30, perf: 12 }, lose: { text: 'You did a flip. Into the pond. Still 2 million views.', perf: 6, mood: 'soggy' } },
      { icon: '📝', label: 'Review it from the box', win: { text: '"Lovely box. 5 stars." The brand is fine with it.', pay: 10 } } ] },
    { text: "Someone has dug up a tweet you wrote in 2011. It's about soup. It's very strong about soup.", choices: [
      { icon: '🙏', label: 'Do a tearful apology video', odds: 0.5, win: { text: 'You cried in a grey hoodie. The soup community forgives you.', perf: 8 }, lose: { text: "You said \"soup\" again in the apology. It's worse.", perf: -8 } },
      { icon: '🍜', label: 'Double down on soup', win: { text: 'The soup people love you. There are a LOT of soup people.', perf: 6, mood: 'smug' } } ] },
    { text: "You're interviewing a celebrity. You don't know who they are.", choices: [
      { icon: '🎤', label: 'Bluff it', odds: 0.45, win: { text: '"So... you, eh?" They said it was their best interview ever.', perf: 10 }, lose: { text: "You asked how the swimming's going. They're a chef.", perf: -6 } },
      { icon: '🗣️', label: '"Who are you?"', win: { text: 'Refreshing. They told you, at length. Great content.', perf: 5 } } ] },
  ],
  plumber: [
    { text: "There's something stuck in the U-bend. It's looking at you.", choices: [
      { icon: '🧤', label: 'Reach in', odds: 0.5, win: { text: 'A wedding ring! And a frog. The customer wants the frog back.', pay: 25, perf: 9 }, lose: { text: "It was a crab. It's still on your finger.", perf: -4, mood: 'ick' } },
      { icon: '🪠', label: 'Plunge it back where it came from', win: { text: "It's next door's problem now.", perf: 3, mood: 'guilty' } } ] },
    { text: 'The customer is watching you work. Very closely. Breathing on your neck.', choices: [
      { icon: '🔧', label: 'Explain every step', odds: 0.5, win: { text: "They learned so much they'll never need you again. Great tip, though.", pay: 15, perf: 5 }, lose: { text: 'They kept correcting you. They were right.', perf: -4, mood: 'insulted' } },
      { icon: '🍵', label: 'Ask for a cup of tea', win: { text: 'Gone ten minutes. Came back with biscuits. Heaven.', perf: 4, mood: 'fed' } } ] },
    { text: "You've turned the water off. You've turned the wrong water off. The whole street is shouting.", choices: [
      { icon: '🏃', label: 'Turn it back on, fast', odds: 0.55, win: { text: 'Off for twenty seconds. Nobody can prove it was you.', perf: 4 }, lose: { text: 'You turned the gas off as well.', perf: -8 } },
      { icon: '🤷', label: 'Blame the council', win: { text: 'Everyone believed you. Everyone always believes that.', perf: 3, mood: 'smug' } } ] },
    { text: "The bath you're fitting doesn't fit. It's a big bath. It's a small bathroom.", choices: [
      { icon: '🔨', label: 'Make it fit', odds: 0.4, win: { text: "You moved a wall. It's a bath-bedroom now. They love it.", pay: 40, perf: 10, mood: 'proud' }, lose: { text: 'The bath is in the garden now. Permanently.', pay: -20, perf: -6 } },
      { icon: '🛁', label: 'Fit it standing up', win: { text: '"It\'s a shower now," you said. They nodded slowly.', perf: 2 } } ] },
    { text: 'A 3am emergency call-out. The "emergency" is a dripping tap.', choices: [
      { icon: '💸', label: 'Charge the night rate', odds: 0.6, win: { text: 'Triple time for one washer. A beautiful washer.', pay: 40, mood: 'smug' }, lose: { text: 'They paid in coins. All 2p.', pay: 5, mood: 'robbed' } },
      { icon: '😴', label: 'Fix it in your pyjamas', win: { text: "They complimented the pyjamas. You're back in bed by four.", perf: 5 } } ] },
    { text: "There's a squirrel living in the boiler. It has made it lovely.", choices: [
      { icon: '🐿️', label: 'Evict it gently', odds: 0.5, win: { text: 'It left. It took the thermostat. Fair enough.', perf: 7 }, lose: { text: "It came at you. It's got a family.", perf: -4, mood: 'slapped' } },
      { icon: '🏠', label: 'Fit a squirrel flap', win: { text: "You're the only plumber in town who does that. It's a niche.", perf: 6, pay: 10 } } ] },
  ],
  doctor: [
    { text: 'A man has come in with a jar stuck on his head. He says he "doesn\'t know how".', choices: [
      { icon: '🫙', label: 'Twist', odds: 0.5, win: { text: "Pop. He's free. He's keeping the lid.", perf: 9 }, lose: { text: 'Now his head is stuck in a slightly different way.', perf: -5 } },
      { icon: '🧈', label: 'Butter', win: { text: 'Slow, but it worked. He smells of toast.', perf: 6 } } ] },
    { text: "You've been awake for thirty-one hours. The patient is talking. Possibly. Or the curtain is.", choices: [
      { icon: '☕', label: 'Fourth coffee', odds: 0.5, win: { text: 'You can hear colours. You diagnosed it perfectly.', perf: 10, mood: 'wired' }, lose: { text: 'You prescribed the curtain antibiotics.', perf: -7 } },
      { icon: '😴', label: 'Nap on the spare bed', win: { text: 'A nurse woke you by checking your pulse.', perf: 1, mood: 'rested' } } ] },
    { text: 'A patient has Googled their symptoms. They are sure they have a rare tropical disease. They have a cold.', choices: [
      { icon: '🩺', label: 'Explain gently', odds: 0.5, win: { text: "They trust you more than Google now. That's rare.", perf: 9 }, lose: { text: 'They want a second opinion. From Google.', perf: -3, mood: 'insulted' } },
      { icon: '🍊', label: 'Prescribe an orange', win: { text: 'They went away happy. With an orange.', perf: 5 } } ] },
    { text: 'The hospital has run out of gloves. You have a surgery in ten minutes.', choices: [
      { icon: '🧤', label: 'Use oven gloves', odds: 0.35, win: { text: "The steadiest hands you've ever had. Somehow.", perf: 12, mood: 'proud' }, lose: { text: "You couldn't pick up anything smaller than a cat.", perf: -8 } },
      { icon: '🛍️', label: 'Run to the shop', win: { text: 'Yellow washing-up gloves. Very festive surgery.', pay: -5, perf: 6 } } ] },
    { text: "Someone's ringing the bell on every bed. It's the same man. He's very fast for a broken leg.", choices: [
      { icon: '🏃', label: 'Chase him', odds: 0.4, win: { text: "Caught him. The leg wasn't broken. He just likes bells.", perf: 9 }, lose: { text: 'Now YOUR leg is broken.', perf: -6 } },
      { icon: '🔕', label: 'Unplug all the bells', win: { text: 'Peaceful. Probably dangerous. Peaceful.', perf: 3, mood: 'rested' } } ] },
    { text: "You're giving a talk to medical students. You've no notes. You've got a skeleton.", choices: [
      { icon: '💀', label: 'Make the skeleton talk', odds: 0.5, win: { text: 'Best lecture of the year. Bones had great timing.', perf: 10, mood: 'hyped' }, lose: { text: 'Its jaw fell off mid-joke. Two students fainted.', perf: -5 } },
      { icon: '📺', label: 'Put a video on', win: { text: 'The video was about sharks. They learned about sharks.', perf: 2 } } ] },
  ],
  funeral: [
    { text: "The deceased's two wives have both turned up. Neither knew about the other.", choices: [
      { icon: '🕊️', label: 'Seat them far apart', odds: 0.5, win: { text: "They met at the buffet anyway. They're best friends now.", perf: 10 }, lose: { text: 'They met at the buffet. There was a sausage roll fight.', perf: -6 } },
      { icon: '🍿', label: 'Let it play out', win: { text: 'Best funeral this year. The vicar said so.', perf: 5 } } ] },
    { text: "The hearse won't start. The service starts in ten minutes.", choices: [
      { icon: '💪', label: 'Push it', odds: 0.5, win: { text: 'Everyone helped. Very moving. Literally.', perf: 9, mood: 'proud' }, lose: { text: 'It rolled. You chased it. It got there first.', perf: -5 } },
      { icon: '🚌', label: 'Get the bus', win: { text: "The 47. Everyone paid their own fare. He'd have liked that.", perf: 4 } } ] },
    { text: "You're reading the eulogy. You've brought the wrong eulogy. It's for a dog.", choices: [
      { icon: '📜', label: 'Read it anyway', odds: 0.4, win: { text: '"He was a good boy." Not a dry eye in the house.', perf: 12, mood: 'catharsis' }, lose: { text: '"He loved chasing postmen." His son is a postman.', perf: -7 } },
      { icon: '🎤', label: 'Make one up', win: { text: '"He was a man. Of the people. With legs." Short and sweet.', perf: 4 } } ] },
    { text: 'The deceased asked for a "fun" funeral. There\'s a bouncy castle shaped like a coffin.', choices: [
      { icon: '🏰', label: 'Have a bounce', odds: 0.6, win: { text: 'Everyone had a bounce. Even Gran. Especially Gran.', perf: 10, mood: 'hyped' }, lose: { text: 'You bounced into the vicar.', perf: -5 } },
      { icon: '🎈', label: 'Hand out balloons', win: { text: 'Some went up. Some went pop. Very symbolic.', perf: 5 } } ] },
    { text: "You're sure you just heard a knock from inside the coffin.", choices: [
      { icon: '🔨', label: 'Knock back', odds: 0.5, win: { text: "It was a pipe. Probably. You won't sleep, but it was a pipe.", perf: 3, mood: 'haunted' }, lose: { text: "It knocked back. Twice. You've resigned, in your head.", perf: -3, mood: 'haunted' } },
      { icon: '🎶', label: 'Turn the organ up', win: { text: 'Louder than any knocking. Very moving. Very loud.', perf: 4 } } ] },
    { text: "A man at the wake keeps telling everyone he's the deceased's long-lost son. He's forty years too old.", choices: [
      { icon: '🔍', label: 'Ask him questions', odds: 0.5, win: { text: 'He was after the sandwiches. You gave him a plate and he left.', perf: 7 }, lose: { text: "He WAS family. The deceased's uncle. Awkward.", perf: -5, mood: 'guilty' } },
      { icon: '🥪', label: 'Give him sandwiches', win: { text: "He's been to nine funerals this week. He reviews them.", perf: 4 } } ] },
  ],
  post: [
    { text: 'A dog has your trouser leg. It has a good grip. It has done this before.', choices: [
      { icon: '🦴', label: 'Offer it the parcel', odds: 0.5, win: { text: 'It took the parcel and went inside. Delivered, technically.', perf: 8 }, lose: { text: 'It took the parcel AND the trousers.', perf: -5, mood: 'flop' } },
      { icon: '🏃', label: 'Carry on with it attached', win: { text: "It did the whole round with you. It's your dog now, sort of.", perf: 4, mood: 'loved' } } ] },
    { text: 'The address on this parcel just says "Steve, the big house".', choices: [
      { icon: '🏠', label: 'Find the big house', odds: 0.45, win: { text: 'Found it. Steve cried. It was his kidney.', perf: 12 }, lose: { text: 'Wrong Steve. This Steve has your number now.', perf: -4 } },
      { icon: '🗑️', label: '"Left in a safe place"', win: { text: "The safe place is your shed. It's getting full.", perf: 2, mood: 'guilty' } } ] },
    { text: "You've got 200 parcels and an hour. The van's satnav has started speaking French.", choices: [
      { icon: '🚐', label: 'Follow the French', odds: 0.4, win: { text: 'It knew a shortcut. Done in forty minutes. Merci.', perf: 12, pay: 10 }, lose: { text: 'You are now in Dover.', perf: -8 } },
      { icon: '🗺️', label: 'Use a paper map', win: { text: 'Slower. More romantic. You saw a heron.', perf: 4 } } ] },
    { text: "The parcel you're carrying is buzzing. And it's warm.", choices: [
      { icon: '📦', label: 'Deliver it as normal', odds: 0.6, win: { text: 'Bees. A nice lady wanted bees. She gave you honey.', perf: 6, mood: 'fed' }, lose: { text: "Bees. A nice lady wanted bees. The bees didn't want her.", perf: -5, mood: 'itchy' } },
      { icon: '👂', label: 'Have a listen', win: { text: "It's an electric toothbrush. Someone left it on.", perf: 2 } } ] },
    { text: "A man answers the door naked and signs for his parcel like it's nothing.", choices: [
      { icon: '😐', label: 'Professional face', odds: 0.6, win: { text: 'Not a flicker. He tipped you a fiver.', pay: 10, perf: 5, mood: 'proud' }, lose: { text: 'You looked. He saw you look. You both know.', mood: 'ick' } },
      { icon: '🏃', label: 'Throw it and leave', win: { text: 'It hit him. Gently. Signed for.', perf: 2 } } ] },
    { text: 'Someone is waiting at the window for their parcel. You\'ve already written the "Sorry we missed you" card.', choices: [
      { icon: '📝', label: 'Post the card anyway', odds: 0.5, win: { text: "They didn't notice. Saved forty minutes.", perf: 5, mood: 'smug' }, lose: { text: 'They chased you down the road in their slippers.', perf: -6 } },
      { icon: '🔔', label: 'Actually knock', win: { text: 'They were SO happy. You forgot people could be.', perf: 7 } } ] },
  ],
  police: [
    { text: "A man has stolen a single grape from the supermarket. He's confessed. He's crying.", choices: [
      { icon: '🚔', label: 'Arrest him', odds: 0.5, win: { text: 'Four hours of paperwork. The grape was evidence. You ate the evidence.', perf: 6 }, lose: { text: 'It was a raisin. Wrong crime.', perf: -4 } },
      { icon: '🍇', label: 'Buy him a bunch', win: { text: "He's a changed man. He goes to church now.", perf: 5, mood: 'saint' } } ] },
    { text: "You've locked yourself in the back of your own police car.", choices: [
      { icon: '📞', label: 'Radio for help', odds: 0.4, win: { text: "They came. They laughed. They'll laugh at the Christmas party too.", perf: 2 }, lose: { text: 'Your radio is in the front.', perf: -6, mood: 'flop' } },
      { icon: '🦶', label: 'Kick the window out', win: { text: "You're paying for that. But you're free.", pay: -15, perf: 3 } } ] },
    { text: "A goose is blocking a roundabout and won't move. Traffic is backed up for miles.", choices: [
      { icon: '🦢', label: 'Reason with it', odds: 0.4, win: { text: 'It left. You were on the news: "The Goose Whisperer".', perf: 12, mood: 'legend' }, lose: { text: 'It went for you. It went for your hat. It has your hat.', perf: -6 } },
      { icon: '🚧', label: 'Put cones round it', win: { text: "It's a roundabout inside a roundabout now. Traffic adjusted.", perf: 5 } } ] },
    { text: "You're undercover at a party. Someone asks what you do for work.", choices: [
      { icon: '🕶️', label: '"I\'m a... normal man"', odds: 0.4, win: { text: 'They believed you. You made the arrest and got a vol-au-vent.', perf: 12 }, lose: { text: 'Your radio said "come in, Officer" in front of everyone.', perf: -8 } },
      { icon: '🍹', label: 'Just enjoy the party', win: { text: 'Great party. No arrests. Great party.', mood: 'partied' } } ] },
    { text: 'An old lady is reporting her cat missing. The cat is on her head.', choices: [
      { icon: '🐱', label: 'Point it out gently', odds: 0.6, win: { text: 'She laughed so hard she had to sit down. Tea and cake.', perf: 7, mood: 'fed' }, lose: { text: "She says that's a DIFFERENT cat. She's right.", perf: -2 } },
      { icon: '📝', label: 'Take a full statement', win: { text: 'Three pages. The cat signed it.', perf: 4 } } ] },
    { text: 'The station has run out of biscuits. The sergeant is looking at you.', choices: [
      { icon: '🚨', label: 'Blue lights to the shop', odds: 0.5, win: { text: 'Hobnobs in four minutes. Promoted, unofficially.', perf: 9 }, lose: { text: 'The shop got robbed while you were in it. You had to arrest yourself, briefly.', perf: -4 } },
      { icon: '🍞', label: 'Offer toast', win: { text: "Toast is not biscuits. But it's respectful.", perf: 3 } } ] },
  ],
  zoo: [
    { text: "The penguins escaped. You've counted them back in. There's one too many.", choices: [
      { icon: '🐧', label: 'Find the impostor', odds: 0.45, win: { text: 'It was a child in a coat. Returned to the gift shop.', perf: 10 }, lose: { text: 'You took a real penguin to the gift shop.', perf: -5 } },
      { icon: '🤷', label: 'Keep the extra one', win: { text: 'Free penguin. Nobody asked questions.', perf: 3, mood: 'lucky' } } ] },
    { text: 'The monkeys have got hold of a phone. They are ordering pizza.', choices: [
      { icon: '📱', label: 'Get the phone back', odds: 0.4, win: { text: 'Done. Mostly. They kept a slice.', perf: 9 }, lose: { text: 'They threw a crust. And other things.', perf: -5, mood: 'ick' } },
      { icon: '🍕', label: 'Let them have the pizza', win: { text: 'Happiest monkeys in the country. The bill came to you.', pay: -10, mood: 'loved' } } ] },
    { text: "The lion hasn't eaten in two days. He's looking at you with a lot of interest.", choices: [
      { icon: '🥩', label: 'Feed him by hand', odds: 0.5, win: { text: 'Gentle as a kitten. A big kitten.', perf: 10, mood: 'proud' }, lose: { text: 'He took the meat and the sleeve.', perf: -5 } },
      { icon: '🍔', label: 'Throw a burger over', win: { text: "He liked it. He's on burgers now. The vet's cross.", perf: 2 } } ] },
    { text: "A school trip wants to know what the elephant's poo is for.", choices: [
      { icon: '💩', label: 'Show them', odds: 0.5, win: { text: 'Paper! You made paper! They wrote a poem on it.', perf: 9 }, lose: { text: 'A child stood in it and then got the rest of the class.', perf: -4, mood: 'ick' } },
      { icon: '🌱', label: '"It makes the flowers grow"', win: { text: "They're taking some home. For Mum.", perf: 5 } } ] },
    { text: 'The sloth has been on the same branch for three days. The visitors want a refund.', choices: [
      { icon: '🪵', label: 'Give it a nudge', odds: 0.4, win: { text: 'It moved one arm. The crowd went wild.', perf: 10, mood: 'hyped' }, lose: { text: 'It took a week to turn and look at you. With hate.', perf: -3 } },
      { icon: '🎭', label: 'Put on a sloth suit and move', win: { text: 'They loved you. Nobody asked about the real one.', perf: 6 } } ] },
    { text: "The parrot has learned your boss's voice. It's giving everyone the day off.", choices: [
      { icon: '🦜', label: 'Take the day off', odds: 0.5, win: { text: 'Nobody noticed. The parrot runs the zoo now. Better, honestly.', pay: 5, mood: 'rested' }, lose: { text: 'Your boss came in. The parrot blamed you. In your voice.', perf: -7 } },
      { icon: '🍪', label: 'Teach it something nicer', win: { text: 'It says "you\'re doing great" now. Morale is up.', perf: 7 } } ] },
  ],
  bus: [
    { text: 'There is a man on the top deck playing the bagpipes. He has been for an hour.', choices: [
      { icon: '🎤', label: 'Ask him to stop', odds: 0.45, win: { text: 'He stopped. Everyone clapped. Then he started again.', perf: 6 }, lose: { text: 'He played louder. He played AT you.', perf: -3, mood: 'insulted' } },
      { icon: '💃', label: 'Drive in time', win: { text: "Smoothest route you've ever done. You're a better driver with pipes.", perf: 7 } } ] },
    { text: 'Someone has left a full roast dinner on the back seat. It is still warm.', choices: [
      { icon: '🍗', label: 'Eat it at the depot', odds: 0.6, win: { text: "Gran's gravy. You could tell. You cried a bit.", mood: 'fed' }, lose: { text: 'Its owner was still on the bus. Under the seat. Watching.', perf: -4, mood: 'guilty' } },
      { icon: '📦', label: 'Lost property', win: { text: "Lost property is full of roasts. It's a Sunday thing.", perf: 4 } } ] },
    { text: 'A hen party has got on. They want you to drive to Benidorm.', choices: [
      { icon: '🌴', label: '"Next stop, Benidorm!"', odds: 0.3, win: { text: 'You got as far as the bypass. They tipped you and gave you a sash.', pay: 30, perf: -2, mood: 'partied' }, lose: { text: "They're not getting off. It's their bus now.", perf: -6 } },
      { icon: '🚌', label: 'Stick to the route', win: { text: 'They sang the whole way. Two of them proposed.', perf: 5 } } ] },
    { text: "The bus is stuck under a low bridge. You've just noticed the sign.", choices: [
      { icon: '🫧', label: 'Let the tyres down', odds: 0.5, win: { text: 'It squeezed under. Everyone ducked. It was beautiful.', perf: 10, mood: 'handy' }, lose: { text: "It's a convertible now.", perf: -10 } },
      { icon: '📞', label: 'Call the depot', win: { text: 'They sent a smaller bus. Everyone moved over. It took an hour.', perf: 2 } } ] },
    { text: "Somebody wants to bring a sofa on. A whole sofa. They've bought it a ticket.", choices: [
      { icon: '🛋️', label: 'Let it on', odds: 0.5, win: { text: 'Best seat on the bus. Four strangers shared it.', perf: 8 }, lose: { text: 'The sofa got stuck in the door. Maybe forever.', perf: -6 } },
      { icon: '🙅', label: '"No sofas"', win: { text: "They came back with an armchair. You let that on. You're not a monster.", perf: 4 } } ] },
    { text: "The night bus. Someone's asleep on you. They're drooling. They're holding your hand.", choices: [
      { icon: '🤫', label: 'Let them sleep', win: { text: 'They woke at the depot, kissed your hand and left. You feel loved.', mood: 'loved' } },
      { icon: '📢', label: '"LAST STOP!"', odds: 0.6, win: { text: "They leapt up and got off. It wasn't their stop. Too late.", perf: 4 }, lose: { text: 'They were sick on the gearstick.', perf: -4, mood: 'ick' } } ] },
  ],
};
for (const [k, v] of Object.entries(MORE)) (k === 'any' ? ANY : BY_CAREER[k]).push(...v);

/** The situations in a shift: one from your own line of work, one from anywhere. None you've just had. */
export function planShift(career) {
  const a = fresh(BY_CAREER[career] || ANY, c => c.text);
  return [a, fresh([...ANY, ...(BY_CAREER[career] || [])].filter(c => c !== a), c => c.text)];
}
export const SHIFTS = { ANY, BY_CAREER };
