import { createClient } from '@supabase/supabase-js';

const EVENTS = ['move', 'pose', 'state', 'chat', 'social', 'build', 'layout', 'ask', 'answer', 'think', 'aoe', 'party', 'round', 'sim', 'pev', 'pact', 'npcsay', 'npchold', 'npcleave', 'npcvisit'];

/**
 * Thin wrapper around a Supabase Realtime channel.
 * - presence: who is in the lot (name + look)
 * - broadcast: movement, poses, chat, social interactions
 */
export class Net {
  constructor() { this.online = false; this.channel = null; }

  /** The Supabase client, created on first use (also before joining a room). */
  ensureClient(url, key) {
    if (!this.client && url && key) {
      this.client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { params: { eventsPerSecond: 20 } },
      });
    }
    return this.client;
  }

  connect({ url, key, room, id, profile, on }) {
    this.id = id; this.on = on; this.profile = profile;
    if (!url || !key) { on.status('solo'); return; }
    on.status('connecting');
    try {
      this.ensureClient(url, key);
      const ch = this.client.channel('lot-' + room, {
        config: { broadcast: { self: false }, presence: { key: id } },
      });
      for (const ev of EVENTS) {
        ch.on('broadcast', { event: ev }, ({ payload }) => {
          if (payload && typeof payload.id === 'string' && payload.id !== id) on.message(ev, payload);
        });
      }
      ch.on('presence', { event: 'sync' }, () => {
        const list = [];
        for (const [k, metas] of Object.entries(ch.presenceState())) {
          if (k === id || !metas.length) continue;
          const m = metas[metas.length - 1];
          list.push({ id: k, name: m.name, look: m.look, pid: m.pid, title: m.title, traits: m.traits, home: m.home, since: m.since });
        }
        on.presence(list);
      });
      ch.on('presence', { event: 'join' }, ({ key: k }) => { if (k !== id) on.joined(k); });
      ch.subscribe(async (status, err) => {
        if (status === 'SUBSCRIBED') {
          this.online = true;
          await ch.track(profile());
          on.status('online');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          this.online = false;
          if (err) console.warn('Realtime:', status, err);
          on.status('offline');
        }
      });
      this.channel = ch;
    } catch (e) {
      console.error(e); on.status('offline');
    }
  }

  send(event, payload) {
    if (!this.online) return;
    this.channel.send({ type: 'broadcast', event, payload: { ...payload, id: this.id } });
  }

  retrack() { if (this.online) this.channel.track(this.profile()); this.townTrack(); }

  // ----- town: one channel for everybody, so friends can find each other in any house -----
  joinTown({ url, key, id, me, on }) {
    if (!url || !key || this.town) return;
    this.ensureClient(url, key);
    this.townMe = me; this.townOn = on; this.townId = id;
    const ch = this.client.channel('town', { config: { broadcast: { self: false }, presence: { key: id } } });
    ch.on('broadcast', { event: 'friend' }, ({ payload }) => { if (payload && typeof payload.from === 'string') on.friend(payload); });
    ch.on('presence', { event: 'sync' }, () => {
      const list = [];
      for (const [k, metas] of Object.entries(ch.presenceState())) {
        if (k === id || !metas.length) continue;
        const m = metas[metas.length - 1];
        list.push({ pid: m.pid, name: m.name, room: m.room });
      }
      on.sync(list);
    });
    ch.subscribe(async (status) => { if (status === 'SUBSCRIBED') { this.townOnline = true; await ch.track(me()); } });
    this.town = ch;
  }
  townTrack() { if (this.townOnline) this.town.track(this.townMe()); }
  /** Friend requests and answers: { to, from, name, kind: 'req' | 'yes' | 'no' | 'bye' } */
  townSend(payload) {
    if (!this.townOnline) return false;
    this.town.send({ type: 'broadcast', event: 'friend', payload });
    return true;
  }

  // ----- house storage (table `lots`, see supabase/setup.sql) -----
  async loadLot(code) {
    if (!this.client) return { error: 'offline' };
    try {
      const { data, error } = await this.client.from('lots').select('layout').eq('code', code).maybeSingle();
      return { data: data?.layout ?? null, error };
    } catch (error) { return { error }; }
  }
  // ----- characters (see supabase/players.sql) -----
  async getPlayer(code) {
    if (!this.client) return { error: 'offline' };
    try { const { data, error } = await this.client.rpc('get_player', { p_code: code }); return { data, error }; }
    catch (error) { return { error }; }
  }
  async savePlayer(code, data) {
    if (!this.client) return { error: 'offline' };
    try { const { error } = await this.client.rpc('save_player', { p_code: code, p_data: data }); return { error }; }
    catch (error) { return { error }; }
  }

  // Saved through save_lot (see supabase/lots_lock.sql): your character code says whether you live there. Visitors
  // can only leave and clear mess and gifts; anything else comes back denied (and stays on this device).
  async saveLot(code, layout, player) {
    if (!this.client) return { error: 'offline' };
    try {
      const { data, error } = await this.client.rpc('save_lot', { p_code: code, p_player: player || '', p_layout: layout });
      return { error, denied: data === 'denied' };
    } catch (error) { return { error }; }
  }
}
