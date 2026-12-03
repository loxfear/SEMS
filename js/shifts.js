// What happens during a work shift: three situations, each with a choice. Pure data + helpers (no DOM).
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
};

/** Three situations for a shift: two from your own line of work, one from any workplace. */
export function planShift(career, rnd = Math.random) {
  const take = (a, n) => [...a].map(x => [rnd(), x]).sort((p, q) => p[0] - q[0]).slice(0, n).map(p => p[1]);
  return take([...take(BY_CAREER[career] || ANY, 2), ...take(ANY, 1)], 3);
}
export const SHIFTS = { ANY, BY_CAREER };
export const SHIFT_AT = [12, 45, 78]; // seconds into the shift
