/*
 * PL Studio — маленькая DAW «в духе FL Studio» для ноутбука в комнате «Плюшевый АД».
 * Концепция (паттерны -> Channel Rack -> Playlist) и сэмплы ударных взяты из Web-App-DAW
 * (Jacoby Johnson, MIT — см. LICENSE-Web-App-DAW.txt); код написан заново на чистом Web Audio API.
 *
 * Окна: Playlist (F5), Channel rack (F6), Piano roll (F7), Mixer (F9), Browser (F8).
 * Пробел — играть/стоп, L — PAT/SONG, клавиатура Z..M / Q..P — пианино для выбранного канала,
 * Ctrl+Z / Ctrl+Y — отмена/повтор, Ctrl+S — сохранить в файл. Проект автоматически хранится в localStorage.
 * Наружу: window.plStudio { stop, isPlaying, setRoomVolume, getProject, getState, resume }.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const STORAGE_KEY = 'pl_studio_project_v1';
  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const noteName = (k) => NOTE_NAMES[((k % 12) + 12) % 12] + Math.floor(k / 12); // как в FL: 60 = C5
  const isBlack = (k) => [1, 3, 6, 8, 10].includes(((k % 12) + 12) % 12);
  const COLORS = ['#e5734a', '#5aa3e0', '#8bc34a', '#c76fd6', '#e0b84a', '#4ac7b8', '#e05a7a', '#9a8cf0', '#7fb5a0', '#d9895b'];
  const INSERTS = 8;

  // ======================================================================== ИНСТРУМЕНТЫ
  const DRUMS = {
    kick: { name: 'Kick', sample: 'kick' },
    snare: { name: 'Snare', sample: 'snare' },
    clap: { name: 'Clap', sample: 'clap' },
    hat: { name: 'Hat', sample: 'hihat' },
    ohat: { name: 'Open Hat' },
    tom: { name: 'Tom' },
    rim: { name: 'Rim' },
    crash: { name: 'Crash' }
  };
  const PRESETS = {
    lead: { name: 'Lead', osc: [{ w: 'sawtooth', o: 0, d: -7, g: 0.5 }, { w: 'square', o: 0, d: 7, g: 0.32 }], cut: 3200, res: 4, env: 1800, a: 0.005, d: 0.25, s: 0.6, r: 0.18, oct: 0 },
    bass: { name: 'Bass', osc: [{ w: 'square', o: -1, d: 0, g: 0.55 }, { w: 'sawtooth', o: 0, d: 0, g: 0.3 }], cut: 650, res: 6, env: 1500, a: 0.003, d: 0.22, s: 0.45, r: 0.08, oct: 0 },
    pad: { name: 'Pad', osc: [{ w: 'sawtooth', o: 0, d: -12, g: 0.28 }, { w: 'sawtooth', o: 0, d: 12, g: 0.28 }, { w: 'triangle', o: 1, d: 0, g: 0.2 }], cut: 1600, res: 1, env: 600, a: 0.45, d: 0.6, s: 0.8, r: 0.9, oct: 0 },
    pluck: { name: 'Pluck', osc: [{ w: 'sawtooth', o: 0, d: 0, g: 0.45 }, { w: 'triangle', o: 1, d: 3, g: 0.3 }], cut: 800, res: 3, env: 4500, a: 0.002, d: 0.3, s: 0, r: 0.22, oct: 0 },
    keys: { name: 'Keys', osc: [{ w: 'sine', o: 0, d: 0, g: 0.6 }, { w: 'triangle', o: 1, d: 2, g: 0.16 }, { w: 'sine', o: 2, d: 0, g: 0.06 }], cut: 5000, res: 0.5, env: 0, a: 0.004, d: 0.9, s: 0.25, r: 0.45, oct: 0 },
    chip: { name: 'Chip', osc: [{ w: 'square', o: 0, d: 0, g: 0.42 }], cut: 9000, res: 0.5, env: 0, a: 0.001, d: 0.1, s: 0.7, r: 0.05, oct: 0 },
    b808: { name: '808', osc: [{ w: 'sine', o: -1, d: 0, g: 0.95 }], cut: 4000, res: 0.5, env: 0, a: 0.002, d: 1.4, s: 0, r: 0.25, oct: 0, glide: true, drive: true },
    strings: { name: 'Strings', osc: [{ w: 'sawtooth', o: 0, d: -8, g: 0.3 }, { w: 'sawtooth', o: 0, d: 8, g: 0.3 }], cut: 2400, res: 0.7, env: 300, a: 0.18, d: 0.4, s: 0.75, r: 0.5, oct: 0 }
  };
  const SAMPLES = {};

  function synthParams(preset) {
    const p = PRESETS[preset];
    return { a: p.a, d: p.d, s: p.s, r: p.r, cut: p.cut, res: p.res, oct: p.oct };
  }

  // ======================================================================== АУДИО-ДВИЖОК
  function makeImpulse(ctx, seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  class Engine {
    constructor(ctx, dest) {
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -8; this.comp.ratio.value = 6; this.comp.attack.value = 0.003; this.comp.release.value = 0.15;
      this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024;
      this.out = ctx.createGain();
      this.master.connect(this.comp); this.comp.connect(this.analyser); this.analyser.connect(this.out); this.out.connect(dest);
      this.reverb = ctx.createConvolver(); this.reverb.buffer = makeImpulse(ctx, 2.4, 3);
      const rv = ctx.createGain(); rv.gain.value = 0.8; this.reverb.connect(rv); rv.connect(this.master);
      this.inserts = [];
      for (let i = 0; i <= INSERTS; i++) {
        if (i === 0) { this.inserts.push({ inp: this.master }); continue; }
        const ins = { inp: ctx.createGain(), pan: ctx.createStereoPanner(), vol: ctx.createGain(), an: ctx.createAnalyser(), send: ctx.createGain() };
        ins.an.fftSize = 256;
        ins.inp.connect(ins.pan); ins.pan.connect(ins.vol); ins.vol.connect(ins.an); ins.an.connect(this.master);
        ins.vol.connect(ins.send); ins.send.connect(this.reverb);
        this.inserts.push(ins);
      }
      this.ch = {};
      const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const nd = nb.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      this.driveCurve = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 128 - 1; this.driveCurve[i] = Math.tanh(x * 2.5); }
    }

    sync(P) {
      const m = P.mixer;
      this.master.gain.value = m[0].mute ? 0 : m[0].vol * P.master;
      for (let i = 1; i <= INSERTS; i++) {
        const ins = this.inserts[i], mx = m[i];
        ins.vol.gain.value = mx.mute ? 0 : mx.vol;
        ins.pan.pan.value = mx.pan;
        ins.send.gain.value = mx.rev;
      }
      const alive = new Set();
      const anySolo = P.channels.some((c) => c.solo);
      for (const c of P.channels) {
        alive.add(c.id);
        let n = this.ch[c.id];
        if (!n) {
          n = this.ch[c.id] = { gain: this.ctx.createGain(), pan: this.ctx.createStereoPanner(), insert: -1 };
          n.gain.connect(n.pan);
        }
        const muted = c.mute || (anySolo && !c.solo);
        n.gain.gain.value = muted ? 0 : c.vol;
        n.pan.pan.value = c.pan;
        if (n.insert !== c.insert) {
          try { n.pan.disconnect(); } catch (e) {}
          n.pan.connect(this.inserts[clamp(c.insert, 0, INSERTS)].inp);
          n.insert = c.insert;
        }
      }
      for (const id of Object.keys(this.ch)) {
        if (!alive.has(id)) { try { this.ch[id].pan.disconnect(); } catch (e) {} delete this.ch[id]; }
      }
    }

    noise(t, dur, type, freq, q, gain, dst, decay) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
      src.connect(f); f.connect(g); g.connect(dst);
      src.start(t, Math.random() * 0.5); src.stop(t + dur);
      return g;
    }

    tone(t, type, f0, f1, sweep, gain, decay, dst) {
      const ctx = this.ctx;
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
      o.connect(g); g.connect(dst);
      o.start(t); o.stop(t + decay + 0.05);
    }

    drumVoice(c, key, t, vel, dst) {
      const rate = Math.pow(2, (key - 60) / 12);
      const def = DRUMS[c.sound] || DRUMS.kick;
      const buf = def.sample && SAMPLES[def.sample];
      if (buf) {
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vel * 1.1;
        src.connect(g); g.connect(dst); src.start(t);
        return;
      }
      switch (c.sound) {
        case 'kick': this.tone(t, 'sine', 160 * rate, 42 * rate, 0.12, vel * 1.2, 0.45, dst); break;
        case 'snare':
          this.noise(t, 0.3, 'bandpass', 1900 * rate, 0.8, vel * 0.9, dst, 0.2);
          this.tone(t, 'triangle', 190 * rate, 160 * rate, 0.08, vel * 0.6, 0.12, dst); break;
        case 'clap': {
          const g = this.noise(t, 0.4, 'bandpass', 1300 * rate, 1.2, vel, dst, 0.25);
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(vel, t); g.gain.setValueAtTime(0.1, t + 0.01);
          g.gain.setValueAtTime(vel, t + 0.012); g.gain.setValueAtTime(0.1, t + 0.022);
          g.gain.setValueAtTime(vel, t + 0.025); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
          break;
        }
        case 'hat': this.noise(t, 0.1, 'highpass', 7500 * rate, 0.7, vel * 0.5, dst, 0.05); break;
        case 'ohat': this.noise(t, 0.5, 'highpass', 7000 * rate, 0.7, vel * 0.45, dst, 0.38); break;
        case 'tom': this.tone(t, 'sine', 230 * rate, 105 * rate, 0.22, vel, 0.4, dst); break;
        case 'rim': this.tone(t, 'square', 1700 * rate, 1700 * rate, 0, vel * 0.3, 0.035, dst); break;
        case 'crash': this.noise(t, 1.6, 'highpass', 4200 * rate, 0.5, vel * 0.45, dst, 1.4); break;
      }
    }

    synthVoice(c, key, t, vel, dst) {
      const ctx = this.ctx;
      const P = PRESETS[c.preset] || PRESETS.lead;
      const p = c.params;
      const f = 440 * Math.pow(2, (key + 12 * (p.oct || 0) - 69) / 12);
      const vca = ctx.createGain();
      const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = p.res;
      const startCut = Math.min(18000, p.cut + P.env);
      filt.frequency.setValueAtTime(startCut, t);
      filt.frequency.setTargetAtTime(p.cut, t + p.a, p.d / 3 + 0.002);
      let last = filt;
      if (P.drive) {
        const sh = ctx.createWaveShaper(); sh.curve = this.driveCurve;
        filt.connect(sh); last = sh;
      }
      last.connect(vca); vca.connect(dst);
      const oscs = [];
      for (const o of P.osc) {
        const osc = ctx.createOscillator(); osc.type = o.w;
        const of = f * Math.pow(2, o.o);
        if (P.glide) { osc.frequency.setValueAtTime(of * 2.2, t); osc.frequency.exponentialRampToValueAtTime(of, t + 0.07); }
        else osc.frequency.setValueAtTime(of, t);
        osc.detune.value = o.d;
        const g = ctx.createGain(); g.gain.value = o.g;
        osc.connect(g); g.connect(filt);
        osc.start(t);
        oscs.push(osc);
      }
      const peak = vel * 0.55;
      vca.gain.setValueAtTime(0, t);
      vca.gain.linearRampToValueAtTime(peak, t + p.a + 0.001);
      vca.gain.setTargetAtTime(peak * p.s, t + p.a + 0.001, p.d / 3 + 0.002);
      let released = false;
      return {
        release(rt) {
          if (released) return; released = true;
          rt = Math.max(rt, t + 0.01);
          vca.gain.cancelScheduledValues(rt);
          vca.gain.setTargetAtTime(0, rt, p.r / 4 + 0.003);
          for (const o of oscs) o.stop(rt + p.r + 0.25);
        }
      };
    }

    voice(c, key, t, vel) {
      const n = this.ch[c.id];
      const dst = n ? n.gain : this.master;   // превью из Browser — сразу в мастер
      if (c.type === 'drum') { this.drumVoice(c, key, t, vel, dst); return { release() {} }; }
      return this.synthVoice(c, key, t, vel, dst);
    }

    note(c, key, t, dur, vel) {
      this.voice(c, key, t, vel).release(t + dur);
    }

    click(t, accent) {
      this.tone(t, 'square', accent ? 1800 : 1200, accent ? 1800 : 1200, 0, 0.12, 0.03, this.master);
    }
  }

  // ======================================================================== ПРОЕКТ
  let P = null;           // текущий проект
  let ctx = null, live = null;
  const UI = { curPat: 0, selCh: null, rollCh: null, mode: 'pat', metro: false, rec: false, kbOct: 5, songStartBar: 0 };

  function newChannel(kind, sub) {
    const id = 'c' + (P.nextId++);
    const color = COLORS[(P.nextId - 1) % COLORS.length];
    const freeIns = Math.min(INSERTS, P.channels.length + 1);
    if (kind === 'drum') return { id, type: 'drum', sound: sub, name: DRUMS[sub].name, vol: 0.8, pan: 0, mute: false, solo: false, insert: freeIns, color, params: {} };
    return { id, type: 'synth', preset: sub, name: PRESETS[sub].name, vol: 0.7, pan: 0, mute: false, solo: false, insert: freeIns, color, params: synthParams(sub) };
  }

  function newPattern(name, len) {
    return { name: name || ('Pattern ' + (P.patterns.length + 1)), len: len || 16, color: COLORS[P.patterns.length % COLORS.length], steps: {}, notes: {} };
  }

  function emptyProject() {
    P = { version: 1, bpm: 130, master: 0.85, nextId: 1, channels: [], patterns: [], playlist: [], trackMute: [], mixer: [] };
    P.mixer.push({ name: 'Master', vol: 0.9, pan: 0, rev: 0, mute: false });
    for (let i = 1; i <= INSERTS; i++) P.mixer.push({ name: 'Insert ' + i, vol: 0.8, pan: 0, rev: 0, mute: false });
    for (const s of ['kick', 'clap', 'hat', 'snare']) P.channels.push(newChannel('drum', s));
    P.channels.forEach((c, i) => { P.mixer[i + 1].name = c.name; });
    P.patterns.push(newPattern('Pattern 1', 16));
    return P;
  }

  function demoProject() {
    emptyProject();
    P.bpm = 92;
    const [kick, clap, hat, snare] = P.channels;
    const add = (kind, sub, name, ins, rev) => {
      const c = newChannel(kind, sub); c.name = name; c.insert = ins; P.channels.push(c);
      P.mixer[ins].name = name; P.mixer[ins].rev = rev || 0; return c;
    };
    const bass = add('synth', 'bass', 'Bass', 5, 0);
    const keys = add('synth', 'keys', 'Keys', 6, 0.35);
    const lead = add('synth', 'pluck', 'Pluck', 7, 0.45);
    const pad = add('synth', 'pad', 'Pad', 8, 0.5);
    pad.vol = 0.45; keys.vol = 0.6; lead.vol = 0.55; hat.vol = 0.55; snare.vol = 0.6;
    const st = (arr, len) => { const a = new Array(len).fill(0); arr.forEach((i) => { a[i] = 1; }); return a; };
    const beat = P.patterns[0];
    beat.name = 'Бит';
    beat.steps[kick.id] = st([0, 7, 10], 16);
    beat.steps[clap.id] = st([4, 12], 16);
    beat.steps[hat.id] = st([0, 2, 4, 6, 8, 10, 12, 14, 15], 16);
    beat.steps[snare.id] = st([15], 16);
    const chords = newPattern('Аккорды', 64); P.patterns.push(chords);
    const prog = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];
    chords.notes[keys.id] = [];
    chords.notes[pad.id] = [];
    prog.forEach((ch, b) => ch.forEach((k) => {
      chords.notes[keys.id].push({ k, s: b * 16, l: 6, v: 0.8 }, { k, s: b * 16 + 8, l: 6, v: 0.65 });
      chords.notes[pad.id].push({ k: k - 12, s: b * 16, l: 16, v: 0.7 });
    }));
    const bassP = newPattern('Бас', 64); P.patterns.push(bassP);
    bassP.notes[bass.id] = [];
    [45, 41, 48, 43].forEach((k, b) => {
      bassP.notes[bass.id].push({ k, s: b * 16, l: 6, v: 0.9 }, { k, s: b * 16 + 7, l: 2, v: 0.7 }, { k: k + 12, s: b * 16 + 10, l: 2, v: 0.7 }, { k, s: b * 16 + 12, l: 3, v: 0.8 });
    });
    const mel = newPattern('Мелодия', 64); P.patterns.push(mel);
    mel.notes[lead.id] = [
      [0, 76, 2], [3, 74, 2], [6, 72, 2], [8, 69, 4], [14, 72, 2],
      [16, 72, 2], [19, 74, 2], [22, 76, 2], [24, 74, 6],
      [32, 79, 2], [35, 76, 2], [38, 74, 2], [40, 72, 4], [46, 74, 2],
      [48, 76, 3], [51, 74, 3], [54, 71, 2], [56, 74, 6]
    ].map(([s, k, l]) => ({ k, s, l, v: 0.85 }));
    for (let b = 0; b < 16; b++) if (b >= 2) P.playlist.push({ track: 0, start: b, pat: 0 });
    P.playlist.push({ track: 1, start: 0, pat: 1 }, { track: 1, start: 4, pat: 1 }, { track: 1, start: 8, pat: 1 }, { track: 1, start: 12, pat: 1 });
    P.playlist.push({ track: 2, start: 4, pat: 2 }, { track: 2, start: 8, pat: 2 }, { track: 2, start: 12, pat: 2 });
    P.playlist.push({ track: 3, start: 8, pat: 3 }, { track: 3, start: 12, pat: 3 });
    return P;
  }

  function fixProject(p) {
    if (!p || !Array.isArray(p.channels) || !Array.isArray(p.patterns) || !p.patterns.length) throw new Error('bad project');
    p.playlist = p.playlist || []; p.trackMute = p.trackMute || [];
    if (!p.mixer || p.mixer.length < INSERTS + 1) {
      p.mixer = [{ name: 'Master', vol: 0.9, pan: 0, rev: 0, mute: false }];
      for (let i = 1; i <= INSERTS; i++) p.mixer.push({ name: 'Insert ' + i, vol: 0.8, pan: 0, rev: 0, mute: false });
    }
    p.nextId = p.nextId || 100;
    p.master = p.master == null ? 0.85 : p.master;
    for (const c of p.channels) {
      if (c.type === 'synth') c.params = Object.assign(synthParams(PRESETS[c.preset] ? c.preset : 'lead'), c.params || {});
      else c.params = c.params || {};
    }
    for (const pt of p.patterns) { pt.steps = pt.steps || {}; pt.notes = pt.notes || {}; pt.len = pt.len || 16; }
    return p;
  }

  let saveTimer = null;
  function save() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(P)); } catch (e) {}
    }, 400);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { P = fixProject(JSON.parse(raw)); return; }
    } catch (e) {}
    demoProject();
  }

  // --- отмена / повтор
  const undoStack = [], redoStack = [];
  function pushUndo() {
    undoStack.push(JSON.stringify(P));
    if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0;
  }
  function undo() {
    if (!undoStack.length) { toast('Нечего отменять'); return; }
    redoStack.push(JSON.stringify(P));
    P = fixProject(JSON.parse(undoStack.pop()));
    afterProjectChange(); toast('Отменено');
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(P));
    P = fixProject(JSON.parse(redoStack.pop()));
    afterProjectChange(); toast('Повторено');
  }

  function afterProjectChange() {
    UI.curPat = clamp(UI.curPat, 0, P.patterns.length - 1);
    if (!P.channels.find((c) => c.id === UI.selCh)) UI.selCh = P.channels.length ? P.channels[0].id : null;
    if (!P.channels.find((c) => c.id === UI.rollCh)) UI.rollCh = UI.selCh;
    if (live) live.sync(P);
    renderAll();
    save();
  }

  const curPat = () => P.patterns[UI.curPat];
  const chById = (id) => P.channels.find((c) => c.id === id);
  const patBars = (p) => Math.max(1, Math.ceil(p.len / 16));
  function songBars() {
    let b = 0;
    for (const cl of P.playlist) { const p = P.patterns[cl.pat]; if (p) b = Math.max(b, cl.start + patBars(p)); }
    return b;
  }

  // ======================================================================== ВОСПРОИЗВЕДЕНИЕ
  function ensureAudio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      live = new Engine(ctx, ctx.destination);
      live.out.gain.value = roomVolume;
      live.sync(P);
      loadSamples();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  async function loadSamples() {
    for (const name of ['kick', 'snare', 'clap', 'hihat']) {
      try {
        const res = await fetch('samples/' + name + '.mp3');
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        SAMPLES[name] = await new Promise((ok, bad) => ctx.decodeAudioData(arr, ok, bad));
      } catch (e) { /* без сервера — синтезированные барабаны */ }
    }
  }

  const S = { playing: false, step: 0, nextTime: 0, timer: null, queue: [], shown: -1, recHeld: {} };

  function playPatternStep(eng, p, s, t, stepDur) {
    for (const c of P.channels) {
      if (c.mute) continue;
      const notes = p.notes[c.id];
      if (notes && notes.length) {
        for (const n of notes) if (n.s === s) eng.note(c, n.k, t, n.l * stepDur * 0.98, n.v == null ? 0.8 : n.v);
      } else {
        const st = p.steps[c.id];
        if (st && st[s]) eng.note(c, 60, t, stepDur * 0.9, 0.8);
      }
    }
  }

  function playSongStep(eng, step, t, stepDur) {
    const bar = Math.floor(step / 16);
    for (const cl of P.playlist) {
      if (P.trackMute[cl.track]) continue;
      const p = P.patterns[cl.pat];
      if (!p || bar < cl.start || bar >= cl.start + patBars(p)) continue;
      const local = step - cl.start * 16;
      if (local < p.len) playPatternStep(eng, p, local, t, stepDur);
    }
  }

  function totalSteps() {
    if (UI.mode === 'song') return Math.max(1, songBars()) * 16;
    return curPat().len;
  }

  function scheduler() {
    const stepDur = 60 / P.bpm / 4;
    while (S.nextTime < ctx.currentTime + 0.12) {
      if (UI.mode === 'song') playSongStep(live, S.step, S.nextTime, stepDur);
      else playPatternStep(live, curPat(), S.step % curPat().len, S.nextTime, stepDur);
      if (UI.metro && S.step % 4 === 0) live.click(S.nextTime, S.step % 16 === 0);
      S.queue.push({ step: S.step, time: S.nextTime });
      if (S.queue.length > 64) S.queue.shift();
      S.nextTime += stepDur;
      S.step++;
      if (S.step >= totalSteps()) S.step = 0;
    }
  }

  function play() {
    ensureAudio();
    if (S.playing) return;
    S.playing = true;
    S.step = UI.mode === 'song' ? Math.min(UI.songStartBar * 16, totalSteps() - 1) : 0;
    S.nextTime = ctx.currentTime + 0.06;
    S.queue = [];
    scheduler();
    S.timer = setInterval(scheduler, 25);
    renderTransport();
  }

  function stop() {
    if (!S.playing) return;
    S.playing = false;
    clearInterval(S.timer); S.timer = null;
    S.queue = []; S.shown = -1;
    for (const k of Object.keys(S.recHeld)) delete S.recHeld[k];
    renderTransport();
    renderStepHighlight(-1);
    drawPiano(); drawPlaylist();
  }

  function currentStep() {
    if (!S.playing || !ctx) return -1;
    let cur = -1;
    for (const q of S.queue) if (q.time <= ctx.currentTime) cur = q.step;
    return cur;
  }

  // Превью ноты (клик по шагу, клавише, ноте)
  const liveVoices = {};
  function preview(c, key, dur) {
    if (!c) return;
    ensureAudio();
    live.note(c, key == null ? 60 : key, ctx.currentTime + 0.005, dur || 0.25, 0.8);
  }

  // ======================================================================== ОКНА
  const ws = $('workspace');
  const wins = {};
  let zTop = 10;

  function makeWin(id, title, rect, opts) {
    opts = opts || {};
    const el = document.createElement('div');
    el.className = 'win' + (opts.hidden ? ' hidden' : '');
    el.innerHTML = `<div class="win-head"><span class="ttl"></span><span class="sub"></span><div class="tools"></div>` +
      `<button class="x" title="Закрыть">&#10005;</button></div><div class="win-body"></div><div class="win-resize"></div>`;
    el.querySelector('.ttl').textContent = title;
    ws.appendChild(el);
    const w = {
      id, el, head: el.querySelector('.win-head'), sub: el.querySelector('.sub'), tools: el.querySelector('.tools'),
      body: el.querySelector('.win-body'), onResize: opts.onResize, rect: Object.assign({}, rect)
    };
    wins[id] = w;
    applyRect(w);
    el.addEventListener('pointerdown', () => focusWin(w), true);
    el.querySelector('.x').addEventListener('click', () => hideWin(id));
    w.head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, select, input')) return;
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY, r0 = Object.assign({}, w.rect);
      const move = (ev) => {
        w.rect.x = r0.x + ev.clientX - sx; w.rect.y = r0.y + ev.clientY - sy;
        w.maximized = false;
        applyRect(w);
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
    el.querySelector('.win-resize').addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const sx = e.clientX, sy = e.clientY, r0 = Object.assign({}, w.rect);
      const move = (ev) => {
        w.rect.w = Math.max(260, r0.w + ev.clientX - sx); w.rect.h = Math.max(120, r0.h + ev.clientY - sy);
        w.maximized = false;
        applyRect(w);
        if (w.onResize) w.onResize();
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
    return w;
  }

  function applyRect(w) {
    const W = ws.clientWidth || 800, H = ws.clientHeight || 500;
    w.rect.w = Math.min(w.rect.w, W); w.rect.h = Math.min(w.rect.h, H);
    w.rect.x = clamp(w.rect.x, -w.rect.w + 80, W - 60);
    w.rect.y = clamp(w.rect.y, 0, H - 24);
    Object.assign(w.el.style, { left: w.rect.x + 'px', top: w.rect.y + 'px', width: w.rect.w + 'px', height: w.rect.h + 'px' });
  }

  function focusWin(w) {
    if (w.el.style.zIndex == zTop) return;
    w.el.style.zIndex = ++zTop;
    Object.values(wins).forEach((o) => o.el.classList.toggle('active', o === w));
  }
  function showWin(id) {
    const w = wins[id];
    w.el.classList.remove('hidden');
    applyRect(w); focusWin(w);
    if (w.onResize) w.onResize();
    renderWinButtons();
  }
  function hideWin(id) { wins[id].el.classList.add('hidden'); renderWinButtons(); }
  function toggleWin(id) {
    const w = wins[id];
    if (w.el.classList.contains('hidden')) showWin(id);
    else if (w.el.style.zIndex != zTop) focusWin(w);
    else hideWin(id);
  }
  const isShown = (id) => !wins[id].el.classList.contains('hidden');

  function renderWinButtons() {
    document.querySelectorAll('[data-win]').forEach((b) => b.classList.toggle('on', isShown(b.dataset.win)));
    $('btn-browser').classList.toggle('on', !$('browser').classList.contains('hidden'));
  }

  // ======================================================================== РУЧКИ И ФЕЙДЕРЫ
  function hint(text) { const h = $('hint-bar'); if (h) h.textContent = text; }

  function makeKnob(el, o) {
    el.classList.add('knob');
    const upd = () => {
      const v = o.get();
      el.style.setProperty('--rot', ((v - o.min) / (o.max - o.min) * 270 - 135) + 'deg');
      el.title = o.label + ': ' + o.fmt(v);
    };
    upd();
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      pushUndo();
      const sy = e.clientY, v0 = o.get();
      el.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const v = clamp(v0 + (sy - ev.clientY) / 160 * (o.max - o.min), o.min, o.max);
        o.set(v); upd(); hint(o.label + ': ' + o.fmt(v));
      };
      const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); save(); };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
    });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const v = clamp(o.get() - Math.sign(e.deltaY) * (o.max - o.min) / 40, o.min, o.max);
      o.set(v); upd(); hint(o.label + ': ' + o.fmt(v)); save();
    }, { passive: false });
    el.addEventListener('dblclick', (e) => { e.stopPropagation(); o.set(o.def); upd(); save(); });
    el.addEventListener('mouseenter', () => hint(o.label + ': ' + o.fmt(o.get())));
    return upd;
  }

  const pct = (v) => Math.round(v * 100) + '%';
  const panFmt = (v) => Math.abs(v) < 0.01 ? 'центр' : (v < 0 ? Math.round(-v * 100) + '% L' : Math.round(v * 100) + '% R');

  function makeFader(el, o) {
    el.classList.add('fader');
    const cap = document.createElement('div'); cap.className = 'cap'; el.appendChild(cap);
    const upd = () => {
      const h = el.clientHeight || 100;
      const f = o.get() / o.max;
      cap.style.top = ((1 - f) * (h - 12)) + 'px';
      el.title = o.label + ': ' + pct(o.get());
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pushUndo();
      el.setPointerCapture(e.pointerId);
      const setFrom = (ev) => {
        const r = el.getBoundingClientRect();
        const f = clamp(1 - (ev.clientY - r.top - 6) / (r.height - 12), 0, 1);
        o.set(f * o.max); upd(); hint(o.label + ': ' + pct(f * o.max));
      };
      setFrom(e);
      const up = () => { el.removeEventListener('pointermove', setFrom); el.removeEventListener('pointerup', up); save(); };
      el.addEventListener('pointermove', setFrom); el.addEventListener('pointerup', up);
    });
    el.addEventListener('dblclick', () => { o.set(0.8); upd(); save(); });
    requestAnimationFrame(upd);
    return upd;
  }

  // ======================================================================== МЕНЮ
  let openMenuEl = null;
  function closeMenus() {
    if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; }
    document.querySelectorAll('.menu-btn.open').forEach((b) => b.classList.remove('open'));
  }
  function showMenu(x, y, items, anchorBtn) {
    closeMenus();
    const d = document.createElement('div');
    d.className = 'dropdown show';
    d.style.position = 'fixed';
    for (const it of items) {
      if (it === '-') { const s = document.createElement('div'); s.className = 'sep'; d.appendChild(s); continue; }
      const m = document.createElement('div'); m.className = 'mi';
      m.innerHTML = '<span></span><span class="k"></span>';
      m.children[0].textContent = it.t; m.children[1].textContent = it.k || '';
      m.addEventListener('click', (e) => { e.stopPropagation(); closeMenus(); it.f(); });
      d.appendChild(m);
    }
    document.body.appendChild(d);
    const r = d.getBoundingClientRect();
    d.style.left = Math.min(x, window.innerWidth - r.width - 4) + 'px';
    d.style.top = Math.min(y, window.innerHeight - r.height - 4) + 'px';
    openMenuEl = d;
    if (anchorBtn) anchorBtn.classList.add('open');
  }
  document.addEventListener('pointerdown', (e) => {
    if (openMenuEl && !openMenuEl.contains(e.target) && !e.target.closest('.menu-btn, #pat-name')) closeMenus();
  });
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });

  function addChannelItems() {
    const items = Object.keys(DRUMS).map((k) => ({ t: 'Sampler — ' + DRUMS[k].name, f: () => addChannel('drum', k) }));
    items.push('-');
    Object.keys(PRESETS).forEach((k) => items.push({ t: '3x Osc — ' + PRESETS[k].name, f: () => addChannel('synth', k) }));
    return items;
  }

  const MENUS = [
    ['FILE', () => [
      { t: 'Новый проект', f: () => { if (confirm('Начать новый проект? Несохранённый трек пропадёт.')) { pushUndo(); stop(); emptyProject(); UI.curPat = 0; afterProjectChange(); } } },
      { t: 'Открыть демо-трек', f: () => { pushUndo(); stop(); demoProject(); UI.curPat = 0; afterProjectChange(); } },
      '-',
      { t: 'Открыть файл…', f: () => $('file-input').click() },
      { t: 'Сохранить как файл…', k: 'Ctrl+S', f: saveFile },
      '-',
      { t: 'Экспорт WAV — вся песня', f: () => exportWav('song') },
      { t: 'Экспорт WAV — текущий паттерн', f: () => exportWav('pat') }
    ]],
    ['EDIT', () => [
      { t: 'Отменить', k: 'Ctrl+Z', f: undo },
      { t: 'Повторить', k: 'Ctrl+Y', f: redo }
    ]],
    ['ADD', addChannelItems],
    ['PATTERNS', () => [
      { t: 'Новый паттерн', f: () => addPattern(false) },
      { t: 'Клонировать паттерн', f: () => addPattern(true) },
      { t: 'Переименовать паттерн…', f: renamePattern },
      { t: 'Очистить паттерн', f: () => { pushUndo(); const p = curPat(); p.steps = {}; p.notes = {}; afterProjectChange(); } },
      { t: 'Удалить паттерн', f: deletePattern }
    ]],
    ['VIEW', () => [
      { t: 'Playlist', k: 'F5', f: () => toggleWin('playlist') },
      { t: 'Channel rack', k: 'F6', f: () => toggleWin('rack') },
      { t: 'Piano roll', k: 'F7', f: () => toggleWin('piano') },
      { t: 'Browser', k: 'F8', f: toggleBrowser },
      { t: 'Mixer', k: 'F9', f: () => toggleWin('mixer') }
    ]],
    ['OPTIONS', () => [
      { t: (UI.metro ? '✓ ' : '') + 'Метроном', f: () => { UI.metro = !UI.metro; renderTransport(); } },
      { t: 'Темп…', f: askTempo },
      { t: 'Длина паттерна: 1 такт', f: () => setPatLen(16) },
      { t: 'Длина паттерна: 2 такта', f: () => setPatLen(32) },
      { t: 'Длина паттерна: 4 такта', f: () => setPatLen(64) }
    ]],
    ['TOOLS', () => [
      { t: 'Случайный бит (ударные)', f: randomBeat },
      { t: 'Транспонировать канал +12', f: () => transpose(12) },
      { t: 'Транспонировать канал −12', f: () => transpose(-12) },
      { t: 'Заполнить: каждый 4-й шаг', f: () => fillEvery(4) },
      { t: 'Заполнить: каждый 2-й шаг', f: () => fillEvery(2) }
    ]],
    ['HELP', () => [
      { t: 'Горячие клавиши', f: showHelp },
      { t: 'О программе', f: showAbout }
    ]]
  ];

  function buildMenubar() {
    const mb = $('menubar');
    for (const [name, items] of MENUS) {
      const b = document.createElement('button');
      b.className = 'menu-btn'; b.textContent = name;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (b.classList.contains('open')) { closeMenus(); return; }
        const r = b.getBoundingClientRect();
        showMenu(r.left, r.bottom + 2, items(), b);
      });
      mb.appendChild(b);
    }
  }

  // ======================================================================== ДЕЙСТВИЯ
  function addChannel(kind, sub) {
    pushUndo();
    const c = newChannel(kind, sub);
    P.channels.push(c);
    UI.selCh = c.id;
    if (P.mixer[c.insert] && /^Insert \d+$/.test(P.mixer[c.insert].name)) P.mixer[c.insert].name = c.name;
    afterProjectChange();
    if (!isShown('rack')) showWin('rack');
    preview(c, 60, 0.3);
    toast('Добавлен канал: ' + c.name);
  }

  function deleteChannel(id) {
    pushUndo();
    P.channels = P.channels.filter((c) => c.id !== id);
    for (const p of P.patterns) { delete p.steps[id]; delete p.notes[id]; }
    afterProjectChange();
  }

  function cloneChannel(id) {
    pushUndo();
    const src = chById(id);
    const c = JSON.parse(JSON.stringify(src));
    c.id = 'c' + (P.nextId++); c.name = src.name + ' 2';
    P.channels.splice(P.channels.indexOf(src) + 1, 0, c);
    for (const p of P.patterns) {
      if (p.steps[id]) p.steps[c.id] = p.steps[id].slice();
      if (p.notes[id]) p.notes[c.id] = p.notes[id].map((n) => Object.assign({}, n));
    }
    afterProjectChange();
  }

  function addPattern(clone) {
    pushUndo();
    const p = clone ? JSON.parse(JSON.stringify(curPat())) : newPattern();
    if (clone) { p.name = curPat().name + ' (копия)'; p.color = COLORS[P.patterns.length % COLORS.length]; }
    P.patterns.push(p);
    UI.curPat = P.patterns.length - 1;
    afterProjectChange();
    toast(p.name);
  }

  function renamePattern() {
    const n = prompt('Имя паттерна:', curPat().name);
    if (n == null || !n.trim()) return;
    pushUndo(); curPat().name = n.trim().slice(0, 24); afterProjectChange();
  }

  function deletePattern() {
    if (P.patterns.length < 2) { toast('Нужен хотя бы один паттерн'); return; }
    pushUndo();
    const idx = UI.curPat;
    P.patterns.splice(idx, 1);
    P.playlist = P.playlist.filter((c) => c.pat !== idx).map((c) => (c.pat > idx ? Object.assign(c, { pat: c.pat - 1 }) : c));
    UI.curPat = Math.max(0, idx - 1);
    afterProjectChange();
  }

  function selectPattern(i) {
    if (i < 0) return;
    if (i >= P.patterns.length) { addPattern(false); return; }
    UI.curPat = i;
    renderAll();
  }

  function setPatLen(len) {
    pushUndo();
    const p = curPat();
    p.len = len;
    for (const id of Object.keys(p.steps)) {
      const a = p.steps[id];
      while (a.length < len) a.push(0);
    }
    afterProjectChange();
  }

  function stepsOf(p, id) {
    if (!p.steps[id]) p.steps[id] = new Array(p.len).fill(0);
    const a = p.steps[id];
    while (a.length < p.len) a.push(0);
    return a;
  }

  function randomBeat() {
    pushUndo();
    const p = curPat();
    for (const c of P.channels) {
      if (c.type !== 'drum' || (p.notes[c.id] && p.notes[c.id].length)) continue;
      const a = stepsOf(p, c.id);
      for (let s = 0; s < p.len; s++) {
        const q = s % 16;
        let pr = 0.08;
        if (c.sound === 'kick') pr = q === 0 ? 1 : (q % 4 === 0 ? 0.25 : (q % 2 === 0 ? 0.2 : 0.06));
        else if (c.sound === 'clap' || c.sound === 'snare') pr = (q === 4 || q === 12) ? (c.sound === 'clap' ? 0.95 : 0.4) : 0.05;
        else if (c.sound === 'hat') pr = q % 2 === 0 ? 0.85 : 0.3;
        else if (c.sound === 'ohat') pr = q % 4 === 2 ? 0.35 : 0;
        a[s] = Math.random() < pr ? 1 : 0;
      }
    }
    afterProjectChange();
    toast('Случайный бит готов');
  }

  function transpose(d) {
    const p = curPat(), n = p.notes[UI.rollCh || UI.selCh];
    if (!n || !n.length) { toast('У выбранного канала нет нот в piano roll'); return; }
    pushUndo();
    n.forEach((x) => { x.k = clamp(x.k + d, 0, 127); });
    afterProjectChange();
  }

  function fillEvery(n) {
    if (!UI.selCh) return;
    pushUndo();
    const a = stepsOf(curPat(), UI.selCh);
    for (let s = 0; s < a.length; s++) a[s] = s % n === 0 ? 1 : 0;
    afterProjectChange();
  }

  function askTempo() {
    const v = parseFloat(prompt('Темп (BPM), 40–240:', P.bpm));
    if (!isFinite(v)) return;
    pushUndo(); P.bpm = clamp(Math.round(v * 1000) / 1000, 40, 240); afterProjectChange();
  }

  function toggleBrowser() {
    $('browser').classList.toggle('hidden');
    renderWinButtons();
    Object.values(wins).forEach((w) => { applyRect(w); if (w.onResize) w.onResize(); });
  }

  function toast(text) {
    const t = $('toast');
    t.textContent = text; t.style.display = 'block';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.style.display = 'none'; }, 1800);
  }

  function modal(title, html, buttons) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = html;
    const b = $('modal-btns'); b.innerHTML = '';
    (buttons || [{ t: 'OK' }]).forEach((x) => {
      const e = document.createElement('button'); e.className = 'tbtn'; e.textContent = x.t;
      e.addEventListener('click', () => { $('modal').style.display = 'none'; if (x.f) x.f(); });
      b.appendChild(e);
    });
    $('modal').style.display = 'flex';
  }

  function showHelp() {
    modal('Горячие клавиши', `<table>
      <tr><td>Пробел</td><td>Играть / стоп</td></tr>
      <tr><td>L</td><td>Переключить PAT / SONG</td></tr>
      <tr><td>F5 F6 F7 F8 F9</td><td>Playlist, Channel rack, Piano roll, Browser, Mixer</td></tr>
      <tr><td>Z S X D C V … M</td><td>Нижняя октава пианино (для выбранного канала)</td></tr>
      <tr><td>Q 2 W 3 E R … P</td><td>Верхняя октава пианино</td></tr>
      <tr><td>- / =</td><td>Сдвинуть октаву клавиатуры</td></tr>
      <tr><td>&#9679; + Пробел</td><td>Запись того, что играешь, в текущий паттерн</td></tr>
      <tr><td>Ctrl+Z / Ctrl+Y</td><td>Отменить / повторить</td></tr>
      <tr><td>Ctrl+S</td><td>Сохранить проект в файл</td></tr>
      <tr><td>Channel rack</td><td>Клик по шагу — поставить/убрать, протяжка — рисовать. ПКМ по имени канала — меню, двойной клик — настройки</td></tr>
      <tr><td>Piano roll</td><td>ЛКМ — нарисовать/перетащить ноту, тянуть за правый край — длина, ПКМ — стереть</td></tr>
      <tr><td>Playlist</td><td>ЛКМ — поставить текущий паттерн, двойной клик по клипу — выбрать его паттерн, ПКМ — удалить. Клик по линейке — откуда играть песню</td></tr>
      <tr><td>Ручки</td><td>Тянуть вверх/вниз или колесо, двойной клик — сброс</td></tr>
    </table>`);
  }

  function showAbout() {
    modal('О программе', `<b>PL Studio 21</b> — маленькая студия на ноутбуке в «Плюшевом АДу».<br>
      Устроена как FL Studio: паттерны собираются в Channel rack и Piano roll, а из паттернов в Playlist складывается песня.<br><br>
      Идея и сэмплы ударных — из открытого проекта <b>Web-App-DAW</b> (Jacoby Johnson, лицензия MIT).<br>
      Синтезатор «3x Osc», сэмплер и микшер работают на Web Audio API.<br><br>
      Проект сохраняется в браузере автоматически.`);
  }

  // ======================================================================== ФАЙЛЫ / ЭКСПОРТ
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function saveFile() {
    download(new Blob([JSON.stringify(P, null, 1)], { type: 'application/json' }), 'plush-track.plst');
    toast('Проект сохранён в файл');
  }

  $('file-input').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const p = fixProject(JSON.parse(await f.text()));
      pushUndo(); stop(); P = p; UI.curPat = 0; afterProjectChange();
      toast('Проект открыт: ' + f.name);
    } catch (err) { toast('Не удалось открыть файл'); }
  });

  function encodeWav(buf) {
    const ch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
    const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
    const ws4 = (o, s) => { for (let i = 0; i < 4; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    ws4(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); ws4(8, 'WAVE'); ws4(12, 'fmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, sr, true);
    out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
    ws4(36, 'data'); out.setUint32(40, len * ch * 2, true);
    const data = [];
    for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    let o = 44;
    for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { out.setInt16(o, clamp(data[c][i], -1, 1) * 32767, true); o += 2; }
    return new Blob([out], { type: 'audio/wav' });
  }

  async function exportWav(mode) {
    ensureAudio();
    const stepDur = 60 / P.bpm / 4;
    const steps = mode === 'song' ? songBars() * 16 : curPat().len;
    if (!steps) { toast('Playlist пуст — сначала расставь паттерны'); return; }
    toast('Рендер WAV…');
    const sr = 44100, dur = steps * stepDur + 2.5;
    const off = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
    const eng = new Engine(off, off.destination);
    eng.sync(P);
    for (let s = 0; s < steps; s++) {
      const t = 0.05 + s * stepDur;
      if (mode === 'song') playSongStep(eng, s, t, stepDur);
      else playPatternStep(eng, curPat(), s, t, stepDur);
    }
    try {
      const buf = await off.startRendering();
      download(encodeWav(buf), mode === 'song' ? 'plush-track.wav' : (curPat().name + '.wav'));
      toast('WAV готов');
    } catch (e) { toast('Ошибка рендера: ' + e.message); }
  }

  // ======================================================================== ВЕРХНЯЯ ПАНЕЛЬ
  function renderTransport() {
    $('btn-pat').classList.toggle('on', UI.mode === 'pat');
    $('btn-song').classList.toggle('on', UI.mode === 'song');
    $('btn-play').classList.toggle('on', S.playing);
    $('btn-play').innerHTML = S.playing ? '&#10074;&#10074;' : '&#9654;';
    $('btn-rec').classList.toggle('on', UI.rec);
    $('btn-metro').classList.toggle('on', UI.metro);
    $('tempo-val').textContent = P.bpm.toFixed(3);
    const p = curPat();
    $('pat-label').textContent = p.name;
    document.querySelector('#pat-name .sw').style.background = p.color;
  }

  function setMode(m) {
    const was = S.playing;
    if (was) stop();
    UI.mode = m;
    renderTransport();
    if (was) play();
  }

  function initTopbar() {
    $('btn-pat').addEventListener('click', () => setMode('pat'));
    $('btn-song').addEventListener('click', () => setMode('song'));
    $('btn-play').addEventListener('click', () => (S.playing ? stop() : play()));
    $('btn-stop').addEventListener('click', stop);
    $('btn-rec').addEventListener('click', () => { UI.rec = !UI.rec; renderTransport(); toast(UI.rec ? 'Запись: включи воспроизведение и играй на клавиатуре' : 'Запись выключена'); });
    $('btn-metro').addEventListener('click', () => { UI.metro = !UI.metro; renderTransport(); });
    const lcd = $('tempo-lcd');
    lcd.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pushUndo();
      const sy = e.clientY, b0 = P.bpm;
      lcd.setPointerCapture(e.pointerId);
      const move = (ev) => { P.bpm = clamp(Math.round(b0 + (sy - ev.clientY) / 2), 40, 240); renderTransport(); };
      const up = () => { lcd.removeEventListener('pointermove', move); lcd.removeEventListener('pointerup', up); save(); };
      lcd.addEventListener('pointermove', move); lcd.addEventListener('pointerup', up);
    });
    lcd.addEventListener('wheel', (e) => { e.preventDefault(); P.bpm = clamp(P.bpm - Math.sign(e.deltaY), 40, 240); renderTransport(); save(); }, { passive: false });
    lcd.addEventListener('dblclick', askTempo);
    $('pat-prev').addEventListener('click', () => selectPattern(UI.curPat - 1));
    $('pat-next').addEventListener('click', () => selectPattern(UI.curPat + 1));
    $('pat-name').addEventListener('click', (e) => {
      const r = $('pat-name').getBoundingClientRect();
      const items = P.patterns.map((p, i) => ({ t: (i === UI.curPat ? '► ' : '   ') + p.name, f: () => selectPattern(i) }));
      items.push('-', { t: 'Новый паттерн', f: () => addPattern(false) }, { t: 'Клонировать', f: () => addPattern(true) },
        { t: 'Переименовать…', f: renamePattern }, { t: 'Удалить', f: deletePattern });
      showMenu(r.left, r.bottom + 2, items);
      e.stopPropagation();
    });
    $('pat-name').addEventListener('dblclick', renamePattern);
    document.querySelectorAll('[data-win]').forEach((b) => b.addEventListener('click', () => toggleWin(b.dataset.win)));
    $('btn-browser').addEventListener('click', toggleBrowser);
    makeKnob($('master-knob'), { label: 'Master', min: 0, max: 1.2, def: 0.85, get: () => P.master, set: (v) => { P.master = v; if (live) live.sync(P); }, fmt: pct });
  }

  // ======================================================================== BROWSER
  function renderBrowser() {
    const list = $('browser-list');
    list.innerHTML = '';
    const folder = (t) => { const d = document.createElement('div'); d.className = 'bfolder'; d.textContent = t; list.appendChild(d); };
    const item = (t, kind, sub) => {
      const d = document.createElement('div'); d.className = 'bitem';
      d.innerHTML = '<span></span><span class="add" title="Добавить в Channel rack">+</span>';
      d.children[0].textContent = t;
      d.title = 'Клик — прослушать, двойной клик или + — добавить в Channel rack';
      const fake = kind === 'drum'
        ? { id: '__prev', type: 'drum', sound: sub, vol: 0.8, pan: 0, insert: 0, params: {} }
        : { id: '__prev', type: 'synth', preset: sub, vol: 0.7, pan: 0, insert: 0, params: synthParams(sub) };
      d.addEventListener('click', (e) => {
        if (e.target.classList.contains('add')) { addChannel(kind, sub); return; }
        ensureAudio();
        live.note(fake, 60, ctx.currentTime + 0.01, kind === 'drum' ? 0.2 : 0.5, 0.8);
      });
      d.addEventListener('dblclick', () => addChannel(kind, sub));
      list.appendChild(d);
    };
    folder('Drums (Sampler)');
    Object.keys(DRUMS).forEach((k) => item(DRUMS[k].name, 'drum', k));
    folder('3x Osc — пресеты');
    Object.keys(PRESETS).forEach((k) => item(PRESETS[k].name, 'synth', k));
  }

  // ======================================================================== CHANNEL RACK
  let rackStepEls = [];
  let paint = null;

  function renderRack() {
    const w = wins.rack;
    w.sub.textContent = '› ' + curPat().name;
    const body = w.body;
    body.innerHTML = '';
    const scroll = document.createElement('div'); scroll.id = 'rack-body';
    body.appendChild(scroll);
    const p = curPat();
    rackStepEls = [];
    P.channels.forEach((c, ci) => {
      const row = document.createElement('div'); row.className = 'ch-row';
      const anySolo = P.channels.some((x) => x.solo);
      const led = document.createElement('div');
      led.className = 'led' + (c.mute || (anySolo && !c.solo) ? ' off' : '');
      led.title = 'Вкл/выкл канал (ПКМ — соло)';
      led.addEventListener('click', () => { pushUndo(); c.mute = !c.mute; afterProjectChange(); });
      led.addEventListener('contextmenu', () => {
        pushUndo();
        const was = c.solo; P.channels.forEach((x) => { x.solo = false; }); c.solo = !was; c.mute = false;
        afterProjectChange();
      });
      row.appendChild(led);
      const pan = document.createElement('div'); row.appendChild(pan);
      makeKnob(pan, { label: c.name + ' — панорама', min: -1, max: 1, def: 0, get: () => c.pan, set: (v) => { c.pan = v; live && live.sync(P); }, fmt: panFmt });
      const vol = document.createElement('div'); row.appendChild(vol);
      makeKnob(vol, { label: c.name + ' — громкость', min: 0, max: 1.25, def: 0.8, get: () => c.vol, set: (v) => { c.vol = v; live && live.sync(P); }, fmt: pct });
      const ins = document.createElement('div'); ins.className = 'ins-box';
      ins.textContent = c.insert ? c.insert : '-';
      ins.title = 'Канал микшера (тяни/колесо). «-» — сразу в Master';
      ins.addEventListener('wheel', (e) => {
        e.preventDefault(); c.insert = clamp(c.insert - Math.sign(e.deltaY), 0, INSERTS);
        ins.textContent = c.insert || '-'; live && live.sync(P); save(); renderMixer();
      }, { passive: false });
      ins.addEventListener('pointerdown', (e) => {
        e.preventDefault(); const sy = e.clientY, v0 = c.insert;
        ins.setPointerCapture(e.pointerId);
        const mv = (ev) => { c.insert = clamp(Math.round(v0 + (sy - ev.clientY) / 12), 0, INSERTS); ins.textContent = c.insert || '-'; live && live.sync(P); };
        const up = () => { ins.removeEventListener('pointermove', mv); ins.removeEventListener('pointerup', up); save(); renderMixer(); };
        ins.addEventListener('pointermove', mv); ins.addEventListener('pointerup', up);
      });
      row.appendChild(ins);
      const nm = document.createElement('button');
      nm.className = 'ch-name' + (UI.selCh === c.id ? ' sel' : '');
      nm.style.setProperty('--chc', c.color);
      nm.textContent = c.name;
      nm.title = (c.type === 'drum' ? 'Sampler' : '3x Osc') + ' · клик — выбрать, двойной — настройки, ПКМ — меню';
      nm.addEventListener('click', () => {
        UI.selCh = c.id; UI.rollCh = c.id;
        preview(c, 60, 0.3);
        renderRack(); renderPianoTools(); drawPiano(); renderChSet();
      });
      nm.addEventListener('dblclick', () => { UI.selCh = c.id; showWin('chset'); renderChSet(); });
      nm.addEventListener('contextmenu', (e) => {
        UI.selCh = c.id; renderRack();
        showMenu(e.clientX, e.clientY, [
          { t: 'Piano roll', f: () => { UI.rollCh = c.id; showWin('piano'); renderPianoTools(); drawPiano(); } },
          { t: 'Настройки канала', f: () => { showWin('chset'); renderChSet(); } },
          { t: 'Переименовать…', f: () => { const n = prompt('Имя канала:', c.name); if (n && n.trim()) { pushUndo(); c.name = n.trim().slice(0, 20); afterProjectChange(); } } },
          { t: 'Клонировать', f: () => cloneChannel(c.id) },
          { t: 'Очистить шаги', f: () => { pushUndo(); delete p.steps[c.id]; afterProjectChange(); } },
          { t: 'Очистить piano roll', f: () => { pushUndo(); delete p.notes[c.id]; afterProjectChange(); } },
          { t: 'Сменить цвет', f: () => { pushUndo(); c.color = COLORS[(COLORS.indexOf(c.color) + 1) % COLORS.length]; afterProjectChange(); } },
          '-',
          { t: 'Удалить канал', f: () => deleteChannel(c.id) }
        ]);
      });
      row.appendChild(nm);
      const notes = p.notes[c.id];
      if (notes && notes.length) {
        const cv = document.createElement('canvas'); cv.className = 'mini-roll';
        const wpx = p.len * 21 - 2; cv.width = wpx; cv.height = 24; cv.style.width = wpx + 'px';
        const g = cv.getContext('2d');
        let lo = 127, hi = 0; notes.forEach((n) => { lo = Math.min(lo, n.k); hi = Math.max(hi, n.k); });
        const span = Math.max(6, hi - lo + 1);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        for (let b = 0; b < p.len; b += 16) g.fillRect(b * 21, 0, 1, 24);
        g.fillStyle = c.color;
        notes.forEach((n) => {
          const y = 20 - Math.round((n.k - lo) / span * 17);
          g.fillRect(n.s * wpx / p.len, y, Math.max(2, n.l * wpx / p.len - 1), 3);
        });
        cv.title = 'Ноты из piano roll — клик, чтобы открыть';
        cv.addEventListener('click', () => { UI.selCh = c.id; UI.rollCh = c.id; showWin('piano'); renderRack(); renderPianoTools(); drawPiano(); });
        row.appendChild(cv);
        rackStepEls.push(null);
      } else {
        const steps = document.createElement('div'); steps.className = 'steps';
        const a = stepsOf(p, c.id);
        const els = [];
        for (let s = 0; s < p.len; s++) {
          const st = document.createElement('div');
          st.className = 'step' + ((Math.floor(s / 4) % 2) ? ' g2' : '') + (a[s] ? ' on' : '') + (s && s % 16 === 0 ? ' gap' : '');
          st.dataset.ci = ci; st.dataset.s = s;
          steps.appendChild(st);
          els.push(st);
        }
        row.appendChild(steps);
        rackStepEls.push(els);
      }
      const sel = document.createElement('div');
      sel.className = 'ch-sel' + (UI.selCh === c.id ? ' on' : '');
      sel.title = 'Выбрать канал (для клавиатуры и piano roll)';
      sel.addEventListener('click', () => { UI.selCh = c.id; UI.rollCh = c.id; renderRack(); renderPianoTools(); drawPiano(); });
      row.appendChild(sel);
      scroll.appendChild(row);
    });
    const foot = document.createElement('div'); foot.id = 'rack-foot';
    const addB = document.createElement('button'); addB.className = 'rack-add'; addB.textContent = '+ Добавить канал';
    addB.addEventListener('click', (e) => { const r = addB.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, addChannelItems()); e.stopPropagation(); });
    foot.appendChild(addB);
    const rnd = document.createElement('button'); rnd.className = 'rack-add'; rnd.textContent = '🎲 Случайный бит';
    rnd.addEventListener('click', randomBeat);
    foot.appendChild(rnd);
    scroll.appendChild(foot);
    S.shown = -1;
  }

  function setStepEl(el, val) {
    const ci = +el.dataset.ci, s = +el.dataset.s;
    const c = P.channels[ci];
    const a = stepsOf(curPat(), c.id);
    if (!!a[s] === val) return;
    a[s] = val ? 1 : 0;
    el.classList.toggle('on', val);
    if (val) preview(c, 60, 0.2);
  }

  ws.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.step');
    if (!el) return;
    e.preventDefault();
    pushUndo();
    const ci = +el.dataset.ci, s = +el.dataset.s;
    const cur = !!stepsOf(curPat(), P.channels[ci].id)[s];
    paint = { val: e.button === 2 ? false : !cur };
    setStepEl(el, paint.val);
  });
  window.addEventListener('pointermove', (e) => {
    if (!paint) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el.classList.contains('step')) setStepEl(el, paint.val);
  });
  window.addEventListener('pointerup', () => {
    if (paint) { paint = null; save(); drawPlaylist(); }
  });

  function renderStepHighlight(step) {
    rackStepEls.forEach((els) => {
      if (!els) return;
      els.forEach((el, s) => el.classList.toggle('now', s === step));
    });
  }

  // ======================================================================== PIANO ROLL
  const ROLL_LO = 36, ROLL_HI = 95, ROW_H = 13, KB_W = 52, RULER_H = 18;
  const PR = { colW: 20, drag: null, lastLen: 2 };
  let prEls = null;

  function buildPiano() {
    const w = wins.piano;
    w.body.innerHTML = `<div class="scroll" id="pr-scroll"><div style="display:grid;grid-template-columns:${KB_W}px auto;width:max-content">
      <div style="position:sticky;top:0;left:0;z-index:3;background:#2a3034;height:${RULER_H}px;border-bottom:1px solid #15191b"></div>
      <canvas id="pr-ruler" style="position:sticky;top:0;z-index:2"></canvas>
      <canvas id="pr-kb" style="position:sticky;left:0;z-index:2"></canvas>
      <canvas id="pr-grid" style="touch-action:none"></canvas></div></div>`;
    prEls = { scroll: $('pr-scroll'), ruler: $('pr-ruler'), kb: $('pr-kb'), grid: $('pr-grid') };
    const sel = document.createElement('select'); sel.id = 'pr-ch'; sel.title = 'Канал';
    sel.addEventListener('change', () => { UI.rollCh = sel.value; UI.selCh = sel.value; renderRack(); drawPiano(); });
    const len = document.createElement('select'); len.id = 'pr-len'; len.title = 'Длина паттерна';
    [[16, '1 такт'], [32, '2 такта'], [64, '4 такта']].forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; len.appendChild(o); });
    len.addEventListener('change', () => setPatLen(+len.value));
    const clr = document.createElement('button'); clr.className = 'mini'; clr.textContent = 'Очистить';
    clr.addEventListener('click', () => { pushUndo(); delete curPat().notes[UI.rollCh]; afterProjectChange(); });
    w.tools.append(sel, len, clr);
    // клавиатура — прослушивание
    prEls.kb.addEventListener('pointerdown', (e) => {
      const r = prEls.kb.getBoundingClientRect();
      const k = ROLL_HI - Math.floor((e.clientY - r.top) / ROW_H);
      preview(chById(UI.rollCh), k, 0.4);
    });
    prEls.grid.addEventListener('pointerdown', prDown);
    prEls.grid.addEventListener('pointermove', prMove);
    prEls.grid.addEventListener('pointerup', prUp);
    prEls.grid.addEventListener('pointercancel', prUp);
  }

  function prNotes() {
    const p = curPat();
    if (!UI.rollCh) return null;
    if (!p.notes[UI.rollCh]) p.notes[UI.rollCh] = [];
    return p.notes[UI.rollCh];
  }

  function prHit(x, y) {
    const notes = prNotes() || [];
    const k = ROLL_HI - Math.floor(y / ROW_H);
    const sf = x / PR.colW;
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      if (n.k === k && sf >= n.s && sf < n.s + n.l) {
        const edge = (n.s + n.l) * PR.colW - x < Math.min(7, PR.colW * n.l / 3);
        return { n, i, edge };
      }
    }
    return { k, s: Math.floor(sf) };
  }

  function prDown(e) {
    const c = chById(UI.rollCh);
    if (!c) { toast('Добавь канал в Channel rack'); return; }
    e.preventDefault();
    prEls.grid.setPointerCapture(e.pointerId);
    const r = prEls.grid.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const h = prHit(x, y);
    pushUndo();
    const notes = prNotes();
    if (e.button === 2) {
      if (h.n) notes.splice(h.i, 1);
      PR.drag = { mode: 'erase' };
      drawPiano(); renderRack();
      return;
    }
    if (h.n) {
      if (h.edge) PR.drag = { mode: 'len', n: h.n };
      else PR.drag = { mode: 'move', n: h.n, dx: Math.floor(x / PR.colW) - h.n.s };
      preview(c, h.n.k, 0.25);
    } else {
      if (h.s >= curPat().len || h.k < ROLL_LO || h.k > ROLL_HI) return;
      const n = { k: h.k, s: h.s, l: Math.min(PR.lastLen, curPat().len - h.s), v: 0.8 };
      notes.push(n);
      PR.drag = { mode: 'move', n, dx: 0 };
      preview(c, n.k, 0.25);
    }
    drawPiano();
  }

  function prMove(e) {
    const r = prEls.grid.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (!PR.drag) {
      const h = prHit(x, y);
      prEls.grid.style.cursor = h.n ? (h.edge ? 'ew-resize' : 'move') : 'crosshair';
      return;
    }
    const len = curPat().len;
    const d = PR.drag;
    if (d.mode === 'erase') {
      const h = prHit(x, y);
      if (h.n) { prNotes().splice(h.i, 1); drawPiano(); }
      return;
    }
    if (d.mode === 'len') {
      d.n.l = clamp(Math.round(x / PR.colW) - d.n.s, 1, len - d.n.s);
      PR.lastLen = d.n.l;
    } else {
      const k = clamp(ROLL_HI - Math.floor(y / ROW_H), ROLL_LO, ROLL_HI);
      const s = clamp(Math.floor(x / PR.colW) - d.dx, 0, len - d.n.l);
      if (k !== d.n.k) preview(chById(UI.rollCh), k, 0.15);
      d.n.k = k; d.n.s = s;
    }
    drawPiano();
  }

  function prUp() {
    if (!PR.drag) return;
    PR.drag = null;
    const notes = prNotes();
    if (notes && !notes.length) delete curPat().notes[UI.rollCh];
    save(); renderRack(); drawPlaylist();
  }

  function drawPiano() {
    if (!prEls || !isShown('piano')) return;
    const w = wins.piano;
    const p = curPat();
    if (!chById(UI.rollCh)) UI.rollCh = UI.selCh;
    const c = chById(UI.rollCh);
    w.sub.textContent = c ? '› ' + c.name + ' · ' + p.name : '';
    const avail = Math.max(200, prEls.scroll.clientWidth - KB_W - 14);
    PR.colW = Math.max(12, Math.floor(avail / p.len));
    const W = PR.colW * p.len, rows = ROLL_HI - ROLL_LO + 1, H = rows * ROW_H;
    // линейка
    const ru = prEls.ruler; ru.width = W; ru.height = RULER_H;
    let g = ru.getContext('2d');
    g.fillStyle = '#2a3034'; g.fillRect(0, 0, W, RULER_H);
    g.fillStyle = '#8b969c'; g.font = '10px Segoe UI, Arial';
    for (let s = 0; s < p.len; s += 4) {
      g.fillStyle = s % 16 === 0 ? '#e8edf0' : '#6c777d';
      g.fillRect(s * PR.colW, s % 16 === 0 ? 4 : 10, 1, RULER_H);
      if (s % 16 === 0) g.fillText(String(s / 16 + 1), s * PR.colW + 3, 12);
    }
    const cs = currentStep();
    if (cs >= 0 && UI.mode === 'pat') {
      g.fillStyle = '#f7941d';
      const x = (cs % p.len) * PR.colW;
      g.beginPath(); g.moveTo(x, RULER_H - 8); g.lineTo(x + 8, RULER_H - 8); g.lineTo(x + 4, RULER_H); g.fill();
    }
    // клавиатура
    const kb = prEls.kb; kb.width = KB_W; kb.height = H;
    g = kb.getContext('2d');
    for (let k = ROLL_HI; k >= ROLL_LO; k--) {
      const y = (ROLL_HI - k) * ROW_H;
      g.fillStyle = isBlack(k) ? '#1d2124' : '#e9edef';
      g.fillRect(0, y, isBlack(k) ? KB_W * 0.62 : KB_W, ROW_H);
      if (isBlack(k)) { g.fillStyle = '#e9edef'; g.fillRect(KB_W * 0.62, y, KB_W * 0.38, ROW_H); }
      g.fillStyle = '#9aa3a8'; g.fillRect(0, y + ROW_H - 1, KB_W, 1);
      if (k % 12 === 0) { g.fillStyle = '#333'; g.font = 'bold 9px Segoe UI, Arial'; g.fillText(noteName(k), KB_W - 22, y + ROW_H - 3); }
    }
    // сетка
    const gr = prEls.grid; gr.width = W; gr.height = H;
    g = gr.getContext('2d');
    for (let k = ROLL_HI; k >= ROLL_LO; k--) {
      const y = (ROLL_HI - k) * ROW_H;
      g.fillStyle = isBlack(k) ? '#2a3034' : '#343c41';
      g.fillRect(0, y, W, ROW_H);
      g.fillStyle = k % 12 === 0 ? '#20262a' : '#2c3337';
      g.fillRect(0, y + ROW_H - 1, W, 1);
    }
    for (let s = 0; s <= p.len; s++) {
      g.fillStyle = s % 16 === 0 ? '#5c676d' : (s % 4 === 0 ? '#3f484d' : '#30383c');
      g.fillRect(s * PR.colW, 0, 1, H);
    }
    // ноты других каналов (призраки)
    for (const oc of P.channels) {
      if (oc.id === UI.rollCh) continue;
      const ns = p.notes[oc.id];
      if (!ns) continue;
      g.fillStyle = 'rgba(200,210,215,0.13)';
      ns.forEach((n) => { if (n.k >= ROLL_LO && n.k <= ROLL_HI) g.fillRect(n.s * PR.colW + 1, (ROLL_HI - n.k) * ROW_H + 1, n.l * PR.colW - 2, ROW_H - 2); });
    }
    const notes = p.notes[UI.rollCh] || [];
    g.font = '9px Segoe UI, Arial';
    for (const n of notes) {
      if (n.k < ROLL_LO || n.k > ROLL_HI) continue;
      const x = n.s * PR.colW + 1, y = (ROLL_HI - n.k) * ROW_H + 1, nw = n.l * PR.colW - 2;
      g.fillStyle = '#96dc6e'; g.fillRect(x, y, nw, ROW_H - 2);
      g.fillStyle = '#c6f5a8'; g.fillRect(x, y, nw, 2);
      g.strokeStyle = '#3f7a2a'; g.strokeRect(x + 0.5, y + 0.5, nw - 1, ROW_H - 3);
      if (nw > 24) { g.fillStyle = '#17330c'; g.fillText(noteName(n.k), x + 3, y + ROW_H - 4); }
    }
    if (cs >= 0 && UI.mode === 'pat') {
      g.fillStyle = 'rgba(247,148,29,0.85)';
      g.fillRect((cs % p.len) * PR.colW, 0, 2, H);
    }
    if (!c) {
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, W, H);
    }
    if (!prEls.scrolled && prEls.scroll.clientHeight) {
      prEls.scrolled = true;   // первый показ — прокрутка к середине (около C5)
      prEls.scroll.scrollTop = Math.max(0, (ROLL_HI - 66) * ROW_H - prEls.scroll.clientHeight / 2);
    }
  }

  function renderPianoTools() {
    if (!prEls) return;
    const sel = $('pr-ch');
    sel.innerHTML = '';
    P.channels.forEach((c) => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.name; sel.appendChild(o); });
    if (!chById(UI.rollCh)) UI.rollCh = UI.selCh;
    sel.value = UI.rollCh || '';
    $('pr-len').value = String(curPat().len);
  }

  // ======================================================================== PLAYLIST
  const PL = { barW: 46, rowH: 40, tracks: 12, headW: 100, drag: null };
  let plEls = null;

  function buildPlaylist() {
    const w = wins.playlist;
    w.body.innerHTML = `<div class="scroll" id="pl-scroll"><div style="display:grid;grid-template-columns:${PL.headW}px auto;width:max-content">
      <div style="position:sticky;top:0;left:0;z-index:3;background:#2a3034;height:20px;border-bottom:1px solid #15191b;color:#8b969c;font-size:10px;padding:4px 6px">Arrangement</div>
      <canvas id="pl-ruler" style="position:sticky;top:0;z-index:2;cursor:pointer"></canvas>
      <canvas id="pl-head" style="position:sticky;left:0;z-index:2;cursor:pointer"></canvas>
      <canvas id="pl-grid" style="touch-action:none"></canvas></div></div>`;
    plEls = { scroll: $('pl-scroll'), ruler: $('pl-ruler'), head: $('pl-head'), grid: $('pl-grid') };
    const info = document.createElement('span'); info.id = 'pl-info'; info.style.color = '#8b969c'; info.style.fontSize = '11px';
    const zoomOut = document.createElement('button'); zoomOut.className = 'mini'; zoomOut.textContent = '−'; zoomOut.title = 'Уменьшить';
    const zoomIn = document.createElement('button'); zoomIn.className = 'mini'; zoomIn.textContent = '+'; zoomIn.title = 'Увеличить';
    zoomOut.addEventListener('click', () => { PL.barW = Math.max(20, PL.barW - 8); drawPlaylist(); });
    zoomIn.addEventListener('click', () => { PL.barW = Math.min(110, PL.barW + 8); drawPlaylist(); });
    w.tools.append(info, zoomOut, zoomIn);
    plEls.grid.addEventListener('pointerdown', plDown);
    plEls.grid.addEventListener('pointermove', plMove);
    plEls.grid.addEventListener('pointerup', plUp);
    plEls.grid.addEventListener('pointercancel', plUp);
    plEls.grid.addEventListener('dblclick', (e) => {
      const h = plHit(e);
      if (h.clip) { UI.curPat = h.clip.pat; renderAll(); showWin('rack'); }
    });
    plEls.head.addEventListener('click', (e) => {
      const r = plEls.head.getBoundingClientRect();
      const t = Math.floor((e.clientY - r.top) / PL.rowH);
      pushUndo(); P.trackMute[t] = !P.trackMute[t]; save(); drawPlaylist();
    });
    plEls.ruler.addEventListener('pointerdown', (e) => {
      const r = plEls.ruler.getBoundingClientRect();
      UI.songStartBar = Math.max(0, Math.floor((e.clientX - r.left) / PL.barW));
      if (UI.mode !== 'song') setMode('song');
      else if (S.playing) { stop(); play(); }
      drawPlaylist();
    });
  }

  function plHit(e) {
    const r = plEls.grid.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const bar = Math.floor(x / PL.barW), track = Math.floor(y / PL.rowH);
    for (let i = P.playlist.length - 1; i >= 0; i--) {
      const c = P.playlist[i], p = P.patterns[c.pat];
      if (!p) continue;
      if (c.track === track && bar >= c.start && bar < c.start + patBars(p)) return { clip: c, i, bar, track, x };
    }
    return { bar, track, x };
  }

  function plDown(e) {
    e.preventDefault();
    plEls.grid.setPointerCapture(e.pointerId);
    const h = plHit(e);
    pushUndo();
    if (e.button === 2) {
      if (h.clip) P.playlist.splice(h.i, 1);
      PL.drag = { mode: 'erase' };
      drawPlaylist();
      return;
    }
    if (h.track >= PL.tracks) return;
    if (h.clip) {
      PL.drag = { mode: 'move', clip: h.clip, dx: h.bar - h.clip.start };
    } else {
      const clip = { track: h.track, start: h.bar, pat: UI.curPat };
      P.playlist.push(clip);
      PL.drag = { mode: 'move', clip, dx: 0 };
    }
    drawPlaylist();
  }

  function plMove(e) {
    if (!PL.drag) {
      const h = plHit(e);
      plEls.grid.style.cursor = h.clip ? 'move' : 'copy';
      return;
    }
    const h = plHit(e);
    if (PL.drag.mode === 'erase') {
      if (h.clip) { P.playlist.splice(h.i, 1); drawPlaylist(); }
      return;
    }
    const c = PL.drag.clip;
    c.start = Math.max(0, h.bar - PL.drag.dx);
    c.track = clamp(h.track, 0, PL.tracks - 1);
    drawPlaylist();
  }

  function plUp() {
    if (!PL.drag) return;
    PL.drag = null;
    save();
    drawPlaylist();
  }

  function drawPatPreview(g, p, x, y, w, h) {
    const n = P.channels.length || 1;
    const rowH = Math.max(1, Math.min(4, (h - 2) / n));
    P.channels.forEach((c, ci) => {
      const ry = y + 1 + ci * (h - 2) / n;
      const notes = p.notes[c.id];
      g.fillStyle = 'rgba(20,20,20,0.55)';
      if (notes && notes.length) {
        notes.forEach((nn) => g.fillRect(x + nn.s / p.len * w, ry, Math.max(1, nn.l / p.len * w - 1), rowH));
      } else if (p.steps[c.id]) {
        p.steps[c.id].forEach((v, s) => { if (v && s < p.len) g.fillRect(x + s / p.len * w, ry, Math.max(1, w / p.len - 1), rowH); });
      }
    });
  }

  function drawPlaylist() {
    if (!plEls || !isShown('playlist')) return;
    const bars = Math.max(Math.ceil((plEls.scroll.clientWidth - PL.headW) / PL.barW) + 1, songBars() + 8, 24);
    const W = bars * PL.barW, H = PL.tracks * PL.rowH;
    const sb = songBars();
    $('pl-info').textContent = sb ? `Песня: ${sb} такт(ов) · клип = «${curPat().name}»` : 'Кликни по сетке, чтобы поставить паттерн';
    // линейка
    const ru = plEls.ruler; ru.width = W; ru.height = 20;
    let g = ru.getContext('2d');
    g.fillStyle = '#2a3034'; g.fillRect(0, 0, W, 20);
    g.font = '10px Segoe UI, Arial';
    for (let b = 0; b < bars; b++) {
      g.fillStyle = '#6c777d'; g.fillRect(b * PL.barW, 8, 1, 12);
      g.fillStyle = '#d6dde1'; g.fillText(String(b + 1), b * PL.barW + 3, 12);
    }
    if (sb) { g.fillStyle = 'rgba(247,148,29,0.35)'; g.fillRect(0, 16, sb * PL.barW, 4); }
    g.fillStyle = '#7ee03a';
    const sx = UI.songStartBar * PL.barW;
    g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx + 8, 0); g.lineTo(sx, 9); g.fill();
    // заголовки дорожек
    const hd = plEls.head; hd.width = PL.headW; hd.height = H;
    g = hd.getContext('2d');
    for (let t = 0; t < PL.tracks; t++) {
      const y = t * PL.rowH;
      g.fillStyle = t % 2 ? '#3a4247' : '#3f474c'; g.fillRect(0, y, PL.headW, PL.rowH);
      g.fillStyle = '#1b1f22'; g.fillRect(0, y + PL.rowH - 1, PL.headW, 1);
      g.fillStyle = P.trackMute[t] ? '#3a4a30' : '#7ee03a';
      g.beginPath(); g.arc(PL.headW - 14, y + PL.rowH / 2, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = P.trackMute[t] ? '#6c777d' : '#e6ecef'; g.font = '11px Segoe UI, Arial';
      g.fillText('Track ' + (t + 1), 8, y + PL.rowH / 2 + 4);
    }
    // сетка
    const gr = plEls.grid; gr.width = W; gr.height = H;
    g = gr.getContext('2d');
    for (let t = 0; t < PL.tracks; t++) {
      g.fillStyle = t % 2 ? '#353d42' : '#394146'; g.fillRect(0, t * PL.rowH, W, PL.rowH);
      g.fillStyle = '#2a3034'; g.fillRect(0, t * PL.rowH + PL.rowH - 1, W, 1);
    }
    for (let b = 0; b <= bars; b++) {
      g.fillStyle = b % 4 === 0 ? '#4f5a60' : '#2e3539';
      g.fillRect(b * PL.barW, 0, 1, H);
    }
    g.font = 'bold 10px Segoe UI, Arial';
    for (const c of P.playlist) {
      const p = P.patterns[c.pat];
      if (!p) continue;
      const x = c.start * PL.barW + 1, y = c.track * PL.rowH + 2, w = patBars(p) * PL.barW - 2, h = PL.rowH - 5;
      g.globalAlpha = P.trackMute[c.track] ? 0.35 : 1;
      g.fillStyle = p.color; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y, w, 12);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y + 12, w, 1);
      drawPatPreview(g, p, x + 2, y + 14, w - 4, h - 16);
      g.save(); g.beginPath(); g.rect(x, y, w, 12); g.clip();
      g.fillStyle = '#fff'; g.fillText(p.name, x + 4, y + 10);
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      g.globalAlpha = 1;
    }
    const cs = currentStep();
    if (cs >= 0 && UI.mode === 'song') {
      g.fillStyle = '#f7941d';
      g.fillRect(cs / 16 * PL.barW, 0, 2, H);
    }
  }

  // ======================================================================== MIXER
  let meterEls = [];
  const meterLevels = new Array(INSERTS + 1).fill(0);

  function renderMixer() {
    const w = wins.mixer;
    const body = w.body;
    body.innerHTML = '';
    const wrap = document.createElement('div'); wrap.id = 'mixer-body';
    body.appendChild(wrap);
    meterEls = [];
    for (let i = 0; i <= INSERTS; i++) {
      const mx = P.mixer[i];
      const st = document.createElement('div'); st.className = 'strip' + (i === 0 ? ' master' : '');
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = (i === 0 ? '' : i + ' · ') + mx.name;
      nm.title = 'Двойной клик — переименовать';
      nm.addEventListener('dblclick', () => { const n = prompt('Имя канала микшера:', mx.name); if (n && n.trim()) { pushUndo(); mx.name = n.trim().slice(0, 14); renderMixer(); save(); } });
      st.appendChild(nm);
      const routed = P.channels.filter((c) => c.insert === i).map((c) => c.name).join(', ');
      if (routed) st.title = 'Сюда идут: ' + routed;
      const row = document.createElement('div'); row.className = 'row';
      const pan = document.createElement('div'); row.appendChild(pan);
      if (i > 0) makeKnob(pan, { label: mx.name + ' — панорама', min: -1, max: 1, def: 0, get: () => mx.pan, set: (v) => { mx.pan = v; live && live.sync(P); }, fmt: panFmt });
      else pan.style.display = 'none';
      if (i > 0) {
        const rev = document.createElement('div'); row.appendChild(rev);
        makeKnob(rev, { label: mx.name + ' — реверб', min: 0, max: 1, def: 0, get: () => mx.rev, set: (v) => { mx.rev = v; live && live.sync(P); }, fmt: pct });
      }
      st.appendChild(row);
      if (i > 0) { const l = document.createElement('div'); l.className = 'lbl'; l.textContent = 'PAN   REV'; st.appendChild(l); }
      const fw = document.createElement('div'); fw.className = 'fader-wrap';
      const meter = document.createElement('canvas'); meter.className = 'meter'; meter.width = 8; meter.height = 160;
      const fader = document.createElement('div');
      fw.append(meter, fader);
      st.appendChild(fw);
      makeFader(fader, { label: mx.name, max: 1.25, get: () => mx.vol, set: (v) => { mx.vol = v; live && live.sync(P); } });
      const mute = document.createElement('button'); mute.className = 'mute-btn' + (mx.mute ? ' off' : ''); mute.textContent = mx.mute ? 'OFF' : 'ON';
      mute.addEventListener('click', () => { pushUndo(); mx.mute = !mx.mute; afterProjectChange(); });
      st.appendChild(mute);
      wrap.appendChild(st);
      meterEls.push(meter);
    }
  }

  function drawMeters() {
    if (!live || !isShown('mixer')) return;
    const buf = new Float32Array(256);
    meterEls.forEach((cv, i) => {
      const an = i === 0 ? live.analyser : live.inserts[i].an;
      an.getFloatTimeDomainData(buf);
      let pk = 0;
      for (let j = 0; j < buf.length; j++) pk = Math.max(pk, Math.abs(buf[j]));
      meterLevels[i] = Math.max(pk, meterLevels[i] * 0.9);
      const h = cv.clientHeight || 100;
      if (cv.height !== h) cv.height = h;
      const g = cv.getContext('2d');
      g.fillStyle = '#111'; g.fillRect(0, 0, 8, h);
      const lv = clamp(meterLevels[i], 0, 1.2) / 1.2 * h;
      const grd = g.createLinearGradient(0, h, 0, 0);
      grd.addColorStop(0, '#3cb44a'); grd.addColorStop(0.7, '#d7e03a'); grd.addColorStop(1, '#e8453a');
      g.fillStyle = grd; g.fillRect(1, h - lv, 6, lv);
    });
  }

  // ======================================================================== НАСТРОЙКИ КАНАЛА
  function renderChSet() {
    const w = wins.chset;
    if (!isShown('chset')) return;
    const c = chById(UI.selCh);
    const b = w.body;
    b.innerHTML = '';
    if (!c) return;
    w.sub.textContent = '› ' + c.name;
    const box = document.createElement('div'); box.id = 'chset-body'; b.appendChild(box);
    const head = document.createElement('div');
    head.className = 'plugin-head' + (c.type === 'drum' ? ' smp' : '');
    head.textContent = c.type === 'drum' ? 'SAMPLER' : '3x OSC';
    box.appendChild(head);
    const row = document.createElement('div'); row.className = 'full';
    const name = document.createElement('input'); name.type = 'text'; name.value = c.name; name.maxLength = 20;
    name.addEventListener('change', () => { pushUndo(); c.name = name.value.trim() || c.name; afterProjectChange(); });
    const sel = document.createElement('select');
    const opts = c.type === 'drum' ? DRUMS : PRESETS;
    Object.keys(opts).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = opts[k].name; sel.appendChild(o); });
    sel.value = c.type === 'drum' ? c.sound : c.preset;
    sel.addEventListener('change', () => {
      pushUndo();
      if (c.type === 'drum') c.sound = sel.value;
      else { c.preset = sel.value; c.params = synthParams(sel.value); }
      afterProjectChange(); preview(c, 60, 0.4);
    });
    row.append(name, sel);
    box.appendChild(row);
    const kn = (label, min, max, def, get, set, fmt) => {
      const cell = document.createElement('div'); cell.className = 'kcell';
      const k = document.createElement('div'); k.classList.add('big');
      const sp = document.createElement('span'); sp.textContent = label;
      cell.append(k, sp); box.appendChild(cell);
      makeKnob(k, { label, min, max, def, get, set, fmt });
    };
    const sync = () => { live && live.sync(P); };
    kn('VOL', 0, 1.25, 0.8, () => c.vol, (v) => { c.vol = v; sync(); }, pct);
    kn('PAN', -1, 1, 0, () => c.pan, (v) => { c.pan = v; sync(); }, panFmt);
    if (c.type === 'synth') {
      const p = c.params;
      kn('OCT', -2, 2, 0, () => p.oct, (v) => { p.oct = Math.round(v); }, (v) => (Math.round(v) > 0 ? '+' : '') + Math.round(v));
      kn('CUT', 100, 12000, PRESETS[c.preset].cut, () => p.cut, (v) => { p.cut = v; }, (v) => Math.round(v) + ' Гц');
      kn('RES', 0.1, 15, PRESETS[c.preset].res, () => p.res, (v) => { p.res = v; }, (v) => v.toFixed(1));
      kn('ATT', 0.001, 1.5, PRESETS[c.preset].a, () => p.a, (v) => { p.a = v; }, (v) => Math.round(v * 1000) + ' мс');
      kn('DEC', 0.02, 2, PRESETS[c.preset].d, () => p.d, (v) => { p.d = v; }, (v) => Math.round(v * 1000) + ' мс');
      kn('SUS', 0, 1, PRESETS[c.preset].s, () => p.s, (v) => { p.s = v; }, pct);
      kn('REL', 0.01, 2, PRESETS[c.preset].r, () => p.r, (v) => { p.r = v; }, (v) => Math.round(v * 1000) + ' мс');
    }
    const test = document.createElement('div'); test.className = 'full';
    const tb = document.createElement('button'); tb.className = 'tbtn'; tb.textContent = '♪ Прослушать';
    tb.addEventListener('click', () => preview(c, 60, 0.6));
    const pr = document.createElement('button'); pr.className = 'tbtn'; pr.textContent = 'Piano roll';
    pr.addEventListener('click', () => { UI.rollCh = c.id; showWin('piano'); renderPianoTools(); drawPiano(); });
    test.append(tb, pr);
    box.appendChild(test);
  }

  // ======================================================================== КЛАВИАТУРА
  const KEYMAP = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12,
    KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23,
    KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28
  };

  function noteOn(code) {
    const c = chById(UI.selCh);
    if (!c || liveVoices[code]) return;
    ensureAudio();
    const key = UI.kbOct * 12 + KEYMAP[code];
    liveVoices[code] = live.voice(c, key, ctx.currentTime + 0.005, 0.85);
    if (UI.rec && S.playing) {
      const p = curPat();
      const st = currentStep();
      const local = ((st < 0 ? 0 : st) % p.len + p.len) % p.len;
      S.recHeld[code] = { k: key, s: local, t0: ctx.currentTime, ch: c.id };
    }
  }

  function noteOff(code) {
    const v = liveVoices[code];
    if (v) { v.release(ctx.currentTime); delete liveVoices[code]; }
    const r = S.recHeld[code];
    if (r) {
      delete S.recHeld[code];
      const p = curPat();
      const stepDur = 60 / P.bpm / 4;
      const l = clamp(Math.round((ctx.currentTime - r.t0) / stepDur), 1, p.len - r.s);
      if (!p.notes[r.ch]) { pushUndo(); p.notes[r.ch] = []; }
      p.notes[r.ch].push({ k: r.k, s: r.s, l, v: 0.8 });
      save(); renderRack(); drawPiano(); drawPlaylist();
    }
  }

  function releaseAll() { Object.keys(liveVoices).forEach(noteOff); }
  window.addEventListener('blur', releaseAll);

  document.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if ($('modal').style.display === 'flex') { if (e.code === 'Enter') $('modal').style.display = 'none'; return; }
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (ctrl && e.code === 'KeyY') { e.preventDefault(); redo(); return; }
    if (ctrl && e.code === 'KeyS') { e.preventDefault(); saveFile(); return; }
    if (ctrl) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) (S.playing ? stop() : play()); return; }
    if (e.code === 'F5') { e.preventDefault(); toggleWin('playlist'); return; }
    if (e.code === 'F6') { e.preventDefault(); toggleWin('rack'); return; }
    if (e.code === 'F7') { e.preventDefault(); toggleWin('piano'); return; }
    if (e.code === 'F8') { e.preventDefault(); toggleBrowser(); return; }
    if (e.code === 'F9') { e.preventDefault(); toggleWin('mixer'); return; }
    if (e.code === 'KeyL') { setMode(UI.mode === 'pat' ? 'song' : 'pat'); return; }
    if (e.code === 'Minus') { UI.kbOct = clamp(UI.kbOct - 1, 2, 8); toast('Октава клавиатуры: C' + UI.kbOct); return; }
    if (e.code === 'Equal') { UI.kbOct = clamp(UI.kbOct + 1, 2, 8); toast('Октава клавиатуры: C' + UI.kbOct); return; }
    if (e.code in KEYMAP) { e.preventDefault(); if (!e.repeat) noteOn(e.code); }
  });
  document.addEventListener('keyup', (e) => { if (e.code in KEYMAP) noteOff(e.code); });

  // первый жест пользователя включает звук
  document.addEventListener('pointerdown', () => ensureAudio(), { once: true, capture: true });

  // ======================================================================== ЦИКЛ ОТРИСОВКИ
  function drawScope() {
    const cv = $('scope'), g = cv.getContext('2d');
    g.fillStyle = '#161a1c'; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = '#f7941d'; g.lineWidth = 1;
    g.beginPath();
    if (live) {
      const buf = new Float32Array(live.analyser.fftSize);
      live.analyser.getFloatTimeDomainData(buf);
      for (let x = 0; x < cv.width; x++) {
        const v = buf[Math.floor(x / cv.width * buf.length)];
        const y = cv.height / 2 - v * cv.height * 0.45;
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
    } else { g.moveTo(0, cv.height / 2); g.lineTo(cv.width, cv.height / 2); }
    g.stroke();
  }

  function frame() {
    requestAnimationFrame(frame);
    const cs = currentStep();
    if (cs !== S.shown) {
      S.shown = cs;
      const p = curPat();
      if (cs < 0) $('time-val').textContent = UI.mode === 'song' ? (UI.songStartBar + 1) + ':01' : '1:01';
      else $('time-val').textContent = (Math.floor(cs / 16) + 1) + ':' + String(cs % 16 + 1).padStart(2, '0');
      if (UI.mode === 'pat') renderStepHighlight(cs < 0 ? -1 : cs % p.len);
      else {
        // в режиме песни подсвечиваем шаги текущего паттерна, если он сейчас звучит
        let local = -1;
        if (cs >= 0) {
          const bar = Math.floor(cs / 16);
          for (const cl of P.playlist) {
            if (cl.pat === UI.curPat && bar >= cl.start && bar < cl.start + patBars(p)) local = cs - cl.start * 16;
          }
        }
        renderStepHighlight(local);
      }
      drawPiano(); drawPlaylist();
    }
    if (document.visibilityState === 'visible' && !document.hidden) { drawScope(); drawMeters(); }
  }

  // ======================================================================== СБОРКА
  function renderAll() {
    renderTransport();
    renderRack();
    renderPianoTools();
    drawPiano();
    drawPlaylist();
    renderMixer();
    renderChSet();
    renderWinButtons();
  }

  let roomVolume = 1;
  window.plStudio = {
    stop,
    isPlaying: () => S.playing,
    getProject: () => P,
    // для экрана ноутбука в комнате: что сейчас открыто и где играет
    getState: () => ({ project: P, pattern: UI.curPat, step: currentStep(), playing: S.playing, mode: UI.mode }),
    resume: () => { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    setRoomVolume: (v) => {
      roomVolume = clamp(v, 0, 1);
      if (live) live.out.gain.setTargetAtTime(roomVolume, ctx.currentTime, 0.08);
    }
  };

  function init() {
    load();
    UI.selCh = P.channels.length ? P.channels[0].id : null;
    UI.rollCh = (P.channels.find((c) => c.type === 'synth') || P.channels[0] || {}).id || null;
    buildMenubar();
    initTopbar();
    renderBrowser();
    const W = ws.clientWidth || 1000, H = ws.clientHeight || 600;
    makeWin('playlist', 'Playlist — Arrangement', { x: 0, y: 0, w: W, h: H }, { onResize: drawPlaylist });
    wins.playlist.maximized = true;
    makeWin('rack', 'Channel rack', { x: 24, y: 30, w: Math.min(W - 30, 660), h: Math.min(H - 40, 70 + P.channels.length * 33) }, {});
    makeWin('piano', 'Piano roll', { x: Math.max(0, W - 720), y: Math.max(0, H - 430), w: Math.min(W, 700), h: Math.min(H, 410) }, { hidden: true, onResize: drawPiano });
    makeWin('mixer', 'Mixer', { x: Math.max(0, W - 720), y: 20, w: Math.min(W, 690), h: Math.min(H - 20, 340) }, { hidden: true, onResize: renderMixer });
    makeWin('chset', 'Channel settings', { x: 140, y: 80, w: 330, h: 300 }, { hidden: true, onResize: renderChSet });
    buildPiano();
    buildPlaylist();
    focusWin(wins.rack);
    renderAll();
    if (window.ResizeObserver) {
      new ResizeObserver(() => {
        const pl = wins.playlist;
        if (pl.maximized) Object.assign(pl.rect, { x: 0, y: 0, w: ws.clientWidth, h: ws.clientHeight });
        Object.values(wins).forEach((w) => applyRect(w));
        drawPlaylist(); drawPiano();
      }).observe(ws);
    }
    requestAnimationFrame(frame);
  }

  init();
})();
