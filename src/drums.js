// SPDX-License-Identifier: MIT
// Tonal Pad — the drum pad: the TonalScript editor's twelve drum pads, written as <d> drum script.
(function (root) {
  'use strict';

  /**
   * The TonalScript drum kit, in the editor's pad order. On a <d> row, 1–9 type the same
   * letters; General MIDI channel 10 plays the notes. − and + give a pad its other strike.
   */
  const DRUM_KIT = [
    { digit: 1, letter: 'k', name: 'Bass Drum 1', midi: 36, alt: { '−': { mark: '̶', name: 'Acoustic Bass Drum', midi: 35 } } },
    { digit: 2, letter: 's', name: 'Acoustic Snare', midi: 38,
      alt: { '−': { mark: '\u0336', name: 'Ghost Snare', midi: 38, ghost: true, same: true }, '+': { mark: '\u0338', name: 'Cross-stick', midi: 37, same: true } } },
    { digit: 3, letter: 'x', name: 'Closed Hi-Hat', midi: 42, alt: { '−': { mark: '̶', name: 'Pedal Hi-Hat', midi: 44 } } },
    { digit: 4, letter: 'l', name: 'Low Floor Tom', midi: 41, alt: {} },
    { digit: 5, letter: 'm', name: 'Mid Tom', midi: 45, alt: {} },
    { digit: 6, letter: 'h', name: 'Hi Tom', midi: 48, alt: {} },
    { digit: 7, letter: 'c', name: 'Crash Cymbal 1', midi: 49, alt: {} },
    { digit: 8, letter: 'r', name: 'Ride Cymbal 1', midi: 51, alt: { '+': { mark: '̸', name: 'Ride Bell', midi: 53 } } },
    { digit: 9, letter: 'o', name: 'Open Hi-Hat', midi: 46, alt: {} },
  ];
  /** Keyboard-only sounds, as in the editor: p pedal hi-hat and t tambourine. */
  const DRUM_EXTRA = [
    { digit: 'p', letter: 'x\u0336', name: 'Pedal Hi-Hat', midi: 44, alt: {} },
    { digit: 't', letter: 't', name: 'Tambourine', midi: 54, alt: {} },
  ];
  /** The editor's letter keys: k s x l m h c r o strike the numbered pads, p and t the extras. */
  const DRUM_LETTERS = new Map([...DRUM_KIT, ...DRUM_EXTRA].map(drum => [
    typeof drum.digit === 'number' ? drum.letter : drum.digit, drum]));
  /** The three modifier pads under the kit, as in the editor. */
  const DRUM_MODIFIERS = [
    { id: '−', name: 'Lower / ghost', keys: '- B' },
    { id: '+', name: 'Alternate strike', keys: '= + #' },
    { id: '>', name: 'Accent', keys: '> Shift' },
  ];
  /** General MIDI drums sound on channel 10 (index 9). */
  const DRUM_CHANNEL = 9;

  /**
   * What a key does on the drum pad, the same keys as the TonalScript editor: a pad (1–9 on the
   * number row or keypad, or its letter k s x l m h c r o; p pedal hi-hat, t tambourine; Shift
   * accents it) or a held modifier (- _ B lower, = + # alternate, > accent). `shifted` marks a
   * + or − typed with Shift (Shift+= is + on US keyboards): that Shift does not accent.
   * Shift+3 stays an accented closed hi-hat.
   */
  function drumKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const code = event.code || '', key = event.key || '', shift = Boolean(event.shiftKey);
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (m) return { drum: DRUM_KIT[Number(m[1]) - 1], accent: shift };
    // Letters by the character typed (QWERTZ, AZERTY …), or by position when no Latin letter comes.
    const typed = /^[A-Za-z]$/.test(key) ? key.toLowerCase() : !/^[\x20-\x7e]$/.test(key) ? ((/^Key([A-Z])$/.exec(code) || [])[1] || '').toLowerCase() : '';
    if (DRUM_LETTERS.has(typed)) return { drum: DRUM_LETTERS.get(typed), accent: shift };
    if (key === '>') return { modifier: '>', shifted: false };
    if (code === 'Equal' || code === 'NumpadAdd' || ['+', '#', '♯'].includes(key)) return { modifier: '+', shifted: shift };
    if (code === 'Minus' || code === 'NumpadSubtract' || code === 'KeyB' || ['-', '−', '_', 'b', 'B', '♭'].includes(key)) return { modifier: '−', shifted: shift };
  }

  /** One strike: the drum, written text, sound and velocity, after − / + and accent. */
  function drumStrike(drum, alteration, accent, velocity = 96) {
    const alt = alteration && drum.alt[alteration];
    const letter = accent ? drum.letter.toUpperCase() : drum.letter;
    return {
      digit: drum.digit,
      key: alt && !alt.same ? alt.midi : drum.midi,
      text: letter + (alt ? alt.mark : ''),
      name: alt ? alt.name : drum.name,
      midi: alt ? alt.midi : drum.midi,
      velocity: alt && alt.ghost ? 44 : accent ? Math.min(127, velocity + 24) : velocity,
      accent,
    };
  }

  /** Strikes struck together, in the order played: one hit, or a bracket such as [kx]. */
  function drumText(strikes) {
    if (!strikes.length) return '';
    return strikes.length === 1 ? strikes[0].text : '[' + strikes.map(s => s.text).join('') + ']';
  }

  /** A drum step with its length: k_, [kx]__, s-. */
  function drumRhythm(text, beats) {
    const length = root.TonalPad.LENGTHS.find(l => l.beats === beats) || root.TonalPad.LENGTHS[2];
    return text + length.underscores + length.holds;
  }

  /**
   * Drum steps as one <d> row with a barline after every full bar. A hit does not ring on,
   * so a step that runs over a barline keeps its hit and fills the rest with rests.
   */
  function drumStepsText(steps, beatsPerBar = 4) {
    const words = [];
    let filled = 0;
    for (const step of steps) {
      let left = step.beats, text = step.text;
      while (left > 1e-9) {
        const part = Math.min(left, beatsPerBar - filled);
        for (const length of root.TonalPad.notePieces(part)) { words.push(drumRhythm(text, length)); text = '0'; }
        left -= part; filled += part;
        if (filled >= beatsPerBar - 1e-9) { words.push('|'); filled = 0; }
      }
    }
    return words.join(' ');
  }

  /** Small synthesized drums, so the pad sounds without a DAW. */
  class DrumSynth {
    constructor(synth) { this.synth = synth; }
    get ctx() { return this.synth.ctx; }
    envelope(peak, decay, t) {
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(peak, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      gain.connect(this.ctx.destination);
      return gain;
    }
    tone(from, to, decay, peak, t, type = 'sine') {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + decay * 0.6);
      osc.connect(this.envelope(peak, decay, t));
      osc.start(t); osc.stop(t + decay + 0.05);
    }
    hiss(type, frequency, decay, peak, t) {
      const ctx = this.ctx, buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * (decay + 0.05)), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      source.buffer = buffer;
      filter.type = type; filter.frequency.value = frequency;
      source.connect(filter); filter.connect(this.envelope(peak, decay, t));
      source.start(t);
    }
    /** A recorded drum hit; a closed or pedal hi-hat chokes a ringing open hi-hat. */
    play(midi, buffer, velocity) {
      const ctx = this.ctx, t = ctx.currentTime, src = ctx.createBufferSource(), gain = ctx.createGain();
      if ((midi === 42 || midi === 44) && this.openHat) {
        const h = this.openHat; this.openHat = undefined;
        h.gain.gain.cancelScheduledValues(t); h.gain.gain.setValueAtTime(h.gain.gain.value, t);
        h.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); try { h.src.stop(t + 0.06); } catch { /* ended */ }
      }
      src.buffer = buffer;
      gain.gain.value = 1.05 * Math.pow(Math.max(1, velocity) / 127, 2.2);
      src.connect(gain); gain.connect(this.synth.out || ctx.destination); src.start(t);
      if (midi === 46) this.openHat = { src, gain };
    }
    /** A General MIDI drum note at a MIDI velocity. */
    hit(midi, velocity = 96) {
      if (!this.ctx) return;
      const sample = this.synth.drums && this.synth.drums.buffers.get(midi);
      if (sample) return this.play(midi, sample, velocity);
      const t = this.ctx.currentTime, v = this.synth.volume * 2.2 * velocity / 96;
      switch (midi) {
        case 35: this.tone(120, 40, 0.42, v * 2.2, t); break;
        case 36: this.tone(150, 45, 0.35, v * 2.2, t); break;
        case 37: this.tone(1800, 1200, 0.04, v * 0.9, t, 'triangle'); this.hiss('bandpass', 2500, 0.04, v * 0.6, t); break;
        case 38: this.tone(220, 160, 0.12, v, t); this.hiss('highpass', 1500, 0.18, v, t); break;
        case 42: this.hiss('highpass', 7000, 0.05, v * 0.8, t); break;
        case 44: this.hiss('highpass', 6000, 0.07, v * 0.6, t); break;
        case 46: this.hiss('highpass', 6500, 0.35, v * 0.7, t); break;
        case 41: this.tone(110, 80, 0.3, v * 1.6, t); break;
        case 45: this.tone(150, 110, 0.26, v * 1.5, t); break;
        case 48: this.tone(200, 150, 0.22, v * 1.4, t); break;
        case 49: this.hiss('highpass', 4500, 1.1, v * 0.7, t); break;
        case 51: this.hiss('bandpass', 6000, 0.6, v * 0.8, t); this.tone(5200, 5000, 0.4, v * 0.12, t); break;
        case 53: this.tone(2600, 2550, 0.7, v * 0.35, t, 'triangle'); this.hiss('bandpass', 6000, 0.2, v * 0.4, t); break;
        case 54: this.hiss('bandpass', 8000, 0.18, v * 0.7, t); this.hiss('highpass', 9000, 0.08, v * 0.4, t + 0.03); break;
        default: break;
      }
    }
  }

  Object.assign(root.TonalPad, { DRUM_KIT, DRUM_EXTRA, DRUM_MODIFIERS, DRUM_CHANNEL, drumKey, drumStrike, drumText, drumRhythm, drumStepsText, DrumSynth });
})(typeof window !== 'undefined' ? window : globalThis);
