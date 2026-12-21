// SPDX-License-Identifier: MIT
// Screen text in English (the source), Korean and German; the other languages are in src/lang/, one file each,
// loaded when a reader picks one. Music symbols and function names (T S D Tp …)
// stay as written. Plain text is looked up by its English wording; blocks with inline markup carry a
// data-i18n key and are replaced as a whole.
(function (root) {
  'use strict';
  const P = root.TonalPad = root.TonalPad || {};
  const LANGS = ['en', 'ko', 'de', 'es', 'ja', 'fr', 'pt', 'it', 'zh', 'pl', 'tr', 'ru'];
  const NB = '\u00a0', FUNCS = ['T', 'S', 'D', 'N', 'P', 'G'].join(NB); // kept on one line, as on the key cap

  /** The language to show: ?lang=, then the saved choice, then the browser's languages; English otherwise. */
  function pick(search, saved, languages) {
    const query = /[?&]lang=([a-z]{2})/i.exec(search || '');
    for (const tag of [query && query[1], saved, ...(languages || [])]) {
      const lang = String(tag || '').slice(0, 2).toLowerCase();
      if (LANGS.includes(lang)) return lang;
    }
    return 'en';
  }

  /** English wording → translation. {0}, {1} are filled in by t(). */
  const TEXT = {
    ko: {
      // Header, intro and features
      'TonalPad — your keyboard is a MIDI instrument': '토널패드 — 키보드로 연주하는 MIDI 악기',
      'TonalPad mini': '토널패드 미니 창',
      'Chords': '화음', 'Drums': '드럼', 'Sound on': '소리 켜짐', 'Sound off': '소리 꺼짐',
      'Step record': '스텝 녹음', 'Stop step recording': '스텝 녹음 정지', 'MIDI off': 'MIDI 꺼짐', 'Manual': '매뉴얼',
      'Mini window': '미니 창', 'Full page': '전체 페이지', 'Theme': '테마', 'Pad': '패드', 'Language': '언어',
      'Chord pads': '화음 패드', 'Drum pads: number keys 1–9 or drum letters': '드럼 패드: 숫자 키 1–9 또는 드럼 글자',
      'Built-in sound on / off. Hold Space for the sustain pedal': '내장 소리 켜기 / 끄기. 스페이스를 누르고 있으면 서스테인 페달',
      'Record what you play as steps': '연주를 스텝으로 녹음',
      'How the keys work: principles, every chord on the twelve roots, inversions, scales and the Tonnetz': '키의 원리: 12개 근음의 모든 화음, 전위, 음계, 톤네츠',
      'Open a small controller window to keep beside your DAW': 'DAW 옆에 둘 작은 컨트롤러 창 열기',
      'Open the full page with settings and help': '설정과 도움말이 있는 전체 페이지 열기',
      'Your keyboard is a MIDI instrument.': '키보드가 MIDI 악기가 됩니다.',
      '▶ Hear a demo': '▶ 데모 듣기', '■ Stop demo': '■ 데모 정지', 'See every key': '전체 키 보기',
      'Chords by function': '기능별 화음 연주', 'Roman numerals, live': '로마 숫자 실시간 표시', 'MIDI out, no install': '설치 없는 MIDI 출력',
      'Step record → MIDI and score': '스텝 녹음 → MIDI·악보',
      'I, V⁶₅, vii°⁷ — labelled the way the TonalScript editor analyses them.': 'I, V⁶₅, vii°⁷ — TonalScript 편집기와 같은 방식으로 분석해 표시합니다.',
      'Web MIDI sends notes to any port: IAC, loopMIDI, a hardware synth or your DAW.': 'Web MIDI로 IAC, loopMIDI, 하드웨어 신시사이저, DAW 등 모든 포트에 음을 보냅니다.',
      // Display and recorder
      'Now playing': '현재 연주', 'Roman numeral and chord symbol, as TonalScript analyses them': 'TonalScript 분석에 따른 로마 숫자와 코드 기호',
      'Step recorder': '스텝 녹음기', 'Step length': '스텝 길이', 'Sixteenth': '16분음표', 'Eighth': '8분음표', 'Quarter': '4분음표',
      'Half': '2분음표', 'Dotted half': '점2분음표', 'Whole': '온음표', 'Rest': '쉼표', 'Add a rest': '쉼표 추가',
      'Remove the last step': '마지막 스텝 삭제', 'Play the steps to the sound and MIDI out': '스텝을 내장 소리와 MIDI 출력으로 재생',
      'Play the steps': '스텝 재생', 'Stop': '정지', 'Save MIDI': 'MIDI 저장', 'Save the steps as a MIDI file for your DAW': '스텝을 DAW용 MIDI 파일로 저장',
      'Pads': '패드', 'Drum pads': '드럼 패드',
      // Bottom pads
      'Reset': '초기화', 'Sustain': '서스테인', '◂ Scale': '◂ 음계', 'Color ▴': '컬러 ▴', 'Color ▾': '컬러 ▾', 'Scale ▸': '음계 ▸',
      'Lower / ghost': '낮게 / 고스트', 'Alternate strike': '대체 타격', 'Accent': '악센트',
      // Output panel
      'Output': '출력', 'Connect MIDI': 'MIDI 연결', 'All notes off': '모든 음 끄기', 'Stop every sounding note': '울리는 음을 모두 정지',
      'Port': '포트', 'Off': '끔', 'Velocity': '벨로시티', 'Built-in sound': '내장 소리', 'Tone': '음색', 'Piano': '피아노', 'Synth': '신스',
      'The built-in sound: a piano that rings and dies away, or a soft synth that holds': '내장 소리: 울리고 사라지는 피아노 또는 길게 이어지는 부드러운 신스',
      // Play panel
      'Play': '연주', 'Key': '조성', 'Major': '장조', 'Minor': '단조', 'Scale': '음계', 'Previous scale': '이전 음계', 'Next scale': '다음 음계',
      'Voicing': '보이싱', 'Close': '밀집', 'Smart voice leading': '스마트 보이스 리딩', 'Power chord': '파워 코드', 'Smart': '스마트', 'Power': '파워',
      'Octave': '옥타브', 'Octave down': '옥타브 내림', 'Octave up': '옥타브 올림', 'Auto': '자동', 'auto': '자동', 'Oct {0}': '옥타브 {0}',
      'Color': '컬러', 'Chord color down': '화음 컬러 내림', 'Chord color up': '화음 컬러 올림', 'Plain': '기본',
      'Arpeggio': '아르페지오', 'Arpeggio pattern': '아르페지오 패턴', 'Arpeggio rate': '아르페지오 속도', 'Arp': '아르페', 'Up': '상행', 'Down': '하행', 'Up-down': '상하행',
      '1/8 triplet': '8분음표 셋잇단음표',
      'Ionian (major)': '이오니안 (장음계)', 'Dorian': '도리안', 'Phrygian': '프리지안', 'Lydian': '리디안', 'Mixolydian': '믹솔리디안',
      'Aeolian (natural minor)': '에올리안 (자연단음계)', 'Locrian': '로크리안', 'Harmonic minor': '화성단음계', 'Melodic minor': '가락단음계',
      'Phrygian dominant': '프리지안 도미넌트', 'Aeolian dominant': '에올리안 도미넌트', 'Lydian dominant': '리디안 도미넌트',
      // Steps panel
      'Steps': '스텝', 'Record what you play as steps (the recorder appears above the pads)': '연주를 스텝으로 녹음 (녹음기는 패드 위에 나타납니다)',
      'Recorded steps': '녹음된 스텝', 'Open in TonalScript': 'TonalScript에서 열기', 'Copy text': '텍스트 복사', 'Clear': '지우기',
      'Open the steps as a score in the TonalScript editor': '스텝을 TonalScript 편집기에서 악보로 열기',
      '{0} step': '스텝 {0}개', '{0} steps': '스텝 {0}개', '{0} bar': '{0}마디', '{0} bars': '{0}마디',
      'No steps yet — press Step record, then play': '아직 스텝이 없습니다. [스텝 녹음]을 누르고 연주하십시오.',
      'Recording — play 1–9': '녹음 중 — 1–9를 누르십시오', 'Recording — play a chord or note': '녹음 중 — 화음이나 음을 연주하십시오',
      // Keys at a glance
      'Keys at a glance': '키 한눈에 보기', 'Keyboard layout': '키보드 배열', 'US · Korean': 'US · 한국어', 'German': '독일어',
      'US and Korean keyboards share this layout': 'US 키보드와 한국어 키보드는 배열이 같습니다', 'German QWERTZ keyboard': '독일어 QWERTZ 키보드',
      'degree': '음도', 'octave ↓': '옥타브 ↓', 'octave ↑': '옥타브 ↑', 'arpeggio': '아르페지오', 'rest': '쉼표', '♭ flat': '♭ 플랫', '♯ sharp': '♯ 샤프',
      'reset': '초기화', 'tonic': '토닉', 'smart octave': '스마트 옥타브', 'relative': '평행', 'subdominant': '서브도미넌트', 'dominant': '도미넌트',
      'counter': '반평행', '7th · ⇧ maj7': '7 · ⇧ maj7', '♯ sharp · ⇧ 7th': '♯ 샤프 · ⇧ 7', ['major: ' + FUNCS]: '장조: ' + FUNCS,
      'dim · ⇧ dim7': '감 · ⇧ 감7', '♭ (as ß)': '♭ (ß 위치)', 'semitone up': '반음 올림', 'maj ⇄ min': '장 ⇄ 단',
      'bass 3rd · ⇧ 7th': '베이스 3 · ⇧ 7', 'bass root · ⇧ 5th': '베이스 근음 · ⇧ 5', 'bass 2nd · ⇧ 4th': '베이스 2 · ⇧ 4',
      'Space': '스페이스', 'sustain: hold, tap = stay': '서스테인: 누름, 탭 = 유지', 'scale': '음계', '↑ color': '↑ 컬러', '↓ color': '↓ 컬러',
      'bass 4th': '베이스 4', 'bass 7th · ⇧ 5th': '베이스 7 · ⇧ 5', '♭ (as -)': '♭ (- 위치)', 'bass 3rd': '베이스 3', 'bass root': '베이스 근음', 'bass 2nd': '베이스 2',
      'color up / down': '컬러 올림 / 내림',
      'Degrees — while held, the top note of the chord': '음도 — 누르고 있는 동안 화음의 맨 윗음',
      'Chords and sevenths (lowercase = minor)': '화음과 7음 (소문자 = 단화음)', 'Bass of the held chord': '누르고 있는 화음의 베이스',
      'bass drum': '베이스 드럼', 'snare': '스네어', 'closed hi-hat': '닫힌 하이햇', 'low tom': '로우 탐', 'mid tom': '미드 탐', 'hi tom': '하이 탐',
      'crash': '크래시', 'ride': '라이드', 'open hi-hat': '열린 하이햇', 'lower / ghost': '낮게 / 고스트', 'alternate': '대체', 'tambourine': '탬버린',
      'pedal hi-hat': '페달 하이햇', 'accent': '악센트',
      "Drums — 1–9 or the editor's letters": '드럼 — 1–9 또는 편집기의 글자', 'Hold with a drum: lower / ghost, alternate, accent': '드럼과 함께 누름: 낮게 / 고스트, 대체, 악센트',
      'How to play': '연주 방법', 'Do this': '조작', 'You get': '결과', 'Any keyboard': '모든 키보드',
      // Pad titles (keyboard.js); the key in parentheses is kept
      'Degree {0} — the top note while held': '음도 {0} — 누르고 있는 동안 맨 윗음',
      'Tonic, major': '토닉 장화음', 'Subdominant, major': '서브도미넌트 장화음', 'Dominant, major': '도미넌트 장화음', 'Semitone up, major': '반음 위 장화음',
      'Tonic, minor': '토닉 단화음', 'Subdominant, minor': '서브도미넌트 단화음', 'Dominant, minor': '도미넌트 단화음', 'Semitone up, minor': '반음 위 단화음',
      'Relation P': '평행 P', 'Relation G': '반평행 G', 'Relation p': '평행 p', 'Relation g': '반평행 g', 'Fully diminished': '감7화음', 'Diminished': '감화음',
      'Bass: {0} ({1})': '베이스: {0} ({1})', 'root': '근음', 'third': '3음', 'fifth': '5음', 'seventh': '7음', 'second': '2음', 'fourth': '4음',
      "Minor seventh (')": "단7도 (')", 'Major seventh (")': '장7도 (")',
      ' — hold with a chord (either order), or tap to keep it on': ' — 화음과 함께 누름(순서 무관) 또는 탭하면 유지',
      ' — hold while striking, or tap to latch': ' — 타격하는 동안 누름 또는 탭하면 유지',
      'Arpeggiator on / off': '아르페지에이터 켜기 / 끄기',
      'Smart octave on / off': '스마트 옥타브 켜기 / 끄기',
      'Flat, semitone down (- or b): hold to shift, tap to stay': '플랫, 반음 내림 (- 또는 b): 누르는 동안 이동, 탭하면 유지',
      'Sharp, semitone up (=): hold to shift, tap to stay': '샤프, 반음 올림 (=): 누르는 동안 이동, 탭하면 유지',
      'Hold: the sounding chord major ⇄ minor': '누름: 울리는 화음의 장 ⇄ 단',
      'Reset octave, ♭ / ♯, scale, color and the p g v \' " selectors': '옥타브, ♭ / ♯, 음계, 컬러, p g v \' " 선택 초기화',
      'Degrees 1–7: major scale ⇄ minor scale': '음도 1–7: 장음계 ⇄ 단음계',
      'Sustain pedal (Space): hold to sustain, or tap with nothing held to keep it on': '서스테인 페달 (스페이스): 누르는 동안 지속, 아무것도 누르지 않고 탭하면 유지',
      'Previous scale (←)': '이전 음계 (←)', 'Next scale (→)': '다음 음계 (→)',
      'Chord color up: sus4, sus2, aug (↑)': '화음 컬러 올림: sus4, sus2, aug (↑)', 'Chord color down: drop 2, drop 3 (↓)': '화음 컬러 내림: drop 2, drop 3 (↓)',
      // Notices
      'Clear all recorded steps, pads and drums?': '녹음한 화음과 드럼 스텝을 모두 지우시겠습니까?',
      'Record some steps first.': '먼저 스텝을 녹음하십시오.',
      'MIDI file saved. Drag it onto a track in your DAW.': 'MIDI 파일을 저장했습니다. DAW의 트랙으로 끌어다 놓으십시오.',
      'MIDI is ready. Choose an output.': 'MIDI가 준비되었습니다. 출력을 고르십시오.',
      'MIDI is ready, but no output was found. Connect a device or start a virtual MIDI port, then it appears here.': 'MIDI가 준비되었지만 출력이 없습니다. 장치를 연결하거나 가상 MIDI 포트를 켜면 여기에 나타납니다.',
      'Sending to {0}, channel {1}.': '{0}(으)로 보냅니다. 채널 {1}.', 'MIDI out is off.': 'MIDI 출력이 꺼졌습니다.',
      'Copied. Paste it into the TonalScript editor.': '복사했습니다. TonalScript 편집기에 붙여 넣으십시오.',
      'Copy the selected text with Ctrl+C or ⌘C.': '선택된 텍스트를 Ctrl+C 또는 ⌘C로 복사하십시오.',
      'The browser blocked the mini window. Allow pop-ups for this page, or add ?mini to the address.': '브라우저가 미니 창을 막았습니다. 이 페이지의 팝업을 허용하거나 주소에 ?mini를 붙이십시오.',
      'The MIDI output was disconnected.': 'MIDI 출력 연결이 끊어졌습니다.',
      'This browser has no Web MIDI, so only the built-in sound plays. For MIDI out use Chrome or Edge on a computer, or a Web MIDI browser app on iPhone and iPad.': '이 브라우저에는 Web MIDI가 없어 내장 소리만 납니다. MIDI 출력은 컴퓨터의 Chrome이나 Edge, 또는 iPhone·iPad의 Web MIDI 브라우저 앱을 사용하십시오.',
      'This browser has no Web MIDI. Use Chrome or Edge on a computer, or a Web MIDI browser app on iPhone and iPad.': '이 브라우저에는 Web MIDI가 없습니다. 컴퓨터의 Chrome이나 Edge, 또는 iPhone·iPad의 Web MIDI 브라우저 앱을 사용하십시오.',
      'MIDI was not allowed. Click the icon left of the address bar, allow MIDI devices, then press Connect MIDI again.': 'MIDI가 허용되지 않았습니다. 주소창 왼쪽 아이콘을 눌러 MIDI 장치를 허용한 뒤 [MIDI 연결]을 다시 누르십시오.',
    },
    de: {
      'TonalPad — your keyboard is a MIDI instrument': 'TonalPad — Deine Tastatur als MIDI-Instrument',
      'TonalPad mini': 'TonalPad Mini-Fenster',
      'Clear all recorded steps, pads and drums?': 'Alle aufgenommenen Akkord- und Schlagzeugschritte löschen?',
      'Chords': 'Akkorde', 'Drums': 'Schlagzeug', 'Sound on': 'Ton an', 'Sound off': 'Ton aus',
      'Step record': 'Schrittaufnahme', 'Stop step recording': 'Aufnahme stoppen', 'MIDI off': 'MIDI aus', 'Manual': 'Handbuch',
      'Mini window': 'Mini-Fenster', 'Full page': 'Ganze Seite', 'Theme': 'Design', 'Pad': 'Pad', 'Language': 'Sprache',
      'Chord pads': 'Akkord-Pads', 'Drum pads: number keys 1–9 or drum letters': 'Drum-Pads: Zifferntasten 1–9 oder Drum-Buchstaben',
      'Built-in sound on / off. Hold Space for the sustain pedal': 'Eingebauter Klang an / aus. Leertaste halten für das Haltepedal',
      'Record what you play as steps': 'Gespieltes als Schritte aufnehmen',
      'How the keys work: principles, every chord on the twelve roots, inversions, scales and the Tonnetz': 'Wie die Tasten funktionieren: Prinzipien, alle Akkorde auf zwölf Grundtönen, Umkehrungen, Skalen und das Tonnetz',
      'Open a small controller window to keep beside your DAW': 'Kleines Controller-Fenster neben deiner DAW öffnen',
      'Open the full page with settings and help': 'Ganze Seite mit Einstellungen und Hilfe öffnen',
      'Your keyboard is a MIDI instrument.': 'Deine Tastatur wird zum MIDI-Instrument.',
      '▶ Hear a demo': '▶ Demo anhören', '■ Stop demo': '■ Demo stoppen', 'See every key': 'Alle Tasten ansehen',
      'Chords by function': 'Akkorde nach Funktion', 'Roman numerals, live': 'Römische Stufen, live', 'MIDI out, no install': 'MIDI-Ausgang ohne Installation',
      'Step record → MIDI and score': 'Schrittaufnahme → MIDI und Noten',
      'I, V⁶₅, vii°⁷ — labelled the way the TonalScript editor analyses them.': 'I, V⁶₅, vii°⁷ – beschriftet wie die Analyse im TonalScript-Editor.',
      'Web MIDI sends notes to any port: IAC, loopMIDI, a hardware synth or your DAW.': 'Web MIDI sendet Noten an jeden Port: IAC, loopMIDI, einen Hardware-Synth oder deine DAW.',
      'Now playing': 'Gerade gespielt', 'Roman numeral and chord symbol, as TonalScript analyses them': 'Römische Stufe und Akkordsymbol, wie TonalScript sie analysiert',
      'Step recorder': 'Schrittaufnahme', 'Step length': 'Schrittlänge', 'Sixteenth': 'Sechzehntel', 'Eighth': 'Achtel', 'Quarter': 'Viertel',
      'Half': 'Halbe', 'Dotted half': 'Punktierte Halbe', 'Whole': 'Ganze', 'Rest': 'Pause', 'Add a rest': 'Pause hinzufügen',
      'Remove the last step': 'Letzten Schritt entfernen', 'Play the steps to the sound and MIDI out': 'Schritte über Klang und MIDI-Ausgang abspielen',
      'Play the steps': 'Schritte abspielen', 'Stop': 'Stopp', 'Save MIDI': 'MIDI speichern', 'Save the steps as a MIDI file for your DAW': 'Schritte als MIDI-Datei für deine DAW speichern',
      'Pads': 'Pads', 'Drum pads': 'Drum-Pads',
      'Reset': 'Reset', 'Sustain': 'Pedal', '◂ Scale': '◂ Skala', 'Color ▴': 'Farbe ▴', 'Color ▾': 'Farbe ▾', 'Scale ▸': 'Skala ▸',
      'Lower / ghost': 'Tiefer / Ghost', 'Alternate strike': 'Alternativer Schlag', 'Accent': 'Akzent',
      'Output': 'Ausgang', 'Connect MIDI': 'MIDI verbinden', 'All notes off': 'Alle Noten aus', 'Stop every sounding note': 'Alle klingenden Noten stoppen',
      'Port': 'Port', 'Off': 'Aus', 'Velocity': 'Anschlag', 'Built-in sound': 'Eingebauter Klang', 'Tone': 'Klang', 'Piano': 'Klavier', 'Synth': 'Synth',
      'The built-in sound: a piano that rings and dies away, or a soft synth that holds': 'Der eingebaute Klang: ein ausklingendes Klavier oder ein weicher, gehaltener Synth',
      'Play': 'Spielen', 'Key': 'Tonart', 'Major': 'Dur', 'Minor': 'Moll', 'Scale': 'Skala', 'Previous scale': 'Vorherige Skala', 'Next scale': 'Nächste Skala',
      'Voicing': 'Voicing', 'Close': 'Eng', 'Smart voice leading': 'Smarte Stimmführung', 'Power chord': 'Powerchord', 'Smart': 'Smart', 'Power': 'Power',
      'Octave': 'Oktave', 'Octave down': 'Oktave tiefer', 'Octave up': 'Oktave höher', 'Auto': 'Auto', 'auto': 'auto', 'Oct {0}': 'Okt {0}',
      'Color': 'Farbe', 'Chord color down': 'Akkordfarbe runter', 'Chord color up': 'Akkordfarbe hoch', 'Plain': 'Normal',
      'Arpeggio': 'Arpeggio', 'Arpeggio pattern': 'Arpeggio-Muster', 'Arpeggio rate': 'Arpeggio-Tempo', 'Arp': 'Arp', 'Up': 'Auf', 'Down': 'Ab', 'Up-down': 'Auf-ab',
      '1/8 triplet': 'Achteltriole',
      'Ionian (major)': 'Ionisch (Dur)', 'Dorian': 'Dorisch', 'Phrygian': 'Phrygisch', 'Lydian': 'Lydisch', 'Mixolydian': 'Mixolydisch',
      'Aeolian (natural minor)': 'Äolisch (natürliches Moll)', 'Locrian': 'Lokrisch', 'Harmonic minor': 'Harmonisches Moll', 'Melodic minor': 'Melodisches Moll',
      'Phrygian dominant': 'Phrygisch-Dominant', 'Aeolian dominant': 'Äolisch-Dominant', 'Lydian dominant': 'Lydisch-Dominant',
      'Steps': 'Schritte', 'Record what you play as steps (the recorder appears above the pads)': 'Gespieltes als Schritte aufnehmen (die Aufnahmeleiste erscheint über den Pads)',
      'Recorded steps': 'Aufgenommene Schritte', 'Open in TonalScript': 'In TonalScript öffnen', 'Copy text': 'Text kopieren', 'Clear': 'Löschen',
      'Open the steps as a score in the TonalScript editor': 'Schritte im TonalScript-Editor als Noten öffnen',
      '{0} step': '{0} Schritt', '{0} steps': '{0} Schritte', '{0} bar': '{0} Takt', '{0} bars': '{0} Takte',
      'No steps yet — press Step record, then play': 'Noch keine Schritte – drücke Schrittaufnahme und spiele',
      'Recording — play 1–9': 'Aufnahme – spiele 1–9', 'Recording — play a chord or note': 'Aufnahme – spiele einen Akkord oder Ton',
      'Keys at a glance': 'Tasten auf einen Blick', 'Keyboard layout': 'Tastaturlayout', 'US · Korean': 'US · Koreanisch', 'German': 'Deutsch',
      'US and Korean keyboards share this layout': 'US- und koreanische Tastaturen teilen dieses Layout', 'German QWERTZ keyboard': 'Deutsche QWERTZ-Tastatur',
      'degree': 'Stufe', 'octave ↓': 'Oktave ↓', 'octave ↑': 'Oktave ↑', 'arpeggio': 'Arpeggio', 'rest': 'Pause', '♭ flat': '♭ Be', '♯ sharp': '♯ Kreuz',
      'reset': 'Reset', 'tonic': 'Tonika', 'smart octave': 'Smart-Oktave', 'relative': 'Parallele', 'subdominant': 'Sub­dominante', 'dominant': 'Dominante',
      'counter': 'Gegen­klang', '7th · ⇧ maj7': '7 · ⇧ maj7', '♯ sharp · ⇧ 7th': '♯ Kreuz · ⇧ 7', ['major: ' + FUNCS]: 'Dur: ' + FUNCS,
      'dim · ⇧ dim7': 'dim · ⇧ dim7', '♭ (as ß)': '♭ (wie ß)', 'semitone up': 'Halbton höher', 'maj ⇄ min': 'Dur ⇄ Moll',
      'bass 3rd · ⇧ 7th': 'Bass 3 · ⇧ 7', 'bass root · ⇧ 5th': 'Bass Grundton · ⇧ 5', 'bass 2nd · ⇧ 4th': 'Bass 2 · ⇧ 4',
      'Space': 'Leertaste', 'sustain: hold, tap = stay': 'Pedal: halten, tippen = bleibt', 'scale': 'Skala', '↑ color': '↑ Farbe', '↓ color': '↓ Farbe',
      'bass 4th': 'Bass 4', 'bass 7th · ⇧ 5th': 'Bass 7 · ⇧ 5', '♭ (as -)': '♭ (wie -)', 'bass 3rd': 'Bass 3', 'bass root': 'Bass Grundton', 'bass 2nd': 'Bass 2',
      'color up / down': 'Farbe hoch / runter',
      'Degrees — while held, the top note of the chord': 'Stufen – gehalten der oberste Ton des Akkords',
      'Chords and sevenths (lowercase = minor)': 'Akkorde und Septimen (Kleinbuchstaben = Moll)', 'Bass of the held chord': 'Bass des gehaltenen Akkords',
      'bass drum': 'Bassdrum', 'snare': 'Snare', 'closed hi-hat': 'Hi-Hat zu', 'low tom': 'Tom tief', 'mid tom': 'Tom mittel', 'hi tom': 'Tom hoch',
      'crash': 'Crash', 'ride': 'Ride', 'open hi-hat': 'Hi-Hat offen', 'lower / ghost': 'tiefer / Ghost', 'alternate': 'alter­nativ', 'tambourine': 'Tam­bu­rin',
      'pedal hi-hat': 'Pedal-Hi-Hat', 'accent': 'Akzent',
      "Drums — 1–9 or the editor's letters": 'Schlagzeug – 1–9 oder die Buchstaben des Editors', 'Hold with a drum: lower / ghost, alternate, accent': 'Mit einer Trommel halten: tiefer / Ghost, alternativ, Akzent',
      'How to play': 'So spielst du', 'Do this': 'Eingabe', 'You get': 'Ergebnis', 'Any keyboard': 'Jede Tastatur',
      'Degree {0} — the top note while held': 'Stufe {0} – gehalten der oberste Ton',
      'Tonic, major': 'Tonika, Dur', 'Subdominant, major': 'Subdominante, Dur', 'Dominant, major': 'Dominante, Dur', 'Semitone up, major': 'Halbton höher, Dur',
      'Tonic, minor': 'Tonika, Moll', 'Subdominant, minor': 'Subdominante, Moll', 'Dominant, minor': 'Dominante, Moll', 'Semitone up, minor': 'Halbton höher, Moll',
      'Relation P': 'Parallele P', 'Relation G': 'Gegenklang G', 'Relation p': 'Parallele p', 'Relation g': 'Gegenklang g', 'Fully diminished': 'Verminderter Septakkord', 'Diminished': 'Vermindert',
      'Bass: {0} ({1})': 'Bass: {0} ({1})', 'root': 'Grundton', 'third': 'Terz', 'fifth': 'Quinte', 'seventh': 'Septime', 'second': 'Sekunde', 'fourth': 'Quarte',
      "Minor seventh (')": "Kleine Septime (')", 'Major seventh (")': 'Große Septime (")',
      ' — hold with a chord (either order), or tap to keep it on': ' – mit einem Akkord halten (beliebige Reihenfolge) oder tippen, damit es bleibt',
      ' — hold while striking, or tap to latch': ' – beim Anschlagen halten oder tippen, damit es bleibt',
      'Arpeggiator on / off': 'Arpeggiator an / aus',
      'Smart octave on / off': 'Smart-Oktave an / aus',
      'Flat, semitone down (- or b): hold to shift, tap to stay': 'Be, Halbton tiefer (- oder b): halten verschiebt, tippen bleibt',
      'Sharp, semitone up (=): hold to shift, tap to stay': 'Kreuz, Halbton höher (=): halten verschiebt, tippen bleibt',
      'Hold: the sounding chord major ⇄ minor': 'Halten: klingender Akkord Dur ⇄ Moll',
      'Reset octave, ♭ / ♯, scale, color and the p g v \' " selectors': 'Oktave, ♭ / ♯, Skala, Farbe und die Wahltasten p g v \' " zurücksetzen',
      'Degrees 1–7: major scale ⇄ minor scale': 'Stufen 1–7: Durtonleiter ⇄ Molltonleiter',
      'Sustain pedal (Space): hold to sustain, or tap with nothing held to keep it on': 'Haltepedal (Leertaste): halten, damit die Töne weiterklingen, oder ohne gehaltene Taste tippen, damit es an bleibt',
      'Previous scale (←)': 'Vorherige Skala (←)', 'Next scale (→)': 'Nächste Skala (→)',
      'Chord color up: sus4, sus2, aug (↑)': 'Akkordfarbe hoch: sus4, sus2, aug (↑)', 'Chord color down: drop 2, drop 3 (↓)': 'Akkordfarbe runter: drop 2, drop 3 (↓)',
      'Record some steps first.': 'Nimm zuerst ein paar Schritte auf.',
      'MIDI file saved. Drag it onto a track in your DAW.': 'MIDI-Datei gespeichert. Zieh sie auf eine Spur in deiner DAW.',
      'MIDI is ready. Choose an output.': 'MIDI ist bereit. Wähle einen Ausgang.',
      'MIDI is ready, but no output was found. Connect a device or start a virtual MIDI port, then it appears here.': 'MIDI ist bereit, aber es wurde kein Ausgang gefunden. Schließ ein Gerät an oder starte einen virtuellen MIDI-Port, dann erscheint er hier.',
      'Sending to {0}, channel {1}.': 'Sende an {0}, Kanal {1}.', 'MIDI out is off.': 'MIDI-Ausgang ist aus.',
      'Copied. Paste it into the TonalScript editor.': 'Kopiert. Füge es in den TonalScript-Editor ein.',
      'Copy the selected text with Ctrl+C or ⌘C.': 'Kopiere den markierten Text mit Strg+C oder ⌘C.',
      'The browser blocked the mini window. Allow pop-ups for this page, or add ?mini to the address.': 'Der Browser hat das Mini-Fenster blockiert. Erlaube Pop-ups für diese Seite oder häng ?mini an die Adresse.',
      'The MIDI output was disconnected.': 'Der MIDI-Ausgang wurde getrennt.',
      'This browser has no Web MIDI, so only the built-in sound plays. For MIDI out use Chrome or Edge on a computer, or a Web MIDI browser app on iPhone and iPad.': 'Dieser Browser hat kein Web MIDI, daher spielt nur der eingebaute Klang. Für MIDI-Ausgang nimm Chrome oder Edge am Computer oder eine Web-MIDI-Browser-App auf iPhone und iPad.',
      'This browser has no Web MIDI. Use Chrome or Edge on a computer, or a Web MIDI browser app on iPhone and iPad.': 'Dieser Browser hat kein Web MIDI. Nimm Chrome oder Edge am Computer oder eine Web-MIDI-Browser-App auf iPhone und iPad.',
      'MIDI was not allowed. Click the icon left of the address bar, allow MIDI devices, then press Connect MIDI again.': 'MIDI wurde nicht erlaubt. Klick auf das Symbol links neben der Adresszeile, erlaube MIDI-Geräte und drück dann erneut auf MIDI verbinden.',
    },
  };

  /** Blocks with inline markup, by their data-i18n key. */
  const HTML = {
    ko: {
      lead: '<kbd>1</kbd>–<kbd>7</kbd>로 음도를, <kbd>T</kbd> <kbd>S</kbd> <kbd>D</kbd>로 독일 기능화성(<i>Funktionstheorie</i>)처럼 화성 기능별 화음을 연주합니다. 연주하는 모든 화음에 로마 숫자가 표시됩니다. Chrome에서 DAW로 직접 보내고, 화음 진행을 스텝으로 녹음해 MIDI 파일로 저장하거나 악보로 열 수 있습니다. 위에서 <b>드럼</b>을 선택하면 숫자 키가 드럼 패드가 됩니다.',
      f1: '독일 기능화성 기호 T, S, D, Tp, SP를 사용합니다. 음도를 누른 채 기능을 누르십시오. <code>5</code> + <code>T</code>는 G가 맨 윗음인 C 화음입니다. 7음, 전위, 컬러도 키 하나로 바뀝니다.',
      f4: '코드 하나가 스텝 하나입니다. <code>.mid</code> 파일로 저장하거나 TonalScript에서 악보로 여십시오.',
      drumhint: '<kbd>1</kbd>–<kbd>9</kbd>, 숫자 키패드 또는 글자 <kbd>k</kbd> <kbd>s</kbd> <kbd>x</kbd> … · <kbd>-</kbd> 낮게 / 고스트, <kbd>+</kbd> 대체, <kbd>Shift</kbd> 악센트: 드럼과 함께 누르거나, 혼자 탭하면 유지',
      stepshow: '위에서 자유롭게 연주하십시오. 연주를 남기려면 <b>스텝 녹음</b>을 누릅니다. 화음이나 드럼 타격 한 번이 스텝 하나가 되며, 스텝은 TonalScript에서 악보로 열거나 MIDI 파일로 저장할 수 있습니다.',
      scriptlabel: 'TonalScript 텍스트 — <a href="https://app.tonalscript.com">TonalScript 편집기</a>에서 열면 악보, 코드 기호, 로마 숫자, 내보내기를 이용할 수 있습니다',
      h1: '5를 누른 채 T: G가 맨 윗음인 C장화음이며 <code>5T</code>로 적습니다.',
      k2: '<kbd>Shift</kbd>+<kbd>D</kbd> 다음 <kbd>\'</kbd>',
      h2: 'D를 누른 채 7음 추가: G7, <code>D\'</code>, V⁷. <kbd>,</kbd>도 누르면 베이스가 3음이 됩니다: <code>D\',</code>, V⁶₅. 7음처럼 베이스 기호(<kbd>.</kbd> <kbd>,</kbd> <kbd>:</kbd> <kbd>;</kbd> <kbd>/</kbd> <kbd>\\</kbd>)도 화음과 함께 누르는 동안 적용되며, 혼자 탭하면 다시 탭할 때까지 모든 화음에 유지됩니다.',
      k3: '<kbd>p</kbd> 다음 <kbd>Shift</kbd>+<kbd>T</kbd>',
      h3: '평행화음(Parallelklang), C장조에서 A단화음(<code>Tp</code>, vi). 관계는 다시 누를 때까지 유지됩니다.',
      k4: '<kbd>Shift</kbd>+<kbd>S</kbd> 다음 <kbd>Shift</kbd>+<kbd>P</kbd>',
      h4: 'C장조에서 <code>SP</code>(II)는 더블 도미넌트인 D장화음입니다. <kbd>D</kbd> 후 <kbd>Shift</kbd>+<kbd>P</kbd>는 B♭(<code>dP</code>, ♭VII)입니다. <code>DD</code>와 <code>SS</code>는 스크립트 문법이며 패드 키가 아닙니다.',
      k5: '<kbd>Shift</kbd>+<kbd>V</kbd> 다음 <kbd>Shift</kbd>+<kbd>D</kbd>',
      h5: '이끈음 위의 감7화음(<code>Dvv</code>, vii°⁷).',
      h6: '플랫 / 샤프, 반음 아래 / 위: 음도와 함께 누르면 순서와 관계없이 누르는 동안만 이동합니다. 아무것도 연주하지 않고 탭하면 고정되고(불이 켜짐), 다시 탭하면 풀립니다. 다른 쪽을 탭하면 바뀝니다. 겹샤프·겹플랫은 되지 않습니다. <kbd>b</kbd>도 내립니다. 어느 키보드 배열이든 <kbd>0</kbd> 오른쪽의 두 키입니다. <kbd>Shift</kbd>+<kbd>3</kbd>은 그대로 음도 3입니다.',
      h7: '숫자 줄과 <kbd>0</kbd> 오른쪽 두 키는 위치로, 나머지 키는 키에 적힌 글자로 작동합니다. 배열에서 숫자 줄에만 있는 기호는 US 위치에서도 작동합니다. 독일어 키보드에서는 <kbd>Shift</kbd>+<kbd>Ä</kbd>가 <kbd>"</kbd>, <kbd>-</kbd> 키가 <kbd>/</kbd>, <kbd>Shift</kbd>+<kbd>-</kbd>가 <kbd>\\</kbd>, <kbd>#</kbd> 키가 ♯입니다. 영국 키보드에서는 <kbd>Shift</kbd>+<kbd>\'</kbd>가 <kbd>"</kbd>, <kbd>#</kbd>이 ♯입니다.',
      h8: '스마트 옥타브 켜기 / 끄기: 각 음도를 직전 음에 가장 가까운 옥타브로 연주하므로 선율이 크게 도약하지 않습니다. 처음에는 켜져 있으며, 켜져 있는 동안 옥타브 칩에 <b>자동</b>이 표시됩니다.',
      h12: '베이스음: <kbd>Option</kbd>(<kbd>Alt</kbd>)을 누른 채 음도를 누르십시오. 한 옥타브 아래에서 화음과 따로 울리므로 한 손으로 화음을, 다른 손으로 베이스를 연주할 수 있습니다. 베이스음은 재생과 MIDI 출력에만 반영되며 스텝 녹음에는 포함되지 않습니다.',
      h9: '초기화: 옥타브, ♭ / ♯, 음계, 컬러를 처음으로 되돌리고 <kbd>p</kbd> <kbd>g</kbd> <kbd>v</kbd> <kbd>\'</kbd> <kbd>"</kbd> 선택과 베이스 기호를 끕니다. 아르페지에이터와 서스테인 페달은 그대로입니다.',
      h10: '<kbd>-</kbd> / <kbd>=</kbd>와 같은 방식의 서스테인 페달: 음 위에서 누르고 있으면 그동안 지속되고, 아무것도 누르지 않은 채 탭하면 유지됩니다(다시 탭하면 해제). 뗀 음은 페달을 뗄 때까지 울립니다. MIDI 출력은 페달을 CC64로 보내므로 DAW에 녹음됩니다.',
      h11: '<kbd>0</kbd>은 스크립트에서처럼 쉼표입니다. 스텝 녹음 중에 누르면 <b>쉼표</b> 버튼처럼 현재 길이의 쉼표가 들어갑니다. <kbd>a</kbd>는 아르페지에이터를 켜고 끕니다.',
      hvoicing: '<b>보이싱.</b> <i>밀집</i>은 TonalScript 편집기처럼 각 화음을 맨 윗음 아래 밀집 배치로 연주합니다. 기본값인 <i>스마트 보이스 리딩</i>은 각 화음을 직전 화음에 가장 가까운 4성부 배치로 옮깁니다. 베이스는 근음 또는 선택한 베이스에, 누르고 있는 맨 윗음은 맨 위에 둡니다. <i>파워 코드</i>는 근음, 5음, 옥타브를 연주합니다.',
      hmini: '<b>미니 컨트롤러.</b> 미니 창에는 표시부, 녹음기, 패드만 있어 DAW 옆에 둘 수 있습니다. 패드는 언제든 마우스로 누를 수 있고, 컴퓨터 키는 미니 창에 포커스가 있을 때 연주됩니다.',
      hminor: '숫자는 장조와 단조 모두 조성의 토닉에서 시작하는 장음계의 음도입니다. A단조의 자연단음계 3음은 <code>3b</code>입니다. <kbd>←</kbd> <kbd>→</kbd>로 단음계를 고르면 숫자만으로 연주할 수 있습니다.',
      footer: '토널패드는 MIT 라이선스의 오픈 소스입니다. 음악을 위한 텍스트 언어 <a href="https://tonalscript.com">TonalScript</a>로 적으며, 스텝은 <a href="https://app.tonalscript.com">TonalScript 편집기</a>에서 열어 악보, 재생, 내보내기에 쓸 수 있습니다.',
    },
    de: {
      lead: '<kbd>1</kbd>–<kbd>7</kbd> spielen Tonstufen, <kbd>T</kbd> <kbd>S</kbd> <kbd>D</kbd> Akkorde nach ihrer harmonischen Funktion, wie in der <i>Funktionstheorie</i>. Jeder Akkord zeigt beim Spielen seine römische Stufe. Schick alles direkt aus Chrome an deine DAW, nimm eine Akkordfolge Schritt für Schritt auf und speichere sie als MIDI-Datei oder öffne sie als Noten. Wähl oben <b>Schlagzeug</b>, und die Zifferntasten werden zum Drum-Pad.',
      f1: 'Funktionstheorie: T, S, D, Tp, SP. Halte eine Stufe und drück eine Funktion: <code>5</code> + <code>T</code> ist ein C-Akkord mit G oben. Septimen, Umkehrungen und Akkordfarben sind eine Taste entfernt.',
      f4: 'Jeder Akkord ist ein Schritt. Speichere eine <code>.mid</code>-Datei oder öffne die Schritte als Noten in TonalScript.',
      drumhint: '<kbd>1</kbd>–<kbd>9</kbd>, der Ziffernblock oder die Buchstaben <kbd>k</kbd> <kbd>s</kbd> <kbd>x</kbd> … · <kbd>-</kbd> tiefer / Ghost, <kbd>+</kbd> alternativ, <kbd>Shift</kbd> Akzent: mit einer Trommel halten oder allein tippen, damit es bleibt',
      stepshow: 'Spiel oben frei. Um festzuhalten, was du spielst, drück <b>Schrittaufnahme</b>: Jeder Akkord oder Schlag wird ein Schritt. Öffne die Schritte dann in TonalScript als Noten oder speichere eine MIDI-Datei.',
      scriptlabel: 'TonalScript-Text – öffne ihn im <a href="https://app.tonalscript.com">TonalScript-Editor</a> für Noten, Akkordsymbole, römische Stufen und Export',
      h1: '5 halten, dann T: ein C-Dur-Akkord mit G oben, geschrieben <code>5T</code>.',
      k2: '<kbd>Shift</kbd>+<kbd>D</kbd>, dann <kbd>\'</kbd>',
      h2: 'D halten und die Septime dazunehmen: G7, <code>D\'</code>, V⁷. Drück auch <kbd>,</kbd> für die Terz im Bass: <code>D\',</code>, V⁶₅. Wie die Septime gilt ein Basszeichen (<kbd>.</kbd> <kbd>,</kbd> <kbd>:</kbd> <kbd>;</kbd> <kbd>/</kbd> <kbd>\\</kbd>), solange es mit einem Akkord gehalten wird; allein getippt bleibt es für jeden Akkord, bis du es wieder tippst.',
      k3: '<kbd>p</kbd>, dann <kbd>Shift</kbd>+<kbd>T</kbd>',
      h3: 'Die Mollparallele, a-Moll in C (<code>Tp</code>, vi). Die Beziehung bleibt, bis du sie wieder drückst.',
      k4: '<kbd>Shift</kbd>+<kbd>S</kbd>, dann <kbd>Shift</kbd>+<kbd>P</kbd>',
      h4: 'D-Dur in C, die Doppeldominante (<code>SP</code>, II). <kbd>D</kbd>, dann <kbd>Shift</kbd>+<kbd>P</kbd> ergibt B♭ (<code>dP</code>, ♭VII). <code>DD</code> und <code>SS</code> sind Skriptgrammatik, keine Pad-Tasten.',
      k5: '<kbd>Shift</kbd>+<kbd>V</kbd>, dann <kbd>Shift</kbd>+<kbd>D</kbd>',
      h5: 'Der verminderte Septakkord auf dem Leitton (<code>Dvv</code>, vii°⁷).',
      h6: 'Be / Kreuz, einen Halbton tiefer / höher: zusammen mit einer Stufe, in beliebiger Reihenfolge, verschiebt es, solange du drückst. Ein Tipp ohne gespielten Ton setzt es fest (leuchtet), ein zweiter Tipp löst es; das andere ersetzt es. Nie Doppelkreuz oder Doppel-Be. <kbd>b</kbd> senkt ebenfalls. Auf jedem Tastaturlayout sind das die beiden Tasten rechts von <kbd>0</kbd>; <kbd>Shift</kbd>+<kbd>3</kbd> bleibt Stufe 3.',
      h7: 'Die Zahlenreihe und die beiden Tasten rechts von <kbd>0</kbd> wirken nach ihrer Position, alle anderen Tasten nach dem aufgedruckten Zeichen. Ein Zeichen, das dein Layout nur auf der Zahlenreihe hat, wirkt auch an seiner US-Position: Auf einer deutschen Tastatur gibt <kbd>Shift</kbd>+<kbd>Ä</kbd> <kbd>"</kbd>, die Taste <kbd>-</kbd> <kbd>/</kbd> und <kbd>Shift</kbd>+<kbd>-</kbd> <kbd>\\</kbd>, und die Taste <kbd>#</kbd> ist ♯; auf einer britischen Tastatur gibt <kbd>Shift</kbd>+<kbd>\'</kbd> <kbd>"</kbd> und <kbd>#</kbd> ist ♯.',
      h8: 'Smart-Oktave an / aus: Jede Stufe klingt in der Oktave, die dem vorigen Ton am nächsten liegt, sodass eine Melodie nie springt. Sie ist zu Beginn an; der Oktav-Chip zeigt <b>auto</b>, solange sie an ist.',
      h12: 'Ein Basston: <kbd>Option</kbd> (<kbd>Alt</kbd>) halten und eine Stufe drücken. Er klingt eine Oktave tiefer, getrennt vom Akkord, sodass eine Hand den Akkord hält und die andere den Bass spielt. Basstöne klingen und gehen an den MIDI-Ausgang, werden aber nicht als Schritt aufgenommen.',
      h9: 'Reset: Oktave, ♭ / ♯, Skala und Farbe zurück zum Anfang, dazu die Wahltasten <kbd>p</kbd> <kbd>g</kbd> <kbd>v</kbd> <kbd>\'</kbd> <kbd>"</kbd> und Basszeichen aus. Arpeggiator und Haltepedal bleiben, wie sie sind.',
      h10: 'Haltepedal, wie <kbd>-</kbd> / <kbd>=</kbd>: über Noten gehalten klingen sie, solange du hältst; ohne gehaltene Taste getippt bleibt es an (nochmal tippen für aus). Losgelassene Noten klingen, bis das Pedal hochgeht. Der MIDI-Ausgang sendet das Pedal als CC64, sodass eine DAW es aufnimmt.',
      h11: '<kbd>0</kbd> ist wie im Skript eine Pause: Bei der Schrittaufnahme fügt sie wie die Taste <b>Pause</b> eine Pause in der aktuellen Länge ein. <kbd>a</kbd> schaltet den Arpeggiator ein und aus.',
      hvoicing: '<b>Voicing.</b> <i>Eng</i> spielt jeden Akkord in enger Lage unter seinem obersten Ton, wie der TonalScript-Editor. <i>Smarte Stimmführung</i>, die Voreinstellung, setzt jeden Akkord in die vierstimmige Lage, die dem vorigen am nächsten liegt: der Bass auf dem Grundton oder dem gewählten Bass, ein gehaltener oberster Ton oben. <i>Powerchord</i> spielt Grundton, Quinte und Oktave.',
      hmini: '<b>Mini-Controller.</b> Das Mini-Fenster zeigt nur Anzeige, Aufnahme und Pads und ist klein genug für den Platz neben deiner DAW. Die Pads kannst du jederzeit mit der Maus klicken; die Computertasten spielen, solange das Mini-Fenster den Fokus hat.',
      hminor: 'Zahlen sind Stufen der Durtonleiter auf dem Grundton der Tonart, in Dur wie in Moll: In a-Moll ist die Terz des natürlichen Moll <code>3b</code>. Wähl mit <kbd>←</kbd> <kbd>→</kbd> eine Mollskala, um sie mit einfachen Zahlen zu spielen.',
      footer: 'TonalPad ist Open Source unter der MIT-Lizenz. Es schreibt in <a href="https://tonalscript.com">TonalScript</a>, einer Textsprache für Musik – öffne deine Schritte im <a href="https://app.tonalscript.com">TonalScript-Editor</a> für Noten, Wiedergabe und Export.',
    },
  };

  /** Lookup key: soft hyphens dropped and spaces collapsed, so "sub­dominant" and wrapped lines match. */
  const keyOf = text => text.replace(/­/g, '').replace(/[ \t\n\r]+/g, ' ').trim();

  function t(lang, en, ...args) {
    const table = TEXT[lang] || {};
    const text = lang === 'en' ? en : (table[en] !== undefined ? table[en] : en);
    return text.replace(/\{(\d)\}/g, (all, i) => (args[i] !== undefined ? args[i] : all));
  }
  const has = (lang, en) => lang === 'en' || (TEXT[lang] && TEXT[lang][en] !== undefined);

  /** A pad's title from keyboard.js or the drum pads: built from parts, so translate the parts. */
  function title(lang, text) {
    if (lang === 'en' || has(lang, text)) return t(lang, text);
    let m = /^Degree (\d) — the top note while held$/.exec(text);
    if (m) return t(lang, 'Degree {0} — the top note while held', m[1]);
    for (const tail of [' — hold with a chord (either order), or tap to keep it on', ' — hold while striking, or tap to latch']) {
      m = new RegExp('^(.*)' + tail.replace(/[()]/g, '\\$&') + '( \\([^()]*\\))?$').exec(text);
      if (m) return title(lang, m[1]) + t(lang, tail) + (m[2] || '');
    }
    m = /^Bass: (\w+) \((.)\)$/.exec(text);
    if (m) return t(lang, 'Bass: {0} ({1})', t(lang, m[1]), m[2]);
    m = /^(.+?)( \([^()]*\))$/.exec(text);
    if (m && has(lang, m[1])) return t(lang, m[1]) + m[2];
    return text;
  }

  // The English of every node and attribute changed, so switching back and forth always starts from English.
  const originalText = new WeakMap(), originalAttr = new WeakMap(), originalHtml = new WeakMap(); // { en, shown }
  const SKIP = 'script,style,textarea,kbd,code,#played,#played-notes,#played-roman,#played-chord,#step-list,#lang';

  /** Translate the static text under `root` (and pad titles made by the scripts). */
  function apply(lang, root) {
    for (const el of root.querySelectorAll('[data-i18n]')) {
      if (!originalHtml.has(el)) originalHtml.set(el, el.innerHTML);
      const html = lang === 'en' ? originalHtml.get(el) : (HTML[lang] || {})[el.dataset.i18n];
      if (html !== undefined && el.innerHTML !== html) el.innerHTML = html;
    }
    const walker = root.ownerDocument.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
    for (let node; (node = walker.nextNode());) {
      const parent = node.parentElement;
      if (!parent || parent.closest(SKIP) || parent.closest('[data-i18n]')) continue;
      // A script may have rewritten the node since: then its current text is the new English.
      const seen = originalText.get(node);
      const en = seen && seen.shown === node.data ? seen.en : node.data;
      const key = keyOf(en);
      if (!key || !has(lang, key)) continue;
      const lead = /^\s*/.exec(en)[0], trail = /\s*$/.exec(en)[0];
      const text = lang === 'en' ? en : lead + t(lang, key) + trail;
      if (node.data !== text) node.data = text;
      originalText.set(node, { en, shown: text });
    }
    for (const el of root.querySelectorAll('[title],[aria-label],optgroup[label]')) {
      if (el.id !== 'lang' && el.closest('#lang')) continue;
      let saved = originalAttr.get(el);
      if (!saved) originalAttr.set(el, saved = {});
      for (const name of ['title', 'aria-label', 'label']) {
        if (!el.hasAttribute(name)) continue;
        const current = el.getAttribute(name), seen = saved[name];
        const en = seen && seen.shown === current ? seen.en : current;
        const text = title(lang, keyOf(en));
        if (current !== text) el.setAttribute(name, text);
        saved[name] = { en, shown: text };
      }
    }
    // Localized markup is rebuilt on every language change.
    for (const link of root.querySelectorAll('[data-i18n] a[href]')) {
      const url = new URL(link.href);
      if (url.origin === 'https://tonalscript.com' &&
          (url.pathname === '/' || LANGS.some(code => url.pathname === '/' + code + '/'))) {
        url.pathname = lang === 'en' ? '/' : '/' + lang + '/';
      } else if (url.origin !== 'https://app.tonalscript.com') continue;
      url.searchParams.set('lang', lang);
      link.href = url.href;
    }
  }

  /** Called by a src/lang/ file: its wordings and its blocks with inline markup. */
  function add(lang, text, html) {
    TEXT[lang] = text;
    HTML[lang] = html;
  }
  const ready = lang => lang === 'en' || Boolean(TEXT[lang]);

  P.i18n = { LANGS, TEXT, HTML, pick, t, title, apply, keyOf, add, ready };
})(typeof window !== 'undefined' ? window : globalThis);
