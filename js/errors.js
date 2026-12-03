// Crash reports: any uncaught error on a player's device is sent (once per distinct message, at most 5 a session)
// to the insert-only `client_errors` table, so problems on phones can be found without a console.
// Only the error itself, the game version and the browser go out: no names, codes or anything about the player.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const seen = new Set();
let sent = 0;
export const lastErrors = []; // (shown in the 📊 stats overlay)

function ver() {
  try { return (JSON.parse(localStorage.getItem('ll.files') || '{}')['js/main.js'] || '?').slice(0, 40); } catch { return '?'; }
}

export function report(err, where = '') {
  const msg = String((where ? where + ': ' : '') + (err?.message || err)).slice(0, 500);
  lastErrors.unshift(msg); lastErrors.length = Math.min(lastErrors.length, 3);
  if (seen.has(msg) || sent >= 5 || location.hostname === 'localhost') return;
  seen.add(msg); sent++;
  fetch(`${SUPABASE_URL}/rest/v1/client_errors`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ msg, stack: String(err?.stack || '').slice(0, 2000), ver: ver(), ua: navigator.userAgent.slice(0, 200) }),
  }).catch(() => {});
}

addEventListener('error', e => report(e.error || e.message));
addEventListener('unhandledrejection', e => report(e.reason, 'promise'));
