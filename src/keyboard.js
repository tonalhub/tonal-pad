// SPDX-License-Identifier: MIT
// Tonal Pad — the computer keyboard as a master keyboard.
//
// Pure state: key presses and releases in, sound actions out (note on, retune of a held
// sound, note off), so the same logic drives the built-in synth, MIDI out and the text log.
//
// - 1–7: a degree. While it is held it is the soprano: T S D N (Shift = major) build a chord
//   below it (1T). P/p/G/g select a latched relation (Tp), v/V a diminished chord,
//   ' and " a seventh, and . , : ; / \ choose the bass. Releasing the degree ends the sound.
// - T S D N with no degree held: a chord of its own while the letter is held.
//   DD and SS compound while the first letter is held.
// - 8 / 9: octave down / up. b / #: semitone down / up (hold to shift, tap to stay).
// - ← →: one of twelve scales for the degrees. ↑ ↓: chord colour. m held: major ⇄ minor.
//   Shift+M: the degrees between a major and a minor scale. 0: arpeggiator.
(function (root) {
  'use strict';
  const H = root.TonalPad;

  /** The twelve scales as alterations of the parallel-major degrees 1–7. */
  const SCALES = [
    { id: 'Ion', name: 'Ionian (major)', alters: [0, 0, 0, 0, 0, 0, 0] },
    { id: 'Dor', name: 'Dorian', alters: [0, 0, -1, 0, 0, 0, -1] },
    { id: 'Phr', name: 'Phrygian', alters: [0, -1, -1, 0, 0, -1, -1] },
    { id: 'Lyd', name: 'Lydian', alters: [0, 0, 0, 1, 0, 0, 0] },
    { id: 'Mix', name: 'Mixolydian', alters: [0, 0, 0, 0, 0, 0, -1] },
    { id: 'Aeo', name: 'Aeolian (natural minor)', alters: [0, 0, -1, 0, 0, -1, -1] },
    { id: 'Lok', name: 'Locrian', alters: [0, -1, -1, 0, -1, -1, -1] },
    { id: 'HM', name: 'Harmonic minor', alters: [0, 0, -1, 0, 0, -1, 0] },
    { id: 'MM', name: 'Melodic minor', alters: [0, 0, -1, 0, 0, 0, 0] },
    { id: 'PhrD', name: 'Phrygian dominant', alters: [0, -1, 0, 0, 0, -1, -1] },
    { id: 'AeoD', name: 'Aeolian dominant', alters: [0, 0, 0, 0, 0, -1, -1] },
    { id: 'LydD', name: 'Lydian dominant', alters: [0, 0, 0, 1, 0, 0, -1] },
  ];
  const scaleIndex = id => SCALES.findIndex(s => s.id === id);
  const stepScale = (id, step) => SCALES[(scaleIndex(id) + step + SCALES.length) % SCALES.length].id;
  /** Shift+M: a scale with a minor third becomes Ionian, any other Aeolian. */
  const toggleScaleMode = id => (SCALES[scaleIndex(id)].alters[2] < 0 ? 'Ion' : 'Aeo');
  /** The scale written as script degrees, e.g. 1 2 3b 4 5 6b 7b. */
  const scalePattern = id => SCALES[scaleIndex(id)].alters.map((a, i) => String(i + 1) + (a < 0 ? 'b' : a > 0 ? '#' : '')).join(' ');

  /** Chord colours the ↑ ↓ keys step through, written after the function path. */
  const CHORD_COLORS = [
    { level: 3, mark: '99', name: 'Aug' }, { level: 2, mark: '9', name: 'Sus2' }, { level: 1, mark: '~', name: 'Sus4' },
    { level: 0, mark: '', name: 'Plain' }, { level: -1, mark: '8', name: 'Drop 2' }, { level: -2, mark: '88', name: 'Drop 3' },
  ];
  const colorMark = level => (CHORD_COLORS.find(c => c.level === level) || { mark: '' }).mark;

  /** Punctuation by its US key position, for input methods that report no character. */
  const BY_POSITION = { Quote: ["'", '"'], Semicolon: [';', ':'], Period: ['.', '.'], Comma: [',', ','], Slash: ['/', '/'], Backslash: ['\\', '\\'], IntlBackslash: ['\\', '\\'] };

  /**
   * What a key does, or undefined. Symbols are read by the typed character, so they follow
   * the printed key on every layout; digits and letters by key position, so Shift and
   * non-Latin input methods do not change them.
   */
  function playKey(event) {
    if (event.ctrlKey && event.altKey && !event.metaKey) {
      // AltGr on Windows reports Control+Alt; only the symbols it types count.
      const symbol = event.key && event.key.length === 1 ? event.key : '';
      if (symbol === '#') return { kind: 'accidental', delta: 1 };
      if (symbol === "'" || symbol === '"') return { kind: 'seventh', mark: symbol };
      if (symbol && '.,:;/\\'.includes(symbol)) return { kind: 'figure', mark: symbol };
      return;
    }
    if (event.ctrlKey || event.metaKey) return;
    if (event.code === 'ArrowRight' || event.code === 'ArrowLeft') return { kind: 'scale', step: event.code === 'ArrowRight' ? 1 : -1 };
    if (event.code === 'ArrowUp' || event.code === 'ArrowDown') return { kind: 'color', step: event.code === 'ArrowUp' ? 1 : -1 };
    // - and = are flat and sharp by position, so the top row works on every layout (UK £ on Shift+3).
    if (event.code === 'Minus' || event.code === 'NumpadSubtract') return { kind: 'accidental', delta: -1 };
    if (event.code === 'Equal' || event.code === 'NumpadAdd') return { kind: 'accidental', delta: 1 };
    const typed = event.key && event.key.length === 1 && event.key.charCodeAt(0) < 128 ? event.key : undefined;
    const ch = typed || (BY_POSITION[event.code] ? BY_POSITION[event.code][event.shiftKey ? 1 : 0] : undefined);
    if (ch === '#') return { kind: 'accidental', delta: 1 };
    if (event.code === 'Digit3' && event.shiftKey && (event.key === 'Process' || event.key === 'Unidentified')) return { kind: 'accidental', delta: 1 };
    if (ch === "'" || ch === '"') return { kind: 'seventh', mark: ch };
    if (ch && '.,:;/\\'.includes(ch)) return { kind: 'figure', mark: ch };
    const unshifted = ch ? { '<': ',', '>': '.', '?': '/', '|': '\\' }[ch] : undefined;
    if (unshifted) return { kind: 'figure', mark: unshifted };
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(event.code || '');
    if (digit) {
      const n = Number(digit[1]);
      if (n >= 1 && n <= 7) return { kind: 'degree', degree: n };
      if (n === 8 || n === 9) return { kind: 'octave', direction: n === 8 ? -1 : 1 };
      return { kind: 'arpeggiator' };
    }
    const letter = (/^Key([A-Z])$/.exec(event.code || '') || [])[1];
    if (!letter) return;
    if (letter === 'B') return { kind: 'accidental', delta: -1 };
    // Letters follow their case as typed: Shift (or Caps Lock) gives the capital.
    const upper = event.shiftKey !== Boolean(event.getModifierState && event.getModifierState('CapsLock'));
    if ('TSDN'.includes(letter)) return { kind: 'function', letter, minor: !upper };
    if (letter === 'P' || letter === 'G') return { kind: 'path', letter: upper ? letter : letter.toLowerCase() };
    if (letter === 'V') return { kind: 'path', letter: upper ? 'V' : 'v' };
    if (letter === 'M') return event.shiftKey ? { kind: 'scaleMode' } : { kind: 'flip' };
  }

  /** The function path for a held chord key and the letters pressed with it, as typed (T + p = Tp). */
  function chordPath(letter, minor, extensions = []) {
    let path = minor ? letter.toLowerCase() : letter;
    for (const ext of extensions) if (/^[TSDtsdNnpPgGv]$/.test(ext) && H.validPath(path + ext)) path += ext;
    return path;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const continues = (path, next) => !/^[TSDtsd]$/.test(next) || (path === next && (next === 'D' || next === 'S'));
  function harmonyText(h, color = '', relation, diminished, seventh = '') {
    const path = chordPath(h.letter, h.minor, h.extensions) + (relation || '') + (diminished === 'V' ? 'vv' : diminished || '');
    // vv already names the seventh.
    return H.validPath(path) ? path + color + (diminished === 'V' ? '' : seventh) + h.figure : undefined;
  }

  class KeyboardInstrument {
    /**
     * context: { pitch(atom) → MIDI, chord(text, octave) → MIDI[], nearest?(atom, anchor) → octave,
     *            spell?(notes, shift) → text }
     */
    constructor(context) {
      this.context = context;
      this.baseOctave = 0; this.baseAlter = 0; this.color = ''; this.autoOctave = false;
      this.scaleAlters = [0, 0, 0, 0, 0, 0, 0];
      this.octaveKeys = new Set(); this.selectorKeys = new Set(); this.modifiers = new Map();
      this.held = new Map(); this.letters = new Set(); this.order = 0;
      this.relation = undefined; this.diminished = undefined; this.seventh = '';
      this.target = undefined; this.flipped = undefined; this.anchor = undefined;
    }
    get pathShift() { return this.relation; }
    get pathV() { return this.diminished; }
    get seventhShift() { return this.seventh; }
    sum(kind) { let v = 0; for (const m of this.modifiers.values()) if (m.kind === kind) v += m.amount; return v; }
    get octave() { return clamp(this.baseOctave + this.sum('octave'), -3, 3); }
    get alter() { return clamp(this.baseAlter + this.sum('accidental'), -2, 2); }
    get idle() { return !this.held.size; }
    get sounding() { return [...new Set([...this.held.values()].flatMap(h => h.notes))].sort((a, b) => a - b); }

    setOctave(octave) {
      const next = clamp(octave, -3, 3), delta = next - this.baseOctave;
      if (!delta) return [];
      if (this.anchor !== undefined) this.anchor += 12 * delta;
      this.baseOctave = next;
      for (const h of this.held.values()) if (h.base !== undefined) h.base = clamp(h.base + delta, -3, 3);
      return this.retuneAll();
    }
    setScale(alters) { this.scaleAlters = alters; return this.retuneAll(); }
    setColor(mark) { this.color = mark; return this.retuneAll(); }
    /** The key or voicing changed: every held sound follows at once. */
    refresh() { return this.retuneAll(true); }

    sound(h) {
      // b / # move a melody note by its accidental (3 → 3b); a chord moves as a whole.
      const shift = h.harmony ? this.alter : 0;
      const soprano = h.degree === undefined ? '' : H.degreeAtom(h.degree,
        h.base === undefined ? this.octave : clamp(h.base + this.sum('octave'), -3, 3),
        clamp(this.scaleAlters[h.degree - 1] + this.alter - shift, -2, 2));
      if (!h.harmony) return { atom: soprano, notes: [this.context.pitch(soprano)] };
      // The colour where the chord allows it, otherwise the plain chord.
      for (const color of this.color ? [this.color, ''] : ['']) {
        const fn = harmonyText(h.harmony, color, this.relation, this.diminished, this.seventh);
        if (!fn) return;
        const atom = soprano + fn, notes = this.context.chord(atom, soprano ? 0 : this.octave);
        if (!notes.length) continue;
        if (!shift) return { atom, notes };
        return { atom: this.context.spell ? this.context.spell(atom, soprano ? 0 : this.octave, shift) : atom, notes: notes.map(n => n + shift) };
      }
    }
    retuneAll(force = false) {
      const actions = [];
      for (const [id, h] of this.held) {
        const next = this.sound(h);
        if (!next || (!force && next.atom === h.atom && next.notes.join() === h.notes.join())) continue;
        Object.assign(h, next);
        actions.push({ type: 'retune', id, notes: h.notes, atom: h.atom, chord: Boolean(h.harmony) });
      }
      return actions;
    }
    change(id, harmony) {
      const h = this.held.get(id); if (!h) return [];
      const next = this.sound({ degree: h.degree, base: h.base, harmony });
      if (!next || next.atom === h.atom) return [];
      h.harmony = harmony; Object.assign(h, next);
      return [{ type: 'retune', id, notes: h.notes, atom: h.atom, chord: true }];
    }
    chordTarget() {
      if (this.target && this.held.get(this.target) && this.held.get(this.target).harmony) return this.target;
      const chords = [...this.held].filter(([, x]) => x.harmony).sort((a, b) => b[1].order - a[1].order);
      return chords.length ? chords[0][0] : undefined;
    }
    use() { for (const m of this.modifiers.values()) m.used = true; }

    down(code, key) {
      if (key.kind === 'path' || key.kind === 'seventh') {
        if (this.selectorKeys.has(code)) return [];
        this.selectorKeys.add(code);
        if (key.kind === 'seventh') { this.seventh = this.seventh === key.mark ? '' : key.mark; return this.retuneAll(); }
        if (key.letter === 'v' || key.letter === 'V') { this.diminished = this.diminished === key.letter ? undefined : key.letter; return this.retuneAll(); }
        const before = this.relation;
        this.relation = before === key.letter ? undefined : key.letter;
        // A relation never silently drops an operator from an overlong path.
        if ([...this.held.values()].some(h => h.harmony && !harmonyText(h.harmony, '', this.relation, this.diminished))) { this.relation = before; return []; }
        return this.retuneAll();
      }
      if (key.kind === 'octave') {
        if (this.octaveKeys.has(code)) return [];
        this.octaveKeys.add(code);
        return this.setOctave(this.baseOctave + key.direction);
      }
      if (key.kind === 'accidental') {
        if (this.modifiers.has(code)) return [];
        this.modifiers.set(code, { kind: 'accidental', amount: key.delta, used: !this.idle });
        return this.retuneAll();
      }
      if (key.kind === 'degree') {
        if (this.held.has(code)) return [];
        this.use();
        const alter = clamp(this.scaleAlters[key.degree - 1] + this.alter, -2, 2), heldOctave = this.sum('octave');
        let base = this.baseOctave;
        if (this.autoOctave && this.anchor !== undefined && this.context.nearest) {
          // Auto octave: the octave nearest the previous note.
          base = clamp(this.context.nearest(H.degreeAtom(key.degree, 0, alter), this.anchor), -3, 3) - heldOctave;
        }
        const h = { order: ++this.order, degree: key.degree, base, ...this.sound({ degree: key.degree, base }) };
        const sounding = clamp(base + heldOctave, -3, 3);
        this.anchor = this.context.pitch(H.degreeAtom(key.degree, sounding, alter));
        if (this.autoOctave) this.baseOctave = sounding;
        this.held.set(code, h);
        return [{ type: 'on', id: code, notes: h.notes, atom: h.atom }];
      }
      if (key.kind === 'function') {
        if (this.held.has(code) || this.letters.has(code)) return [];
        this.use();
        this.letters.add(code);
        // Only deliberate suffixes compound a held chord (DD, SS, DN …); T then S then D are separate chords.
        const id = this.chordTarget(), h = id ? this.held.get(id) : undefined;
        if (id && h.harmony.key && this.letters.has(h.harmony.key)) {
          const ext = key.minor ? key.letter.toLowerCase() : key.letter;
          const compound = { ...h.harmony, extensions: [...h.harmony.extensions, ext], key: code };
          const previous = (h.harmony.minor ? h.harmony.letter.toLowerCase() : h.harmony.letter) + h.harmony.extensions.join('');
          if (continues(previous, ext)) {
            const literal = (compound.minor ? compound.letter.toLowerCase() : compound.letter) + compound.extensions.join('');
            if (!H.validPath(literal) || !harmonyText(compound, '', this.relation, this.diminished)) return [];
            const actions = this.change(id, compound);
            if (actions.length) return actions;
          }
        }
        const harmony = { letter: key.letter, minor: key.minor, extensions: [], figure: '', key: code };
        const letterChord = [...this.held].find(([, x]) => x.degree === undefined);
        // A chord held by its letter takes the new function; otherwise the latest held degree does.
        const sopranos = letterChord ? [] : [...this.held].filter(([, x]) => x.degree !== undefined).sort((a, b) => b[1].order - a[1].order);
        if (sopranos.length) { this.target = sopranos[0][0]; return this.change(sopranos[0][0], harmony); }
        const actions = [];
        if (letterChord) {
          this.held.delete(letterChord[0]);
          const separate = letterChord[1].harmony.key && this.letters.has(letterChord[1].harmony.key);
          actions.push(separate ? { type: 'off', id: letterChord[0], separate: true } : { type: 'off', id: letterChord[0] });
        }
        const next = this.sound({ harmony });
        if (!next) return actions;
        this.held.set(code, { order: ++this.order, harmony, ...next }); this.target = code;
        actions.push({ type: 'on', id: code, notes: next.notes, atom: next.atom, chord: true });
        return actions;
      }
      if (key.kind === 'flip') {
        const id = this.chordTarget(), h = id ? this.held.get(id) : undefined;
        if (!h || this.flipped) return [];
        const actions = this.change(id, { ...h.harmony, minor: !h.harmony.minor });
        if (actions.length) this.flipped = { code, id };
        return actions;
      }
      if (key.kind === 'figure') {
        const id = this.chordTarget(), h = id ? this.held.get(id) : undefined;
        if (!h) return [];
        return this.change(id, { ...h.harmony, figure: h.harmony.figure === key.mark ? '' : key.mark });
      }
      return [];
    }

    up(code) {
      if (this.selectorKeys.delete(code)) return [];
      if (this.octaveKeys.delete(code)) return [];
      this.letters.delete(code);
      if (this.flipped && this.flipped.code === code) {
        const { id } = this.flipped, h = this.held.get(id);
        this.flipped = undefined;
        return h && h.harmony ? this.change(id, { ...h.harmony, minor: !h.harmony.minor }) : [];
      }
      const modifier = this.modifiers.get(code);
      if (modifier) {
        this.modifiers.delete(code);
        // A tap with nothing played moves the keyboard semitone; a held key springs back.
        if (!modifier.used) { this.baseAlter = clamp(this.baseAlter + modifier.amount, -2, 2); return []; }
        return this.retuneAll();
      }
      if (this.held.delete(code)) { if (this.target === code) this.target = undefined; return [{ type: 'off', id: code }]; }
      return [];
    }

    /** Focus lost: stop everything and forget held keys. */
    releaseAll() {
      const ids = [...this.held.keys()];
      this.held.clear(); this.octaveKeys.clear(); this.selectorKeys.clear(); this.modifiers.clear(); this.letters.clear();
      this.target = undefined; this.flipped = undefined;
      return ids.map(id => ({ type: 'off', id }));
    }
  }

  /** The order an arpeggiator plays the held notes in, over one or two octaves. */
  function arpSequence(notes, pattern, octaves = 1) {
    const base = [...new Set(notes)].sort((a, b) => a - b);
    const span = octaves === 2 ? [...base, ...base.map(n => n + 12)] : base;
    if (pattern === 'down') return [...span].reverse();
    if (pattern === 'updown') return span.length > 2 ? [...span, ...span.slice(1, -1).reverse()] : span;
    return span;
  }

  /** Script text for one gesture: a chord token, one atom, or simultaneous atoms as [ ] (highest first). */
  function stepText(chord, atoms) {
    if (chord) return chord;
    const unique = [...new Map(atoms.map(a => [a.midi, a])).values()].sort((a, b) => b.midi - a.midi);
    if (!unique.length) return '';
    return unique.length === 1 ? unique[0].atom : '[' + unique.map(a => a.atom).join('') + ']';
  }

  /** What a key does, as one string: the on-screen pad that lights up for a computer key. */
  const keySignature = k => k.kind + ':' + ('degree' in k ? k.degree : 'letter' in k ? k.letter + (k.kind === 'function' && k.minor ? 'm' : '')
    : 'mark' in k ? k.mark : 'delta' in k ? k.delta : 'direction' in k ? k.direction : 'step' in k ? k.step : '');

  /** The on-screen pads: the same keys as the computer keyboard, in the order a chord is written. */
  const PAD_ROWS = [
    [1, 2, 3, 4, 5, 6, 7].map(n => ({ code: 'Digit' + n, key: String(n), label: String(n), title: 'Degree ' + n + ' — the top note while held', tone: 'degree' })),
    [['T', 'Tonic, major'], ['S', 'Subdominant, major'], ['D', 'Dominant, major'], ['N', 'Semitone up, major'],
      ['P', 'Relation P — tap again to clear'], ['G', 'Relation G — tap again to clear'], ['V', 'Fully diminished — tap again to clear']]
      .map(([l, t]) => ({ code: 'Key' + l, key: l, label: l, title: t + ' (Shift+' + l + ')', shift: true, tone: 'func' })),
    [['t', 'Tonic, minor'], ['s', 'Subdominant, minor'], ['d', 'Dominant, minor'], ['n', 'Semitone up, minor'],
      ['p', 'Relation p — tap again to clear'], ['g', 'Relation g — tap again to clear'], ['v', 'Diminished — tap again to clear']]
      .map(([l, t]) => ({ code: 'Key' + l.toUpperCase(), key: l, label: l, title: t + ' (' + l + ')', tone: 'func' })),
    [...['.', ',', ':', ';', '/', '\\'].map((f, i) => ({ code: 'PadFig' + i, key: f, label: f, title: 'Bass: ' + ['root', 'third', 'fifth', 'seventh', 'second', 'fourth'][i] + ' (' + f + ')' })),
      { code: 'PadQ', key: "'", label: "'", title: "Minor seventh (') — tap again to clear" }, { code: 'PadQQ', key: '"', label: '"', title: 'Major seventh (") — tap again to clear' }]
      .map(k => ({ ...k, tone: 'func' })),
    [{ code: 'Digit8', key: '8', label: '8 ↓', title: 'Octave down (8)' }, { code: 'Digit9', key: '9', label: '9 ↑', title: 'Octave up (9)' },
      { code: 'KeyB', key: 'b', label: '♭', title: 'Flat, semitone down (- or b): hold to shift, tap to stay' }, { code: 'PadSharp', key: '#', label: '♯', title: 'Sharp, semitone up (= or #): hold to shift, tap to stay' },
      { code: 'KeyM', key: 'm', label: 'm', title: 'Hold: the sounding chord major ⇄ minor (m)' }].map(k => ({ ...k, tone: 'mod' })),
    [{ code: 'ArrowLeft', key: 'ArrowLeft', label: '◂ Scale', title: 'Previous scale (←)' }, { code: 'ArrowRight', key: 'ArrowRight', label: 'Scale ▸', title: 'Next scale (→)' },
      { code: 'KeyM', key: 'M', label: 'Maj ⇄ min', title: 'Degrees 1–7: major scale ⇄ minor scale (Shift+M)', shift: true },
      { code: 'ArrowDown', key: 'ArrowDown', label: 'Colour ▾', title: 'Chord colour down: drop 2, drop 3 (↓)' }, { code: 'ArrowUp', key: 'ArrowUp', label: 'Colour ▴', title: 'Chord colour up: sus4, sus2, aug (↑)' },
      { code: 'Digit0', key: '0', label: 'Arp', title: 'Arpeggiator on / off (0)' }].map(k => ({ ...k, tone: 'mod' })),
  ];
  /** The key a pad stands for, read as if that computer key were pressed. */
  const padKey = pad => playKey({ code: pad.code.startsWith('Pad') ? '' : pad.code, key: pad.key, shiftKey: Boolean(pad.shift), altKey: false, ctrlKey: false, metaKey: false });

  Object.assign(root.TonalPad, {
    SCALES, stepScale, toggleScaleMode, scalePattern, CHORD_COLORS, colorMark, playKey, chordPath,
    KeyboardInstrument, arpSequence, stepText, keySignature, PAD_ROWS, padKey,
  });
})(typeof window !== 'undefined' ? window : globalThis);
