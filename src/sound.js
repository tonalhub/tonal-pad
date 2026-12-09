// SPDX-License-Identifier: MIT
// Tonal Pad — sound out: Web MIDI to any port, and a small built-in synth as a fallback.
(function (root) {
  'use strict';

  /** Web MIDI output. Chrome, Edge, Opera and Firefox support it; Safari does not. */
  class MidiOut {
    constructor() { this.access = undefined; this.port = undefined; this.channel = 0; this.velocity = 96; this.onPorts = undefined; }
    static get supported() { return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function'; }
    async open() {
      if (!MidiOut.supported) throw new Error('This browser has no Web MIDI. Use Chrome or Edge on a computer, or a Web MIDI browser app on iPhone and iPad.');
      try { this.access = this.access || await navigator.requestMIDIAccess({ sysex: false }); }
      catch (cause) {
        const name = cause && cause.name;
        throw new Error(name === 'NotAllowedError' || name === 'SecurityError'
          ? 'MIDI was not allowed. Click the icon left of the address bar, allow MIDI devices, then press Connect MIDI again.'
          : 'MIDI could not start: ' + (cause && cause.message || cause));
      }
      this.access.onstatechange = () => { if (this.onPorts) this.onPorts(this.ports()); };
      return this.ports();
    }
    ports() { return this.access ? [...this.access.outputs.values()].map(p => ({ id: p.id, name: p.name || p.id })) : []; }
    select(id) {
      if (this.port) this.panic();
      this.port = id && this.access ? this.access.outputs.get(id) : undefined;
    }
    get ready() { return Boolean(this.port); }
    send(data) { if (this.port) try { this.port.send(data); } catch { /* port went away */ } }
    noteOn(note) { this.send([0x90 | this.channel, note, this.velocity]); }
    noteOff(note) { this.send([0x80 | this.channel, note, 0]); }
    /** All notes off and all sound off on the current channel. */
    panic() { this.send([0xb0 | this.channel, 123, 0]); this.send([0xb0 | this.channel, 120, 0]); }
  }

  /**
   * Recorded notes from MuseScore General (MIT, see samples/LICENSE.md), fetched once after the
   * first gesture. Until a file has arrived the synthesized sound plays instead.
   */
  class SampleBank {
    constructor(prefix, roots) { this.prefix = prefix; this.roots = roots; this.buffers = new Map(); this.loading = false; }
    load(ctx) {
      if (this.loading || typeof fetch !== 'function') return;
      this.loading = true;
      for (const root of this.roots) {
        fetch(this.prefix + root + '.m4a')
          .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
          .then(data => new Promise((ok, fail) => { const p = ctx.decodeAudioData(data, ok, fail); if (p && p.catch) p.catch(fail); }))
          .then(buffer => this.buffers.set(root, buffer))
          .catch(() => { /* keep the synthesized fallback for this root */ });
      }
    }
    /** The loaded root nearest to `note`, for pitched banks. */
    nearest(note) {
      let best;
      for (const root of this.buffers.keys()) if (best === undefined || Math.abs(root - note) < Math.abs(best - note)) best = root;
      return best;
    }
  }
  const PIANO_ROOTS = [21, 27, 33, 39, 45, 51, 57, 63, 69, 75, 81, 87, 93, 99, 105, 108];
  const DRUM_NOTES = Array.from({ length: 47 }, (_, i) => 35 + i);
  const SAMPLES = 'samples/';

  class Synth {
    constructor() { this.ctx = undefined; this.voices = new Map(); this.volume = 0.16; this.tone = 'piano';
      this.piano = new SampleBank(SAMPLES + 'piano/piano-', PIANO_ROOTS); this.drums = new SampleBank(SAMPLES + 'drums/drum-', DRUM_NOTES); }
    async start() {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) throw new Error('This browser cannot play sound.');
      this.ctx = this.ctx || new Ctx();
      this.piano.load(this.ctx); // the drum kit loads from the app, after the piano
      if (this.ctx.state === 'running') return;
      // iOS lets sound start only inside a touch; a silent sample there unlocks it.
      const silent = this.ctx.createBufferSource();
      silent.buffer = this.ctx.createBuffer(1, 1, 22050);
      silent.connect(this.ctx.destination);
      silent.start(0);
      await this.ctx.resume();
    }
    get running() { return Boolean(this.ctx && this.ctx.state === 'running'); }
    /** One shared output with a gentle limiter, so full chords do not clip. */
    get out() {
      if (!this.bus) {
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -10; limiter.ratio.value = 6;
        this.bus = this.ctx.createGain();
        this.bus.connect(limiter); limiter.connect(this.ctx.destination);
      }
      return this.bus;
    }
    noteOn(note) {
      if (!this.ctx) return;
      this.noteOff(note, 0.02);
      const voice = this.tone === 'synth' ? this.synthVoice(note) : this.pianoVoice(note);
      this.voices.set(note, voice);
    }
    /** The original soft synth: triangle plus an octave sine, held while the key is down. */
    synthVoice(note) {
      const t = this.ctx.currentTime, freq = 440 * Math.pow(2, (note - 69) / 12);
      const gain = this.ctx.createGain(), a = this.ctx.createOscillator(), b = this.ctx.createOscillator();
      a.type = 'triangle'; b.type = 'sine'; a.frequency.value = freq; b.frequency.value = freq * 2;
      const mix = this.ctx.createGain(); mix.gain.value = 0.25;
      a.connect(gain); b.connect(mix); mix.connect(gain); gain.connect(this.out);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(this.volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(this.volume * 0.55, t + 0.35);
      a.start(t); b.start(t);
      return { gain, oscillators: [a, b] };
    }
    /** The piano sample nearest the note, retuned; the made piano until a sample is near enough. */
    pianoVoice(note) {
      const root = this.piano.nearest(note);
      if (root !== undefined && Math.abs(root - note) <= 6) {
        const t = this.ctx.currentTime, src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
        src.buffer = this.piano.buffers.get(root);
        src.playbackRate.value = Math.pow(2, (note - root) / 12);
        gain.gain.value = this.volume * 4;
        src.connect(gain); gain.connect(this.out); src.start(t);
        return { gain, oscillators: [src], release: 0.15 };
      }
      return this.madePiano(note);
    }
    /**
     * Until the piano samples arrive: a piano-like tone made with Web Audio. Slightly stretched
     * partials die away on their own, higher ones sooner, a brightness closes as the note rings,
     * and a short hammer knock starts it. Low notes ring longer than high ones, as on a piano.
     */
    madePiano(note) {
      const ctx = this.ctx, t = ctx.currentTime, f = 440 * Math.pow(2, (note - 69) / 12);
      const ring = Math.min(9, Math.max(1.2, 7 * Math.sqrt(130 / f)));
      const gain = ctx.createGain(), tone = ctx.createBiquadFilter();
      tone.type = 'lowpass'; tone.Q.value = 0.4;
      tone.frequency.setValueAtTime(Math.min(16000, f * 9 + 2500), t);
      tone.frequency.exponentialRampToValueAtTime(Math.min(12000, f * 2.5 + 400), t + ring * 0.6);
      gain.gain.value = this.volume * 1.4;
      tone.connect(gain); gain.connect(this.out);
      const oscillators = [];
      const amps = [1, 0.55, 0.32, 0.2, 0.12, 0.08, 0.05];
      amps.forEach((amp, i) => {
        const n = i + 1, fn = f * n * Math.sqrt(1 + 0.00035 * n * n);
        if (fn > 15000) return;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = fn;
        const level = amp * (note > 84 ? 0.7 : 1);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + 0.004);
        g.gain.exponentialRampToValueAtTime(level * 0.35, t + 0.25 / n + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + ring / (1 + 0.45 * i));
        o.connect(g); g.connect(tone); o.start(t); o.stop(t + ring + 0.1);
        oscillators.push(o);
      });
      // Hammer: a few milliseconds of filtered noise.
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.03), ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      }
      const knock = ctx.createBufferSource(), band = ctx.createBiquadFilter(), kg = ctx.createGain();
      knock.buffer = this.noise; band.type = 'bandpass'; band.frequency.value = Math.min(6000, f * 4); band.Q.value = 1.2;
      kg.gain.value = 0.12;
      knock.connect(band); band.connect(kg); kg.connect(gain); knock.start(t);
      oscillators.push(knock);
      return { gain, oscillators, release: 0.12 };
    }
    noteOff(note, release) {
      const v = this.voices.get(note);
      if (!v || !this.ctx) return;
      this.voices.delete(note);
      const t = this.ctx.currentTime, r = release === undefined ? (v.release || 0.18) : release;
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setValueAtTime(Math.max(v.gain.gain.value, 0.0001), t);
      v.gain.gain.exponentialRampToValueAtTime(0.0001, t + r);
      for (const o of v.oscillators) { try { o.stop(t + r + 0.02); } catch { /* already stopped */ } o.onended = () => o.disconnect(); }
    }
    panic() { for (const note of [...this.voices.keys()]) this.noteOff(note); }
  }

  /**
   * Counts how many held sounds use each note, so a note shared by a chord and a melody
   * is switched off only when the last of them is released.
   */
  class NoteRouter {
    constructor(outputs) { this.outputs = outputs; this.count = new Map(); }
    on(notes) {
      for (const n of notes) {
        if (n < 0 || n > 127) continue;
        const c = this.count.get(n) || 0;
        if (!c) for (const out of this.outputs()) out.noteOn(n);
        this.count.set(n, c + 1);
      }
    }
    off(notes) {
      for (const n of notes) {
        const c = this.count.get(n) || 0;
        if (c <= 1) { this.count.delete(n); if (c) for (const out of this.outputs()) out.noteOff(n); }
        else this.count.set(n, c - 1);
      }
    }
    /** Silence one output, e.g. when it is switched off while notes are held. */
    release(out) { for (const n of this.count.keys()) out.noteOff(n); }
    panic() { this.count.clear(); for (const out of this.outputs()) out.panic(); }
  }

  /**
   * Choosing a MIDI port mutes the built-in sound, since the DAW usually plays it. Turning the port off, or
   * losing it, brings the sound back, but only when the port muted it: a sound the player turned off stays off.
   */
  class MidiMute {
    constructor() { this.muted = false; }
    /** A port was chosen (ready) or cleared. Returns the sound to set, or undefined to leave it. */
    port(ready, soundOn) {
      if (ready) { if (soundOn) { this.muted = true; return false; } return undefined; }
      if (!this.muted) return undefined;
      this.muted = false;
      return true;
    }
    /** The player switched the sound: from now on it is their choice. */
    user() { this.muted = false; }
  }

  Object.assign(root.TonalPad, { MidiOut, Synth, NoteRouter, MidiMute });
})(typeof window !== 'undefined' ? window : globalThis);
