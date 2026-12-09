// SPDX-License-Identifier: MIT
/*
 * Tonal Pad: step recording.
 * Every step is a chord, notes played together, or a rest, with a length in quarter notes.
 * Steps become TonalScript text with rhythm marks, and a Standard MIDI File.
 */
(function (root) {
  /** Step lengths in quarter notes and their rhythm marks. */
  const LENGTHS = [
    { beats: 0.25, name: '1/16', underscores: '__', holds: '' },
    { beats: 0.5, name: '1/8', underscores: '_', holds: '' },
    { beats: 1, name: '1/4', underscores: '', holds: '' },
    { beats: 2, name: '1/2', underscores: '', holds: '-' },
    { beats: 3, name: '3/4', underscores: '', holds: '--' },
    { beats: 4, name: '1', underscores: '', holds: '---' },
  ];
  const SOPRANO = /^([1-7](?:#{1,2}|b{1,2})?[89]*)(?=[TSDtsdNn])/;

  /**
   * Octave marks as TonalScript displays them: one dot per octave above or below the number,
   * two octaves as a double dot (19 → 1̇, 18 → 1̣, 199 → 1̈). Function colors such as T9 stay as typed.
   */
  function dotOctaves(text) {
    // As in the editor, the first diminished v joins the letter before it as a stroke: Dv → D̸, Dvv → D̸v.
    // Digits 0–7 are notes (a top note, a bass or a bracket member); the dots sit on the digit, before # or b.
    return text.replace(/([TSDNPGtsdnpg])v/, '$1\u0338').replace(/([0-7])(#{1,2}|b{1,2})?([89]+)/g, (all, digit, accidental = '', marks) => {
      const octave = [...marks].reduce((sum, c) => sum + (c === '9' ? 1 : -1), 0);
      const n = Math.abs(octave);
      return digit + (octave > 0 ? '\u0308' : '\u0324').repeat(Math.floor(n / 2))
        + (n % 2 ? (octave > 0 ? '\u0307' : '\u0323') : '') + accidental;
    });
  }

  /**
   * A token with its rhythm: underscores follow a written top note (5_T) or come before a
   * bass figure (T_,); hold hyphens always go last (T,-). Notes, brackets and rests take both at the end.
   */
  function rhythmText(token, beats) {
    const length = LENGTHS.find(l => l.beats === beats) || LENGTHS[2];
    let text = token;
    if (length.underscores) {
      const soprano = SOPRANO.exec(text);
      if (soprano) text = soprano[1] + length.underscores + text.slice(soprano[1].length);
      else if (/^[TSDtsdNn]/.test(text) && /[.,:;/\\]$/.test(text)) text = text.slice(0, -1) + length.underscores + text.slice(-1);
      else text += length.underscores;
    }
    return dotOctaves(text + length.holds);
  }

  /** A duration as note lengths the recorder can write, longest first: 1.5 → [1, 0.5]. */
  function pieces(beats) {
    const out = [];
    for (const length of [4, 3, 2, 1, 0.5, 0.25]) while (beats >= length - 1e-9) { out.push(length); beats -= length; }
    return out;
  }
  const TIEABLE = /^(?:[1-7](?:#{1,2}|b{1,2})?[89]*|\[[^\]]+\])$/;

  /**
   * The steps as one staff line of TonalScript, with a barline after every full bar.
   * A step that runs over a barline is split there and tied (~ marks the receiving note).
   * A function is written for this as the bracket of the notes it sounded (step.tie),
   * because a function's ~ means sus4. Rests split without a tie.
   */
  function stepsText(steps, beatsPerBar = 4) {
    const words = [];
    let filled = 0;
    for (const step of steps) {
      if (step.tag) { words.push(step.tag); continue; }
      const base = step.text === '0' ? '0' : TIEABLE.test(step.text) ? step.text : step.tie;
      if (step.beats <= beatsPerBar - filled + 1e-9 || !base) {
        words.push(rhythmText(step.text, step.beats));
        filled += step.beats;
        while (filled >= beatsPerBar - 1e-9) { words.push('|'); filled -= beatsPerBar; }
        continue;
      }
      let left = step.beats, first = true;
      while (left > 1e-9) {
        const part = Math.min(left, beatsPerBar - filled);
        for (const length of pieces(part)) {
          words.push(rhythmText(first || base === '0' ? base : base + '~', length));
          first = false;
        }
        left -= part; filled += part;
        if (filled >= beatsPerBar - 1e-9) { words.push('|'); filled = 0; }
      }
    }
    return words.join(' ');
  }

  const vlq = n => { const out = [n & 0x7f]; while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80); return out; };
  const text = s => [...s].map(c => c.charCodeAt(0) & 0x7f);
  const chunk = (id, data) => [...text(id), (data.length >>> 24) & 255, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255, ...data];

  /** A type-1 Standard MIDI File: a tempo track, the pad notes and, when recorded, a drum track on channel 10. */
  function midiFile(steps, { tempo = 100, channel = 0, velocity = 96, name = 'Tonal Pad', drums = [] } = {}) {
    const ppq = 480, perQuarter = Math.round(60000000 / tempo);
    const meta = [0, 0xff, 0x03, ...vlq(name.length), ...text(name),
      0, 0xff, 0x51, 3, (perQuarter >> 16) & 255, (perQuarter >> 8) & 255, perQuarter & 255,
      0, 0xff, 0x58, 4, 4, 2, 24, 8, 0, 0xff, 0x2f, 0];
    /** One note track; drum hits are a sixteenth long at most, as a drum does not ring on. */
    const noteTrack = (list, trackName, ch, short) => {
      const events = [];
      let tick = 0;
      for (const step of list) {
        if (step.tag) continue;
        const ticks = Math.round(step.beats * ppq), length = short ? Math.min(ticks, ppq / 4) : ticks;
        for (const note of step.notes || []) {
          events.push({ tick, order: 1, data: [0x90 | ch, note, step.velocities && step.velocities[note] !== undefined ? step.velocities[note] : velocity] });
          events.push({ tick: tick + length, order: 0, data: [0x80 | ch, note, 0] });
        }
        tick += ticks;
      }
      events.sort((a, b) => a.tick - b.tick || a.order - b.order);
      const track = [0, 0xff, 0x03, trackName.length, ...text(trackName)];
      let last = 0;
      for (const e of events) { track.push(...vlq(e.tick - last), ...e.data); last = e.tick; }
      track.push(...vlq(Math.max(0, tick - last)), 0xff, 0x2f, 0);
      return chunk('MTrk', track);
    };
    const tracks = [...(steps.some(s => !s.tag) || !drums.length ? [noteTrack(steps, 'Pads', channel, false)] : []),
      ...(drums.length ? [noteTrack(drums, 'Drums', 9, true)] : [])];
    return new Uint8Array([...chunk('MThd', [0, 1, 0, tracks.length + 1, ppq >> 8, ppq & 255]), ...chunk('MTrk', meta), ...tracks.flat()]);
  }

  root.TonalPad = Object.assign(root.TonalPad || {}, { LENGTHS, dotOctaves, rhythmText, notePieces: pieces, stepsText, midiFile });
})(typeof window !== 'undefined' ? window : globalThis);
