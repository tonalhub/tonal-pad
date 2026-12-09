/*
 * Tonal Pad: chord symbol and Roman numeral of a sounding chord.
 * The labels follow TonalScript's automatic analysis: the chord's quality and the
 * interval of the bass above the root give the figure (I⁶, V⁶₅, vii°⁷ …).
 * Major-seventh chords carry a small triangle (Iᐞ⁷); dominant sevenths do not (V⁷).
 */
(function (root) {
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const pc = n => ((n % 12) + 12) % 12;
  const letterOf = step => LETTERS.indexOf(step);
  const SHAPES = [
    { suffix: '', kind: 'major', intervals: [0, 4, 7] },
    { suffix: 'm', kind: 'minor', intervals: [0, 3, 7], minor: true },
    { suffix: 'dim', kind: 'diminished', intervals: [0, 3, 6], minor: true, mark: '°' },
    { suffix: 'aug', kind: 'augmented', intervals: [0, 4, 8], mark: '+' },
    { suffix: 'sus4', kind: 'suspended-fourth', intervals: [0, 5, 7] },
    { suffix: 'sus2', kind: 'suspended-second', intervals: [0, 2, 7] },
    { suffix: 'maj7', kind: 'major-seventh', intervals: [0, 4, 7, 11], mark: 'ᐞ' },
    { suffix: 'm(maj7)', kind: 'major-minor', intervals: [0, 3, 7, 11], minor: true, mark: 'ᐞ' },
    { suffix: '7', kind: 'dominant', intervals: [0, 4, 7, 10] },
    { suffix: 'm7', kind: 'minor-seventh', intervals: [0, 3, 7, 10], minor: true },
    { suffix: 'm7b5', kind: 'half-diminished', intervals: [0, 3, 6, 10], minor: true, mark: 'ø' },
    { suffix: 'dim7', kind: 'diminished-seventh', intervals: [0, 3, 6, 9], minor: true, mark: '°' },
    { suffix: 'maj7sus4', kind: 'suspended-fourth', intervals: [0, 5, 7, 11], mark: 'ᐞ', adds: [[7, 0]] },
    { suffix: '7sus4', kind: 'suspended-fourth', intervals: [0, 5, 7, 10], adds: [[7, -1]] },
  ];
  const ADD_NINE = { suffix: 'add9', kind: 'major', intervals: [0, 2, 4, 7], adds: [[9, 0]] };
  const FIGURES = {
    '5/3': '', '6/3': '⁶', '6/4': '⁶₄', '7/3': '⁷', '6/5': '⁶₅', '4/3': '⁴₃', '4/2': '⁴₂',
    '5/4': '⁵₄', '5/2': '⁵₂', '9/3': '⁹₃', '2/7': '₂⁷', '4/7': '₄⁷',
  };
  const name = t => t.step + (t.alter < 0 ? 'b'.repeat(-t.alter) : '#'.repeat(t.alter));
  const intervalSet = (tones, r) => [...new Set(tones.map(t => pc(t.midi - r.midi)))].sort((a, b) => a - b);
  const equals = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const findShape = intervals => equals(intervals, ADD_NINE.intervals) ? ADD_NINE : SHAPES.find(s => equals(s.intervals, intervals));

  function degreeOf(tone, r) {
    const value = (letterOf(tone.step) - letterOf(r.step) + 7) % 7 + 1;
    let alter = pc(tone.midi - r.midi) - MAJOR[value - 1];
    if (alter > 6) alter -= 12;
    if (alter < -6) alter += 12;
    return { value, alter };
  }

  function phaseFor(intervals, bass, shape, aboveBass) {
    if (shape.kind === 'other') return null;
    if (shape === ADD_NINE && bass !== 0) return null;
    const seventh = shape.intervals.find(i => i >= 9 && i <= 11);
    const hasSeventh = seventh !== undefined && intervals.includes(seventh);
    const third = shape.intervals[1], fifth = shape.intervals[2];
    if (bass === 0) {
      if (intervals.includes(2) && (intervals.includes(3) || intervals.includes(4))) return '9/3';
      if (hasSeventh) return '7/3';
      if (shape.kind === 'suspended-fourth') return '5/4';
      if (shape.kind === 'suspended-second') return '5/2';
      return '5/3';
    }
    if (bass === third) return hasSeventh ? '6/5' : shape.kind.startsWith('suspended-') ? null : '6/3';
    if (bass === fifth) return hasSeventh ? '4/3' : '6/4';
    if (hasSeventh && bass === seventh) return '4/2';
    if (shape.intervals.length !== 3 || intervals.length !== 3) return null;
    if (bass === 2 && aboveBass.includes(4) && aboveBass.includes(7)) return '4/7';
    if (bass === 5 && aboveBass.includes(2) && aboveBass.includes(7) && !aboveBass.includes(4)) return '2/7';
    return null;
  }

  /** The chord the sounding notes spell, with their lowest note as the bass, if they spell exactly one. */
  function inferChord(pitches) {
    const spelling = new Map();
    for (const t of pitches) {
      const label = name(t);
      if (spelling.has(pc(t.midi)) && spelling.get(pc(t.midi)) !== label) return;
      spelling.set(pc(t.midi), label);
    }
    const sorted = [...pitches].sort((a, b) => a.midi - b.midi), bass = sorted[0];
    if (!bass) return;
    const distinct = [...new Map(sorted.map(t => [pc(t.midi), t])).values()];
    if (distinct.length < 3 || distinct.length > 5) return;
    const match = members => {
      const candidates = members.filter(r => findShape(intervalSet(members, r))
        && members.every(t => degreeOf(t, r).value === [1, 2, 2, 3, 3, 4, 5, 5, 5, 7, 7, 7][pc(t.midi - r.midi)]));
      const r = candidates.length === 1 ? candidates[0] : candidates.find(c => c.step === bass.step && c.alter === bass.alter);
      return r && { root: r, tones: members };
    };
    const upper = distinct.filter(t => pc(t.midi) !== pc(bass.midi));
    const chord = match(distinct) || (upper.length >= 3 ? match(upper) : undefined);
    return chord && { root: chord.root, tones: chord.tones, pitches: sorted, bassFigure: true };
  }

  /** A written bass outside the chord, or an incomplete seventh chord, may spell a different chord. */
  function canonical(h) {
    const distinct = new Set(h.pitches.map(t => pc(t.midi))).size;
    if (h.tones.length === 3 && h.bassFigure && !h.tones.some(t => pc(t.midi) === pc(h.pitches[0].midi)) && distinct === 3) {
      const c = inferChord(h.pitches);
      if (c && c.tones.length === 3 && pc(c.root.midi) !== pc(h.root.midi) && findShape(intervalSet(c.tones, c.root))?.intervals.length === 3) return c;
      return h;
    }
    if (h.tones.some(t => { const d = degreeOf(t, h.root); return d.value === 6 && d.alter === 1; })) return h;
    if (findShape(intervalSet(h.pitches, h.root))) return h;
    const c = inferChord(h.pitches);
    if (!c || pc(c.root.midi) === pc(h.root.midi)) return h;
    const s = findShape(intervalSet(c.tones, c.root));
    return s && s !== ADD_NINE && s.intervals.length === 4 && s.intervals.some(i => i >= 9 && i <= 11) ? c : h;
  }

  /**
   * Labels for a chord: { chord: 'G7/B', roman: 'V⁶₅' }.
   * harmony: { root, tones, pitches, bassFigure } with spelled tones ({ midi, step, alter }).
   * key: { letter, minor, tonic } and degreeAlter(n), the spelled accidental of degree n in the key.
   */
  function analyze(harmony, key, degreeAlter) {
    const h = canonical(harmony), r = h.root;
    const bass = h.pitches.reduce((a, b) => (b.midi < a.midi ? b : a));
    const requested = intervalSet(h.tones, r);
    const external = h.bassFigure && !requested.includes(pc(bass.midi - r.midi));
    const chordTones = [...h.pitches].sort((a, b) => b.midi - a.midi).filter(t => !external || t.midi !== bass.midi);
    const actual = intervalSet(chordTones, r);
    // N' spells its seventh as an augmented sixth (Db F Ab B in C): the German sixth.
    const augmentedSixth = h.tones.some(t => { const d = degreeOf(t, r); return d.value === 6 && d.alter === 1; });
    const shape = augmentedSixth ? { suffix: '(+6)', kind: 'other', intervals: requested, mark: '⁺⁶' }
      : findShape(actual) || findShape(requested) || { suffix: '', kind: 'other', intervals: [] };
    let suffix = shape.suffix;
    const adds = [...(shape.adds || [])], additions = [], omissions = [];
    for (const t of chordTones) {
      const i = pc(t.midi - r.midi);
      if (shape.intervals.includes(i) || adds.some(([v, a]) => pc(MAJOR[(v - 1) % 7] + a) === i)) continue;
      const d = degreeOf(t, r), value = d.value === 2 ? 9 : d.value;
      adds.push([value, d.alter]);
      additions.push((d.alter < 0 ? 'b'.repeat(-d.alter) : '#'.repeat(d.alter)) + value);
    }
    for (const i of shape.intervals) {
      if (actual.includes(i)) continue;
      const t = h.tones.find(x => pc(x.midi - r.midi) === i);
      if (t) omissions.push(String(degreeOf(t, r).value));
    }
    if (additions.length === 1 && additions[0] === '9' && ['', 'maj7', '7', 'm7'].includes(suffix)) {
      suffix = { '': 'add9', maj7: 'maj9', 7: '9', m7: 'm9' }[suffix];
    } else if (additions.length) suffix += '(add' + additions.join(',') + ')';
    if (omissions.length) suffix += '(no' + omissions.join(',') + ')';
    const bassInterval = pc(bass.midi - r.midi);
    const phase = phaseFor(actual, bassInterval, shape, chordTones.map(t => degreeOf(t, bass).value));
    const degree = (letterOf(r.step) - letterOf(key.letter) + 7) % 7 + 1;
    const alter = r.alter - degreeAlter(degree);
    const numeral = shape.minor ? ROMAN[degree - 1].toLowerCase() : ROMAN[degree - 1];
    const roman = (alter < 0 ? '♭'.repeat(-alter) : '♯'.repeat(alter)) + numeral + (shape.mark || '') + (phase ? FIGURES[phase] : '');
    return { chord: name(r) + suffix + (bassInterval ? '/' + name(bass) : ''), roman };
  }

  /** Labels for notes written without a function, such as [5#31]: the chord they spell, if any. */
  function analyzeNotes(pitches, key, degreeAlter) {
    const chord = inferChord(pitches);
    return chord && analyze(chord, key, degreeAlter);
  }

  root.TonalPad = Object.assign(root.TonalPad || {}, { analyzeChord: analyze, analyzeNotes });
})(typeof window !== 'undefined' ? window : globalThis);
