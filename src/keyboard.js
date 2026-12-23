// SPDX-License-Identifier: MIT
// TonalPad — the computer keyboard as a master keyboard.
//
// Pure state: key presses and releases in, sound actions out (note on, retune of a held
// sound, note off), so the same logic drives the built-in synth, MIDI out and the text log.
//
// - 1–7: a degree. While it is held it is the soprano: T S D N (Shift = major) build a chord
//   below it (1T). P/p/G/g select a relation (Tp = pT): held with a chord it lasts while held, tapped alone it stays on, v/V a diminished chord,
//   ' and " a seventh, and . , : ; / \ choose the bass. Releasing the degree ends the sound.
// - T S D N with no degree held: a chord of its own while the letter is held.
//   DD and SS compound while the first letter is held.
// - Option (Alt) + 1–7: a bass note one octave below, apart from the chord; not recorded.
// - 8 / 9: octave down / up. - / = (the keys right of 0) or b: semitone down / up (hold to shift, tap to stay).
// - ← →: one of twelve scales for the degrees. ↑ ↓: chord color. m held: major ⇄ minor.
//   Shift+M: the degrees between a major and a minor scale. 0: a rest while step recording. A: arpeggiator.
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

  /** Chord colors the ↑ ↓ keys step through, written after the function path. */
  const CHORD_COLORS = [
    { level: 3, mark: '99', name: 'Aug' }, { level: 2, mark: '9', name: 'Sus2' }, { level: 1, mark: '~', name: 'Sus4' },
    { level: 0, mark: '', name: 'Plain' }, { level: -1, mark: '8', name: 'Drop 2' }, { level: -2, mark: '88', name: 'Drop 3' },
  ];
  const colorMark = level => (CHORD_COLORS.find(c => c.level === level) || { mark: '' }).mark;

  /**
   * Punctuation by its US key position, for keys whose printed character is not a figure:
   * a German keyboard plays the - key as / (Shift: \\ bass 4th) and Shift+Ä as ". ; and : need
   * no fallback (German types them with Shift on , and .), and the # key is sharp. Input methods
   * that report no character use it too.
   */
  const BY_POSITION = { Quote: ["'", '"'], Period: ['.', '.'], Comma: [',', ','], Slash: ['/', '\\'], Backslash: ['\\', '\\'] };
  /** US Shift symbols typed while Shift holds a major chord: Shift+, is still the bass 3rd. */
  const SHIFTED = { '<': ['Comma', ','], '>': ['Period', '.'], '?': ['Slash', '/'], '|': ['Backslash', '\\'] };

  function symbolKey(ch) {
    if (ch === "'" || ch === '"') return { kind: 'seventh', mark: ch };
    if ('.,:;/\\'.includes(ch)) return { kind: 'figure', mark: ch };
  }
  function letterKey(letter, upper) {
    if (letter === 'B') return { kind: 'accidental', delta: -1 };
    if (letter === 'R') return { kind: 'reset' };
    if (letter === 'A') return { kind: 'arpeggiator' };
    if (letter === 'O') return { kind: 'autoOctave' };
    if ('TSDN'.includes(letter)) return { kind: 'function', letter, minor: !upper };
    if (letter === 'P' || letter === 'G') return { kind: 'path', letter: upper ? letter : letter.toLowerCase() };
    if (letter === 'V') return { kind: 'path', letter: upper ? 'V' : 'v' };
    if (letter === 'M') return upper ? { kind: 'scaleMode' } : { kind: 'flip' };
  }

  /**
   * What a key does, or undefined. One rule for every layout (US, UK, German …):
   * - the number row 1–0 and the two keys right of 0 (♭ ♯) go by position, so Shift and the
   *   layout never change them;
   * - every other key goes by the character printed on it (typed), so : on a German keyboard is
   *   Shift+. and T is T on QWERTZ or AZERTY;
   * - a figure that a layout has only on the number row also works from its US position.
   */
  function playKey(event) {
    const typed = event.key && event.key.length === 1 && event.key.charCodeAt(0) < 128 ? event.key : undefined;
    // AltGr on Windows reports Control+Alt; only the symbols it types count.
    if (event.ctrlKey && event.altKey && !event.metaKey) return typed ? symbolKey(typed) : undefined;
    if (event.ctrlKey || event.metaKey) return;
    const code = event.code || '';
    if (code === 'ArrowRight' || code === 'ArrowLeft') return { kind: 'scale', step: code === 'ArrowRight' ? 1 : -1 };
    if (code === 'ArrowUp' || code === 'ArrowDown') return { kind: 'color', step: code === 'ArrowUp' ? 1 : -1 };
    // By position: the two keys right of 0 are flat and sharp on every layout.
    if (code === 'Minus' || code === 'NumpadSubtract') return { kind: 'accidental', delta: -1 };
    if (code === 'Equal' || code === 'NumpadAdd') return { kind: 'accidental', delta: 1 };
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code);
    if (digit) {
      const n = Number(digit[1]);
      // Option (Alt) with a degree: a separate bass note an octave below.
      if (event.altKey && n >= 1 && n <= 7) return { kind: 'bass', degree: n };
      if (n >= 1 && n <= 7) return { kind: 'degree', degree: n };
      if (n === 8 || n === 9) return { kind: 'octave', direction: n === 8 ? -1 : 1 };
      // 0 is a rest, as in the script: while step recording it adds a rest step.
      return { kind: 'rest' };
    }
    // By character: letters keep their case as typed (Shift or Caps Lock gives the capital).
    if (typed && /[A-Za-z]/.test(typed)) return letterKey(typed.toUpperCase(), typed !== typed.toLowerCase());
    if (typed) {
      const symbol = symbolKey(typed);
      if (symbol) return symbol;
      // The # key (German, UK) is sharp; on US keyboards # is Shift+3, which stays degree 3.
      if (typed === '#') return { kind: 'accidental', delta: 1 };
      if (SHIFTED[typed] && SHIFTED[typed][0] === code.replace('Intl', '')) return symbolKey(SHIFTED[typed][1]);
    }
    if (BY_POSITION[code]) return symbolKey(BY_POSITION[code][event.shiftKey ? 1 : 0]);
    // Non-Latin input methods (Korean, Greek …) report no Latin letter: read the key position.
    const letter = (/^Key([A-Z])$/.exec(code) || [])[1];
    if (letter && !typed) return letterKey(letter, event.shiftKey !== Boolean(event.getModifierState && event.getModifierState('CapsLock')));
  }

  /** The function path for a held chord key and the letters pressed with it, as typed (T + p = Tp). */
  function chordPath(letter, minor, extensions = []) {
    let path = minor ? letter.toLowerCase() : letter;
    for (const ext of extensions) if (/^[TSDtsdNnpPgGv]$/.test(ext) && H.validPath(path + ext)) path += ext;
    return path;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  /** Octave steps from the middle register: four reach every key of an 88-key piano (A0–C8). */
  const OCTAVES = 4;
  const continues = (path, next) => !/^[TSDtsd]$/.test(next) || (path === next && (next === 'D' || next === 'S'));
  function harmonyText(h, color = '', relation, diminished, seventh = '', figure = '') {
    const path = chordPath(h.letter, h.minor, h.extensions) + (relation || '') + (diminished === 'V' ? 'vv' : diminished || '');
    // vv already names the seventh.
    return H.validPath(path) ? path + color + (diminished === 'V' ? '' : seventh) + figure : undefined;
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
      this.octaveKeys = new Set(); this.selectorKeys = new Map(); this.modifiers = new Map();
      this.held = new Map(); this.letters = new Set(); this.order = 0;
      this.latched = {};
      this.target = undefined; this.flipped = undefined; this.anchor = undefined;
    }
    sum(kind) { let v = 0; for (const m of this.modifiers.values()) if (m.kind === kind) v += m.amount; return v; }
    // Held changes form a temporary layer over the user's tapped choices.
    get selection() {
      if (!this.selectorKeys.size) return this.latched;
      const active = { ...this.latched };
      for (const hold of this.selectorKeys.values()) Object.assign(active, hold.change);
      return active;
    }
    get pathShift() { return this.selection.relation; }
    get pathV() { return this.selection.diminished; }
    get seventhShift() { return this.selection.seventh ?? ''; }
    get figureShift() { return this.selection.figure ?? ''; }
    get octave() { return clamp(this.baseOctave + this.sum('octave'), -OCTAVES, OCTAVES); }
    // ♯ and ♭ move by one semitone at most: no double sharps or flats from the keys.
    get alter() { return clamp(this.baseAlter + this.sum('accidental'), -1, 1); }
    get idle() { return !this.held.size; }
    get sounding() { return [...new Set([...this.held.values()].filter(h => !h.bass).flatMap(h => h.notes))].sort((a, b) => a - b); }

    setOctave(octave) {
      const next = clamp(octave, -OCTAVES, OCTAVES), delta = next - this.baseOctave;
      if (!delta) return [];
      if (this.anchor !== undefined) this.anchor += 12 * delta;
      this.baseOctave = next;
      for (const h of this.held.values()) if (h.base !== undefined) h.base = clamp(h.base + delta, -OCTAVES, OCTAVES);
      return this.retuneAll();
    }
    setScale(alters) { this.scaleAlters = alters; return this.retuneAll(); }
    /** Back to the start: octave 0, no ♭/♯, no relation, diminished, seventh or bass figure left on. */
    reset() {
      const moved = this.setOctave(0);
      this.baseAlter = 0; this.latched = {}; this.selectorKeys.clear();
      return [...moved, ...this.retuneAll()];
    }
    setColor(mark) { this.color = mark; return this.retuneAll(); }
    /** The key or voicing changed: every held sound follows at once. */
    refresh() { return this.retuneAll(true); }

    sound(h) {
      // A bass note: the degree one octave below the current octave, with the scale and ♭ / ♯.
      if (h.bass) {
        const atom = H.degreeAtom(h.degree, clamp(this.octave - 1, -OCTAVES, OCTAVES), clamp(this.scaleAlters[h.degree - 1] + this.alter, -2, 2));
        return { atom, notes: [this.context.pitch(atom)] };
      }
      // b / # move a melody note by its accidental (3 → 3b); a chord moves as a whole.
      const shift = h.harmony ? this.alter : 0;
      const soprano = h.degree === undefined ? '' : H.degreeAtom(h.degree,
        h.base === undefined ? this.octave : clamp(h.base + this.sum('octave'), -OCTAVES, OCTAVES),
        clamp(this.scaleAlters[h.degree - 1] + this.alter - shift, -2, 2));
      if (!h.harmony) return { atom: soprano, notes: [this.context.pitch(soprano)] };
      // The color where the chord allows it, otherwise the plain chord.
      // Likewise a bass figure the chord cannot take is left out.
      const { relation, diminished, seventh, figure: bass } = this.selection;
      for (const color of this.color ? [this.color, ''] : ['']) {
        for (const figure of bass ? [bass, ''] : ['']) {
          const fn = harmonyText(h.harmony, color, relation, diminished, seventh, figure);
          if (!fn) return;
          const atom = soprano + fn, notes = this.context.chord(atom, soprano ? 0 : this.octave);
          if (!notes.length) continue;
          if (!shift) return { atom, notes };
          return { atom: this.context.spell ? this.context.spell(atom, soprano ? 0 : this.octave, shift) : atom, notes: notes.map(n => n + shift) };
        }
      }
    }
    retuneAll(force = false) {
      const actions = [];
      for (const [id, h] of this.held) {
        const next = this.sound(h);
        if (!next || (!force && next.atom === h.atom && next.notes.join() === h.notes.join())) continue;
        Object.assign(h, next);
        actions.push({ type: 'retune', id, notes: h.notes, atom: h.atom, chord: Boolean(h.harmony), bass: h.bass });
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
    use() { for (const m of [...this.modifiers.values(), ...this.selectorKeys.values()]) m.used = true; }

    down(code, key) {
      if (key.kind === 'path' || key.kind === 'seventh' || key.kind === 'figure') {
        if (this.selectorKeys.has(code)) return [];
        const active = this.selection;
        const change = key.kind === 'seventh' ? { seventh: active.seventh === key.mark ? '' : key.mark }
          : key.kind === 'figure' ? { figure: active.figure === key.mark ? '' : key.mark }
          : key.letter === 'v' || key.letter === 'V' ? { diminished: active.diminished === key.letter ? undefined : key.letter }
          : { relation: active.relation === key.letter ? undefined : key.letter };
        const used = !this.idle;
        this.selectorKeys.set(code, { used, change });
        if ('relation' in change && [...this.held.values()].some(h => h.harmony && !harmonyText(h.harmony, '', this.pathShift, this.pathV))) {
          this.selectorKeys.delete(code);
          return [];
        }
        return used ? this.retuneAll() : [];
      }
      if (key.kind === 'octave') {
        if (this.octaveKeys.has(code)) return [];
        this.octaveKeys.add(code);
        return this.setOctave(this.baseOctave + key.direction);
      }
      if (key.kind === 'accidental') {
        if (this.modifiers.has(code)) return [];
        // While pressed it shifts, in either order with a degree; over a fixed ♯ (♭) the same key does nothing.
        // Released without playing anything (a tap), it fixes ♯ / ♭, clears it, or replaces the other one.
        this.modifiers.set(code, { kind: 'accidental', delta: key.delta, amount: this.baseAlter === key.delta ? 0 : key.delta, used: !this.idle });
        return this.retuneAll();
      }
      if (key.kind === 'bass') {
        if (this.held.has(code)) return [];
        const h = { order: ++this.order, degree: key.degree, bass: true };
        Object.assign(h, this.sound(h));
        this.held.set(code, h);
        return [{ type: 'on', id: code, notes: h.notes, atom: h.atom, bass: true }];
      }
      if (key.kind === 'degree') {
        if (this.held.has(code)) return [];
        this.use();
        const alter = clamp(this.scaleAlters[key.degree - 1] + this.alter, -2, 2), heldOctave = this.sum('octave');
        let base = this.baseOctave;
        if (this.autoOctave && this.anchor !== undefined && this.context.nearest) {
          // Auto octave: the octave nearest the previous note.
          base = clamp(this.context.nearest(H.degreeAtom(key.degree, 0, alter), this.anchor), -OCTAVES, OCTAVES) - heldOctave;
        }
        const h = { order: ++this.order, degree: key.degree, base, ...this.sound({ degree: key.degree, base }) };
        const sounding = clamp(base + heldOctave, -OCTAVES, OCTAVES);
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
            if (!H.validPath(literal) || !harmonyText(compound, '', this.pathShift, this.pathV)) return [];
            const actions = this.change(id, compound);
            if (actions.length) return actions;
          }
        }
        const harmony = { letter: key.letter, minor: key.minor, extensions: [], key: code };
        const letterChord = [...this.held].find(([, x]) => x.degree === undefined);
        // A chord held by its letter takes the new function; otherwise the latest held degree does.
        const sopranos = letterChord ? [] : [...this.held].filter(([, x]) => x.degree !== undefined && !x.bass).sort((a, b) => b[1].order - a[1].order);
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
      return [];
    }

    up(code, cancel = false) {
      const hold = this.selectorKeys.get(code);
      if (hold) {
        this.selectorKeys.delete(code);
        if (!hold.used && !cancel) Object.assign(this.latched, hold.change);
        // Releasing a shift restores the sound, but Step keeps the deliberately played chord.
        return hold.used ? this.retuneAll().map(action => ({ ...action, restoring: true })) : [];
      }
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
        if (modifier.kind === 'accidental' && !modifier.used) {
          this.baseAlter = this.baseAlter === modifier.delta ? 0 : modifier.delta;
          return this.retuneAll();
        }
        // A held ♯ / ♭ springs back; a fixed one stays until it is tapped again.
        return modifier.amount ? this.retuneAll() : [];
      }
      const h = this.held.get(code);
      if (!h) return [];
      this.held.delete(code);
      if (this.target === code) this.target = undefined;
      return [{ type: 'off', id: code }];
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

  const HOLD_OR_TAP = ' — hold with a chord (either order), or tap to keep it on';
  /** The on-screen pads: the same keys as the computer keyboard, in the order a chord is written.
   *  Three playing rows of eight (degrees + smart octave Oct, major + ", minor + '), then six bass figures. */
  const PAD_ROWS = [
    [...[1, 2, 3, 4, 5, 6, 7].map(n => ({ code: 'Digit' + n, key: String(n), label: String(n), title: 'Degree ' + n + ' — the top note while held', tone: 'degree' })),
      { code: 'KeyO', key: 'o', label: 'Oct', title: 'Smart octave on / off (o)', tone: 'mod' }],
    [['T', 'Tonic, major'], ['S', 'Subdominant, major'], ['D', 'Dominant, major'], ['N', 'Semitone up, major'],
      ['P', 'Relation P' + HOLD_OR_TAP], ['G', 'Relation G' + HOLD_OR_TAP], ['V', 'Fully diminished' + HOLD_OR_TAP]]
      .map(([l, t], i) => ({ code: 'Key' + l, cap: i > 3 ? 'Key' + l : undefined, key: l, label: l, title: t + ' (Shift+' + l + ')', shift: true, tone: 'func' }))
      .concat({ code: 'PadQQ', cap: 'Quote', key: '"', label: '"', title: 'Major seventh (")' + HOLD_OR_TAP, tone: 'func' }),
    [['t', 'Tonic, minor'], ['s', 'Subdominant, minor'], ['d', 'Dominant, minor'], ['n', 'Semitone up, minor'],
      ['p', 'Relation p' + HOLD_OR_TAP], ['g', 'Relation g' + HOLD_OR_TAP], ['v', 'Diminished' + HOLD_OR_TAP]]
      .map(([l, t], i) => ({ code: 'Key' + l.toUpperCase(), cap: i > 3 ? 'Key' + l.toUpperCase() : undefined, key: l, label: l, title: t + ' (' + l + ')', tone: 'func' }))
      .concat({ code: 'PadQ', cap: 'Quote', key: "'", label: "'", title: "Minor seventh (')" + HOLD_OR_TAP, tone: 'func' }),
    ['.', ',', ':', ';', '/', '\\'].map((f, i) => ({ code: 'PadFig' + i, key: f, label: f, title: 'Bass: ' + ['root', 'third', 'fifth', 'seventh', 'second', 'fourth'][i] + ' (' + f + ')' + HOLD_OR_TAP,
      cap: ['Period', 'Comma', 'Semicolon', 'Semicolon', 'Slash', 'Backslash'][i], capDe: ['Period', 'Comma', 'Period', 'Comma', 'Slash', 'Slash'][i], tone: 'func' })),
    [{ code: 'KeyA', key: 'a', label: 'Arp', title: 'Arpeggiator on / off (a)' },
      { code: 'KeyM', key: 'm', label: 'm', title: 'Hold: the sounding chord major ⇄ minor (m)' },
      { code: 'KeyB', key: 'b', label: '♭', title: 'Flat, semitone down (- or b): hold to shift, tap to stay' }, { code: 'PadSharp', key: '#', label: '♯', title: 'Sharp, semitone up (=): hold to shift, tap to stay' },
      { code: 'Digit8', key: '8', label: '8 ↓', title: 'Octave down (8)' }, { code: 'Digit9', key: '9', label: '9 ↑', title: 'Octave up (9)' }].map(k => ({ ...k, tone: 'mod' })),
    // Like a Mac keyboard's bottom row: a wide Space (sustain) in the middle, the arrows on the right
    // with Color ▴ stacked over Color ▾ between ◂ Scale and Scale ▸.
    [{ code: 'KeyR', key: 'r', label: 'Reset', title: 'Reset octave, ♭ / ♯, scale, color and the p g v \' " selectors (r)' },
      { code: 'KeyM', key: 'M', label: '∆', title: 'Degrees 1–7: major scale ⇄ minor scale (Shift+M)', shift: true },
      { code: 'Space', key: ' ', label: 'Sustain', title: 'Sustain pedal (Space): hold to sustain, or tap with nothing held to keep it on', pedal: true },
      { code: 'ArrowLeft', key: 'ArrowLeft', label: '◂ Scale', title: 'Previous scale (←)' },
      { code: 'ArrowUp', key: 'ArrowUp', label: 'Color ▴', title: 'Chord color up: sus4, sus2, aug (↑)' }, { code: 'ArrowDown', key: 'ArrowDown', label: 'Color ▾', title: 'Chord color down: drop 2, drop 3 (↓)' },
      { code: 'ArrowRight', key: 'ArrowRight', label: 'Scale ▸', title: 'Next scale (→)' }].map(k => ({ ...k, tone: 'mod' })),
  ];
  /** The key a pad stands for, read as if that computer key were pressed. */
  const padKey = pad => playKey({ code: pad.key === '#' ? 'Equal' : pad.code.startsWith('Pad') ? '' : pad.code, key: pad.key, shiftKey: Boolean(pad.shift), altKey: false, ctrlKey: false, metaKey: false });

  Object.assign(root.TonalPad, {
    SCALES, stepScale, toggleScaleMode, scalePattern, CHORD_COLORS, colorMark, playKey, chordPath,
    KeyboardInstrument, arpSequence, stepText, keySignature, PAD_ROWS, padKey,
  });
})(typeof window !== 'undefined' ? window : globalThis);
