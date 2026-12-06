// Mind the Neighbours: push notifications to players who aren't in the game right now.
// The game calls this with the sender's secret character code, who to tell and what kind of thing happened.
// The text is written here (never taken from the caller), and each kind is rate-limited per sender and recipient.
// Keys: the VAPID key pair lives in the locked push_config table; phones' subscriptions in push_subs.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const KINDS: Record<string, { mins: number; title: (n: string) => string; body: string; tag?: string }> = {
  online: { mins: 180, title: (n) => `🟢 ${n} is online`, body: 'Come and say hi. Or hide behind the sofa. Your call.' },
  doorstep: { mins: 10, title: (n) => `📦 ${n} left something on your doorstep`, body: "It's waiting by the mailbox." },
  prank: { mins: 10, title: () => "📦 Something's been left on your doorstep", body: 'Nobody saw who. Well. Karen did.' },
  visit: { mins: 30, title: (n) => `🚪 ${n} is at your house`, body: 'Touching your stuff, probably.' },
  ask: { mins: 5, title: (n) => `💌 ${n} wants to ask you something`, body: "It's about you two. Come and find them." },
  dumped: { mins: 60, title: (n) => `💔 ${n} has ended things with you`, body: 'They kept the telly.' },
};
const DAY_MAX = 25; // pushes per recipient per day, whatever they are

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  let input: { code?: string; to?: string[]; kind?: string };
  try { input = await req.json(); } catch { return reply(400, { error: 'bad json' }); }
  const kind = KINDS[input.kind || ''];
  const to = Array.isArray(input.to) ? [...new Set(input.to.filter((p) => typeof p === 'string' && /^[a-z0-9]{6,16}$/.test(p)))].slice(0, 30) : [];
  if (!kind || !to.length || !/^[A-Z0-9]{12}$/.test(String(input.code || '').toUpperCase())) return reply(400, { error: 'bad request' });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: me } = await db.from('players').select('data').eq('code', String(input.code).toUpperCase()).maybeSingle();
  const from = me?.data?.pid, name = String(me?.data?.name || 'Somebody').slice(0, 16);
  if (!from) return reply(403, { error: 'who are you' });

  const { data: cfg } = await db.from('push_config').select('k, v');
  const key = Object.fromEntries((cfg || []).map((r: { k: string; v: string }) => [r.k, r.v]));
  webpush.setVapidDetails('https://loxfear.github.io/SEMS/', key.vapid_public, key.vapid_private);

  const { data: subs } = await db.from('push_subs').select('pid, sub').in('pid', to.filter((p) => p !== from));
  let sent = 0;
  for (const s of subs || []) {
    const since = new Date(Date.now() - kind.mins * 60000).toISOString(), day = new Date(Date.now() - 86400000).toISOString();
    const { count: recent } = await db.from('push_log').select('*', { count: 'exact', head: true }).eq('to_pid', s.pid).eq('from_pid', from).eq('kind', input.kind).gte('at', since);
    if (recent) continue;
    const { count: today } = await db.from('push_log').select('*', { count: 'exact', head: true }).eq('to_pid', s.pid).gte('at', day);
    if ((today || 0) >= DAY_MAX) continue;
    try {
      await webpush.sendNotification(s.sub, JSON.stringify({ title: kind.title(name), body: kind.body, tag: input.kind + ':' + from }), { TTL: 6 * 3600 });
      await db.from('push_log').insert({ to_pid: s.pid, from_pid: from, kind: input.kind });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subs').delete().eq('pid', s.pid); // (the phone unsubscribed)
      else console.error('push failed', code, String(e).slice(0, 200));
    }
  }
  await db.from('push_log').delete().lt('at', new Date(Date.now() - 3 * 86400000).toISOString()); // (keep the log small)
  return reply(200, { sent });
});
