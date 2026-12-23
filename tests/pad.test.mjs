// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Load the browser scripts the way the page does: one shared global.
const context = { URL };
for (const file of ['harmony', 'analysis', 'voicing', 'recorder', 'keyboard', 'drums', 'sound', 'i18n', ...['es', 'ja', 'fr', 'pt', 'it', 'zh', 'pl', 'tr', 'ru'].map(lang => 'lang/' + lang)]) runInNewContext(readFileSync(new URL('../src/' + file + '.js', import.meta.url), 'utf8'), context);
const P = context.TonalPad;
/** Arrays made inside the script context are compared by value. */
const plain = value => JSON.parse(JSON.stringify(value));
const notes = (token, key = 'C') => [...P.chordNotes(token, P.readKey(key))];
const power = (token, key = 'C') => [...P.powerNotes(token, P.readKey(key))];

test('functions, relations, sevenths and figures in C major', () => {
  assert.deepEqual(notes('T'), [60, 64, 67]);
  assert.deepEqual(notes("D'"), [67, 71, 74, 77]);
  assert.deepEqual(notes('DD'), [62, 66, 69]);
  assert.deepEqual(notes('Tp'), [69, 72, 76]);
  assert.deepEqual(notes('Dvv'), [71, 74, 77, 80]);
  assert.deepEqual(notes('T,'), [52, 60, 67], 'third in the bass');
  assert.deepEqual(notes('D;'), [65, 67, 71, 74], 'a seventh bass adds the seventh');
  assert.deepEqual(notes('T8'), [52, 60, 67], 'drop 2');
  assert.deepEqual(notes('T99'), [60, 64, 68], 'augmented');
});

test('a held degree is the top note and completes a plain triad', () => {
  assert.deepEqual(notes('5D'), [59, 62, 67]);
  assert.deepEqual(notes('19T,'), [64, 67, 72]);
  assert.deepEqual(notes('4T'), [55, 60, 65], '4 over T is a suspended fourth');
  assert.deepEqual(notes('7bT'), [60, 64, 67, 70], '7b over T adds the minor seventh');
  assert.deepEqual(notes('6T'), [60, 64, 69], '6 over T plays the chord on 6');
});

test('other keys: numbers are parallel-major degrees', () => {
  assert.deepEqual(notes('S"', 'G'), [72, 76, 79, 83]);
  assert.deepEqual(notes('t', 'Am'), [69, 72, 76]);
  assert.deepEqual(notes("D'", 'Am'), [76, 80, 83, 86]);
  assert.deepEqual(notes('N', 'Eb'), [64, 68, 71]);
  assert.deepEqual(notes('sP', 'F#m'), [74, 78, 81]);
  assert.equal(P.atomMidi('3', P.readKey('Am')), 73, 'a bare 3 is C sharp in A minor');
  assert.equal(P.atomMidi('3b', P.readKey('Am')), 72);
});

test('power chords keep a held degree on top', () => {
  assert.deepEqual(power('T'), [60, 67, 72]);
  assert.deepEqual(power('4T'), [48, 55, 60, 65]);
  assert.deepEqual(power("D'"), [67, 74, 79]);
});

test('invalid tokens play nothing', () => {
  for (const token of ['TT', 'Tpp', 'X', 'T~9', '1', 'DDDD']) assert.deepEqual(notes(token), [], token);
});

const key = (code, extra = {}) => P.playKey({ code, key: '', shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...extra });
const C = P.readKey('C');
const newInstrument = () => new P.KeyboardInstrument({
  pitch: atom => P.atomMidi(atom, C),
  chord: (text, octave) => P.chordNotes(text, C, octave),
  spell: (atom, octave, shift) => P.movedChordText(P.chordPitches(atom, C, octave), shift, C),
});

test('key mapping follows key position and case', () => {
  assert.deepEqual({ ...key('Digit5') }, { kind: 'degree', degree: 5 });
  assert.deepEqual({ ...key('KeyT', { shiftKey: true }) }, { kind: 'function', letter: 'T', minor: false });
  assert.deepEqual({ ...key('KeyT') }, { kind: 'function', letter: 'T', minor: true });
  assert.deepEqual({ ...key('KeyV', { shiftKey: true }) }, { kind: 'path', letter: 'V' });
  assert.deepEqual({ ...key('Comma', { key: ',' }) }, { kind: 'figure', mark: ',' });
  assert.deepEqual({ ...key('Digit3', { shiftKey: true, key: '#' }) }, { kind: 'degree', degree: 3 }, 'Shift+3 stays degree 3');
  assert.deepEqual({ ...key('Equal', { key: '=' }) }, { kind: 'accidental', delta: 1 });
  assert.deepEqual({ ...key('Minus', { key: 'ß' }) }, { kind: 'accidental', delta: -1 }, 'by position on any layout');
  assert.deepEqual({ ...key('Minus', { key: '-' }) }, { kind: 'accidental', delta: -1 });
  assert.deepEqual({ ...key('Equal', { key: '=' }) }, { kind: 'accidental', delta: 1 });
  assert.deepEqual({ ...key('Equal', { shiftKey: true, key: '+' }) }, { kind: 'accidental', delta: 1 }, 'by position, Shift or not');
  assert.deepEqual({ ...key('Digit0') }, { kind: 'rest' }, '0 is a rest, as in the script');
  assert.deepEqual({ ...key('KeyA', { key: 'a' }) }, { kind: 'arpeggiator' });
  assert.deepEqual({ ...key('KeyA', { key: 'A', shiftKey: true }) }, { kind: 'arpeggiator' });
  assert.equal(key('KeyQ'), undefined);
  assert.equal(key('Digit5', { metaKey: true }), undefined, 'browser shortcuts stay free');
});

test('hold 5, add D, add a seventh, release', () => {
  const k = newInstrument();
  assert.deepEqual(plain(k.down('Digit5', key('Digit5')).map(a => [a.type, a.atom, a.notes])), [['on', '5', [67]]]);
  const chord = k.down('KeyD', key('KeyD', { shiftKey: true }));
  assert.deepEqual(plain(chord.map(a => [a.type, a.atom, a.notes])), [['retune', '5D', [59, 62, 67]]]);
  const seventh = k.down('Quote', key('Quote', { key: "'" }));
  assert.equal(seventh[0].atom, "5D'");
  k.up('Quote'); k.up('KeyD');
  assert.deepEqual(plain(k.up('Digit5').map(a => a.type)), ['off']);
  assert.ok(k.idle);
});

test('DD compounds while the first D is held; T then S are separate chords', () => {
  const k = newInstrument();
  k.down('KeyD', key('KeyD', { shiftKey: true }));
  assert.equal(k.down('KeyD2', key('KeyD', { shiftKey: true }))[0].atom, 'DD');
  k.releaseAll();
  k.down('KeyT', key('KeyT', { shiftKey: true }));
  const next = k.down('KeyS', key('KeyS', { shiftKey: true }));
  assert.deepEqual(plain(next.map(a => [a.type, a.atom ?? null])), [['off', null], ['on', 'S']]);
});

test('relation and diminished selectors latch until pressed again', () => {
  const k = newInstrument();
  k.down('KeyP', key('KeyP')); k.up('KeyP');
  assert.equal(k.down('KeyT', key('KeyT', { shiftKey: true }))[0].atom, 'Tp');
  k.up('KeyT');
  k.down('KeyP', key('KeyP')); k.up('KeyP');
  k.down('KeyV', key('KeyV', { shiftKey: true })); k.up('KeyV');
  assert.equal(k.down('KeyD', key('KeyD', { shiftKey: true }))[0].atom, 'Dvv');
});

test('a selector held with a chord works in either order and ends with the key', () => {
  const k = newInstrument(), T = () => key('KeyT', { shiftKey: true });
  // p then T
  k.down('KeyP', key('KeyP'));
  assert.equal(k.down('KeyT', T())[0].atom, 'Tp');
  k.up('KeyT'); k.up('KeyP');
  assert.equal(k.down('KeyT', T())[0].atom, 'T', 'p held with a chord does not stay on');
  // T then p
  assert.equal(k.down('KeyP', key('KeyP'))[0].atom, 'Tp');
  k.up('KeyP'); k.up('KeyT');
  assert.equal(k.down('KeyT', T())[0].atom, 'T');
  k.up('KeyT');
  // D then ' gives D7 only while held
  k.down('KeyD', key('KeyD', { shiftKey: true }));
  assert.equal(k.down('Quote', key('Quote', { key: "'" }))[0].atom, "D'");
  k.up('Quote'); k.up('KeyD');
  assert.equal(k.down('KeyD', key('KeyD', { shiftKey: true }))[0].atom, 'D');
});

test('releasing a held selector returns to the tapped selection, and step recording keeps the played chord', () => {
  const k = newInstrument();
  k.down('KeyP', key('KeyP')); k.up('KeyP');
  k.down('KeyT', key('KeyT', { shiftKey: true }));
  assert.equal(k.down('Quote', key('Quote', { key: "'" }))[0].atom, "Tp'");
  const released = k.up('Quote');
  assert.deepEqual(plain(released.map(a => [a.atom, a.restoring])), [['Tp', true]]);
  k.up('KeyT');
  // A tap with nothing held makes no sound; a cancelled touch selects nothing.
  assert.equal(k.down('KeyG', key('KeyG')).length, 0);
  k.up('KeyG', true);
  assert.equal(k.pathShift, 'p');
});

test('a held semitone shift moves a chord as a whole and spells it as a bracket', () => {
  const k = newInstrument();
  k.down('KeyB', key('KeyB'));
  const on = k.down('KeyT', key('KeyT', { shiftKey: true }))[0];
  assert.deepEqual([...on.notes], [59, 63, 66]);
  assert.equal(on.atom, '[5b3b1b]');
});

test('step text: chords keep their token, notes together become a bracket', () => {
  assert.equal(P.stepText('5D', []), '5D');
  assert.equal(P.stepText(undefined, [{ atom: '1', midi: 60 }]), '1');
  assert.equal(P.stepText(undefined, [{ atom: '1', midi: 60 }, { atom: '5', midi: 67 }, { atom: '3', midi: 64 }]), '[531]');
});

test('chord symbols and Roman numerals match TonalScript analysis', () => {
  const labels = (token, key = 'C') => plain(P.chordLabels(token, P.readKey(key)));
  assert.deepEqual(labels('T'), { chord: 'C', roman: 'I' });
  assert.deepEqual(labels("D',"), { chord: 'G7/B', roman: 'V⁶₅' });
  assert.deepEqual(labels('T"'), { chord: 'Cmaj7', roman: 'Iᐞ⁷' });
  assert.deepEqual(labels('Dvv'), { chord: 'Bdim7', roman: 'vii°⁷' });
  assert.deepEqual(labels('T:'), { chord: 'C/G', roman: 'I⁶₄' });
  assert.deepEqual(labels('TN'), { chord: 'Db', roman: '♭II' });
  assert.deepEqual(labels('t', 'Am'), { chord: 'Am', roman: 'i' });
  assert.deepEqual(labels('tP', 'Am'), { chord: 'C', roman: 'III' });
  assert.deepEqual(labels('[5#31]'), { chord: 'Caug', roman: 'I+' });
  assert.equal(P.chordLabels('5', P.readKey('C')), undefined);
});

test('smart voicing keeps the chord complete, the bass on the root and a held top note on top', () => {
  const key = P.readKey('C');
  let previous;
  for (const token of ['T', 'Sp', "D'", 'Tp', 'D,', '5T']) {
    const pitches = plain(P.smartPitches(token, key, 0, previous));
    const notes = pitches.map(t => t.midi), pcs = new Set(notes.map(n => n % 12));
    for (const n of P.chordNotes(token, key)) assert.ok(pcs.has(n % 12), token + ' misses a chord tone');
    assert.equal(notes.length, 4);
    if (token === 'D,') assert.equal(notes[0] % 12, 11); // B in the bass
    if (token === 'Sp') assert.equal(notes[0] % 12, 2);  // D, the root
    if (token === '5T') assert.equal(notes[3], 67);      // G4 stays on top
    for (let i = 1; i < previous?.length; i++) assert.ok(Math.abs(notes[i] - previous[i]) <= 7, token + ' leaps');
    previous = notes;
  }
});

test('step rhythm is written where TonalScript reads it', () => {
  assert.equal(P.rhythmText('T', 0.5), 'T_');
  assert.equal(P.rhythmText('T,', 0.25), 'T__,');
  assert.equal(P.rhythmText('19T,', 0.5), '1\u0307_T,');
  assert.equal(P.rhythmText('[5#831]', 1), '[5\u0323#31]');
  assert.equal(P.rhythmText('5T18.', 1), '5T1\u0323.');
  assert.equal(P.rhythmText('199', 1), '1\u0308');
  assert.equal(P.rhythmText("D',", 2), "D',-");
  assert.equal(P.dotOctaves('Dv'), 'D\u0338');
  assert.equal(P.dotOctaves('4Dvv.'), '4D\u0338v.');
  assert.equal(P.dotOctaves("19DDv'"), "1\u0307DD\u0338'");
  assert.equal(P.rhythmText('Dv', 0.5), 'D\u0338_');
  assert.equal(P.rhythmText('[531]', 4), '[531]---');
  assert.equal(P.rhythmText('0', 3), '0--');
  assert.equal(P.stepsText([{ text: 'T', beats: 2 }, { text: 'S', beats: 1 }, { text: 'D,', beats: 0.5 }, { text: '5', beats: 0.5 },
    { tag: '<1=G>' }, { text: 'T', beats: 4 }]), 'T- S D_, 5_ | <1=G> T--- |');
});

test('a step held over a barline is split there and tied', () => {
  const C = P.readKey('C');
  assert.equal(P.soundingBracket('S', C, [65, 69, 72]), '[1964]');
  assert.equal(P.soundingBracket('5', C, [67]), undefined);
  const steps = [{ text: 'T', beats: 3 }, { text: 'S', beats: 2, tie: P.soundingBracket('S', C, [65, 69, 72]) },
    { text: '5', beats: 3.5 }, { text: '0', beats: 3 }, { text: '[53]', beats: 1.5 }];
  assert.equal(P.stepsText(steps), 'T-- [1\u030764] | [1\u030764]~ 5-- | 5~_ 0-- [53]_ | [53]~');
  assert.equal(P.stepsText([{ text: 'T', beats: 3 }, { text: '0', beats: 2 }]), 'T-- 0 | 0');
  // Without its sounding bracket a function stays whole, as before.
  assert.equal(P.stepsText([{ text: 'T', beats: 3 }, { text: 'S', beats: 2 }]), 'T-- S- |');
});

test('a step recording becomes a type-1 MIDI file', () => {
  const bytes = [...P.midiFile([{ text: 'T', beats: 1, notes: [60, 64, 67] }, { text: '0', beats: 1, notes: [] }], { tempo: 120, channel: 2 })];
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'MThd');
  assert.deepEqual(bytes.slice(8, 14), [0, 1, 0, 2, 1, 224]); // format 1, two tracks, 480 per quarter
  const tempo = bytes.indexOf(0x51);
  assert.deepEqual(bytes.slice(tempo + 2, tempo + 5), [0x07, 0xa1, 0x20]); // 500000 µs per quarter
  const ons = bytes.flatMap((b, i) => (b === 0x92 ? [bytes[i + 1]] : []));
  assert.deepEqual(ons, [60, 64, 67]);
});

test('the drum pad writes TonalScript drum script', () => {
  const kit = d => P.DRUM_KIT[d - 1];
  assert.deepEqual(P.DRUM_KIT.map(d => d.letter).join(''), 'ksxlmhcro');
  assert.equal(P.DRUM_MODIFIERS.map(m => m.id).join(' '), '− + >');
  assert.equal(P.drumKey({ code: 'Numpad2', shiftKey: true }).drum.letter, 's');
  assert.equal(P.drumKey({ code: 'Digit2', shiftKey: true }).accent, true);
  assert.equal(P.drumKey({ code: 'Minus' }).modifier, '−');
  assert.equal(P.drumKey({ code: 'Equal' }).modifier, '+');
  assert.equal(P.drumKey({ code: 'Digit0' }), undefined);
  // The editor's keys: drum letters, p and t, and + / − typed on any layout.
  assert.equal(P.drumKey({ code: 'KeyK', key: 'k' }).drum.letter, 'k');
  assert.equal(P.drumKey({ code: 'KeyR', key: 'r' }).drum.letter, 'r');
  assert.equal(P.drumKey({ code: 'KeyS', key: 'S', shiftKey: true }).accent, true);
  assert.equal(P.drumKey({ code: 'KeyP', key: 'p' }).drum.midi, 44);
  assert.equal(P.drumKey({ code: 'KeyT', key: 't' }).drum.midi, 54);
  assert.equal(P.drumKey({ code: 'KeyQ', key: 'q' }), undefined);
  assert.deepEqual(plain(P.drumKey({ code: 'Equal', key: '+', shiftKey: true })), { modifier: '+', shifted: true });
  assert.deepEqual(plain(P.drumKey({ code: 'Backslash', key: '#' })), { modifier: '+', shifted: false });
  assert.deepEqual(plain(P.drumKey({ code: 'Minus', key: '_', shiftKey: true })), { modifier: '−', shifted: true });
  assert.equal(P.drumKey({ code: 'Digit3', key: '#', shiftKey: true }).drum.letter, 'x');
  assert.equal(P.drumKey({ code: 'Period', key: '>', shiftKey: true }).modifier, '>');
  const strike = (d, alteration = '', accent = false) => P.drumStrike(kit(d), alteration, accent);
  // The editor's strikes: ghost and cross-stick snare, low kick, pedal hi-hat, ride bell.
  assert.deepEqual([strike(2, '−'), strike(2, '+'), strike(1, '−'), strike(3, '−'), strike(8, '+'), strike(2, '', true)]
    .map(s => [s.text, s.midi, s.velocity].join(' ')).join(' | '),
  [['s\u0336', 38, 44], ['s\u0338', 37, 96], ['k\u0336', 35, 96], ['x\u0336', 44, 96], ['r\u0338', 53, 96], ['S', 38, 120]].map(a => a.join(' ')).join(' | '));
  assert.equal(strike(4, '+').text, 'l'); // a pad without that strike plays its own sound
  assert.equal(P.drumText([strike(1), strike(3)]), '[kx]');
  assert.equal(P.drumRhythm('[kx]', 0.5), '[kx]_');
  assert.equal(P.drumStepsText([{ text: 'k', beats: 3 }, { text: 's', beats: 2 }, { text: 'x', beats: 3 }]), 'k-- s | 0 x-- |');
});

test('a drum track goes to MIDI channel 10', () => {
  const bytes = [...P.midiFile([], { drums: [{ text: '[Kx]', notes: [36, 42], velocities: { 36: 114, 42: 90 }, beats: 1 }], velocity: 90 })];
  assert.deepEqual(bytes.slice(8, 12), [0, 1, 0, 2]);
  assert.deepEqual(bytes.flatMap((b, i) => (b === 0x99 ? [[bytes[i + 1], bytes[i + 2]]] : [])), [[36, 114], [42, 90]]);
});

test('note names follow the written spelling', () => {
  const C = P.readKey('C');
  assert.equal(P.noteNames('7b', C, [70]).join(' '), 'B♭4');
  assert.equal(P.noteNames('4#', C, [66]).join(' '), 'F♯4');
  assert.equal(P.noteNames('[5#2#7#8]', C, [60, 63, 68]).join(' '), 'B♯3 D♯4 G♯4');
  assert.equal(P.noteNames('sN', C, P.chordNotes('sN', C)).join(' '), 'G♭4 B♭4 D♭5');
});

test('bass figures hold with a chord or latch when tapped alone, like sevenths', () => {
  const k = newInstrument(), T = () => key('KeyT', { shiftKey: true }), D = () => key('KeyD', { shiftKey: true });
  const comma = () => key('Comma', { key: ',' });
  // T then , : only while held
  k.down('KeyT', T());
  assert.equal(k.down('Comma', comma())[0].atom, 'T,');
  k.up('Comma'); k.up('KeyT');
  assert.equal(k.down('KeyT', T())[0].atom, 'T', ', held with a chord does not stay on');
  k.up('KeyT');
  // , then T: either order
  k.down('Comma', comma());
  assert.equal(k.down('KeyT', T())[0].atom, 'T,');
  k.up('KeyT'); k.up('Comma');
  // tapped alone: every chord until tapped again
  k.down('Comma', comma()); k.up('Comma');
  assert.equal(k.figureShift, ',');
  assert.equal(k.down('KeyT', T())[0].atom, 'T,'); k.up('KeyT');
  assert.equal(k.down('KeyD', D())[0].atom, 'D,'); k.up('KeyD');
  k.down('Comma', comma()); k.up('Comma');
  assert.equal(k.down('KeyT', T())[0].atom, 'T'); k.up('KeyT');
  // a latched figure and a latched seventh combine; reset clears the figure
  k.down('Quote', key('Quote', { key: "'" })); k.up('Quote');
  k.down('Comma', comma()); k.up('Comma');
  assert.equal(k.down('KeyD', D())[0].atom, "D',"); k.up('KeyD');
  k.reset();
  assert.equal(k.figureShift, '');
  assert.equal(k.down('KeyT', T())[0].atom, 'T');
});

test('o toggles smart octave in both cases', () => {
  assert.deepEqual({ ...key('KeyO') }, { kind: 'autoOctave' });
  assert.deepEqual({ ...key('KeyO', { shiftKey: true }) }, { kind: 'autoOctave' });
});

test('r resets octave, accidental and latched selectors', () => {
  assert.deepEqual({ ...key('KeyR') }, { kind: 'reset' });
  assert.deepEqual({ ...key('KeyR', { shiftKey: true }) }, { kind: 'reset' });
  const k = newInstrument(), T = () => key('KeyT', { shiftKey: true });
  const tap = (code, k2) => { k.down(code, k2); k.up(code); };
  tap('Digit9', key('Digit9')); tap('Minus', key('Minus', { key: '-' })); tap('KeyP', key('KeyP'));
  assert.equal(k.octave, 1); assert.equal(k.alter, -1); assert.equal(k.pathShift, 'p');
  k.reset();
  assert.equal(k.octave, 0); assert.equal(k.alter, 0); assert.equal(k.pathShift, undefined);
  assert.equal(k.down('KeyT', T())[0].atom, 'T');
});

test('one rule for US, UK and German keyboards', () => {
  const ev = (code, k, extra = {}) => ({ ...P.playKey({ code, key: k, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...extra }) });
  const S = { shiftKey: true };
  // Number row and the two keys right of 0: by position on every layout.
  assert.deepEqual(ev('Digit7', '/', S), { kind: 'degree', degree: 7 }, 'German Shift+7 stays degree 7');
  assert.deepEqual(ev('Digit2', '"', S), { kind: 'degree', degree: 2 }, 'UK / German Shift+2 stays degree 2');
  assert.deepEqual(ev('Minus', 'ß'), { kind: 'accidental', delta: -1 });
  assert.deepEqual(ev('Equal', 'Dead'), { kind: 'accidental', delta: 1 }, 'German ´ dead key is sharp');
  // German: symbols by the printed character …
  assert.deepEqual(ev('Period', ':', S), { kind: 'figure', mark: ':' });
  assert.deepEqual(ev('Comma', ';', S), { kind: 'figure', mark: ';' });
  assert.deepEqual(ev('Backslash', "'", S), { kind: 'seventh', mark: "'" }, 'Shift+#');
  assert.deepEqual(ev('Minus', '\\', { ctrlKey: true, altKey: true }), { kind: 'figure', mark: '\\' }, 'AltGr+ß');
  // … and the number-row ones from their US position.
  assert.deepEqual(ev('Slash', '-'), { kind: 'figure', mark: '/' }, 'the - key');
  assert.deepEqual(ev('Backslash', '#'), { kind: 'accidental', delta: 1 }, 'the # key is sharp');
  assert.deepEqual(ev('Slash', '_', S), { kind: 'figure', mark: '\\' }, 'Shift+- is the bass 4th');
  assert.deepEqual(ev('IntlBackslash', '<'), {}, 'the < key is free');
  assert.deepEqual(ev('Quote', 'ä'), { kind: 'seventh', mark: "'" });
  assert.deepEqual(ev('Quote', 'Ä', S), { kind: 'seventh', mark: '"' });
  assert.deepEqual(ev('Semicolon', 'ö'), {}, 'Ö is free: ; and : are Shift+, and Shift+.');
  assert.deepEqual(ev('Semicolon', ';'), { kind: 'figure', mark: ';' }, 'US ;');
  assert.deepEqual(ev('Semicolon', ':', S), { kind: 'figure', mark: ':' }, 'US :');
  // UK
  assert.deepEqual(ev('Quote', '@', S), { kind: 'seventh', mark: '"' });
  assert.deepEqual(ev('Backslash', '#'), { kind: 'accidental', delta: 1 }, 'UK # key');
  assert.deepEqual(ev('IntlBackslash', '\\'), { kind: 'figure', mark: '\\' });
  // US: Shift held for a major chord keeps the figure keys.
  assert.deepEqual(ev('Comma', '<', S), { kind: 'figure', mark: ',' });
  assert.deepEqual(ev('Slash', '?', S), { kind: 'figure', mark: '/' });
  assert.deepEqual(ev('Quote', '"', S), { kind: 'seventh', mark: '"' });
  // Letters by character (AZERTY m), or by position under a Korean input method.
  assert.deepEqual(ev('Semicolon', 'm'), { kind: 'flip' });
  assert.deepEqual(ev('KeyT', 'ㅅ'), { kind: 'function', letter: 'T', minor: true });
  assert.deepEqual(ev('KeyT', 'ㅆ', S), { kind: 'function', letter: 'T', minor: false });
  assert.deepEqual(ev('KeyY', 'z'), {}, 'German Z (US Y position) does nothing');
});

test('a MIDI port mutes the built-in sound and gives it back only if it took it', () => {
  // Choose a port, then Off: the sound comes back.
  let m = new P.MidiMute();
  assert.equal(m.port(true, true), false);
  assert.equal(m.port(true, false), undefined, 'another port keeps it muted');
  assert.equal(m.port(false, false), true);
  assert.equal(m.port(false, true), undefined);
  // Choose a port, then the device disappears (the same call with no port).
  m = new P.MidiMute();
  m.port(true, true);
  assert.equal(m.port(false, false), true);
  // The player turned the sound off before choosing a port: Off leaves it off.
  m = new P.MidiMute();
  m.user();
  assert.equal(m.port(true, false), undefined);
  assert.equal(m.port(false, false), undefined);
  // The player turned it back on while the port was open: Off keeps their choice.
  m = new P.MidiMute();
  m.port(true, true); m.user();
  assert.equal(m.port(false, true), undefined);
});

test('screen text: language choice and a complete table for each of the twelve languages', () => {
  const L = P.i18n;
  assert.equal(L.pick('?lang=de', 'ko', ['en-US']), 'de', 'the page address wins');
  assert.equal(L.pick('', 'ko', ['de-DE']), 'ko', 'then the saved choice');
  assert.equal(L.pick('', null, ['sv-SE', 'de-AT']), 'de', 'then the browser languages');
  assert.equal(L.pick('?lang=sv', null, ['nl']), 'en');
  const codes = text => (text.match(/<[^>]+>|\{\d\}/g) || []).sort().join(' ');
  for (const lang of L.LANGS.filter(l => l !== 'en')) {
    assert.deepEqual(Object.keys(L.TEXT[lang]).sort().join('\n'), Object.keys(L.TEXT.de).sort().join('\n'), lang + ' text');
    assert.deepEqual(Object.keys(L.HTML[lang]).sort().join(' '), Object.keys(L.HTML.de).sort().join(' '), lang + ' blocks');
    for (const [en, text] of Object.entries(L.TEXT[lang])) assert.equal(codes(text), codes(en), lang + ' placeholders: ' + en);
  }
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const keys = [...page.matchAll(/data-i18n="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(keys.filter(k => !(k in L.HTML.ko)), [], 'every tagged block has a translation');
  assert.equal(L.t('ko', '{0} steps', 3), '스텝 3개');
  assert.equal(L.t('de', 'Sending to {0}, channel {1}.', 'IAC', 2), 'Sende an IAC, Kanal 2.');
  assert.equal(L.t('ko', 'Unknown words'), 'Unknown words', 'untranslated text stays English');
  // Pad titles are built from parts in keyboard.js.
  assert.equal(L.title('ko', 'Degree 5 — the top note while held'), '음도 5 — 누르고 있는 동안 맨 윗음');
  assert.equal(L.title('de', 'Relation P — hold with a chord (either order), or tap to keep it on (Shift+P)'),
    'Parallele P – mit einem Akkord halten (beliebige Reihenfolge) oder tippen, damit es bleibt (Shift+P)');
  assert.equal(L.title('ko', 'Bass: third (,) — hold with a chord (either order), or tap to keep it on'),
    '베이스: 3음 (,) — 화음과 함께 누름(순서 무관) 또는 탭하면 유지');
  assert.equal(L.title('de', 'Tonic, major (Shift+T)'), 'Tonika, Dur (Shift+T)');
  assert.equal(L.title('ko', 'Accent (> Shift) — hold while striking, or tap to latch'), '악센트 (> Shift) — 타격하는 동안 누름 또는 탭하면 유지');
});

test('the fifth pad row reads Arp, m, flat, sharp, octave down, octave up; the scale switch shows ∆ (major) or ∇ (minor)', () => {
  assert.equal(JSON.stringify(P.PAD_ROWS[4].map(k => k.label)), JSON.stringify(['Arp', 'm', '♭', '♯', '8 ↓', '9 ↑']));
  assert.equal(P.PAD_ROWS[5][1].label, '∆');
  assert.equal(P.PAD_ROWS[4][0].code, 'KeyA', 'the Arp pad stands for the A key');
  assert.equal(JSON.stringify(P.PAD_ROWS.slice(0, 4).map(r => r.map(k => k.label).join(' '))),
    JSON.stringify(['1 2 3 4 5 6 7 Oct', 'T S D N P G V "', "t s d n p g v '", '. , : ; / \\']), 'symmetric layout: three rows of eight, six figures');
  assert.equal(P.keySignature(P.padKey(P.PAD_ROWS[0][7])), 'autoOctave:', 'the o pad toggles smart octave');
  assert.equal(P.keySignature(P.padKey(P.PAD_ROWS[1][7])), 'seventh:"');
  assert.equal(P.keySignature(P.padKey(P.PAD_ROWS[2][7])), "seventh:'");
});

test('♯ / ♭: shift while a degree is held, tap alone to fix or clear, never doubled', () => {
  const k = newInstrument(), sharp = key('Equal', { key: '=' }), flat = key('Minus', { key: '-' });
  const tap = (code, k2) => { k.down(code, k2); k.up(code); };
  tap('Equal', sharp); assert.equal(k.alter, 1, 'a tap with nothing held fixes ♯');
  tap('Equal', sharp); assert.equal(k.alter, 0, 'a second tap clears it');
  tap('Equal', sharp); tap('Minus', flat); assert.equal(k.alter, -1, '♭ after a fixed ♯ replaces it');
  tap('Minus', flat); assert.equal(k.alter, 0);
  k.down('Digit3', key('Digit3')); k.down('Equal', sharp); assert.equal(k.alter, 1, 'held with a degree: shifts');
  k.up('Equal'); assert.equal(k.alter, 0, 'and lets go back'); k.up('Digit3');
  tap('Equal', sharp); k.down('Digit3', key('Digit3')); k.down('Equal', sharp); assert.equal(k.alter, 1, 'no double sharp');
  k.up('Equal'); assert.equal(k.alter, 1, 'the fixed ♯ stays'); k.up('Digit3');
  tap('Equal', sharp); assert.equal(k.alter, 0);
  k.down('Equal', sharp); k.down('Digit4', key('Digit4')); assert.equal(k.alter, 1, '♯ pressed first, then a degree: shifts');
  k.up('Digit4'); k.up('Equal'); assert.equal(k.alter, 0, 'and is not fixed, since a note was played');
});

test('Option + degree plays a separate bass note an octave below', () => {
  assert.deepEqual(plain(key('Digit1', { altKey: true, key: '¡' })), { kind: 'bass', degree: 1 });
  assert.deepEqual(plain(key('Digit8', { altKey: true })), { kind: 'octave', direction: -1 }, 'only 1–7 become bass');
  const k = newInstrument();
  // Hold 5 + D (G major under G), then Option+1: C3 sounds apart from the chord.
  k.down('Digit5', key('Digit5'));
  const chord = plain(k.down('KeyD', key('KeyD', { key: 'D', shiftKey: true })));
  const bass = plain(k.down('Digit1+alt', key('Digit1', { altKey: true })));
  assert.deepEqual(bass, [{ type: 'on', id: 'Digit1+alt', notes: [48], atom: P.degreeAtom(1, -1, 0), bass: true }]);
  assert.ok(chord.length && !plain(k.sounding).includes(48), 'the bass stays out of the arpeggiator');
  // A function letter pressed while the bass is held still changes the held soprano, not the bass.
  const next = plain(k.down('KeyS', key('KeyS', { key: 'S', shiftKey: true })));
  assert.ok(next.every(a => a.id !== 'Digit1+alt'));
  // The octave keys move the bass with everything else; releasing it ends only the bass.
  assert.ok(plain(k.setOctave(-1)).some(a => a.id === 'Digit1+alt' && a.notes[0] === 36));
  assert.deepEqual(plain(k.up('Digit1+alt')), [{ type: 'off', id: 'Digit1+alt' }]);
  assert.ok(k.held.has('Digit5'));
});

test('changing Pad language updates the editor and homepage links and keeps unrelated URLs intact', () => {
  const links = [
    { href: 'https://tonalscript.com/' },
    { href: 'https://app.tonalscript.com/?mode=play#score' },
    { href: 'https://github.com/tonalhub/tonal-pad' },
  ];
  const root = {
    querySelectorAll: selector => selector === '[data-i18n] a[href]' ? links : [],
    ownerDocument: { createTreeWalker: () => ({ nextNode: () => null }) },
  };
  for (const lang of P.i18n.LANGS) {
    P.i18n.apply(lang, root);
    assert.equal(links[0].href, 'https://tonalscript.com/' + (lang === 'en' ? '' : lang + '/') + '?lang=' + lang);
    assert.equal(links[1].href, 'https://app.tonalscript.com/?mode=play&lang=' + lang + '#score');
    assert.equal(links[2].href, 'https://github.com/tonalhub/tonal-pad');
    const suffix = lang === 'en' ? '' : '.' + lang;
    const manual = readFileSync(new URL('../manual' + suffix + '.html', import.meta.url), 'utf8');
    assert.ok(manual.includes('grammar/GRAMMAR' + suffix + '.md"'));
    assert.ok(manual.replace('tonalscript.com?', 'tonalscript.com/?').includes('href="https://app.tonalscript.com/?lang=' + lang + '"'));
  }
});

test('the language picker announces its label in the selected language and keeps native option names', () => {
  const selector = {
    id: 'lang', label: 'Language', closest: () => selector, hasAttribute: key => key === 'aria-label',
    getAttribute() { return this.label; }, setAttribute(key, value) { this.label = value; },
  };
  const option = { ...selector, id: '', label: 'Language' };
  const root = {
    querySelectorAll: selectorText => selectorText.includes('[aria-label]') ? [selector, option] : [],
    ownerDocument: { createTreeWalker: () => ({ nextNode: () => null }) },
  };
  for (const lang of P.i18n.LANGS) {
    const label = P.i18n.t(lang, 'Language');
    if (lang !== 'en') assert.notEqual(label, 'Language');
    P.i18n.apply(lang, root);
    assert.equal(selector.label, label);
    assert.equal(option.label, 'Language');
  }
  assert.equal(P.i18n.t('ko', 'Key'), '조성');
});

test('8 and 9 step four octaves each way, so every key of an 88-key piano (A0–C8) is in reach', () => {
  const k = newInstrument();
  k.setOctave(-9);
  assert.equal(k.octave, -4);
  assert.deepEqual(plain(k.down('Digit6', key('Digit6')))[0].notes, [21], 'degree 6 is A0');
  k.up('Digit6');
  k.setOctave(9);
  assert.equal(k.octave, 4);
  assert.deepEqual(plain(k.down('Digit1', key('Digit1')))[0].notes, [108], 'degree 1 is C8');
});
