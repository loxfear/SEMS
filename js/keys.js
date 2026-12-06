// Your character's key (its 12-letter code), kept safe without an account:
// - the characters this phone has played are remembered on it, so switching back is one tap (no code needed)
// - "Save to my passwords" puts the key in the phone's own password manager (iCloud Keychain, Google Password
//   Manager), under the character's name, behind Face ID; a new phone, or the iPhone Home Screen app (which doesn't
//   share storage with Safari), offers it back when you tap the key field
// Nothing extra goes to our server, and the key never goes in a link.

const LIST = 'll.chars';
const fmt = (c) => String(c).replace(/(.{4})(?=.)/g, '$1-');
const clean = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** The characters this phone has played, newest first: [{ code, name, money, at }] */
export function knownChars() {
  try { return (JSON.parse(localStorage.getItem(LIST)) || []).filter(c => c && /^[A-Z0-9]{12}$/.test(c.code)); } catch { return []; }
}
export function rememberChar({ code, name, money }) {
  if (!/^[A-Z0-9]{12}$/.test(code || '') || !name) return;
  const l = knownChars().filter(c => c.code !== code);
  l.unshift({ code, name: String(name).slice(0, 16), money: money | 0, at: Date.now() });
  try { localStorage.setItem(LIST, JSON.stringify(l.slice(0, 8))); } catch { /* private mode */ }
}
export function forgetChar(code) {
  try { localStorage.setItem(LIST, JSON.stringify(knownChars().filter(c => c.code !== code))); } catch { /* private mode */ }
}

// ----- the sheet (save / load) -----
let panel = null;
function sheet(html) {
  if (!panel) {
    panel = document.createElement('div'); panel.id = 'keyPanel'; panel.hidden = true;
    panel.addEventListener('click', (e) => { if (e.target === panel || e.target.closest('[data-x]')) close(); });
    document.body.append(panel);
    // where the save form "goes" (nothing is sent: the fields have no names): submitting a form is what makes the
    // phone offer to save the password
    const sink = document.createElement('iframe'); sink.name = 'keySink'; sink.hidden = true; sink.title = '';
    document.body.append(sink);
  }
  panel.innerHTML = `<div class="sheet">${html}</div>`;
  panel.hidden = false;
  return panel;
}
function close() { if (panel) panel.hidden = true; }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const eye = (inp, btn) => btn.addEventListener('click', () => { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; btn.textContent = show ? '🙈' : '👁️'; });

/** Save this character's key in the phone's passwords. */
export function openSaveKey(name, code, toast = () => {}) {
  const el = sheet(`
    <div class="sheet-head"><h1>🔑 Save ${esc(name)}'s key</h1><button type="button" class="secondary" data-x aria-label="Close">✕</button></div>
    <div class="why">Your phone keeps it with its passwords (behind Face ID) and offers it back when you play on a new phone, or from the Home Screen. No account, and it only goes where your passwords already go.</div>
    <form class="keyform" action="saved.html" method="get" target="keySink" autocomplete="on">
      <label>Character<input autocomplete="username" value="${esc(name)}" spellcheck="false"></label>
      <label>Key<span class="keyrow"><input type="password" autocomplete="new-password" value="${esc(fmt(code))}" spellcheck="false"><button type="button" class="secondary eye" aria-label="Show">👁️</button></span></label>
      <button type="submit" class="primary">🔑 Save to my passwords</button>
    </form>
    <div class="why small">When your phone asks, tap <b>Save</b>. Nothing? Check it's not set to never save for this site.</div>`);
  const form = el.querySelector('form'), [user, pass] = form.querySelectorAll('input');
  eye(pass, form.querySelector('.eye'));
  form.addEventListener('submit', async (e) => {
    if (window.PasswordCredential && navigator.credentials?.store) { // Chrome, Android: ask directly
      e.preventDefault();
      try { await navigator.credentials.store(new window.PasswordCredential({ id: user.value || name, password: clean(pass.value), name: user.value || name })); toast('🔑 Saved. Your phone will offer it when you need it.'); close(); return; }
      catch { form.submit(); } // (fall back to the form)
    }
    setTimeout(() => { close(); toast('🔑 If your phone offered to save it, you\'re set.', 3500); }, 600); // (Safari: the submit is the cue)
  });
}

/** Load a character with its key: the phone offers saved keys, or type one. onCode(code) → true if it worked. */
export function openLoadKey(onCode, known = []) {
  const el = sheet(`
    <div class="sheet-head"><h1>🔑 I already have a character</h1><button type="button" class="secondary" data-x aria-label="Close">✕</button></div>
    ${known.length ? '<div class="known"></div>' : ''}
    <div class="why">Tap the key box: your phone offers the keys it saved. Or type the 12-letter code.</div>
    <form class="keyform" autocomplete="on">
      <label>Character<input autocomplete="username" placeholder="(your phone fills this in)" spellcheck="false"></label>
      <label>Key<span class="keyrow"><input type="password" autocomplete="current-password" placeholder="ABCD-EFGH-JKLM" spellcheck="false" autocapitalize="characters"><button type="button" class="secondary eye" aria-label="Show">👁️</button></span></label>
      <button type="submit" class="primary">Load</button>
    </form>`);
  const form = el.querySelector('form'), pass = form.querySelectorAll('input')[1];
  eye(pass, form.querySelector('.eye'));
  // (step aside while main.js asks "switch to …?", and come back if it didn't work or you stayed)
  const ask = async (code) => { el.hidden = true; if (!(await onCode(code))) el.hidden = false; };
  const box = el.querySelector('.known');
  for (const c of known) { // the ones this phone already knows: one tap
    const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary wide'; b.textContent = `🔁 ${c.name} · 🪙${c.money}`;
    b.addEventListener('click', () => ask(c.code));
    box.append(b);
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (clean(pass.value).length !== 12) { pass.focus(); return; }
    ask(clean(pass.value));
  });
  if (window.PasswordCredential && navigator.credentials?.get) { // Chrome, Android: offer the saved one straight away
    navigator.credentials.get({ password: true, mediation: 'optional' }).then((c) => { if (c?.password && !pass.value) { pass.value = c.password; form.querySelector('input').value = c.id || ''; } }).catch(() => {});
  }
}
