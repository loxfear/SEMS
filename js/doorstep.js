// The doorstep: things you leave at somebody else's house for them to find later, whether they're playing or not.
// Pure data + helpers (no DOM).
//   type  the thing that lands outside (see CATALOG)      from: true = it says who it's from
//   got   what happens to whoever opens it: { text, needs, mood, money, fx, junk }

export const LEAVINGS = {
  note: { icon: '✉️', label: 'A note', cost: 0, type: 'doornote', from: true },
  cash: { icon: '🎁', label: 'A present: cash', cost: 50, type: 'parcel', from: true, got: { text: "🪙50, in coins, in a sock. It's a nice sock.", money: 50 } },
  cake: { icon: '🎂', label: 'A present: cake', cost: 15, type: 'parcel', from: true, got: { text: 'A homemade cake. Only one fingerprint in the icing.', needs: { hunger: 40, fun: 10 }, mood: 'fed' } },
  glitter: { icon: '✨', label: '"A present": glitter bomb', cost: 20, type: 'parcel', got: { text: "Glitter. Everywhere. You'll be finding it at your own funeral.", needs: { hygiene: -25 }, fx: 'glitter' } },
  jar: { icon: '🫙', label: '"A present": a jar of something', cost: 15, type: 'parcel', got: { text: 'The label said DO NOT SNIFF. You sniffed.', needs: { hygiene: -15 }, mood: 'queasy' } },
  raccoon: { icon: '🦝', label: '"A present": a live raccoon', cost: 35, type: 'parcel', got: { text: 'It was a raccoon. It was not happy about the postage.', needs: { energy: -10 }, mood: 'itchy', junk: 'stain' } },
  bag: { icon: '🔥', label: 'A burning bag of you-know-what', cost: 20, type: 'firebag' },
  rolls: { icon: '🧻', label: 'Bog-roll the whole garden', cost: 30, type: 'bogroll', n: 4 },
  gnome: { icon: '🍑', label: 'A gnome with his trousers down', cost: 45, type: 'gnome' },
};
export const LEFT_MAX = 3;   // how many of yours can be waiting at one house (a whole garden of bog roll counts as one go)
export const SNITCH = 10;    // what Karen charges to tell you who it was

/** What's remembered about something left on a doorstep: { k: which of the above, p: who (public id), n: their name, m: the note } */
export function sanitizeLeft(b) {
  if (!b || typeof b !== 'object' || !Object.hasOwn(LEAVINGS, b.k) || !/^[a-z0-9]{6,16}$/.test(b.p || '')) return null;
  const out = { k: b.k, p: b.p, n: String(b.n || 'Somebody').slice(0, 16) };
  if (b.k === 'note') out.m = String(b.m || '').slice(0, 120);
  return out;
}
export const SNITCH_LINES = [
  (n) => `"${n}. 2:14 AM. Dark coat, no shame. I have photos."`,
  (n) => `"It was ${n}. They waved at me. WAVED."`,
  (n) => `"${n}. I'd know that waddle anywhere."`,
];
