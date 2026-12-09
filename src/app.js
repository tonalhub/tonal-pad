// SPDX-License-Identifier: MIT
// Tonal Pad — wiring: keys and pads in; sound, MIDI, labels, step recording and text out.
(function (root) {
  'use strict';
  const P = root.TonalPad;
  const $ = id => document.getElementById(id);
  const EDITOR = 'https://app.tonalscript.com/';
  const mini = new URLSearchParams(root.location.search).has('mini');

  // --- State -----------------------------------------------------------------
  const state = {
    key: P.readKey('C'), scale: 'Ion', colorLevel: 0, voicing: 'close',
    arp: false, arpPattern: 'up', arpRate: 8, tempo: 100, record: true, length: 1, mode: 'chords', playOnly: false,
  };
  const midi = new P.MidiOut(), synth = new P.Synth();
  let synthOn = true;
  const outputs = () => [...(synthOn ? [synth] : []), ...(midi.ready ? [midi] : [])];
  const router = new P.NoteRouter(outputs);
  const drumSynth = new P.DrumSynth(synth);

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
      const old = sounds.get(action.id);
      if (action.type === 'off') {
        if (action.separate) finishGesture();
        if (!old) continue;
        sounds.delete(action.id);
        if (!state.arp) router.off(old.notes);
        continue;
      }
      // New notes first, so notes the old and new chord share keep sounding.
      if (!state.arp) { router.on(action.notes); if (old) router.off(old.notes); }
      sounds.set(action.id, { notes: action.notes, atom: action.atom });
      if (action.chord) { gesture.chord = action.atom; gesture.chordNotes = action.notes; lastChord = action.notes; }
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
  // Hold a modifier while striking, or tap a modifier pad alone to latch it.
  let drumGesture = [];
  const drumsHeld = new Set();
  const drumMods = new Map(); // id → { modifier, used, latchable, shifted }
  const drumLatch = { alteration: '', accent: false };
  function drumModifiers() {
    const held = [...drumMods.values()];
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
    state.mode = mode;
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
    $('played-notes').textContent = [...notes].sort((a, b) => a - b).map(noteName).join(' ');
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
    if (on) { for (const s of sounds.values()) router.off(s.notes); state.arp = true; arpUpdate(); }
    else { state.arp = false; arpStop(); for (const s of sounds.values()) router.on(s.notes); }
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
  let demoTimer, demoNotes = [];
  function demo() {
    if (demoTimer !== undefined) { stopDemo(); return; }
    start(); stopPlay();
    let i = 0;
    $('demo').textContent = '■ Stop demo';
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
    $('demo').textContent = '▶ Hear a demo';
  }

  // --- Modes -----------------------------------------------------------------
  function setScale(id) { state.scale = id; apply(instrument.setScale(P.SCALES.find(s => s.id === id).alters)); }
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
  function stepLength(direction) {
    const i = P.LENGTHS.findIndex(l => l.beats === state.length);
    setLength(P.LENGTHS[Math.max(0, Math.min(P.LENGTHS.length - 1, i + direction))].beats);
  }
  function setRecord(on) { state.record = on; renderStatus(); }
  /** Play only: both pads just play; the step recorder is hidden and records nothing. */
  const recording = () => state.record && !state.playOnly;
  function setPlayOnly(on) {
    if (on && playing()) stopPlay();
    state.playOnly = on;
    try { localStorage.setItem('tonal-pad-play-only', on ? '1' : ''); } catch { /* storage may be off */ }
    renderStatus();
  }
  function setVoicing(value) { state.voicing = value; lastChord = undefined; apply(instrument.refresh()); renderStatus(); renderSteps(); }
  /** Keys that change a mode rather than play. Returns true when handled. */
  function modeKey(key) {
    if (key.kind === 'scale') { setScale(P.stepScale(state.scale, key.step)); return true; }
    if (key.kind === 'scaleMode') { setScale(P.toggleScaleMode(state.scale)); return true; }
    if (key.kind === 'color') { setColor(state.colorLevel + key.step); return true; }
    if (key.kind === 'arpeggiator') { setArp(!state.arp); return true; }
    return false;
  }
  /** Recorder keys: R record, Space rest, Backspace remove, [ ] step length, Enter play. */
  function recorderKey(event) {
    if (state.playOnly) return false;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    switch (event.code) {
      // On the drum pad R is the ride, as in the editor; Rec stays on its button.
      case 'KeyR': if (state.mode === 'drums') return false; setRecord(!state.record); return true;
      case 'Space': addStep({ text: '0', notes: [], beats: state.length }); return true;
      case 'Backspace': removeStep(); return true;
      case 'BracketLeft': stepLength(-1); return true;
      case 'BracketRight': stepLength(1); return true;
      case 'Enter': play(); return true;
      default: return false;
    }
  }

  // --- Input: computer keyboard ---------------------------------------------
  const pressed = new Map(); // code → signature of the pad to light
  const typing = el => el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
  document.addEventListener('keydown', event => {
    if (typing(event.target) || event.isComposing) return;
    // Space and Enter on a focused button press that button.
    if ((event.code === 'Space' || event.code === 'Enter') && event.target && event.target.tagName === 'BUTTON') return;
    if (event.code === 'Backquote' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) { flashKey(event.code); setMode(state.mode === 'drums' ? 'chords' : 'drums'); }
      return;
    }
    if (recorderKey(event)) { event.preventDefault(); if (!event.repeat) { start(); flashKey(event.code); } return; }
    if (state.mode === 'drums') {
      const hit = P.drumKey(event);
      if (!hit) return;
      event.preventDefault();
      if (event.repeat) return;
      start();
      if (hit.modifier) { pressed.set(event.code, 'mod:' + hit.modifier); modDown(event.code, hit.modifier, false, hit.shifted); }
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
    if (!pressed.has(event.code)) return;
    pressed.delete(event.code);
    if (drumsHeld.has(event.code)) { drumUp(event.code); renderLit(); return; }
    if (drumMods.has(event.code)) { modUp(event.code); renderLit(); return; }
    apply(instrument.up(event.code));
    renderLit();
  });
  const releaseAll = () => { pressed.clear(); drumsHeld.clear(); drumMods.clear(); commitDrums(); apply(instrument.releaseAll()); renderLit(); };
  root.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  // --- Input: on-screen pads -------------------------------------------------
  const padButtons = [];
  function buildPads() {
    const box = $('pads');
    P.PAD_ROWS.forEach((row, r) => {
      const line = document.createElement('div');
      line.className = 'pad-row row-' + r;
      for (const pad of row) {
        const key = P.padKey(pad), button = document.createElement('button');
        button.type = 'button';
        button.className = 'pad ' + pad.tone + (pad.label === '♭' || pad.label === '♯' ? ' accidental' : '');
        button.textContent = pad.label;
        button.title = pad.title;
        button.setAttribute('aria-label', pad.title);
        button.dataset.signature = P.keySignature(key);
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
          apply(instrument.up(code));
          renderLit();
        };
        button.addEventListener('pointerup', end);
        button.addEventListener('pointercancel', end);
        // Keyboard users: Enter / Space on a focused pad plays it once.
        button.addEventListener('click', event => {
          if (event.detail !== 0 || modeKey(key)) { renderLit(); return; }
          const code = 'click:' + pad.code;
          apply(instrument.down(code, key)); apply(instrument.up(code)); renderLit();
        });
        padButtons.push(button);
        line.append(button);
      }
      box.append(line);
    });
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
  function renderDrumPads() {
    const mods = drumModifiers();
    for (const button of document.querySelectorAll('#drum-pads .pad[data-digit]')) {
      const strike = P.drumStrike(P.DRUM_KIT[button.dataset.digit - 1], mods.alteration, mods.accent);
      button.querySelector('b').textContent = button.dataset.digit + strike.text;
      button.querySelector('span').textContent = strike.name;
      button.title = strike.name + ' (' + button.dataset.digit + ')';
      button.setAttribute('aria-label', strike.name);
    }
    for (const button of document.querySelectorAll('#drum-pads .pad[data-modifier]')) {
      const id = button.dataset.modifier;
      button.setAttribute('aria-pressed', String(id === '>' ? drumLatch.accent : drumLatch.alteration === id));
    }
  }
  function renderLit() {
    const lit = new Set(pressed.values());
    if (instrument.pathShift) lit.add('path:' + instrument.pathShift);
    if (instrument.pathV) lit.add('path:' + instrument.pathV);
    if (instrument.seventhShift) lit.add('seventh:' + instrument.seventhShift);
    if (state.arp) lit.add('arpeggiator:');
    for (const b of padButtons) b.classList.toggle('active', lit.has(b.dataset.signature));
    const codes = new Set(pressed.keys());
    for (const cap of document.querySelectorAll('.cap[data-code]')) cap.classList.toggle('active', codes.has(cap.dataset.code));
  }
  function flashKey(code) {
    const cap = document.querySelector('.cap[data-code="' + code + '"]');
    if (!cap) return;
    cap.classList.add('active');
    setTimeout(() => cap.classList.remove('active'), 150);
  }

  // --- Rendering -------------------------------------------------------------
  function renderStatus() {
    const scale = P.SCALES.find(s => s.id === state.scale);
    const octave = (instrument.baseOctave > 0 ? '+' : '') + instrument.baseOctave;
    $('scale').textContent = scale.name;
    $('scale-pattern').textContent = P.scalePattern(state.scale);
    $('octave').textContent = octave;
    $('color').textContent = P.CHORD_COLORS.find(c => c.level === state.colorLevel).name;
    $('arp').checked = state.arp;
    $('key').value = state.key.name;
    $('voicing').value = state.voicing;
    for (const b of document.querySelectorAll('[data-record]')) b.setAttribute('aria-pressed', String(state.record));
    $('chip-key').textContent = state.key.name;
    $('chip-scale').textContent = scale.name.replace(/ \(.*\)/, '');
    $('chip-octave').textContent = 'Oct ' + octave;
    $('chip-voicing').textContent = { close: 'Close', smart: 'Smart', power: 'Power' }[state.voicing];
    $('chip-color').textContent = P.CHORD_COLORS.find(c => c.level === state.colorLevel).name;
    $('chip-color').hidden = state.colorLevel === 0;
    $('chip-arp').hidden = !state.arp;
    $('chip-rec').hidden = !recording();
    document.body.classList.toggle('play-only', state.playOnly);
    for (const b of document.querySelectorAll('[data-play-only]')) b.setAttribute('aria-pressed', String(state.playOnly));
    const drums = state.mode === 'drums';
    document.body.classList.toggle('drums', drums);
    for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
    for (const id of ['chip-key', 'chip-scale', 'chip-octave', 'chip-voicing']) $(id).hidden = drums;
    for (const drum of P.DRUM_KIT) {
      const small = document.querySelector('.cap[data-code="Digit' + drum.digit + '"] small');
      if (!small) continue;
      small.dataset.chord = small.dataset.chord || small.textContent;
      small.textContent = drums ? drum.name.toLowerCase() : small.dataset.chord;
    }
    $('chip-drums').hidden = !drums;
    for (const cap of document.querySelectorAll('.cap[data-drum]')) {
      cap.classList.toggle('blank', !drums);
      cap.querySelector('small').textContent = drums ? cap.dataset.drum : '';
    }
  }
  function scriptText() {
    const head = '# Tonal Pad sketch\n<tempo=' + state.tempo + '> <4/4> <1=' + (stepsStart || state.key.name) + '>'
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
      ? list.length + (list.length === 1 ? ' step · ' : ' steps · ') + (Number.isInteger(bars) ? bars : bars.toFixed(2)) + (bars === 1 ? ' bar' : ' bars')
      : (state.mode === 'drums' ? 'No drum steps yet — play 1–9 to record' : 'No steps yet — play to record');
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
      b.setAttribute('aria-label', playing() ? 'Stop' : 'Play the steps');
    }
    const items = [...$('step-list').children], total = track().filter(s => !s.tag).length;
    const first = total - items.length;
    items.forEach((li, i) => li.classList.toggle('now', first + i === playIndex));
  }

  // --- Audio start (browsers need a user gesture) -----------------------------
  let started = false;
  function start() {
    if (started) return;
    started = true;
    synth.start().catch(() => { synthOn = false; $('synth').checked = false; notice('This browser blocked sound. Use MIDI out, or reload and press a pad.'); });
  }
  const notice = text => { $('notice').textContent = text; };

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
    root.open(EDITOR + '#start=' + encodeURIComponent(scriptText()), '_blank', 'noopener');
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
    on('auto-octave', 'change', e => { instrument.autoOctave = e.target.checked; });
    on('arp', 'change', e => { start(); setArp(e.target.checked); renderLit(); });
    on('arp-pattern', 'change', e => { state.arpPattern = e.target.value; });
    on('arp-rate', 'change', e => { state.arpRate = Number(e.target.value); });
    on('tempo', 'change', e => { state.tempo = Math.max(30, Math.min(240, Number(e.target.value) || 100)); e.target.value = state.tempo; renderSteps(); });
    on('velocity', 'input', e => { midi.velocity = Number(e.target.value); $('velocity-value').textContent = e.target.value; });
    on('synth', 'change', e => {
      start();
      if (!e.target.checked) router.release(synth);
      synthOn = e.target.checked;
    });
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
      // With a MIDI port chosen, the DAW usually makes the sound: mute the built-in synth.
      if (midi.ready && synthOn) { router.release(synth); synthOn = false; $('synth').checked = false; }
      renderMidi();
      notice(midi.ready ? 'Sending to ' + e.target.selectedOptions[0].textContent + ', channel ' + (midi.channel + 1) + '.' : 'MIDI out is off.');
    });
    on('channel', 'change', e => { router.release(midi); midi.channel = Number(e.target.value) - 1; renderMidi(); });
    on('panic', 'click', () => { releaseAll(); arpStop(); stopPlay(); stopDemo(); router.panic(); midi.send([0xb0 | P.DRUM_CHANNEL, 123, 0]); });

    for (const b of document.querySelectorAll('[data-record]')) b.addEventListener('click', () => setRecord(!state.record));
    for (const b of document.querySelectorAll('[data-play-only]')) b.addEventListener('click', () => setPlayOnly(!state.playOnly));
    for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => { start(); setMode(b.dataset.mode); });
    for (const b of document.querySelectorAll('[data-play]')) b.addEventListener('click', play);
    for (const b of document.querySelectorAll('[data-save-midi]')) b.addEventListener('click', saveMidi);
    for (const b of document.querySelectorAll('[data-open-editor]')) b.addEventListener('click', openEditor);
    for (const b of document.querySelectorAll('[data-length]')) b.addEventListener('click', () => setLength(Number(b.dataset.length)));
    on('rest', 'click', () => addStep({ text: '0', notes: [], beats: state.length }));
    on('undo', 'click', removeStep);
    on('clear', 'click', () => {
      if (hasSteps() && !root.confirm('Clear all recorded steps, pads and drums?')) return;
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
    on('mini-open-2', 'click', openMini);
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
  function fillPorts(ports) {
    const select = $('output'), current = select.value;
    select.replaceChildren(new Option('Off', ''), ...ports.map(p => new Option(p.name, p.id)));
    select.value = ports.some(p => p.id === current) ? current : '';
    select.disabled = false;
    if (current && !ports.some(p => p.id === current)) { midi.select(''); notice('The MIDI output was disconnected.'); }
    renderMidi();
  }
  function renderMidi() {
    const chip = $('chip-midi');
    chip.textContent = midi.ready ? 'MIDI → ' + $('output').selectedOptions[0].textContent + ' · ch ' + (midi.channel + 1) : 'MIDI off';
    chip.classList.toggle('on', midi.ready);
  }

  function init() {
    document.body.classList.toggle('mini', mini);
    if (mini) document.title = 'Tonal Pad mini';
    for (let c = 1; c <= 16; c++) $('channel').append(new Option(String(c), String(c)));
    if (!P.MidiOut.supported) {
      $('connect').disabled = true;
      notice('This browser has no Web MIDI, so only the built-in sound plays. For MIDI out use Chrome or Edge on a computer, or a Web MIDI browser app on iPhone and iPad.');
    }
    for (const b of document.querySelectorAll('[data-theme-choice]')) b.addEventListener('click', () => setTheme(b.dataset.themeChoice));
    setTheme(document.documentElement.dataset.theme || 'studio');
    try { state.playOnly = localStorage.getItem('tonal-pad-play-only') === '1'; } catch { /* storage may be off */ }
    buildPads(); buildDrumPads(); bindControls(); setLength(1); renderStatus(); renderSteps(); renderLit(); renderMidi();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
