// SPDX-License-Identifier: MIT
// Tonal Pad — a compact functional-harmony engine for the pad.
//
// Turns a chord token such as T, 5D', 19Tp, or Dvv into sounding MIDI notes in a key.
// Grammar (TonalScript functional notation, the subset the pad can play):
//   [soprano] path [colour] [seventh] [figure]
//   soprano  1–7, optional # / b, optional octave marks 9 (up) / 8 (down)   e.g. 5, 4#, 19
//   path     T S D N (major) or t s d n (minor), then p P g G v N n, DD, SS  e.g. Tp, DD, Dvv
//   colour   ~ sus4 · 9 sus2 · 99 augmented · 8 drop 2 · 88 drop 3
//   seventh  ' minor seventh · " major seventh
//   figure   bass: . root · , third · : fifth · ; seventh · / second · \ fourth
(function (root) {
  'use strict';
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const NATURALS = [0, 2, 4, 5, 7, 9, 11];
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const TONICS = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };
  const pc = n => ((n % 12) + 12) % 12;
  const letterOf = step => LETTERS.indexOf(step);

  /** A key from text like C, F#, Bb, Am, C#m. Degrees are always parallel-major degrees. */
  function readKey(text) {
    const m = /^([A-G])([#b]?)(m?)$/.exec(String(text).trim());
    if (!m) throw new Error('Unsupported key: ' + text);
    const alter = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
    return { name: m[1] + m[2] + m[3], letter: m[1], minor: Boolean(m[3]), tonic: TONICS[m[1]] + alter };
  }

  /** A pitch with its spelling, from a MIDI number and a diatonic (letter) index where C4 = 35. */
  function spell(midi, diatonic) {
    const step = LETTERS[((diatonic % 7) + 7) % 7];
    const octave = Math.floor(diatonic / 7) - 1;
    return { midi, step, alter: midi - ((octave + 1) * 12 + NATURALS[letterOf(step)]), octave };
  }
  const moved = (tone, midi) => ({ ...tone, midi, octave: tone.octave + (midi - tone.midi) / 12 });

  /** A degree atom such as 5, 4#, 3b, 19, 588. */
  const ATOM = /^([1-7])(#{1,2}|b{1,2})?([89]*)$/;
  function readAtom(atom, key) {
    const m = ATOM.exec(atom);
    if (!m) return undefined;
    const degree = Number(m[1]) - 1;
    const alter = !m[2] ? 0 : m[2][0] === '#' ? m[2].length : -m[2].length;
    const octave = [...m[3]].reduce((sum, c) => sum + (c === '9' ? 1 : -1), 0);
    const midi = key.tonic + MAJOR[degree] + 12 * octave + alter;
    return spell(midi, 35 + letterOf(key.letter) + degree + 7 * octave);
  }
  const octaveMarks = octave => (octave > 0 ? '9' : '8').repeat(Math.abs(octave));
  /** The atom for a degree: degreeAtom(5, 1) = "59", degreeAtom(4, 0, 1) = "4#". */
  const degreeAtom = (degree, octave, alter = 0) => String(degree) + (alter > 0 ? '#'.repeat(alter) : 'b'.repeat(-alter)) + octaveMarks(octave);
  /** The key-relative atom of a spelled pitch: E4 in C → "3", Eb4 in C → "3b". */
  function atomOf(tone, key) {
    const degree = (letterOf(tone.step) - letterOf(key.letter) + 7) % 7;
    const natural = key.tonic + MAJOR[degree];
    let octave = Math.round((tone.midi - natural) / 12), alter = tone.midi - natural - 12 * octave;
    if (alter > 2) { octave++; alter -= 12; } else if (alter < -2) { octave--; alter += 12; }
    return degreeAtom(degree + 1, octave, alter);
  }

  // --- Function paths -------------------------------------------------------
  /** Only DD and SS repeat a base; another T/S/D starts a new chord. */
  const continues = (path, next) => !/^[TSDtsd]$/.test(next) || (path === next && (next === 'D' || next === 'S'));
  function repeatedFamily(path) {
    const seen = {};
    for (let i = 0; i < path.length; i++) {
      const op = path[i], family = op.toLowerCase();
      if (!'tsdpg'.includes(family)) continue;
      const before = seen[family] || 0;
      seen[family] = before + 1;
      if (before && !(before === 1 && (op === 'D' || op === 'S') && path[i - 1] === op)) return true;
    }
    return false;
  }
  /** A path the grammar accepts: Tp, DD, Dvv, sP, N … at most three letters besides v. */
  function validPath(path) {
    if (!/^[TSDtsdNn][TSDtsdNnpPgGv]*$/.test(path)) return false;
    for (let i = 1; i < path.length; i++) if (!continues(path.slice(0, i), path[i])) return false;
    return !repeatedFamily(path) && path.replace(/v/g, '').length <= 3;
  }
  /** Every valid path up to three letters, simplest first: used to name a chord from its soprano. */
  let standardPaths;
  function allPaths() {
    if (standardPaths) return standardPaths;
    const first = ['T', 'S', 'D', 't', 's', 'd', 'N', 'n'], next = ['T', 'S', 'D', 't', 's', 'd', 'P', 'p', 'G', 'g', 'N', 'n', 'v'];
    const all = [...first];
    for (const a of first) for (const b of next) all.push(a + b);
    for (const a of first) for (const b of next) for (const c of next) all.push(a + b + c);
    const cost = p => p.length * 10 + (p.match(/[pPgG]/g) || []).length * 3 + (p.match(/[Nn]/g) || []).length * 4 + (p.match(/v/g) || []).length;
    standardPaths = all.filter(validPath).sort((a, b) => cost(a) - cost(b));
    return standardPaths;
  }

  /**
   * Read a chord token. Returns undefined when it is not one the pad can play.
   * { soprano?, path, ninths, drop, sus4, seventh?, figure }
   */
  const TOKEN = /^((?:[1-7])(?:#{1,2}|b{1,2})?[89]*)?([TSDtsdNn][TSDtsdNnpPgGv]*)((?:~|9{1,2})?)(8{0,2})(['"]?)([.,:;/\\]?)$/;
  function readToken(text) {
    const m = TOKEN.exec(text);
    if (!m || !validPath(m[2])) return undefined;
    const ninths = m[3] === '~' ? 0 : m[3].length;
    return { soprano: m[1], path: m[2], sus4: m[3] === '~', ninths, drop: m[4].length,
      seventh: m[5] === '"' ? 'major' : m[5] === "'" ? 'minor' : undefined, figure: m[6] };
  }

  /**
   * The chord a path names, as a root and its tones. Moves on the tonal net:
   * D up a fifth, S down a fifth, P/p and G/g to the parallel and counter chord, N up a semitone,
   * v makes it diminished (vv adds the diminished seventh).
   */
  function evaluate(fn, key) {
    let rootMidi = key.tonic, diatonic = 35 + letterOf(key.letter);
    let quality = 'major', dim7 = false, lastN = false;
    const move = (semitones, letters) => { rootMidi += semitones; diatonic += letters; };
    for (const op of fn.path) {
      lastN = op === 'N' || op === 'n';
      if ('TSDtsd'.includes(op)) {
        if (op.toUpperCase() === 'S') move(5, 3);
        else if (op.toUpperCase() === 'D') move(7, 4);
        quality = op === op.toUpperCase() ? 'major' : 'minor';
      } else if (lastN) { move(1, 1); quality = op === 'N' ? 'major' : 'minor'; }
      else if ('pPgG'.includes(op)) {
        const parallel = op.toLowerCase() === 'p';
        if (parallel) quality === 'major' ? move(-3, -2) : move(3, 2);
        else quality === 'major' ? move(4, 2) : move(-4, -2);
        quality = op === op.toUpperCase() ? 'major' : 'minor';
      } else if (op === 'v') {
        if (quality === 'diminished') dim7 = true;
        else { if (quality === 'major') move(4, 2); quality = 'diminished'; }
      }
    }
    const octaves = Math.floor((rootMidi - key.tonic) / 12);
    rootMidi -= 12 * octaves; diatonic -= 7 * octaves;
    const intervals = [[0, 0], [quality === 'major' ? 4 : 3, 2], [quality === 'diminished' ? 6 : 7, 4]];
    if (fn.ninths === 2) intervals[2] = [8, 4];
    if (fn.sus4) intervals[1] = [5, 3];
    if (fn.ninths === 1) intervals[1] = [2, 1];
    if (dim7) intervals.push([9, 6]);
    else if (fn.seventh) intervals.push(fn.seventh === 'major' ? [11, 6] : lastN ? [10, 5] : [10, 6]);
    const tones = intervals.map(([s, l]) => spell(rootMidi + s, diatonic + l));
    return { root: tones[0], quality, tones };
  }

  /** A soprano outside a plain triad completes it: 4T is sus4, 7bT adds the seventh, 6T is the chord on 6. */
  function completeForSoprano(fn, key, soprano) {
    if (!soprano || fn.seventh || fn.sus4 || fn.ninths) return;
    const chord = evaluate(fn, key);
    if (chord.quality === 'diminished' || chord.tones.length !== 3) return;
    const degree = (letterOf(soprano.step) - letterOf(chord.root.step) + 7) % 7;
    const interval = pc(soprano.midi - chord.root.midi);
    if (degree === 3 && interval === 5) return { ...fn, sus4: true };
    if (degree === 6 && (interval === 10 || interval === 11)) return { ...fn, seventh: interval === 11 ? 'major' : 'minor' };
    if (degree !== 5 || (interval !== 8 && interval !== 9)) return;
    const toneKey = t => t.step + ':' + t.alter;
    const wanted = [toneKey(soprano), toneKey(chord.root), toneKey(chord.tones[1])].sort().join('|');
    for (const path of [...['p', 'P', 'g', 'G'].map(s => fn.path + s), ...allPaths()]) {
      if (!validPath(path)) continue;
      const candidate = evaluate({ path, ninths: 0, sus4: false }, key);
      if (candidate.root.step === soprano.step && candidate.root.alter === soprano.alter
        && candidate.tones.map(toneKey).sort().join('|') === wanted) return { ...fn, path };
    }
  }

  /**
   * Close four-voice position under the top voice. A written soprano is the top voice;
   * otherwise the chord's highest tone in its home position. A figure puts the chosen
   * tone in the bass, the closest one below the upper voices.
   */
  function realize(fn, key) {
    const soprano = fn.soprano ? readAtom(fn.soprano, key) : undefined;
    const completed = completeForSoprano(fn, key, soprano);
    if (completed) fn = completed;
    const chord = evaluate(fn, key), tones = [...chord.tones], root = chord.root;
    const rootDiatonic = (root.octave + 1) * 7 + letterOf(root.step);
    if (fn.figure === ';' && tones.length === 3) {
      const seventh = chord.quality !== 'major' || /D/.test(fn.path) ? 10 : 11;
      tones.push(spell(root.midi + seventh, rootDiatonic + 6));
    }
    const figureTone = { '.': root, ',': tones[1], ':': tones[2], ';': tones[3],
      '/': spell(root.midi + 2, rootDiatonic + 1), '\\': spell(root.midi + 5, rootDiatonic + 3) }[fn.figure];
    const top = soprano || tones.reduce((a, b) => (b.midi > a.midi ? b : a));
    const inner = tones.filter(t => pc(t.midi) !== pc(top.midi))
      .map(t => moved(t, t.midi + 12 * Math.floor((top.midi - 1 - t.midi) / 12)))
      .sort((a, b) => b.midi - a.midi).slice(0, 3);
    let upper = [top, ...inner], dropped;
    if (fn.drop) {
      const i = fn.drop === 1 ? 1 : 2;
      if (upper[i]) { upper[i] = dropped = moved(upper[i], upper[i].midi - 12); }
    }
    upper.sort((a, b) => b.midi - a.midi);
    let bass;
    if (figureTone) {
      upper = upper.filter(t => (soprano && t === top) || pc(t.midi) !== pc(figureTone.midi)).slice(0, 3);
      const ceiling = Math.min(...upper.map(t => t.midi));
      let midi = figureTone.midi + 12 * Math.floor((ceiling - 1 - figureTone.midi) / 12);
      if (dropped && pc(dropped.midi) === pc(figureTone.midi)) midi = Math.min(midi, dropped.midi);
      bass = moved(figureTone, midi);
    }
    const byMidi = new Map([...upper, ...(bass ? [bass] : [])].map(t => [t.midi, t]));
    return [...byMidi.values()].sort((a, b) => a.midi - b.midi);
  }

  /** Sounding pitches (low to high, spelled) of a chord token, or [] when it cannot be played. */
  function chordPitches(text, key, octave = 0) {
    const fn = readToken(text);
    if (!fn) return [];
    return realize(fn, key).map(t => moved(t, t.midi + 12 * octave));
  }
  const chordNotes = (text, key, octave = 0) => chordPitches(text, key, octave).map(t => t.midi);

  /** Power chord: root, fifth and octave under the chord; a written soprano stays on top. */
  function powerNotes(text, key, octave = 0) {
    const fn = readToken(text);
    if (!fn) return [];
    const pitches = realize(fn, key);
    const chord = evaluate(completeForSoprano(fn, key, fn.soprano && readAtom(fn.soprano, key)) || fn, key);
    const lowest = pitches[0].midi;
    let bass = lowest - pc(lowest - chord.root.midi);
    const fifths = chord.tones.map(t => pc(t.midi - chord.root.midi)).filter(i => i >= 6 && i <= 8);
    const fifth = fifths.includes(7) ? 7 : fifths.length ? fifths[0] : 7;
    const soprano = fn.soprano ? pitches[pitches.length - 1].midi : undefined;
    if (soprano !== undefined && bass + 12 > soprano) bass -= 12 * Math.ceil((bass + 12 - soprano) / 12);
    const notes = [bass, bass + fifth, bass + 12];
    if (soprano !== undefined && soprano > bass + 12) notes.push(soprano);
    return [...new Set(notes.map(n => n + 12 * octave))].sort((a, b) => a - b);
  }

  /**
   * Chord symbol and Roman numeral of a chord token as it sounds: { chord: 'G7/B', roman: 'V⁶₅' }.
   * Needs analysis.js. Returns undefined when the token cannot be played.
   */
  function chordLabels(text, key, sounding) {
    if (!root.TonalPad.analyzeChord) return;
    const degreeAlter = n => readAtom(String(n) + (key.minor && [3, 6, 7].includes(n) ? 'b' : ''), key).alter;
    const bracket = /^\[((?:[1-7](?:#{1,2}|b{1,2})?[89]*)+)\]$/.exec(text);
    if (bracket) {
      const pitches = bracket[1].match(/[1-7](?:#{1,2}|b{1,2})?[89]*/g).map(atom => readAtom(atom, key));
      return root.TonalPad.analyzeNotes(pitches, key, degreeAlter);
    }
    const fn = readToken(text);
    if (!fn) return;
    const soprano = fn.soprano ? readAtom(fn.soprano, key) : undefined;
    const full = completeForSoprano(fn, key, soprano) || fn;
    const chord = evaluate(full, key), tones = [...chord.tones];
    if (full.figure === ';' && tones.length === 3) {
      const r = chord.root, seventh = chord.quality !== 'major' || /D/.test(full.path) ? 10 : 11;
      tones.push(spell(r.midi + seventh, (r.octave + 1) * 7 + letterOf(r.step) + 6));
    }
    // Re-voiced chords (smart voicing) are labelled as they sound, with their own bass.
    return root.TonalPad.analyzeChord({ root: chord.root, tones, pitches: sounding || realize(fn, key), bassFigure: Boolean(full.figure) },
      key, degreeAlter);
  }

  /** A chord token's parts for re-voicing: its close-position pitches, root, and whether a top note or bass was asked for. */
  function chordParts(text, key) {
    const fn = readToken(text);
    if (!fn) return;
    const full = completeForSoprano(fn, key, fn.soprano ? readAtom(fn.soprano, key) : undefined) || fn;
    return { pitches: realize(fn, key), root: evaluate(full, key).root, soprano: Boolean(fn.soprano), figure: Boolean(fn.figure) };
  }

  /**
   * The notes a chord token actually sounded, as a bracket such as [641]: each note keeps the
   * chord's own spelling, moved to the octave it sounded in. A function cannot take a note tie
   * (its ~ means sus4), so a chord held over a barline is written this way.
   */
  function soundingBracket(text, key, notes) {
    const fn = readToken(text);
    if (!fn || !notes || !notes.length) return;
    const tones = realize(fn, key);
    const atoms = [...new Set(notes)].sort((a, b) => b - a).map(midi => {
      const tone = tones.find(t => pc(t.midi) === pc(midi));
      return tone && atomOf(moved(tone, midi), key);
    });
    return atoms.every(Boolean) ? '[' + atoms.join('') + ']' : undefined;
  }

  /**
   * Note names for the sounding notes, spelled from what was played: 7b is B♭4 and 4# is F♯4 in C,
   * and a function or bracket keeps its chord spelling. A note it cannot place is left undefined.
   */
  function noteNames(text, key, notes) {
    const written = String(text || '');
    const bracket = /^\[(.*)\]$/.exec(written);
    const tones = (bracket ? bracket[1].match(/[1-7](?:#{1,2}|b{1,2})?[89]*/g) || [] : [written])
      .map(atom => readAtom(atom, key)).filter(Boolean);
    if (!tones.length) {
      const fn = readToken(written);
      if (fn) tones.push(...realize(fn, key));
    }
    return notes.map(midi => {
      const tone = tones.find(t => pc(t.midi) === pc(midi));
      if (!tone) return undefined;
      const octave = (midi - tone.alter - NATURALS[letterOf(tone.step)]) / 12 - 1;
      return tone.step + (tone.alter > 0 ? '♯'.repeat(tone.alter) : '♭'.repeat(-tone.alter)) + octave;
    });
  }

  /** The pitch of a degree atom. */
  const atomMidi = (atom, key) => { const t = readAtom(atom, key); return t ? t.midi : NaN; };

  /** A chord moved by b / #: each note keeps its letter and takes the accidental, written as [ ]. */
  function movedChordText(pitches, shift, key) {
    const atoms = [...pitches].sort((a, b) => b.midi - a.midi).map(t => {
      const m = ATOM.exec(atomOf(t, key));
      const alter = Math.max(-2, Math.min(2, (!m[2] ? 0 : m[2][0] === '#' ? m[2].length : -m[2].length) + shift));
      return m[1] + (alter > 0 ? '#'.repeat(alter) : 'b'.repeat(-alter)) + m[3];
    });
    return '[' + atoms.join('') + ']';
  }

  root.TonalPad = Object.assign(root.TonalPad || {}, {
    readKey, readToken, validPath, evaluate, chordPitches, chordLabels, chordParts, chordNotes, powerNotes, atomMidi, degreeAtom, atomOf, movedChordText, soundingBracket, noteNames,
  });
})(typeof window !== 'undefined' ? window : globalThis);
