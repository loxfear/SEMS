// Notifications while you're away: friends coming online, things left on your doorstep, people at your house.
// The phone subscribes once (☰ Me → 🔔); the subscription is saved against your character with its secret code
// (save_push_sub in Supabase), and supabase/functions/notify sends the pushes (it writes the text itself and
// rate-limits them). sw.js shows them.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

// (the public half of the key pair the notify function signs with: it's meant to be public)
const VAPID_PUBLIC = 'BPnO3d0MsDd8AqftEYJ71Wr4I61THZf7ow7JHIM11m0OhTyIv2A84jYcBrMPm6y8TVMQaFjXtYVVuN_7g85GWe4';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

/** 'on' | 'off' | 'denied' | 'install' (an iPhone needs the game on its Home Screen first) | 'unsupported' */
export async function pushState() {
  if (ios() && !standalone()) return 'install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

const keyBytes = (b64) => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - b64.length % 4) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/** Ask for permission (must run from a tap), subscribe this phone and save it against the character. */
export async function enablePush(client, code) {
  if (!supported()) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const reg = await navigator.serviceWorker.register('sw.js');
  await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) });
  const { data, error } = await client.rpc('save_push_sub', { p_code: code, p_sub: sub.toJSON() });
  return !error && data ? 'on' : 'error';
}

export async function disablePush(client, code) {
  const reg = supported() && await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  if (sub) await sub.unsubscribe().catch(() => {});
  await client?.rpc('save_push_sub', { p_code: code, p_sub: null });
  return 'off';
}

/** On start: if this phone is subscribed, save it again (the character's code may have changed, or the phone's
 *  subscription may have been renewed). */
export async function refreshPush(client, code) {
  if (!client || !supported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  if (sub) await client.rpc('save_push_sub', { p_code: code, p_sub: sub.toJSON() });
}

/** Tell these players (who aren't in the game) that something happened. Fire and forget. */
export function notifyAway(code, to, kind) {
  if (!to.length || !code) return;
  fetch(`${SUPABASE_URL}/functions/v1/notify`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
    body: JSON.stringify({ code, to, kind }), keepalive: true,
  }).catch(() => {});
}
