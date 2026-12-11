# Tonal Pad sample attribution

The piano and General MIDI drum samples in this folder are rendered adaptations of **MuseScore General 0.2.0**, distributed under the **MIT license**. Commercial use, modification and redistribution are permitted with the copyright and permission notices preserved. The upstream notices and acknowledgements are retained below; the original instrument-by-instrument credits are in [SAMPLE_SOURCES.csv](SAMPLE_SOURCES.csv).

- Source: the official [MuseScore_General.sf3](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General.sf3), SHA-256 `5b85b6c2c61d10b2b91cddd41efcce7b25cd31c8271d511c73afafbef20b6fa3`, with its [upstream license](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md).
- Only rendered audio is included. The SoundFont itself, the offline renderer and any MuseScore program code are not part of Tonal Pad.

## Piano: `piano/`

Bank 0, program 0 (Grand Piano). The upstream source identifies the piano as **Splendid Grand for AKAI S5000**, a close-miked Steinway Model D, with AKAI samples edited by **S. Christian Collins**; the upstream sample-source list states that the original AKAI samples are public domain. 16 root notes were rendered at velocity 90, keeping stereo, the original attack and the natural decay, and encoded as 44.1 kHz AAC. Tonal Pad plays TonalScript's soft render of these files: the upper partials and the hammer attack are eased with filters and the result re-encoded; no other recording was used. Details and output hashes: [piano/provenance-manifest.json](piano/provenance-manifest.json).

## Drums: `drums/`

General MIDI percussion notes 35–81 from the same SoundFont, rendered as one-shots with their natural decay. Details and output hashes: [drums/provenance-manifest.json](drums/provenance-manifest.json).

The renderer used to make these files, [spessasynth_core](https://github.com/spessasus/spessasynth_core) (Apache-2.0), is a build tool only and is not included.

## Preserved upstream license and acknowledgements

# MuseScore_General.sf2
---

Current version: 0.2  13th May 2020

This is a scaled-down version of **MuseScore_General-HQ.sf2** that replaces some of the larger instruments to save memory and CPU on older PCs. This SoundFont is currently a work-in-progress. Detailed information on presets and sample sources used can be found in "MuseScore_General_Sample_Sources.csv". All instruments without attribution are still using samples from FluidR3Mono.

FluidR3 (original version) by Frank Wen Copyright (c) 2000-02

Mono conversion (FluidR3Mono) by Michael Cowgill Copyright (c) 2014-17

Adaptation for MuseScore_General.sf2 by S. Christian Collins Copyright (c) 2018-19

Temple Blocks instrument provided by Ethan Winer Copyright (c) 2002

Drumline Cymbals provided by Michael Schorsch Copyright (c) 2016

MuseScore_General.sf2 is shared under the MIT license as described in COPYING, as was FluidR3Mono and FluidR3 before it.

The COPYING and README files from the original FluidR3GM file are now displayed here for reference.

The acknowledgements and copyright notices above must be included in any derivative work.


README
---

Fluid (R3) SoundFont

Copyright (c) 2000-2002, 2008 Frank Wen <getfrank@gmail.com>

I hereby release Fluid under the MIT license, as described in COPYING.


Thanks to Toby Smithe for helping to get Fluid included in Ubuntu.

This package, of course, is the original Release 3 of Fluid.


Fluid was constructed in part from samples found in the public domain that I
edited/cleaned/remixed/programmed and largely from recordings of my own and
in conjunction with the people below who helped along the way:

Suren M. Seron
Scott Hanan
Steve Aupperle
Chris Gillman
Alex Taubr
Chris Prola
Andrew Klenk
Winfried Hubbe
Dylan
Tim
Gort
Uros Katic
Ethan Winer (http://www.ethanwiner.com)


It's obviously been a few years since the project, but its nice to see that
people are still enjoying my work and getting good use out of it.  As always,
I'd like to hear some work done with Fluid so email me, or just email me to
say hello and tell me what is going on in the computer musician world.
Who knows, maybe I'll kick start this project again? ;)


COPYING
---

Mono version:  Copyright (c) 2014-16 Michael Cowgill
Copyright (c) 2000-2002, 2008 Frank Wen <getfrank@gmail.com>

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use,
copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.
