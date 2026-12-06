// Getting the game onto the Home Screen: full screen, no browser bars, and (on an iPhone) the only way to get
// notifications. Android and desktop Chrome/Edge can install it in one tap (the browser's own prompt, caught in
// index.html before it goes by); everywhere else there's no way for a page to do it, so it shows how, step by step,
// for the browser you're in. Offered once in a while (not on your first minutes, never twice in a day, three times
// at most) and always from ☰ Me.

const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // (iPads say they're Macs)
const android = /Android/.test(ua);
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
/** Can we help here? (a desktop with no install prompt: not really worth it) */
export const canInstall = () => !installed() && (!!window.__installPrompt || ios || android);

const KEY = 'll.install';
const seen = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const remember = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...seen(), ...o })); } catch { /* private mode */ } };

/** The steps for this browser: [icon, text] */
function steps() {
  if (ios) {
    const safari = !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
    return [
      ['⬆️', safari ? 'Tap the Share button. It\'s at the bottom of Safari (on newer iPhones, tap ••• first, then Share).'
        : 'Tap the Share button (next to the address bar, or under the ••• menu).'],
      ['➕', 'Scroll down and tap “Add to Home Screen”. Not there? Tap “More” or “Edit Actions” and add it.'],
      ['✅', 'Tap “Add”. Then open Mind the Neighbours from your Home Screen, like any other app.'],
    ];
  }
  if (android) {
    return [
      ['⋮', 'Tap the browser menu (the three dots, top right; in Samsung Internet, the menu button at the bottom).'],
      ['📲', 'Tap “Add to Home screen” or “Install app”.'],
      ['✅', 'Tap “Add” or “Install”. Then open Mind the Neighbours from your Home Screen.'],
    ];
  }
  return [['📲', 'Look for the install icon at the right of the address bar, or “Install” in the browser menu.']];
}

let panel = null;
function sheet() {
  if (panel) return panel;
  panel = document.createElement('div'); panel.id = 'installPanel'; panel.hidden = true;
  panel.innerHTML = `<div class="sheet">
    <div class="sheet-head"><h1>📲 Add Mind the Neighbours to your Home Screen</h1><button type="button" class="secondary" data-x aria-label="Close">✕</button></div>
    <div class="why">It opens full screen like a proper app, no browser bars, and it can tell you when a friend turns up.</div>
    <ol class="steps"></ol>
    <button type="button" class="primary" data-go></button>
  </div>`;
  panel.addEventListener('click', (e) => {
    if (e.target === panel || e.target.closest('[data-x]')) close();
  });
  document.body.append(panel);
  return panel;
}
function close() { if (panel) panel.hidden = true; }

/** Install it: the browser's own prompt where there is one, otherwise how to do it here. */
export async function openInstall() {
  const p = window.__installPrompt;
  if (p) {
    window.__installPrompt = null; // (each one can only be used once)
    try { p.prompt(); const { outcome } = await p.userChoice; remember({ done: outcome === 'accepted' }); return; } catch { /* fall through: show the steps */ }
  }
  const el = sheet(), list = el.querySelector('.steps'), go = el.querySelector('[data-go]');
  list.replaceChildren(...steps().map(([icon, text]) => {
    const li = document.createElement('li'), ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = icon;
    const t = document.createElement('span'); t.textContent = text; // (one piece, even when an emoji in it becomes a picture)
    li.append(ic, t); return li;
  }));
  // iPhone: the Home Screen app doesn't share storage with Safari, so it starts with no character. Save the key first
  // and the app's "I already have a character" offers it back (see keys.js).
  const save = ios && saveKey?.();
  if (save) {
    const li = document.createElement('li'), ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = '🔑';
    const t = document.createElement('span'); t.textContent = 'First, save your key, so the Home Screen app can find your character. ';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary inline'; b.textContent = 'Save my key';
    b.addEventListener('click', () => { close(); save(); });
    t.append(b); li.append(ic, t); list.prepend(li);
  }
  go.textContent = 'Got it'; go.onclick = close;
  el.hidden = false;
}
let saveKey = null;
/** main.js: fn() → a function that opens "save your key" (or null if there's no character yet). */
export function onSaveKey(fn) { saveKey = fn; }

/** The nudge, now and then: a little card at the top; tap for how. */
export function maybeNudge() {
  if (!canInstall()) return;
  const s = seen(), now = Date.now();
  if (s.done || (s.times || 0) >= 3 || now - (s.at || 0) < 864e5) return;
  remember({ at: now, times: (s.times || 0) + 1 });
  const card = document.createElement('div'); card.id = 'installNudge';
  card.innerHTML = '<span class="ic">📲</span><span class="txt"><b>Play it like an app</b><small>Add Mind the Neighbours to your Home Screen</small></span><button type="button" class="primary" data-go>How</button><button type="button" class="secondary" data-x aria-label="Not now">✕</button>';
  const gone = () => { card.classList.add('out'); setTimeout(() => card.remove(), 400); };
  card.querySelector('[data-go]').onclick = () => { gone(); openInstall(); };
  card.querySelector('[data-x]').onclick = gone;
  document.body.append(card);
  setTimeout(gone, 20000);
}

// Installed from the browser's own menu (or our prompt): no more asking
addEventListener('appinstalled', () => { remember({ done: true }); close(); });
