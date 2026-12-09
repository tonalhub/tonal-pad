// SPDX-License-Identifier: MIT
/*
 * Tonal Pad: smart voicing for live playing.
 * Each new chord takes the four-voice position closest to the chord before it:
 * the bass on the root (or the figure's bass), three upper voices that keep common
 * tones and move by small steps. A held top note stays on top. Parallel fifths and
 * octaves, a doubled third and wide spacing cost extra. This is a simple
 * chord-to-chord choice for playing, not the TonalScript editor's phrase optimizer.
 */
(function (root) {
  const pc = n => ((n % 12) + 12) % 12;

  /** Every way to voice the chord: { bass, upper: [low, mid, top] } in MIDI. */
  function candidates(pcs, bassPc, top, octave) {
    const shift = 12 * octave, list = [];
    const upperRange = [];
    for (let m = 50 + shift; m <= 81 + shift; m++) if (pcs.includes(pc(m))) upperRange.push(m);
    for (let bass = 36 + shift; bass <= 57 + shift; bass++) {
      if (pc(bass) !== bassPc) continue;
      const above = upperRange.filter(m => m > bass);
      for (let i = 0; i < above.length; i++) for (let j = i + 1; j < above.length; j++) for (let k = j + 1; k < above.length; k++) {
        const upper = [above[i], above[j], above[k]];
        if (top !== undefined && upper[2] !== top) continue;
        if (upper[1] - upper[0] > 12 || upper[2] - upper[1] > 12 || upper[0] - bass > 24) continue;
        const present = new Set([bass, ...upper].map(pc));
        if (!pcs.every(p => present.has(p))) continue;
        list.push({ bass, upper });
      }
    }
    return list;
  }

  function cost(c, prev, thirdPc, octave) {
    const now = [c.bass, ...c.upper], before = [prev[0], ...prev.slice(-3)];
    let total = Math.abs(c.bass - before[0]) * 0.6;
    for (let i = 1; i < 4; i++) total += Math.abs(now[i] - before[i]);
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      const was = pc(before[b] - before[a]), is = pc(now[b] - now[a]);
      const moved = now[a] !== before[a] && Math.sign(now[a] - before[a]) === Math.sign(now[b] - before[b]);
      if (moved && was === is && (is === 7 || is === 0)) total += 8;
    }
    if (now.filter(m => pc(m) === thirdPc).length > 1) total += 3;
    // Keyboard style: upper voices within about an octave, the bass not far below them.
    total += Math.max(0, c.upper[2] - c.upper[0] - 12) * 1.5 + Math.max(0, c.upper[0] - c.bass - 19) * 0.5;
    total += Math.max(0, c.upper[2] - (79 + 12 * octave)) + Math.max(0, (62 + 12 * octave) - c.upper[2]) * 0.5;
    total += Math.max(0, (40 + 12 * octave) - c.bass) * 0.5;
    return total;
  }

  /**
   * Sounding pitches (spelled, low to high) of a chord token, voiced to follow `previous`
   * (the MIDI notes of the chord before). Without a previous chord, the close position.
   */
  function smartPitches(text, key, octave, previous) {
    const parts = root.TonalPad.chordParts(text, key);
    if (!parts) return [];
    const close = parts.pitches;
    const spelled = new Map(close.map(t => [pc(t.midi), t]));
    spelled.set(pc(parts.root.midi), parts.root);
    const placed = midi => { const t = spelled.get(pc(midi)); return { ...t, midi, octave: t.octave + (midi - t.midi) / 12 }; };
    const closeAt = () => close.map(t => placed(t.midi + 12 * (parts.soprano ? 0 : octave)));
    // The first chord follows a balanced C major position in the chosen octave.
    if (!previous || previous.length < 3) previous = [48, 60, 64, 67].map(m => m + 12 * (parts.soprano ? 0 : octave));
    const pcs = [...spelled.keys()].filter(p => close.some(t => pc(t.midi) === p));
    if (pcs.length > 4) return closeAt();
    const bassPc = parts.figure ? pc(close[0].midi) : pc(parts.root.midi);
    const top = parts.soprano ? close[close.length - 1].midi : undefined;
    const third = close.find(t => [3, 4].includes(pc(t.midi - parts.root.midi)));
    const prev = [...previous].sort((a, b) => a - b);
    let best, bestCost = Infinity;
    for (const c of candidates(pcs, bassPc, top, parts.soprano ? 0 : octave)) {
      const value = cost(c, prev, third ? pc(third.midi) : -1, parts.soprano ? 0 : octave);
      if (value < bestCost) { best = c; bestCost = value; }
    }
    return best ? [best.bass, ...best.upper].map(placed) : closeAt();
  }

  root.TonalPad = Object.assign(root.TonalPad || {}, { smartPitches });
})(typeof window !== 'undefined' ? window : globalThis);
