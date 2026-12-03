// First steps for new players: one small thing at a time, each with a bit of pay. Pure data.
// `on` = the events goals and trophies use.
export const STEPS = [
  { icon: '🧹', text: 'Haul out some junk', on: 'cleaned', pay: 40, how: 'Your house is a dump. Tap a pile of junk (the black bags are a good start) and pick the 🧹 broom. You might even find cash in it.' },
  { icon: '🔧', text: 'Fix something broken', on: 'repaired', pay: 60, how: 'Grimy furniture can be fixed for a third of the price of a new one. Tap it and pick the 🔧. Missing something completely? Buy it in 🔨 build mode.' },
  { icon: '💬', text: 'Talk to a neighbour', on: 'act:npcchat', pay: 40, how: "People walk past on the pavement in front of your house. Tap one and make small talk. They'll remember you." },
  { icon: '💼', text: 'Look for a job', on: 'act:findjob', pay: 60, how: 'Tap a working computer and pick "Look for a job". No computer? Fix yours, or buy one in 🔨 build mode.' },
  { icon: '🚌', text: 'Survive a work shift', on: 'work', pay: 80, how: 'Tap the 📫 mailbox and go to work, between 6 AM and 8 PM. One shift a day. Being fed, rested and in a good mood gets you promoted.' },
  { icon: '🎉', text: 'Throw a house party', on: 'party', pay: 100, how: 'Tap your stereo (or buy one in 🔨 build mode) and pick "Throw a house party". Dance and pour drinks to keep it going, and good luck with your floor.' },
];
/** How far someone is: players from before these existed have nothing left to learn. */
export const sanitizeStep = (v, newcomer) => (Number.isInteger(v) && v >= 0 ? Math.min(v, STEPS.length) : newcomer ? 0 : STEPS.length);
