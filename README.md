# TonalPad

**Your computer keyboard is a MIDI instrument.**

![TonalPad: the chord display with a Roman numeral above the pads](images/tonal-pad-paper.png)

Press `1`–`7` for scale degrees. Hold a degree and press `Shift`+`T`, `S` or `D`, and you hear the tonic,
subdominant or dominant chord under it. TonalPad sends every note to any MIDI port straight from the
browser, so your DAW, synth or notation program can play it, with nothing to install.

Every chord shows its **Roman numeral** and chord symbol as you play (I, V⁶₅, vii°⁷), and every step is
written down as [TonalScript](https://tonalscript.com) text. Save the steps as a **MIDI file** for your DAW,
or open them in the [TonalScript editor](https://app.tonalscript.com) as a score with one click.

## Chords by German function theory

The [manual](https://tonalhub.github.io/tonal-pad/manual.html) explains the principles behind the keys: every chord on the twelve roots, inversions,
the twelve scales and the Tonnetz harmony map, in English, [Korean](https://tonalhub.github.io/tonal-pad/manual.ko.html)
and [German](https://tonalhub.github.io/tonal-pad/manual.de.html).
The pad itself speaks English, Korean and German: it follows your browser's language, the language menu at the top
changes it, and `?lang=ko` or `?lang=de` in the address picks one (the homepage passes its own language this way).

TonalPad plays chords the way German *Funktionstheorie* (Riemann's function theory, taught in German-speaking
music schools) names them: by what a chord does in the key, not by its root letter. You choose a function,
and the pad builds the chord in whatever key you are in.

| Key | Function | In C major |
| --- | --- | --- |
| `T` `S` `D` | Tonic, subdominant, dominant (major) | C, F, G |
| `t` `s` `d` | The same functions as minor chords | Cm, Fm, Gm |
| `P` / `p` | *Parallele*: the relative chord, as in `Tp` | `Tp` = Am |
| `G` / `g` | *Gegenklang*: the counter chord, as in `Tg` | `Tg` = Em |
| `SP` / `dP` | The double dominant and the subdominant's subdominant (`DD` and `SS` are script grammar, not pad keys) | `SP` = D, `dP` = B♭ |
| `N` / `n` | A semitone up: the Neapolitan chord | `N` = D♭ |
| `v` / `V` | Diminished / fully diminished seventh | `Dv` = B°, `Dvv` = B°⁷ |

The Roman numeral and chord symbol are shown beside the function, so you can read each chord both ways.

- **Drum pad** ([appendix](#appendix-drum-pad)): choose **Drums** at the top for the TonalScript editor's twelve drum pads on `1`–`9`.
- **Mini controller**: a small window with just the display and the pads (and the recorder after **Step record**), to keep beside your DAW.
- **Five themes**: Studio (dark), Paper, Mint, Pink and Hub (dark with amber, the original look), remembered in your browser.
- **Smart voice leading** (on by default): each chord moves to the four-voice position nearest the one before.
- **Smart octave with `o`** (on by default): each degree sounds in the octave nearest the note before (the **Auto** box under Octave); `o` turns it on and off.
- **Bass with `Option`** (`Alt`): hold it and press `1`–`7` for a bass note one octave below, apart from the chord. Bass notes play and go to MIDI out but are not step recorded.
- **Reset with `r`**: the **Reset** pad puts octave, ♭ / ♯, scale and color back to the start and turns off a latched `p` `g` `v` `'` `"` or bass figure.
- **Piano and drum samples**: the built-in sound is a recorded grand piano, softened for a warmer tone, and a General MIDI drum kit from the MIT-licensed MuseScore General SoundFont (2.1 MB, fetched after your first key or tap; a synthesized tone plays until they arrive). Choose **Synth** under Output for a held tone.
- **Space is the sustain pedal**: as in the editor's pad, hold `Space` and released notes ring on until it lifts; tap it with nothing held to keep the pedal on, and tap again to lift it. MIDI out sends the pedal as CC64 with its note-offs, so a DAW records it as played. **Sound on / off** sets the built-in sound only.
- **Play first, record when you want**: the pads just play. Press **Step record** in the Steps panel and each chord, note or drum hit becomes a step; set its length, add rests, then open it in TonalScript or save a MIDI file.
- No install, no account, no build step, nothing sent anywhere: one HTML page, a few small scripts and the sound samples beside them.
- Works in any key: numbers are degrees, so the same fingers play in C, E♭ or F♯ minor.
- The top row does it all: `1`–`7` degrees, `8` `9` octave, `0` rest (while step recording), `-` `=` flat and sharp; `a` arpeggio.
- Any keyboard, US, UK or German: the number row and the two keys right of `0` work by position; every
  other key by the character printed on it (`;` and `:` are `Shift`+`,` and `Shift`+`.` on a German keyboard). A
  figure that a layout has only on the number row also works from the US position: on a German keyboard `Shift`+`Ä` gives `"`,
  the `-` key `/` and `Shift`+`-` `\`, and the `#` key is ♯; on a UK keyboard `Shift`+`'` gives `"` and `#` is ♯. **Keys at a glance** draws both guides: US (also Korean keyboards, which share the US keys) and German QWERTZ; it picks German for a German browser or keyboard and remembers your choice.
- Real harmony, not chord presets: German function theory (`T S D`), relations (`Tp`, `SP`), sevenths, inversions,
  diminished chords, suspensions and drop voicings, the same way TonalScript writes them.

## Try it

Open `index.html` in Chrome or Edge, or use the [hosted page](https://tonalhub.github.io/tonal-pad/). Click once on the page so the browser lets
it make sound, then play:

| You press | You hear | Written as |
| --- | --- | --- |
| `1` `2` `3` | C D E (in C major) | `1 2 3` |
| `Shift`+`T` | C major chord | `T` |
| hold `5`, then `Shift`+`D` | G major chord with G on top | `5D` |
| hold `Shift`+`D`, press `'` | G7 | `D'` |
| hold `Shift`+`S`, press `Shift`+`P` | D major, the dominant of the dominant | `SP` |
| `Shift`+`T` with `p`, in either order | A minor, the relative of C | `Tp` |
| hold `Shift`+`T`, press `,` | C major with E in the bass | `T,` |

`p` `g` `v` `'` `"` and the bass figures `.` `,` `:` `;` `/` `\` work while held with a chord, in either order
(`Tp` = `pT`, `,T` = `T,`); tap one alone and it stays on for every chord until you tap it again.

**Hear a demo** plays a short progression with its Roman numerals. **Keys at a glance** on the page shows
every key on a keyboard map. The full language is in the [TonalScript grammar](https://github.com/tonalhub/tonalscript/blob/main/grammar/GRAMMAR.md), and [the AI prompt](https://github.com/tonalhub/tonalscript/blob/main/ai/AI_PROMPT.md) lets an assistant write it for you.

## Send it to your DAW

1. Press **Connect MIDI** and allow MIDI when the browser asks.
2. Choose an **Output** and a **Channel**. The built-in sound turns off, because your DAW now makes the sound.
3. In your DAW, arm a track whose MIDI input is that port.

You need a MIDI port to send to:

- **A hardware synth or interface**: it appears in the list once it is connected.
- **macOS**: open *Audio MIDI Setup* → *Window* → *Show MIDI Studio*, double-click **IAC Driver** and tick
  *Device is online*. Choose "IAC Driver Bus 1" in TonalPad and in your DAW (Logic, GarageBand, Ableton
  Live, …).
- **Windows**: install a virtual MIDI cable such as [loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html),
  create a port, and choose it in TonalPad and in your DAW.
- **Linux**: ALSA virtual MIDI ports (`snd-virmidi`) or any software synth that exposes an input port.

**All notes off** sends *All Notes Off* and *All Sound Off* on the current channel if anything hangs.

## Browsers

| Browser | Built-in sound | MIDI out |
| --- | --- | --- |
| Chrome, Edge, Opera (desktop) | Yes | Yes |
| Firefox (desktop) | Yes | Yes, after Firefox asks to allow MIDI access |
| Safari (macOS) | Yes | No: Safari has no Web MIDI |
| iPhone and iPad | Yes | With a browser app that adds Web MIDI, such as *Web MIDI Browser* from the App Store |

Web MIDI needs a secure page: `https://`, `localhost`, or a file opened from your disk.
We have not tested every browser app on iPhone and iPad; please open an issue with what works for you.

## Mini controller

**Mini window** opens a small window (or add `?mini` to the address) with the display, the step recorder,
the pads and the MIDI output. Keep it beside your DAW: click the pads with the mouse at any time, and play
the computer keys while the mini window has focus. The browser allows pop-ups from this button; if a
pop-up blocker stops it, allow pop-ups for the page.

## Step recording

The pads only play until you press **Step record** in the Steps panel (in the mini window, at the top). The
recorder then appears above the pads, and everything you press together and release is one step, a chord or notes, with the step
length chosen in the recorder. Steps become TonalScript with rhythm, a bar line after every four beats:

```tonalscript
# TonalPad sketch
<tempo=100> <4/4> <1=C>
<1> 5T- 6Tp D_, 5_ | 3T--- |
```

A step that runs over a bar line is split there and tied. A function's `~` means sus4, so a chord held
over the bar line is written as the notes it sounded, in brackets, and tied: `T-- [1̇64] | [1̇64]~ D-- |`.

The recorder's buttons set the step length, add a rest (**Rest**, or `0` on the keyboard), remove the last step (**⌫**) and play
the steps (**▶**).

- **Save MIDI** writes a type-1 Standard MIDI File (tempo track and one note track on the chosen channel)
  that you can drag onto a track in any DAW.
- **Open in TonalScript** opens the steps in the TonalScript editor as an editable score with notation,
  chord symbols, Roman numerals, playback and export. **Copy text** copies the same text.

Octaves are written with TonalScript's dots (`1̇` an octave up, `1̣` down, `1̈` two up), as the editor shows them.
Single notes stay numbers, a chord you built with a function key keeps its function (`5D`, `Tp,`), and other
notes pressed together become a bracket chord (`[531]`). If you change key while recording, a `<1=…>` tag
marks the change. With smart voicing on, the text also asks the editor for its own smart voicing
(`<voicing=full>`); the editor optimizes whole phrases, so its chord positions can differ from the pad's.

Numbers are degrees of the major scale on the key's root, in major and minor keys alike, so in A minor the
natural-minor third is written `3b`. Choose a minor scale with `←` `→` to play it with plain numbers.

## How the chords are built

`src/harmony.js` is a self-contained engine for the functional chords the pad can play.

- A path walks the tonal net from the tonic: `D` up a fifth, `S` down a fifth, `P`/`p` and `G`/`g` to the
  parallel and counter-parallel chord, `N` up a semitone, `v` to a diminished chord (`vv` adds the
  diminished seventh). Capitals are major, small letters minor.
- The chord is voiced in close position under its top note: a held degree when you hold one, otherwise
  the chord's highest tone. A bass figure puts the chosen tone in the bass, the nearest one below.
- A held degree outside a plain triad completes it: `4T` is a suspended fourth, `7bT` adds the seventh, and
  `6T` plays the chord on 6.

**Smart voice leading** (`src/voicing.js`) chooses, for each chord, the four-voice position closest to the
chord before: the bass on the root or the bass you chose, all chord tones present, a held degree on top.
Large leaps, parallel fifths and octaves, a doubled third and wide spacing cost extra. It looks one chord
back while you play; it is not the TonalScript editor's phrase optimizer.

**Power chord** voicing plays root, fifth and octave instead, keeping a held degree on top.

**Roman numerals** (`src/analysis.js`) follow the TonalScript editor's automatic analysis: the chord's
quality and the bass above the root give the figure. In tests across 15 keys and about two million chord
tokens, the labels and chord symbols matched the editor's exactly.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page and its styles |
| `src/harmony.js` | Chord tokens → MIDI notes, in any key |
| `src/analysis.js` | Chord symbols and Roman numerals |
| `src/voicing.js` | Smart voice leading |
| `src/recorder.js` | Step rhythm as TonalScript text, and MIDI files |
| `src/keyboard.js` | Keys → sound actions (the pad's state machine), scales, colors, pad layout |
| `src/drums.js` | The drum pad: kit, drum script, drum sounds |
| `src/sound.js` | Web MIDI output and the built-in synth |
| `src/app.js` | Wiring: input, output, display, recorder, demo, mini window |
| `tests/` | `node --test` (Node 20 or later) |

There is no build step. The scripts are plain browser JavaScript and also load in Node for the tests.

## Appendix: drum pad

![The drum pad in the mini window](images/tonal-pad-mini-drums.png)

Choose **Drums** at the top, and the TonalScript editor's twelve drum pads
take the place of the chord pads, in the same order and with the same keys. `1`–`9` on the number row or
the numeric keypad, or the drum letters `k s x l m h c r o`, play the kit; `p` plays a pedal hi-hat and `t` a
tambourine. Choose **Chords** to go back.

| | | |
| --- | --- | --- |
| `1` `k` Bass Drum 1 | `2` `s` Acoustic Snare | `3` `x` Closed Hi-Hat |
| `4` `l` Low Floor Tom | `5` `m` Mid Tom | `6` `h` Hi Tom |
| `7` `c` Crash Cymbal 1 | `8` `r` Ride Cymbal 1 | `9` `o` Open Hi-Hat |
| `−` Lower / ghost | `+` Alternate strike | `>` Accent |

- Hold a modifier while striking, or tap it alone (its pad or its key) to latch it; tap again to release. On the
  keyboard, `-` (or `B`) is −, `=` (or `+`, `#`) is + — on a German keyboard the printed `-` and `+` keys as
  well as `ß` and `´` — and `Shift` is an accent, held or tapped the same way as `>`. Shift held only to type `+` or `_` does not accent;
  Shift+3 stays an accented closed hi-hat. Each pad shows what it will play.
- − gives a ghost snare `s̶`, a low kick `k̶` (Acoustic Bass Drum) and a pedal hi-hat `x̶`.
  + gives a cross-stick `s̸` and a ride bell `r̸`. An accent is written in uppercase (`S`).
- Pads struck together are one step, such as `[kx]`.
- Drums go to MIDI channel 10, the General MIDI drum channel, whatever channel the chords use.
- In step recording, drum steps are recorded on their own row, with the same step lengths, rests and `⌫`.
  ▶ plays both rows together.
- **Save MIDI** adds a drum track, and the TonalScript text gets a `<d>` drum row under the chords:

```tonalscript
# TonalPad sketch
<tempo=100> <4/4> <1=C>
<1> T- S- | D- T- |
<drum>
<d> [kx]_ x_ [Sx]_ x_ [kx]_ x_ [Sx]_ x_ | [kx]_ x_ [Sx]_ s̶_ [kc]_ s̸_ [Sr̸]_ x̶_ |
```

A drum hit does not ring on, so a step that runs over a bar line keeps its hit and fills the rest with rests.

## License

The code is released under the [MIT License](LICENSE). The piano and drum samples in `samples/` are rendered from MuseScore General 0.2.0, also MIT; its credits and notices are kept in [samples/LICENSE.md](samples/LICENSE.md).

"TonalScript" and "TonalPad" are names of the TonalScript project. The MIT License covers the code;
it does not grant the right to use these names or logos for another product.
