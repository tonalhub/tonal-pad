// SPDX-License-Identifier: MIT
// TonalPad — wiring: keys and pads in; sound, MIDI, labels, step recording and text out.
(function (root) {
  'use strict';
  const P = root.TonalPad;
  const $ = id => document.getElementById(id);
  const EDITOR = 'https://app.tonalscript.com/';
  const mini = new URLSearchParams(root.location.search).has('mini');

  // --- State -----------------------------------------------------------------
  const state = {
    key: P.readKey('C'), scale: 'Ion', colorLevel: 0, voicing: 'smart',
    arp: false, arpPattern: 'up', arpRate: 8, tempo: 100, length: 1, mode: 'chords', stepMode: false,
  };
  // --- Language: ?lang= (the homepage passes its own), then the saved choice, then the browser ------------
  let savedLang;
  try { savedLang = localStorage.getItem('tonal-pad-lang'); } catch { /* storage may be off */ }
  let lang = P.i18n.pick(root.location.search, savedLang, navigator.languages || [navigator.language]);
  const tr = (text, ...args) => P.i18n.t(lang, text, ...args);
  const midi = new P.MidiOut(), synth = new P.Synth();
  let synthOn = true, sustain = false;
  /**
   * Space is the sustain pedal, as in the editor's pad. MIDI out gets CC64 and its note-offs as played,
   * so a DAW records the pedal; the built-in synth holds released notes until the pedal lifts.
   */
  const ringing = new Set();
  const pedalSynth = {
    noteOn(note) { ringing.delete(note); synth.noteOn(note); },
    noteOff(note) { if (sustain) ringing.add(note); else synth.noteOff(note); },
    panic() { ringing.clear(); synth.panic(); },
  };
  /**
   * Like b / #: tapped with nothing held (and nothing played during the press), the pedal stays on,
   * or turns off if it was on; pressed over held notes or played under, it sustains only while held.
   */
  const pedal = { latched: false, used: false, holders: new Set() };
  function pedalPress(id) {
    if (!pedal.holders.size) pedal.used = router.count.size > 0;
    pedal.holders.add(id);
    setSustain(true);
  }
  function pedalRelease(id, cancel = false) {
    if (!pedal.holders.delete(id) || pedal.holders.size) return;
    if (!pedal.used && !cancel) pedal.latched = !pedal.latched;
    setSustain(pedal.latched);
  }
  function setSustain(down) {
    if (down === sustain) return;
    sustain = down;
    if (midi.ready) midi.send([0xb0 | midi.channel, 64, down ? 127 : 0]);
    if (down) return;
    for (const n of ringing) if (!router.count.has(n)) synth.noteOff(n);
    ringing.clear();
  }
  const outputs = () => [...(synthOn ? [pedalSynth] : []), ...(midi.ready ? [midi] : [])];
  const router = new P.NoteRouter(outputs);
  const midiMute = new P.MidiMute();
  const drumSynth = new P.DrumSynth(synth);
  /** Sound on / off sets the built-in sound only; MIDI out keeps its notes. */
  function setSound(on) {
    if (on !== synthOn) {
      if (!on) { for (const n of [...router.count.keys(), ...ringing]) synth.noteOff(n, 0.03); ringing.clear(); }
      synthOn = on;
      if (on) for (const n of router.count.keys()) synth.noteOn(n);
    }
    const box = document.getElementById('synth');
    if (box) box.checked = on;
    for (const b of document.querySelectorAll('[data-sound]')) {
      b.setAttribute('aria-pressed', String(on));
      b.textContent = tr(on ? 'Sound on' : 'Sound off');
    }
  }

  /** The chord heard last, so smart voicing can move the next one smoothly. */
  let lastChord, lastSmart;
  function chordOf(text, octave) {
    if (state.voicing === 'power') return P.powerNotes(text, state.key, octave);
    if (state.voicing === 'smart') {
      const pitches = P.smartPitches(text, state.key, octave, lastChord);
      lastSmart = { text, pitches };
      return pitches.map(t => t.midi);
    }
    return P.chordNotes(text, state.key, octave);
  }
  const instrument = new P.KeyboardInstrument({
    pitch: atom => P.atomMidi(atom, state.key),
    chord: chordOf,
    nearest: (atom, anchor) => {
      const base = P.atomMidi(atom, state.key);
      return [0, -1, 1, -2, 2, -3, 3].reduce((best, o) => Math.abs(base + 12 * o - anchor) < Math.abs(base + 12 * best - anchor) ? o : best, 0);
    },
    spell: (atom, octave, shift) => P.movedChordText(P.chordPitches(atom, state.key, octave), shift, state.key),
  });
  // Smart voice leading and smart octave start on: chords move smoothly and melodies never jump.
  instrument.autoOctave = true;

  // --- Sounds, gestures and steps ---------------------------------------------
  /** id → { notes, atom } for every held sound. */
  const sounds = new Map();
  /** Everything pressed together becomes one step once all keys are up. */
  let gesture = { chord: undefined, chordNotes: [], atoms: new Map() };
  /** Recorded steps: { text, notes, beats } or a key change { tag }. */
  const steps = [];
  let stepsStart, stepsKey;
  /** Recorded drum steps: { text, notes, accent, beats }, written as a <d> row. */
  const drumSteps = [];
  const track = () => (state.mode === 'drums' ? drumSteps : steps);
  const hasSteps = () => steps.some(s => !s.tag) || drumSteps.length > 0;

  function apply(actions) {
    for (const action of actions) {
      if (action.type !== 'off' && pedal.holders.size) pedal.used = true;
      const old = sounds.get(action.id);
      if (action.type === 'off') {
        if (action.separate) finishGesture();
        if (!old) continue;
        sounds.delete(action.id);
        if (!state.arp || old.bass) router.off(old.notes);
        continue;
      }
      // New notes first, so notes the old and new chord share keep sounding.
      // A bass note (Option + degree) sounds even under the arpeggiator and is not recorded.
      const direct = !state.arp || action.bass;
      if (direct) { router.on(action.notes); if (old) router.off(old.notes); }
      sounds.set(action.id, { notes: action.notes, atom: action.atom, bass: action.bass });
      if (action.bass) continue;
      if (action.chord) {
        lastChord = action.notes;
        if (!action.restoring) { gesture.chord = action.atom; gesture.chordNotes = action.notes; }
      }
      else gesture.atoms.set(action.id, { atom: action.atom, midi: action.notes[0] });
      showPlayed(action.atom, action.notes, action.chord);
    }
    if (state.arp) arpUpdate();
    if (instrument.idle) finishGesture();
    renderStatus();
  }
  function finishGesture() {
    const text = P.stepText(gesture.chord, [...gesture.atoms.values()]);
    const notes = gesture.chord ? gesture.chordNotes : [...new Set([...gesture.atoms.values()].map(a => a.midi))];
    gesture = { chord: undefined, chordNotes: [], atoms: new Map() };
    if (!text || !recording()) return;
    const tie = P.soundingBracket(text, state.key, notes);
    addStep({ text, notes: [...notes], beats: state.length, tie });
  }
  /** A rest of the current step length: the Rest button, or 0 while step recording.
   *  A chord or drum still held is written first, so the rest comes after it. */
  function addRest() {
    if (state.mode === 'drums') commitDrums(); else finishGesture();
    addStep({ text: '0', notes: [], beats: state.length });
  }
  function addStep(step) {
    if (state.mode === 'drums') { drumSteps.push(step); renderSteps(); return; }
    if (!steps.length) stepsStart = stepsKey = state.key.name;
    else if (stepsKey !== state.key.name) { steps.push({ tag: '<1=' + state.key.name + '>' }); stepsKey = state.key.name; }
    steps.push(step);
    renderSteps();
  }
  /** Remove the last step (⌫), or the step at `index` among the steps of the current pad. */
  function removeStep(index) {
    const list = state.mode === 'drums' ? drumSteps : steps;
    const real = list.reduce((found, s, i) => (s.tag ? found : [...found, i]), []);
    const at = real[index === undefined ? real.length - 1 : index];
    if (at === undefined) return;
    if (playing()) stopPlay();
    list.splice(at, 1);
    if (list === steps) tidyKeyTags();
    renderSteps();
  }
  /** After a removal, keep only key changes that still lead into a step and change the key. */
  function tidyKeyTags() {
    let key = stepsStart;
    for (let i = 0; i < steps.length;) {
      const s = steps[i];
      if (!s.tag) { i++; continue; }
      const name = s.tag.slice(3, -1), next = steps[i + 1];
      if (!next || next.tag) { steps.splice(i, 1); continue; }
      if (i === 0) { stepsStart = name; key = name; steps.splice(i, 1); continue; }
      if (name === key) { steps.splice(i, 1); continue; }
      key = name; i++;
    }
    stepsKey = key;
    if (!steps.length) stepsStart = stepsKey = undefined;
  }

  // --- Drums ------------------------------------------------------------------
  // The editor's twelve pads: 1–9 the kit, then − (lower / ghost), + (alternate strike) and > (accent).
  // Hold a modifier while striking, or tap it alone (pad or key) to latch it; tap again to release.
  // Shift is the keyboard's > (accent) the same way.
  let drumGesture = [];
  const drumsHeld = new Set();
  const drumMods = new Map(); // id → { modifier, used, latchable, shifted, typing }
  const drumLatch = { alteration: '', accent: false };
  function drumModifiers() {
    // Shift held only to type a modifier (Shift+= for +, Shift+. for >) is not an accent of its own.
    const held = [...drumMods.values()].filter(m => !m.typing);
    const alteration = held.map(m => m.modifier).filter(m => m !== '>').pop() || drumLatch.alteration;
    return { alteration, accent: drumLatch.accent || held.some(m => m.modifier === '>') };
  }
  function drumDown(id, drum, keyAccent) {
    // Shift held to type + or − (Shift+= on US keyboards) is not an accent.
    if ([...drumMods.values()].some(m => m.shifted)) keyAccent = false;
    const mods = drumModifiers();
    for (const m of drumMods.values()) m.used = true;
    const strike = P.drumStrike(drum, mods.alteration, keyAccent || mods.accent, midi.velocity);
    drumsHeld.add(id);
    if (synthOn) drumSynth.hit(strike.midi, strike.velocity);
    if (midi.ready) {
      midi.send([0x90 | P.DRUM_CHANNEL, strike.midi, strike.velocity]);
      setTimeout(() => midi.send([0x80 | P.DRUM_CHANNEL, strike.midi, 0]), 120);
    }
    // Striking a drum that is already in this step starts a new step, as in the editor.
    if (drumGesture.some(s => s.key === strike.key)) commitDrums();
    drumGesture.push(strike);
    showDrums(drumGesture);
  }
  function drumUp(id) {
    if (drumsHeld.delete(id) && !drumsHeld.size) commitDrums();
  }
  function commitDrums() {
    const strikes = drumGesture;
    drumGesture = [];
    if (!strikes.length || !recording()) return;
    const velocities = {};
    for (const s of strikes) velocities[s.midi] = s.velocity;
    addStep({ text: P.drumText(strikes), notes: Object.keys(velocities).map(Number), velocities, beats: state.length });
  }
  function modDown(id, modifier, latchable, shifted = false) { drumMods.set(id, { modifier, used: false, latchable, shifted }); renderDrumPads(); }
  function modUp(id) {
    const m = drumMods.get(id);
    if (!m) return;
    drumMods.delete(id);
    if (m.latchable && !m.used) {
      if (m.modifier === '>') drumLatch.accent = !drumLatch.accent;
      else drumLatch.alteration = drumLatch.alteration === m.modifier ? '' : m.modifier;
    }
    renderDrumPads();
  }
  function showDrums(strikes) {
    $('played').textContent = P.drumText(strikes);
    $('played-notes').textContent = strikes.map(s => s.name).join(' + ');
    $('played-roman').textContent = '';
    $('played-chord').textContent = 'GM ' + strikes.map(s => s.midi).join(' ') + ' · ch 10';
  }
  function setMode(mode) {
    if (mode === state.mode) return;
    releaseAll();
    stopDemo();
    state.mode = mode;
    if (mode === 'drums' && synth.ctx) synth.drums.load(synth.ctx);
    $('played').textContent = '–';
    for (const id of ['played-notes', 'played-roman', 'played-chord']) $(id).textContent = '';
    renderStatus(); renderSteps();
  }

  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const noteName = n => (/b|^F$|^Dm|^Gm|^Cm|^Fm/.test(state.key.name) ? FLAT : SHARP)[n % 12] + (Math.floor(n / 12) - 1);
  /** Chord symbols with ♭ and ♯ on note names only (Bb7(b9)/D → B♭7(♭9)/D). */
  const pretty = text => text.replace(/([A-G])b/g, '$1♭').replace(/([A-G])#/g, '$1♯');
  function showPlayed(atom, notes, chord) {
    $('played').textContent = P.dotOctaves(atom);
    const sorted = [...notes].sort((a, b) => a - b), spelled = P.noteNames(atom, state.key, sorted);
    $('played-notes').textContent = sorted.map((n, i) => spelled[i] || noteName(n)).join(' ');
    const sounding = chord && state.voicing === 'smart' && lastSmart && lastSmart.text === atom ? lastSmart.pitches : undefined;
    const labels = P.chordLabels(atom, state.key, sounding);
    $('played-chord').textContent = labels ? pretty(labels.chord) : '';
    $('played-roman').textContent = labels ? labels.roman : '';
  }

  // --- Arpeggiator -----------------------------------------------------------
  let arpTimer, arpIndex = 0, arpNote;
  function arpUpdate() {
    if (!state.arp || instrument.idle) { arpStop(); return; }
    if (!arpTimer) { arpIndex = 0; arpStep(); }
  }
  function arpStep() {
    const sequence = P.arpSequence(instrument.sounding, state.arpPattern);
    if (arpNote !== undefined) { router.off([arpNote]); arpNote = undefined; }
    if (!sequence.length) { arpStop(); return; }
    arpNote = sequence[arpIndex++ % sequence.length];
    router.on([arpNote]);
    arpTimer = setTimeout(arpStep, 60000 / state.tempo * 4 / state.arpRate);
  }
  function arpStop() {
    clearTimeout(arpTimer); arpTimer = undefined;
    if (arpNote !== undefined) { router.off([arpNote]); arpNote = undefined; }
  }
  function setArp(on) {
    if (on === state.arp) return;
    // Hand the held notes over between direct sound and the arpeggiator.
    if (on) { for (const s of sounds.values()) if (!s.bass) router.off(s.notes); state.arp = true; arpUpdate(); }
    else { state.arp = false; arpStop(); for (const s of sounds.values()) if (!s.bass) router.on(s.notes); }
    renderStatus();
  }

  // --- Playback of the recorded steps (to the built-in sound and MIDI out) ---------
  let playTimers = [], playNotes = new Set(), playIndex = -1;
  const playing = () => playTimers.length > 0;
  /** Both tracks at once: the pad steps hold their notes, the drum steps strike. */
  function play() {
    if (playing()) { stopPlay(); return; }
    if (!hasSteps()) { notice('Record some steps first.'); return; }
    start();
    const beat = 60000 / state.tempo;
    const later = (ms, fn) => playTimers.push(setTimeout(fn, ms));
    let at = 0, end = 0;
    steps.filter(s => !s.tag).forEach((step, i) => {
      const notes = step.notes;
      later(at, () => {
        router.on(notes); notes.forEach(n => playNotes.add(n));
        if (state.mode === 'chords') { playIndex = i; renderPlaying(); }
      });
      at += step.beats * beat;
      later(at - 5, () => { router.off(notes); notes.forEach(n => playNotes.delete(n)); });
    });
    end = at; at = 0;
    drumSteps.forEach((step, i) => {
      later(at, () => {
        for (const n of step.notes) {
          const velocity = step.velocities ? step.velocities[n] : midi.velocity;
          if (synthOn) drumSynth.hit(n, velocity);
          if (midi.ready) { midi.send([0x90 | P.DRUM_CHANNEL, n, velocity]); setTimeout(() => midi.send([0x80 | P.DRUM_CHANNEL, n, 0]), 100); }
        }
        if (state.mode === 'drums') { playIndex = i; renderPlaying(); }
      });
      at += step.beats * beat;
    });
    later(Math.max(end, at), stopPlay);
    renderPlaying();
  }
  function stopPlay() {
    playTimers.forEach(clearTimeout); playTimers = [];
    router.off([...playNotes]); playNotes.clear(); playIndex = -1;
    renderPlaying();
  }

  // --- Demo: a short progression through the same sound, MIDI out and labels -----
  // I vi ii⁶ V⁷ | I II⁶ vii°⁷ V I, in the current key and voicing.
  const DEMO = [['19T.', 2], ['19Tp.', 2], ['4Sp,', 2], ["4D'.", 2], ['19T.', 2], ['6DD,', 1], ['4Dvv.', 1], ['5D.', 2], ['3T.', 4]];
  // The drum pad's demo at 120: crash and kick on one, a syncopated kick and snare, the open hi-hat into the next bar.
  const DRUM_DEMO = [[0, 'kc'], [0.75, 'x'], [1.25, 'k'], [1.5, 's'], [2.25, 'kx'], [3, 'x'], [3.5, 'k'], [3.75, 'o'], [4.5, 'sx'], [4.75, '']];
  let demoTimer, demoNotes = [];
  function demo() {
    if (demoTimer !== undefined) { stopDemo(); return; }
    start(); stopPlay();
    let i = 0;
    $('demo').textContent = tr('■ Stop demo');
    if (state.mode === 'drums') {
      const beatMs = 60000 / 120;
      const nextHit = () => {
        const [at, letters] = DRUM_DEMO[i++];
        if (!letters) { stopDemo(); return; }
        const strikes = [...letters].map(l => P.drumStrike(P.DRUM_KIT.find(d => d.letter === l), '', false, midi.velocity));
        for (const strike of strikes) {
          if (synthOn) drumSynth.hit(strike.midi, strike.velocity);
          if (midi.ready) { midi.send([0x90 | P.DRUM_CHANNEL, strike.midi, strike.velocity]); setTimeout(() => midi.send([0x80 | P.DRUM_CHANNEL, strike.midi, 0]), 100); }
          const pad = document.querySelector('#drum-pads .pad[data-digit="' + strike.digit + '"]');
          if (pad) { pad.classList.add('active'); setTimeout(() => pad.classList.remove('active'), 110); }
        }
        showDrums(strikes);
        demoTimer = setTimeout(nextHit, (DRUM_DEMO[i][0] - at) * beatMs);
      };
      nextHit();
      return;
    }
    const next = () => {
      router.off(demoNotes); demoNotes = [];
      if (i >= DEMO.length) { stopDemo(); return; }
      const [token, beats] = DEMO[i++];
      demoNotes = chordOf(token, 0);
      lastChord = demoNotes;
      router.on(demoNotes);
      showPlayed(token, demoNotes, true);
      demoTimer = setTimeout(next, 60000 / 92 * beats);
    };
    next();
  }
  function stopDemo() {
    clearTimeout(demoTimer); demoTimer = undefined;
    router.off(demoNotes); demoNotes = [];
    $('demo').textContent = tr('▶ Hear a demo');
  }

  // --- Modes -----------------------------------------------------------------
  function setScale(id) { state.scale = id; apply(instrument.setScale(P.SCALES.find(s => s.id === id).alters)); renderScaleMode(); }
  /** The major ⇄ minor pad shows the scale it is on: ∆ major, ∇ minor (the hollow signs, as in C∆). */
  function renderScaleMode() {
    const minor = P.SCALES.find(s => s.id === state.scale)?.alters[2] < 0;
    for (const b of document.querySelectorAll('[data-signature="scaleMode:"]')) b.textContent = minor ? '∇' : '∆';
  }
  /** r / Reset: octave, ♭ / ♯, scale, color and latched selectors back to their start. */
  function resetPlay() {
    state.scale = state.key.minor ? 'Aeo' : 'Ion';
    state.colorLevel = 0;
    instrument.scaleAlters = P.SCALES.find(s => s.id === state.scale).alters;
    instrument.color = P.colorMark(0);
    apply(instrument.reset());
    renderLit();
  }
  function setColor(level) { state.colorLevel = Math.max(-2, Math.min(3, level)); apply(instrument.setColor(P.colorMark(state.colorLevel))); }
  function setKey(name) {
    state.key = P.readKey(name);
    setScale(state.key.minor ? 'Aeo' : 'Ion');
    apply(instrument.refresh());
  }
  function setLength(beats) {
    state.length = beats;
    for (const b of document.querySelectorAll('[data-length]')) b.setAttribute('aria-pressed', String(Number(b.dataset.length) === beats));
  }
  /** Pads just play by default; Step record (in the Steps panel) shows the recorder and records steps. */
  const recording = () => state.stepMode;
  function setStepMode(on) {
    if (!on && playing()) stopPlay();
    state.stepMode = on;
    renderStatus();
    renderSteps();
    if (on && !document.body.classList.contains('mini')) document.querySelector('.display').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function setVoicing(value) { state.voicing = value; lastChord = undefined; apply(instrument.refresh()); renderStatus(); renderSteps(); }
  /** Keys that change a mode rather than play. Returns true when handled. */
  /** Smart octave (o): each degree in the octave nearest the note before. */
  function setAutoOctave(on) {
    instrument.autoOctave = on;
    $('auto-octave').checked = on;
    renderStatus(); renderLit();
  }
  function modeKey(key) {
    if (key.kind === 'scale') { setScale(P.stepScale(state.scale, key.step)); return true; }
    if (key.kind === 'scaleMode') { setScale(P.toggleScaleMode(state.scale)); return true; }
    if (key.kind === 'color') { setColor(state.colorLevel + key.step); return true; }
    if (key.kind === 'arpeggiator') { setArp(!state.arp); return true; }
    if (key.kind === 'rest') { if (recording()) addRest(); return true; }
    if (key.kind === 'reset') { resetPlay(); return true; }
    if (key.kind === 'autoOctave') { setAutoOctave(!instrument.autoOctave); return true; }
    return false;
  }
  // --- Input: computer keyboard ---------------------------------------------
  const pressed = new Map(); // code → signature of the pad to light
  const typing = el => el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
  document.addEventListener('keydown', event => {
    if (typing(event.target) || event.isComposing) return;
    // Space: hold for the sustain pedal (also on a focused button).
    if (event.code === 'Space' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) { start(); pressed.set('Space', 'pedal:'); pedalPress('Space'); renderLit(); }
      return;
    }
    // Enter on a focused button presses that button.
    if (event.code === 'Enter' && event.target && event.target.tagName === 'BUTTON') return;
    if (state.mode === 'drums') {
      if (event.key === 'Shift') { if (!drumMods.has('Shift')) modDown('Shift', '>', true); return; }
      // 0: a rest on the drum row too, while step recording.
      if (/^(?:Digit|Numpad)0$/.test(event.code) && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault(); if (!event.repeat && recording()) addRest(); return;
      }
      const hit = P.drumKey(event);
      if (!hit) return;
      event.preventDefault();
      if (event.repeat) return;
      start();
      const shift = drumMods.get('Shift');
      if (shift) { shift.used = true; if (hit.modifier) shift.typing = true; }
      if (hit.modifier) { pressed.set(event.code, 'mod:' + hit.modifier); modDown(event.code, hit.modifier, true, hit.shifted); }
      else { pressed.set(event.code, 'drum:' + hit.drum.digit); drumDown(event.code, hit.drum, hit.accent); }
      renderLit();
      return;
    }
    const key = P.playKey(event);
    if (!key) return;
    event.preventDefault();
    if (event.repeat) return;
    start();
    pressed.set(event.code, P.keySignature(key));
    if (!modeKey(key)) apply(instrument.down(event.code, key));
    renderLit();
  });
  document.addEventListener('keyup', event => {
    if (event.key === 'Shift' && drumMods.has('Shift')) modUp('Shift');
    if (event.code === 'Space' && pedal.holders.has('Space')) {
      // Released on a focused button, Space must not click it.
      event.preventDefault();
      pressed.delete('Space'); pedalRelease('Space'); renderLit();
      return;
    }
    if (!pressed.has(event.code)) return;
    pressed.delete(event.code);
    if (drumsHeld.has(event.code)) { drumUp(event.code); renderLit(); return; }
    if (drumMods.has(event.code)) { modUp(event.code); renderLit(); return; }
    apply(instrument.up(event.code));
    renderLit();
  });
  const releaseAll = () => { pedalFingers.clear(); pedal.holders.clear(); pedal.latched = false; setSustain(false); pressed.clear(); drumsHeld.clear(); drumMods.clear(); renderDrumPads(); commitDrums(); apply(instrument.releaseAll()); renderLit(); };
  root.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  // --- Input: on-screen pads -------------------------------------------------
  const padButtons = [];
  function buildPads() {
    const box = $('pads');
    P.PAD_ROWS.forEach((row, r) => {
      const line = document.createElement('div');
      line.className = 'pad-row row-' + r;
      for (let i = 0; i < row.length; i++) {
        const pad = row[i];
        // Color ▴ and ▾ share one column, stacked like a Mac keyboard's up and down arrows.
        if (pad.code === 'ArrowUp' && row[i + 1] && row[i + 1].code === 'ArrowDown') {
          const stack = document.createElement('span');
          stack.className = 'pad-stack';
          stack.append(padButton(pad), padButton(row[++i]));
          line.append(stack);
        } else line.append(padButton(pad));
      }
      box.append(line);
    });
  }
  /** The sustain pedal pad: held by any finger, released when the last lets go. */
  const pedalFingers = new Set();
  function pedalButton(pad) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pad mod pedal';
    button.textContent = pad.label;
    button.title = pad.title;
    button.setAttribute('aria-label', pad.title);
    button.dataset.signature = 'pedal:';
    button.dataset.code = pad.code;
    const end = event => {
      if (!pedalFingers.delete(event.pointerId)) return;
      if (!pedalFingers.size) pressed.delete('pedal-pad');
      pedalRelease('pointer:' + event.pointerId, event.type === 'pointercancel');
      renderLit();
    };
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      start();
      try { button.setPointerCapture(event.pointerId); } catch { /* the pointer is already gone */ }
      pedalFingers.add(event.pointerId);
      pedalPress('pointer:' + event.pointerId);
      pressed.set('pedal-pad', 'pedal:');
      renderLit();
    });
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    padButtons.push(button);
    return button;
  }
  function padButton(pad) {
        if (pad.pedal) return pedalButton(pad);
        const key = P.padKey(pad), button = document.createElement('button');
        button.type = 'button';
        button.className = 'pad ' + pad.tone + (pad.label === '♭' || pad.label === '♯' ? ' accidental' : '');
        button.textContent = pad.label;
        button.title = pad.title;
        button.setAttribute('aria-label', pad.title);
        button.dataset.signature = P.keySignature(key);
        if (pad.code) button.dataset.code = pad.code;
        if (pad.cap) button.dataset.cap = pad.cap;
        if (pad.capDe) button.dataset.capDe = pad.capDe;
        button.addEventListener('pointerdown', event => {
          event.preventDefault();
          start();
          if (modeKey(key)) { renderLit(); return; }
          const code = 'pointer:' + event.pointerId;
          try { button.setPointerCapture(event.pointerId); } catch { /* the pointer is already gone */ }
          pressed.set(code, button.dataset.signature);
          apply(instrument.down(code, key));
          renderLit();
        });
        const end = event => {
          const code = 'pointer:' + event.pointerId;
          if (!pressed.has(code)) return;
          pressed.delete(code);
          apply(instrument.up(code, event.type === 'pointercancel'));
          renderLit();
        };
        button.addEventListener('pointerup', end);
        button.addEventListener('pointercancel', end);
        // Keyboard users: Enter on a focused pad plays it once (Space is the sustain pedal).
        button.addEventListener('click', event => {
          if (event.detail !== 0 || modeKey(key)) { renderLit(); return; }
          const code = 'click:' + pad.code;
          apply(instrument.down(code, key)); apply(instrument.up(code)); renderLit();
        });
        padButtons.push(button);
        return button;
  }
  /** The drum pads in the editor's order: 1 2 3 / 4 5 6 / 7 8 9, then − + >. */
  function buildDrumPads() {
    const box = $('drum-pads');
    const pad = (signature, label, onDown, onUp) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pad drum';
      button.dataset.signature = signature;
      button.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.preventDefault();
        start();
        const id = 'pointer:' + event.pointerId;
        try { button.setPointerCapture(event.pointerId); } catch { /* the pointer is already gone */ }
        pressed.set(id, signature);
        onDown(id, event);
        renderLit();
      });
      const end = event => {
        const id = 'pointer:' + event.pointerId;
        if (!pressed.has(id)) return;
        pressed.delete(id); onUp(id); renderLit();
      };
      button.addEventListener('pointerup', end);
      button.addEventListener('pointercancel', end);
      button.addEventListener('click', event => {
        if (event.detail !== 0) return;
        onDown('click', event); onUp('click'); renderLit();
      });
      button.addEventListener('contextmenu', event => event.preventDefault());
      padButtons.push(button);
      box.append(button);
      return button;
    };
    for (const drum of P.DRUM_KIT) {
      const button = pad('drum:' + drum.digit, drum.name, (id, event) => drumDown(id, drum, event.shiftKey), drumUp);
      button.dataset.digit = drum.digit;
      button.innerHTML = '<b></b><span></span>';
    }
    for (const mod of P.DRUM_MODIFIERS) {
      const button = pad('mod:' + mod.id, mod.name, id => modDown(id, mod.id, true), modUp);
      button.classList.add('modifier');
      button.dataset.modifier = mod.id;
      button.title = mod.name + ' (' + mod.keys + ') — hold while striking, or tap to latch';
      button.setAttribute('aria-label', mod.name);
      button.innerHTML = '<b>' + mod.id + '</b>';
    }
    renderDrumPads();
  }
  /** Each pad shows what it plays now, with − / + / > applied, as the editor does. */
  let drumLook = '';
  function renderDrumPads() {
    const mods = drumModifiers();
    const look = mods.alteration + '|' + mods.accent + '|' + drumLatch.alteration + '|' + drumLatch.accent;
    if (look === drumLook) return;
    drumLook = look;
    for (const button of document.querySelectorAll('#drum-pads .pad[data-digit]')) {
      const strike = P.drumStrike(P.DRUM_KIT[button.dataset.digit - 1], mods.alteration, mods.accent);
      button.querySelector('b').textContent = button.dataset.digit + strike.text;
      button.querySelector('span').textContent = strike.name;
      button.title = strike.name + ' (' + button.dataset.digit + ')';
      button.setAttribute('aria-label', strike.name);
    }
    for (const button of document.querySelectorAll('#drum-pads .pad[data-modifier]')) {
      const id = button.dataset.modifier;
      button.setAttribute('aria-pressed', String(id === '>' ? mods.accent : drumLatch.alteration === id));
    }
  }
  let capsByCode, litCodes = new Set();
  function renderLit() {
    const lit = new Set(pressed.values());
    if (instrument.pathShift) lit.add('path:' + instrument.pathShift);
    if (instrument.pathV) lit.add('path:' + instrument.pathV);
    if (instrument.seventhShift) lit.add('seventh:' + instrument.seventhShift);
    if (instrument.figureShift) lit.add('figure:' + instrument.figureShift);
    if (state.arp) lit.add('arpeggiator:');
    if (pedal.latched) lit.add('pedal:');
    if (instrument.autoOctave) lit.add('autoOctave:');
    // A fixed ♯ or ♭ stays lit until it is tapped again.
    if (instrument.baseAlter) lit.add(P.keySignature({ kind: 'accidental', delta: instrument.baseAlter }));
    renderScaleMode();
    const codes = new Set(pressed.keys()), de = document.body.classList.contains('kb-de');
    if (instrument.autoOctave && state.mode === 'chords') codes.add('KeyO');
    for (const b of padButtons) {
      const on = lit.has(b.dataset.signature);
      b.classList.toggle('active', on);
      // A selector that stays on (p g v ' " and the bass figures) keeps its key lit on the keyboard picture too.
      if (on && b.dataset.cap) codes.add(de && b.dataset.capDe || b.dataset.cap);
    }
    if (!capsByCode) {
      capsByCode = new Map();
      for (const cap of document.querySelectorAll('.cap[data-code]')) capsByCode.set(cap.dataset.code, [...(capsByCode.get(cap.dataset.code) || []), cap]);
    }
    for (const code of new Set([...litCodes, ...codes])) {
      if (litCodes.has(code) !== codes.has(code)) for (const cap of capsByCode.get(code) || []) cap.classList.toggle('active', codes.has(code));
    }
    litCodes = codes;
  }
  // --- Rendering -------------------------------------------------------------
  function renderStatus() {
    const scale = P.SCALES.find(s => s.id === state.scale);
    const octave = (instrument.baseOctave > 0 ? '+' : '') + instrument.baseOctave;
    $('scale').textContent = tr(scale.name);
    $('scale-pattern').textContent = P.scalePattern(state.scale);
    $('octave').textContent = octave;
    $('color').textContent = tr(P.CHORD_COLORS.find(c => c.level === state.colorLevel).name);
    $('arp').checked = state.arp;
    $('key').value = state.key.name;
    $('voicing').value = state.voicing;
    $('chip-key').textContent = state.key.name;
    $('chip-scale').textContent = tr(scale.name).replace(/ \(.*\)/, '');
    $('chip-octave').textContent = tr('Oct {0}', octave) + (instrument.autoOctave ? ' ' + tr('auto') : '');
    $('chip-voicing').textContent = tr({ close: 'Close', smart: 'Smart', power: 'Power' }[state.voicing]);
    $('chip-color').textContent = tr(P.CHORD_COLORS.find(c => c.level === state.colorLevel).name);
    $('chip-color').hidden = state.colorLevel === 0;
    $('chip-arp').hidden = !state.arp;
    $('chip-rec').hidden = !recording();
    document.body.classList.toggle('step-mode', state.stepMode);
    for (const b of document.querySelectorAll('[data-step-mode]')) {
      b.setAttribute('aria-pressed', String(state.stepMode));
      b.textContent = tr(state.stepMode ? 'Stop step recording' : 'Step record');
    }
    const drums = state.mode === 'drums';
    document.body.classList.toggle('drums', drums);
    for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
    for (const id of ['chip-key', 'chip-scale', 'chip-octave', 'chip-voicing']) $(id).hidden = drums;
    $('chip-drums').hidden = !drums;
  }
  function scriptText() {
    const head = '# TonalPad sketch\n<tempo=' + state.tempo + '> <4/4> <1=' + (stepsStart || state.key.name) + '>'
      + (state.voicing === 'smart' ? ' <voicing=full>' : '');
    const pads = steps.some(s => !s.tag) ? '\n<1> ' + P.stepsText(steps) : '';
    const drums = drumSteps.length ? '\n<drum>\n<d> ' + P.drumStepsText(drumSteps) : '';
    return head + pads + drums;
  }
  function renderSteps() {
    $('script').value = hasSteps() ? scriptText() : '';
    const list = track().filter(s => !s.tag), beats = list.reduce((sum, s) => sum + s.beats, 0);
    const bars = beats / 4;
    $('step-count').textContent = list.length
      ? tr(list.length === 1 ? '{0} step' : '{0} steps', list.length) + ' · ' + tr(bars === 1 ? '{0} bar' : '{0} bars', Number.isInteger(bars) ? bars : bars.toFixed(2))
      : tr(!state.stepMode ? 'No steps yet — press Step record, then play' : state.mode === 'drums' ? 'Recording — play 1–9' : 'Recording — play a chord or note');
    $('step-list').replaceChildren(...list.slice(-24).map(s => {
      const li = document.createElement('li');
      li.textContent = state.mode === 'drums' ? P.drumRhythm(s.text, s.beats) : P.rhythmText(s.text, s.beats);
      return li;
    }));
    renderPlaying();
  }
  function renderPlaying() {
    for (const b of document.querySelectorAll('[data-play]')) {
      b.textContent = playing() ? '■' : '▶';
      b.setAttribute('aria-label', tr(playing() ? 'Stop' : 'Play the steps'));
    }
    const items = [...$('step-list').children], total = track().filter(s => !s.tag).length;
    const first = total - items.length;
    items.forEach((li, i) => li.classList.toggle('now', first + i === playIndex));
  }

  // --- Audio start (browsers need a user gesture) -----------------------------
  let starting = false;
  /** Start the sound on a user gesture; until it runs (phones), every touch or key tries again. */
  function start() {
    if (synth.running || starting) return;
    starting = true;
    synth.start().then(() => {
      // Piano first; the drum kit follows a little later, or at once when Drums is open.
      if (state.mode === 'drums') synth.drums.load(synth.ctx); else setTimeout(() => synth.drums.load(synth.ctx), 3000);
    }).catch(() => {}).finally(() => { starting = false; });
  }
  for (const type of ['pointerup', 'touchend', 'keydown']) document.addEventListener(type, () => start(), { capture: true, passive: true });
  const notice = text => { $('notice').textContent = tr(text); };

  // --- Export ---------------------------------------------------------------
  function download(name, data, type) {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
  function saveMidi() {
    if (!hasSteps()) { notice('Record some steps first.'); return; }
    download('tonal-pad-' + stamp() + '.mid', P.midiFile(steps, { tempo: state.tempo, channel: midi.channel, velocity: midi.velocity, drums: drumSteps }), 'audio/midi');
    notice('MIDI file saved. Drag it onto a track in your DAW.');
  }
  function openEditor() {
    if (!hasSteps()) { notice('Record some steps first.'); return; }
    // The editor opens #start=… as an editable copy with notation, playback and export.
    root.open(EDITOR + '?lang=' + lang + '#start=' + encodeURIComponent(scriptText()), '_blank', 'noopener');
  }

  // --- Controls --------------------------------------------------------------
  const on = (id, type, fn) => $(id).addEventListener(type, fn);
  function bindControls() {
    on('key', 'change', e => setKey(e.target.value));
    on('scale-prev', 'click', () => setScale(P.stepScale(state.scale, -1)));
    on('scale-next', 'click', () => setScale(P.stepScale(state.scale, 1)));
    on('octave-down', 'click', () => apply(instrument.setOctave(instrument.baseOctave - 1)));
    on('octave-up', 'click', () => apply(instrument.setOctave(instrument.baseOctave + 1)));
    on('color-down', 'click', () => setColor(state.colorLevel - 1));
    on('color-up', 'click', () => setColor(state.colorLevel + 1));
    on('voicing', 'change', e => setVoicing(e.target.value));
    on('auto-octave', 'change', e => setAutoOctave(e.target.checked));
    on('arp', 'change', e => { start(); setArp(e.target.checked); renderLit(); });
    on('arp-pattern', 'change', e => { state.arpPattern = e.target.value; });
    on('arp-rate', 'change', e => { state.arpRate = Number(e.target.value); });
    on('tempo', 'change', e => { state.tempo = Math.max(30, Math.min(240, Number(e.target.value) || 100)); e.target.value = state.tempo; renderSteps(); });
    on('velocity', 'input', e => { midi.velocity = Number(e.target.value); $('velocity-value').textContent = e.target.value; });
    on('synth', 'change', e => { start(); midiMute.user(); setSound(e.target.checked); });
    on('tone', 'change', e => { synth.tone = e.target.value; });
    for (const b of document.querySelectorAll('[data-sound]')) b.addEventListener('click', () => { start(); midiMute.user(); setSound(!synthOn); });
    setSound(synthOn);
    on('connect', 'click', async () => {
      start();
      try {
        fillPorts(await midi.open());
        midi.onPorts = fillPorts;
        notice(midi.ports().length ? 'MIDI is ready. Choose an output.' : 'MIDI is ready, but no output was found. Connect a device or start a virtual MIDI port, then it appears here.');
      } catch (error) { notice(error.message); }
    });
    on('output', 'change', e => {
      router.release(midi);
      midi.select(e.target.value);
      followPort();
      renderMidi();
      notice(midi.ready ? tr('Sending to {0}, channel {1}.', e.target.selectedOptions[0].textContent, midi.channel + 1) : 'MIDI out is off.');
    });
    on('channel', 'change', e => { router.release(midi); midi.channel = Number(e.target.value) - 1; renderMidi(); });
    on('panic', 'click', () => { releaseAll(); arpStop(); stopPlay(); stopDemo(); router.panic(); midi.send([0xb0 | P.DRUM_CHANNEL, 123, 0]); });

    for (const b of document.querySelectorAll('[data-step-mode]')) b.addEventListener('click', () => setStepMode(!state.stepMode));
    for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => { start(); setMode(b.dataset.mode); });
    for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', play);
    for (const b of document.querySelectorAll('[data-save-midi]')) b.addEventListener('click', saveMidi);
    for (const b of document.querySelectorAll('[data-open-editor]')) b.addEventListener('click', openEditor);
    for (const b of document.querySelectorAll('[data-length]')) b.addEventListener('click', () => setLength(Number(b.dataset.length)));
    on('rest', 'click', addRest);
    on('undo', 'click', removeStep);
    on('clear', 'click', () => {
      if (hasSteps() && !root.confirm(tr('Clear all recorded steps, pads and drums?'))) return;
      stopPlay(); steps.length = 0; drumSteps.length = 0; stepsStart = stepsKey = undefined; renderSteps();
    });
    on('copy', 'click', async () => {
      if (!hasSteps()) { notice('Record some steps first.'); return; }
      try { await navigator.clipboard.writeText(scriptText()); notice('Copied. Paste it into the TonalScript editor.'); }
      catch { $('script').focus(); $('script').select(); notice('Copy the selected text with Ctrl+C or ⌘C.'); }
    });
    const openMini = () => {
      const url = new URL(root.location.href);
      url.searchParams.set('mini', '1');
      url.hash = '';
      const win = root.open(url.href, 'tonal-pad-mini', 'popup,width=620,height=640');
      if (!win) notice('The browser blocked the mini window. Allow pop-ups for this page, or add ?mini to the address.');
    };
    on('mini-open', 'click', openMini);
    on('demo', 'click', demo);
    on('mini-full', 'click', () => {
      const url = new URL(root.location.href);
      url.searchParams.delete('mini');
      root.open(url.href, '_blank');
    });
  }
  /** Studio (dark), Paper, Mint and Pink; the choice is remembered in this browser. */
  function setTheme(name) {
    document.documentElement.dataset.theme = name;
    for (const b of document.querySelectorAll('[data-theme-choice]')) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === name));
    try { localStorage.setItem('tonal-pad-theme', name); } catch { /* storage may be off */ }
  }
  /** The key guide: US (also Korean, the same keys) or German QWERTZ; remembered in this browser. */
  function setKeyboard(name, remember = true) {
    document.body.classList.toggle('kb-de', name === 'de');
    for (const b of document.querySelectorAll('[data-kb]')) b.setAttribute('aria-pressed', String(b.dataset.kb === name));
    if (remember) try { localStorage.setItem('tonal-pad-keyboard', name); } catch { /* storage may be off */ }
    renderLit();
  }
  function initKeyboard() {
    let saved;
    try { saved = localStorage.getItem('tonal-pad-keyboard'); } catch { /* storage may be off */ }
    setKeyboard(saved || (/^de\b/i.test(navigator.language || '') ? 'de' : 'us'), false);
    // Chrome and Edge can name the layout: on QWERTZ the key at US Y types z.
    if (!saved && navigator.keyboard && navigator.keyboard.getLayoutMap) {
      navigator.keyboard.getLayoutMap().then(map => { if (map.get('KeyY') === 'z') setKeyboard('de', false); }).catch(() => {});
    }
  }
  /** A chosen port mutes the built-in sound; Off or a lost port brings it back if the port muted it. */
  function followPort() {
    const sound = midiMute.port(midi.ready, synthOn);
    if (sound !== undefined) setSound(sound);
  }
  function fillPorts(ports) {
    const select = $('output'), current = select.value;
    select.replaceChildren(new Option(tr('Off'), ''), ...ports.map(p => new Option(p.name, p.id)));
    select.value = ports.some(p => p.id === current) ? current : '';
    select.disabled = false;
    if (current && !ports.some(p => p.id === current)) { midi.select(''); followPort(); notice('The MIDI output was disconnected.'); }
    renderMidi();
  }
  /** Fetch a language file, next to i18n.js and with its version. Without it the page stays in English. */
  let wanted;
  function loadLang(next, done) {
    const script = document.createElement('script');
    script.src = document.querySelector('script[src*="src/i18n.js"]').src.replace('i18n.js', 'lang/' + next + '.js');
    script.onload = script.onerror = () => { script.remove(); done(); };
    document.head.append(script);
  }
  /** Show the page in a language; the static text, the pad titles and everything the scripts write. */
  function setLang(next, remember) {
    wanted = next;
    if (!P.i18n.ready(next)) {
      loadLang(next, () => { if (wanted === next) P.i18n.ready(next) ? setLang(next, remember) : setLang('en', false); });
      return;
    }
    lang = next;
    if (remember) {
      try { localStorage.setItem('tonal-pad-lang', next); } catch { /* storage may be off */ }
      const url = new URL(root.location.href);
      url.searchParams.set('lang', next);
      try { root.history.replaceState(null, '', url.href); } catch { /* The current page still uses the selected language. */ }
    }
    document.documentElement.lang = next;
    document.title = tr(mini ? 'TonalPad mini' : 'TonalPad — your keyboard is a MIDI instrument');
    $('lang').value = next;
    const manual = document.querySelector('.manual-link');
    if (manual) manual.href = next === 'en' ? 'manual.html' : 'manual.' + next + '.html';
    P.i18n.apply(next, document.body);
    setSound(synthOn); renderStatus(); renderSteps(); renderMidi(); renderDrumPads();
    $('demo').textContent = tr(demoTimer !== undefined ? '■ Stop demo' : '▶ Hear a demo');
    $('notice').textContent = '';
    if (!P.MidiOut.supported) notice('This browser has no Web MIDI, so only the built-in sound plays. For MIDI out use Chrome or Edge on a computer, or a Web MIDI browser app on iPhone and iPad.');
  }
  function renderMidi() {
    const chip = $('chip-midi');
    chip.textContent = midi.ready ? 'MIDI → ' + $('output').selectedOptions[0].textContent + ' · ch ' + (midi.channel + 1) : tr('MIDI off');
    chip.classList.toggle('on', midi.ready);
  }

  function init() {
    document.body.classList.toggle('mini', mini);
    for (let c = 1; c <= 16; c++) $('channel').append(new Option(String(c), String(c)));
    if (!P.MidiOut.supported) $('connect').disabled = true;
    for (const b of document.querySelectorAll('[data-theme-choice]')) b.addEventListener('click', () => setTheme(b.dataset.themeChoice));
    setTheme(document.documentElement.dataset.theme || 'studio');
    for (const b of document.querySelectorAll('[data-kb]')) b.addEventListener('click', () => setKeyboard(b.dataset.kb));
    initKeyboard();
    buildPads(); buildDrumPads(); bindControls(); setLength(1); renderStatus(); renderSteps(); renderLit(); renderMidi();
    on('lang', 'change', e => setLang(e.target.value, true));
    setLang(lang, false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
