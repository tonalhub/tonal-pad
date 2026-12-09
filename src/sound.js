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

  /** A soft triangle-and-sine voice for each note: enough to hear the harmony without a DAW. */
  class Synth {
    constructor() { this.ctx = undefined; this.voices = new Map(); this.volume = 0.16; }
    async start() {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) throw new Error('This browser cannot play sound.');
      this.ctx = this.ctx || new Ctx();
      if (this.ctx.state !== 'running') await this.ctx.resume();
    }
    noteOn(note) {
      if (!this.ctx) return;
      this.noteOff(note);
      const t = this.ctx.currentTime, freq = 440 * Math.pow(2, (note - 69) / 12);
      const gain = this.ctx.createGain(), a = this.ctx.createOscillator(), b = this.ctx.createOscillator();
      a.type = 'triangle'; b.type = 'sine'; a.frequency.value = freq; b.frequency.value = freq * 2;
      const mix = this.ctx.createGain(); mix.gain.value = 0.25;
      a.connect(gain); b.connect(mix); mix.connect(gain); gain.connect(this.ctx.destination);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(this.volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(this.volume * 0.55, t + 0.35);
      a.start(t); b.start(t);
      this.voices.set(note, { gain, oscillators: [a, b] });
    }
    noteOff(note) {
      const v = this.voices.get(note);
      if (!v || !this.ctx) return;
      this.voices.delete(note);
      const t = this.ctx.currentTime;
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setValueAtTime(Math.max(v.gain.gain.value, 0.0001), t);
      v.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      for (const o of v.oscillators) { o.stop(t + 0.2); o.onended = () => o.disconnect(); }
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

  Object.assign(root.TonalPad, { MidiOut, Synth, NoteRouter });
})(typeof window !== 'undefined' ? window : globalThis);
