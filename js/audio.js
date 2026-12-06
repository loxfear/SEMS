// All sound is synthesized with the Web Audio API — no audio files.
// Sound.play(name, vol) for one-shots, Sound.loop(key, name, vol) for things that keep going
// (showers, sizzling pans, squeaky beds), and a little generative lo-fi soundtrack.

const MODES = ['all', 'sfx', 'off'];
const STORE = 'littlelives.sound';

export class Sound {
  constructor() {
    this.mode = MODES.includes(localStorage.getItem(STORE)) ? localStorage.getItem(STORE) : 'all';
    this.ctx = null;
    this.loops = new Map(); // key -> { name, gain, stop, timer }
    this.night = false;
  }

  /** Browsers only allow audio after a tap, so this runs on the first pointerdown. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.connect(this.master);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyMode();
    this.startMusic();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend(); else ctx.resume();
    });
  }

  get icon() { return { all: '🔊', sfx: '🔈', off: '🔇' }[this.mode]; }
  get label() { return { all: 'Sound and music on', sfx: 'Music off, sounds on', off: 'Muted' }[this.mode]; }
  cycle() {
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
    localStorage.setItem(STORE, this.mode);
    this.applyMode();
  }
  applyMode() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.mode === 'off' ? 0 : 0.9, t, 0.05);
    this.music.gain.setTargetAtTime(this.mode === 'all' ? 0.55 : 0, t, 0.3);
  }
  get ready() { return this.ctx && this.mode !== 'off'; }

  // ---------- building blocks ----------
  out(vol, dest = this.sfx) {
    const g = this.ctx.createGain(); g.gain.value = vol; g.connect(dest); return g;
  }
  env(param, t, attack, hold, release, peak) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.setValueAtTime(peak, t + attack + hold);
    param.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  }
  tone({ type = 'sine', f0, f1 = f0, dur = 0.2, vol = 0.3, at = 0, attack = 0.005, dest, vib = 0, vibRate = 0, filter }) {
    const ctx = this.ctx, t = ctx.currentTime + at;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    if (vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = vibRate; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency);
      l.start(t); l.stop(t + dur + 0.05);
    }
    const g = ctx.createGain();
    this.env(g.gain, t, attack, Math.max(0, dur - attack - 0.05), 0.05, vol);
    let node = o;
    if (filter) { const f = ctx.createBiquadFilter(); f.type = filter.type; f.frequency.value = filter.f; f.Q.value = filter.q ?? 1; node.connect(f); node = f; }
    node.connect(g); g.connect(dest || this.sfx);
    o.start(t); o.stop(t + dur + 0.1);
  }
  noise({ dur = 0.1, vol = 0.3, at = 0, type = 'bandpass', f0 = 1000, f1 = f0, q = 1, attack = 0.003, dest }) {
    const ctx = this.ctx, t = ctx.currentTime + at;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    this.env(g.gain, t, attack, Math.max(0, dur - attack - 0.04), 0.04, vol);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }

  // ---------- one-shots ----------
  play(name, vol = 1, dest) {
    if (!this.ready || vol <= 0.01) return;
    const R = Math.random, d = dest;
    switch (name) {
      case 'step': this.noise({ dur: 0.05, vol: 0.07 * vol, type: 'lowpass', f0: 700, f1: 250, dest: d }); break;
      case 'pop': this.tone({ f0: 720, f1: 380, dur: 0.07, vol: 0.12 * vol, dest: d }); break;
      case 'tick': this.tone({ type: 'triangle', f0: 1500, dur: 0.03, vol: 0.06 * vol, dest: d }); break;
      case 'blip': this.tone({ f0: 880, f1: 1050, dur: 0.07, vol: 0.1 * vol, dest: d }); break;
      case 'coin':
        this.tone({ type: 'square', f0: 988, dur: 0.07, vol: 0.07 * vol, dest: d });
        this.tone({ type: 'square', f0: 1319, dur: 0.22, vol: 0.07 * vol, at: 0.07, dest: d }); break;
      case 'cash':
        this.noise({ dur: 0.08, vol: 0.2 * vol, type: 'highpass', f0: 3000, dest: d });
        this.tone({ type: 'triangle', f0: 1568, dur: 0.25, vol: 0.12 * vol, at: 0.06, dest: d }); break;
      case 'jingle':
        [523, 659, 784, 1047].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.18, vol: 0.13 * vol, at: i * 0.09, dest: d })); break;
      case 'ding':
        this.tone({ f0: 880, dur: 0.25, vol: 0.18 * vol, dest: d });
        this.tone({ f0: 1175, dur: 0.4, vol: 0.18 * vol, at: 0.18, dest: d }); break;
      case 'fart': {
        // never the same fart twice
        const len = 0.35 + R() * 1.1, base = 55 + R() * 60;
        this.tone({ type: 'sawtooth', f0: base * (1.2 + R() * 0.5), f1: base, dur: len, vol: 0.5 * vol, vib: 15 + R() * 30, vibRate: 18 + R() * 25, filter: { type: 'lowpass', f: 500 + R() * 300, q: 4 }, dest: d });
        this.noise({ dur: len * 0.9, vol: 0.18 * vol, type: 'bandpass', f0: 180 + R() * 120, q: 2, dest: d });
        if (R() < 0.35) this.tone({ type: 'sawtooth', f0: base * 2, f1: base * 4.5, dur: 0.18, vol: 0.25 * vol, at: len, filter: { type: 'lowpass', f: 1400 }, dest: d });
        break;
      }
      case 'burp':
        this.tone({ type: 'sawtooth', f0: 120 + R() * 30, f1: 85, dur: 0.7, vol: 0.4 * vol, vib: 12, vibRate: 9, filter: { type: 'bandpass', f: 550, q: 2 }, dest: d }); break;
      case 'slap':
        this.noise({ dur: 0.07, vol: 0.9 * vol, type: 'highpass', f0: 1800, dest: d });
        this.tone({ f0: 160, f1: 60, dur: 0.08, vol: 0.4 * vol, dest: d }); break;
      case 'knock': // three knuckles on a wooden door
        for (const at of [0, 0.17, 0.34]) {
          this.noise({ dur: 0.05, vol: 0.5 * vol, type: 'lowpass', f0: 900, at, dest: d });
          this.tone({ f0: 140, f1: 90, dur: 0.07, vol: 0.55 * vol, at, dest: d });
        } break;
      case 'kiss':
        this.tone({ f0: 500, f1: 900, dur: 0.16, vol: 0.18 * vol, dest: d });
        this.noise({ dur: 0.03, vol: 0.4 * vol, type: 'highpass', f0: 2500, at: 0.16, dest: d }); break;
      case 'flush':
        this.noise({ dur: 2.2, vol: 0.35 * vol, type: 'bandpass', f0: 500, f1: 1800, q: 0.7, attack: 0.1, dest: d });
        for (let i = 0; i < 6; i++) this.tone({ f0: 220 + R() * 300, f1: 120, dur: 0.12, vol: 0.12 * vol, at: 0.8 + i * 0.22, dest: d });
        break;
      case 'scream':
        this.tone({ type: 'sawtooth', f0: 420, f1: 880, dur: 1.3, vol: 0.28 * vol, vib: 25, vibRate: 7, filter: { type: 'bandpass', f: 1300, q: 1.5 }, attack: 0.05, dest: d }); break;
      case 'cry':
        for (let i = 0; i < 3; i++) this.tone({ type: 'triangle', f0: 560 - i * 40, f1: 380, dur: 0.35, vol: 0.14 * vol, vib: 18, vibRate: 11, at: i * 0.45, dest: d }); break;
      case 'laugh':
        for (let i = 0; i < 4; i++) this.tone({ type: 'sawtooth', f0: 330 - i * 15, f1: 260, dur: 0.12, vol: 0.14 * vol, filter: { type: 'bandpass', f: 900, q: 3 }, at: i * 0.16, dest: d }); break;
      case 'grumble':
        for (let i = 0; i < 5; i++) this.tone({ type: 'sawtooth', f0: 140 + R() * 60, dur: 0.13, vol: 0.18 * vol, filter: { type: 'bandpass', f: 700, q: 3 }, at: i * 0.15, dest: d }); break;
      case 'crack': // can of beer
        this.noise({ dur: 0.05, vol: 0.5 * vol, type: 'highpass', f0: 2000, dest: d });
        this.noise({ dur: 0.6, vol: 0.2 * vol, type: 'highpass', f0: 5000, f1: 3000, at: 0.04, dest: d }); break;
      case 'munch':
        for (let i = 0; i < 4; i++) this.noise({ dur: 0.07, vol: 0.25 * vol, type: 'bandpass', f0: 1200 + R() * 800, q: 2, at: i * 0.22, dest: d }); break;
      case 'pee': this.noise({ dur: 2.5, vol: 0.15 * vol, type: 'bandpass', f0: 3200, f1: 2600, q: 3, attack: 0.2, dest: d }); break;
      case 'chatter':
        for (let i = 0; i < 4; i++) this.tone({ type: 'triangle', f0: 300 + R() * 250, dur: 0.09, vol: 0.06 * vol, filter: { type: 'bandpass', f: 1000, q: 2 }, at: i * 0.13, dest: d }); break;
      case 'thunder': // a crack, then a long rumble
        this.noise({ dur: 0.25, vol: 0.35 * vol, type: 'lowpass', f0: 2400, f1: 600, dest: d });
        this.noise({ dur: 2.8, vol: 0.4 * vol, type: 'lowpass', f0: 220, f1: 60, attack: 0.15, at: 0.1, dest: d }); break;
      case 'buildPlace': this.tone({ type: 'triangle', f0: 220, f1: 330, dur: 0.12, vol: 0.2 * vol, dest: d }); this.noise({ dur: 0.05, vol: 0.2 * vol, type: 'lowpass', f0: 600, dest: d }); break;
    }
  }

  // ---------- loops (one per key; each repeats a pattern while it runs) ----------
  loop(key, name, vol) {
    if (!this.ctx) return;
    const cur = this.loops.get(key);
    if (cur?.name === name) { cur.gain.gain.setTargetAtTime(vol * cur.scale, this.ctx.currentTime, 0.1); return; }
    if (cur) this.stop(key);
    const gain = this.out(vol);
    const L = { name, gain, timer: null, src: null, scale: 1 };
    const every = (ms, fn) => { fn(); L.timer = setInterval(() => { if (this.ready) fn(); }, ms); };
    const steady = (type, f, q) => {
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      s.connect(fl); fl.connect(gain); s.start(); L.src = s;
    };
    switch (name) {
      case 'shower': steady('bandpass', 2600, 0.5); L.scale = 0.22; break;
      case 'rain': steady('lowpass', 1800, 0.4); every(90, () => { if (Math.random() < 0.5) this.noise({ dur: 0.02, vol: 0.15 + Math.random() * 0.2, type: 'highpass', f0: 3500, dest: gain }); }); L.scale = 0.3; break;
      case 'sizzle': steady('highpass', 4500, 0.7); every(160, () => this.noise({ dur: 0.03, vol: Math.random(), type: 'highpass', f0: 3000, dest: gain })); L.scale = 0.25; break;
      case 'type': every(110, () => { if (Math.random() < 0.7) this.noise({ dur: 0.015, vol: 0.25, type: 'highpass', f0: 2500, dest: gain }); }); break;
      case 'squeak': every(430, () => {
        this.tone({ type: 'triangle', f0: 1500 + Math.random() * 300, f1: 1250, dur: 0.11, vol: 0.12, vib: 40, vibRate: 30, dest: gain });
        this.tone({ f0: 90, f1: 60, dur: 0.07, vol: 0.2, dest: gain });
      }); break;
      case 'snore': every(3200, () => {
        this.noise({ dur: 1.2, vol: 0.18, type: 'lowpass', f0: 300, f1: 500, attack: 0.5, dest: gain });
        this.tone({ type: 'sawtooth', f0: 70, f1: 60, dur: 1.1, vol: 0.06, filter: { type: 'lowpass', f: 250 }, attack: 0.4, dest: gain });
      }); break;
      case 'piano': every(330, () => this.tone({ type: 'triangle', f0: 261.6 * 2 ** ([0, 0, 7, 7, 9, 9, 7, 5, 4, 2, 1, 6][Math.floor(Math.random() * 12)] / 12), dur: 0.5, vol: 0.12, dest: gain })); break;
      case 'guitar': every(240, () => this.tone({ type: 'sawtooth', f0: 110 * 2 ** ([0, 3, 5, 0, 3, 6, 5][Math.floor(Math.random() * 7)] / 12), dur: 0.3, vol: 0.06, filter: { type: 'lowpass', f: 1400, q: 1 }, dest: gain })); break;
      case 'tv': every(260, () => { if (Math.random() < 0.75) this.tone({ type: 'triangle', f0: 200 + Math.random() * 400, dur: 0.12, vol: 0.06, filter: { type: 'bandpass', f: 1200, q: 2 }, dest: gain }); }); break;
      case 'party': {
        let n = 0;
        every(230, () => {
          if (n % 2 === 0) this.tone({ f0: 140, f1: 45, dur: 0.18, vol: 0.45, dest: gain });
          else this.noise({ dur: 0.04, vol: 0.12, type: 'highpass', f0: 7000, dest: gain });
          if (n % 8 === 4) this.noise({ dur: 0.1, vol: 0.2, type: 'bandpass', f0: 1800, dest: gain });
          n++;
        }); break;
      }
      case 'kiss': every(1300, () => this.play('kiss', 1, gain)); break;
      case 'run': every(170, () => this.play('step', 1.6, gain)); break;
      case 'chat': every(650, () => this.play('chatter', 1.5, gain)); break;
    }
    gain.gain.value = vol * L.scale;
    this.loops.set(key, L);
  }
  stop(key) {
    const L = this.loops.get(key); if (!L) return;
    clearInterval(L.timer);
    try { L.src?.stop(); } catch { /* already stopped */ }
    L.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    setTimeout(() => L.gain.disconnect(), 400);
    this.loops.delete(key);
  }
  stopAll(prefix) { for (const k of [...this.loops.keys()]) if (k.startsWith(prefix)) this.stop(k); }

  // ---------- music: generative lo-fi, mellower at night ----------
  setNight(n) { this.night = n; }
  startMusic() {
    const DAY = { bpm: 80, chords: [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]], hats: true, mel: 0.35 };
    const NIGHT = { bpm: 64, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62]], hats: false, mel: 0.2 };
    const PENTA = [0, 2, 4, 7, 9];
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    let next = this.ctx.currentTime + 0.5, step = 0;
    const schedule = () => {
      if (!this.ctx || this.mode !== 'all') { next = this.ctx.currentTime + 0.2; return; }
      while (next < this.ctx.currentTime + 0.6) {
        const S = this.night ? NIGHT : DAY;
        const eighth = 60 / S.bpm / 2;
        const bar = Math.floor(step / 8) % 4, beat = step % 8;
        const chord = S.chords[bar];
        const at = next - this.ctx.currentTime;
        if (beat === 0) for (const m of chord) this.tone({ type: 'triangle', f0: hz(m), dur: eighth * 8, vol: 0.035, attack: 0.25, at, dest: this.music, filter: { type: 'lowpass', f: 1100 } });
        if (beat === 0 || beat === 4) this.tone({ f0: hz(chord[0] - 24), dur: eighth * 3, vol: 0.14, attack: 0.02, at, dest: this.music });
        if (S.hats && beat % 2 === 1) this.noise({ dur: 0.03, vol: 0.025, type: 'highpass', f0: 8000, at, dest: this.music });
        if (S.hats && (beat === 2 || beat === 6)) this.noise({ dur: 0.08, vol: 0.04, type: 'bandpass', f0: 1800, at, dest: this.music });
        if (Math.random() < S.mel) {
          const m = chord[0] + 12 + PENTA[Math.floor(Math.random() * PENTA.length)] + (Math.random() < 0.3 ? 12 : 0);
          this.tone({ f0: hz(m), dur: eighth * 1.5, vol: 0.045, attack: 0.01, at: at + (Math.random() < 0.3 ? eighth * 0.33 : 0), dest: this.music });
        }
        next += eighth; step++;
      }
    };
    setInterval(schedule, 120);
  }
}

// Which sounds go with which activity (avatar.act ids from world.js / social.js)
export const ACT_LOOP = {
  shower: 'shower', showercry: 'shower', cook: 'sizzle', s_woohoo: 'squeak', s_kiss: 'kiss',
  games: 'type', arcade: 'type', fire: 'sizzle', slosh: 'squeak', washersit: 'squeak', fish: 'chat', piano: 'piano', guitar: 'guitar', freelance: 'type', browse: 'type', docs: 'type', findjob: 'type',
  tv_watch: 'tv', dance: 'party', twerk: 'party', solo_dance: 'party', s_dance: 'party',
  sleep: 'snore', nap: 'snore', doze: 'snore', workout: 'run', s_chat: 'chat', solo_talk: 'chat', mirror: 'chat',
};
export const ACT_START = {
  solo_fart: 'fart', s_fart: 'fart', solo_burp: 'burp', s_slap: 'slap', solo_scream: 'scream',
  solo_cry: 'cry', showercry: 'cry', beer: 'crack', snack: 'munch', peebush: 'pee', bathfart: 'fart', bidet: 'pee', cereal: 'munch', binsnack: 'munch', punch: 'slap', cactus: 'scream', s_joke: 'laugh', s_insult: 'grumble',
};
export const ACT_END = { toilet: 'flush', dump: 'flush' };
