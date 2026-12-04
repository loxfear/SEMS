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

/** The situations in a shift: one from your own line of work, one from anywhere. None you've just had. */
export function planShift(career) {
  const a = fresh(BY_CAREER[career] || ANY, c => c.text);
  return [a, fresh([...ANY, ...(BY_CAREER[career] || [])].filter(c => c !== a), c => c.text)];
}
export const SHIFTS = { ANY, BY_CAREER };
