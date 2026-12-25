/* band.js — 음악 이론 + 장르 프리셋 + 가사→멜로디. 한 마디(16스텝)를 악기 이벤트로 편곡합니다. */
window.Band = (() => {
  const NOTE = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
  const KEYS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  const QUAL = { major: ["", "m", "m", "", "", "m", "dim"], minor: ["m", "dim", "", "m", "m", "", ""] };
  const Q7 = { major: ["maj7", "m7", "m7", "maj7", "7", "m7", "m7"], minor: ["m7", "m7", "maj7", "m7", "m7", "maj7", "7"] };
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rng(seed) { let s = mod(seed | 0, 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  const hash = (str) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 1; };
  function parseChord(name) {
    const m = /^([A-G])([#b]?)(.*)$/.exec(String(name).trim()); if (!m) return null;
    const root = NOTE[m[1] + m[2]]; if (root === undefined) return null; const q = m[3] || ""; let iv = [0, 4, 7];
    if (/^m(?!aj)/.test(q)) iv = [0, 3, 7]; if (/dim|b5/.test(q)) iv = [0, 3, 6]; if (/aug/.test(q)) iv = [0, 4, 8]; if (/sus2/.test(q)) iv = [0, 2, 7]; if (/sus4|^sus$/.test(q)) iv = [0, 5, 7];
    if (/maj7|M7/.test(q)) iv = [...iv, 11]; else if (/7/.test(q)) iv = [...iv, 10]; else if (/6/.test(q)) iv = [...iv, 9];
    return { root, iv, q };
  }
  const transposeChord = (name, n) => { const c = parseChord(name); return c ? KEYS[mod(c.root + n, 12)] + c.q : name; };
  const chordOf = (key, mode, deg, sev) => KEYS[mod(NOTE[key] + SCALE[mode][mod(deg, 7)], 12)] + (sev ? Q7 : QUAL)[mode][mod(deg, 7)];

  const H8 = "x.x.x.x.x.x.x.x.", H16 = "xxxxxxxxxxxxxxxx", OFF = "..x...x...x...x.", NO = "................", BACK = "....x.......x...", FOUR = "x...x...x...x...";
  const G = (o) => ({ mode: "major", sev: false, swing: 0, clap: false, ...o });
  /* lo: 벌스(차분) / hi: 코러스(강함) 패턴 — k 킥 s 스네어 h 하이햇 b 베이스(x 근음, o 옥타브, 5 5도) c 화음 리듬 */
  const GENRES = {
    ballad: G({ ko: "발라드", en: "Ballad", icon: "🎹", bpm: 72, kit: "acoustic", bass: "sub", comp: "piano", pad: true, lead: "piano", verse: [0, 4, 5, 3], chorus: [3, 4, 2, 5],
      lo: { k: "x.........x.....", s: "........x.......", h: H8, b: "x.........x.....", c: "x...x...x...x..." }, hi: { k: "x.....x...x.....", s: "....x.......x...", h: H8, b: "x.....x.x...x...", c: "x...x...x...x..." } }),
    citypop: G({ ko: "시티팝", en: "City pop", icon: "🌃", bpm: 104, sev: true, kit: "acoustic", bass: "saw", comp: "epiano", pad: true, lead: "saw", verse: [3, 2, 1, 4], chorus: [3, 4, 2, 5],
      lo: { k: "x..x....x.x.....", s: BACK, h: H8, b: "x..x.ox.x..x.ox.", c: "x..x..x...x..x.." }, hi: { k: FOUR, s: BACK, h: H16, b: "x.ox.ox.x.ox.ox.", c: "x..x..x.x..x..x." } }),
    lofi: G({ ko: "로파이", en: "Lo-fi", icon: "☕", bpm: 80, sev: true, swing: 0.24, kit: "lofi", bass: "sub", comp: "epiano", pad: false, lead: "epiano", verse: [3, 2, 1, 0], chorus: [1, 4, 0, 5],
      lo: { k: "x......x..x.....", s: BACK, h: H8, b: "x......x..x.....", c: "x......x........" }, hi: { k: "x......x..x..x..", s: BACK, h: H8, b: "x..x...x..x..5..", c: "x......x..x....." } }),
    edm: G({ ko: "EDM", en: "EDM", icon: "🎆", bpm: 126, mode: "minor", clap: true, kit: "808", bass: "saw", comp: "saw", pad: true, lead: "saw", verse: [0, 5, 2, 6], chorus: [5, 6, 0, 2],
      lo: { k: FOUR, s: NO, h: OFF, b: "..x...x...x...x.", c: "x.....x.....x..." }, hi: { k: FOUR, s: BACK, h: "x.xxx.xxx.xxx.xx", b: "..xx..xx..xx..xx", c: "x..x..x.x..x..x." } }),
    rock: G({ ko: "록", en: "Rock", icon: "🎸", bpm: 138, kit: "acoustic", bass: "saw", comp: "drive", power: true, pad: false, lead: "drive", verse: [0, 5, 3, 4], chorus: [0, 4, 5, 3],
      lo: { k: "x.......x.x.....", s: BACK, h: H8, b: "x.x.x.x.x.x.x.x.", c: "x.......x......." }, hi: { k: "x.x...x.x.x...x.", s: BACK, h: H8, b: "x.x.x.x.x.x.x.x.", c: "x.x.x.x.x.x.x.x." } }),
    hiphop: G({ ko: "힙합", en: "Hip-hop", icon: "🎤", bpm: 90, mode: "minor", sev: true, clap: true, swing: 0.1, kit: "808", bass: "sub", comp: "pluck", pad: true, lead: "epiano", verse: [0, 0, 5, 4], chorus: [5, 4, 0, 0],
      lo: { k: "x.....x...x.....", s: BACK, h: H8, b: "x.....x...x.....", c: "x..x..x...x....." }, hi: { k: "x..x..x...x..x..", s: BACK, h: "x.x.xxx.x.x.x.xx", b: "x..x..x...x..x..", c: "x..x..x...x..x.." } }),
    trot: G({ ko: "트로트", en: "Trot", icon: "🎊", bpm: 132, mode: "minor", kit: "acoustic", bass: "square", comp: "guitar", pad: false, lead: "saw", verse: [0, 3, 4, 0], chorus: [3, 0, 4, 0],
      lo: { k: "x.......x.......", s: "....x.......x...", h: H8, b: "x...5...x...5...", c: "....x.......x..." }, hi: { k: "x.......x.......", s: "....x..x....x.xx", h: H8, b: "x...5...x...5.o.", c: "..x...x...x...x." } }),
    folk: G({ ko: "어쿠스틱 포크", en: "Acoustic folk", icon: "🌿", bpm: 98, kit: "lofi", bass: "sub", comp: "guitar", pad: false, lead: "piano", verse: [0, 4, 5, 3], chorus: [3, 0, 4, 5],
      lo: { k: "x...............", s: NO, h: NO, b: "x.......5.......", c: "x...x.xx..xxx.x." }, hi: { k: "x.......x.......", s: BACK, h: H8, b: "x.......5...x...", c: "x...x.xx..xxx.xx" } }),
    chip: G({ ko: "8비트", en: "Chiptune", icon: "👾", bpm: 144, kit: "chip", bass: "square", comp: "chip", arp: true, pad: false, lead: "chip", verse: [0, 5, 3, 4], chorus: [3, 4, 2, 5],
      lo: { k: FOUR, s: BACK, h: OFF, b: "x.x.x.x.x.x.x.x.", c: H8 }, hi: { k: FOUR, s: "....x.......x.xx", h: H8, b: "xoxoxoxoxoxoxoxo", c: H16 } }),
  };

  /* ---------- 음절: 한글(자모 분해) · 가나 · 라틴 ---------- */
  const JUNG = ["a", "ae", "a", "ae", "eo", "e", "eo", "e", "o", "a", "ae", "e", "o", "u", "eo", "e", "i", "u", "eu", "eu", "i"];
  const CHO = ["k", "k", "n", "t", "t", "r", "m", "p", "p", "s", "s", "", "j", "j", "c", "k", "t", "p", "h"];
  const KANA = "あかさたなはまやらわがざだばぱゃぁ:a|いきしちにひみりぎじぢびぴぃ:i|うくすつぬふむゆるぐずづぶぷゅぅ:u|えけせてねへめれげぜでべぺぇ:e|おこそとのほもよろをごぞどぼぽょぉ:o".split("|").map((x) => x.split(":"));
  function syllables(text) {
    const out = []; let sp = false;
    for (const tok of String(text).match(/[가-힣]|[ぁ-ヿ]|[A-Za-z']+|\d|\s+|[^\s]/g) || []) {
      if (/^\s/.test(tok) || /^[,.!?~…、。]/.test(tok)) { if (out.length) out[out.length - 1].sp = true; if (!/^\s/.test(tok) && out.length) out[out.length - 1].s += tok; continue; }
      if (/[가-힣]/.test(tok)) { const c = tok.charCodeAt(0) - 0xac00; out.push({ s: tok, v: JUNG[Math.floor((c % 588) / 28)], c: CHO[Math.floor(c / 588)], f: c % 28 > 0 }); }
      else if (/[ぁ-ヿ]/.test(tok)) { const h = tok >= "ァ" && tok <= "ヶ" ? String.fromCharCode(tok.charCodeAt(0) - 96) : tok, r = KANA.find((x) => x[0].includes(h)); if (/[ゃゅょぁぃぅぇぉっー]/.test(h) && out.length) { out[out.length - 1].s += tok; if (r) out[out.length - 1].v = r[1]; } else out.push({ s: tok, v: r ? r[1] : "eu", c: "" }); }
      else if (/[A-Za-z]/.test(tok)) {
        const parts = tok.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]+$|[^aeiouy](?=[^aeiouy]))?/gi) || [tok];
        if (parts.length > 1 && /^[^aeiouy]*e(d|s)?$/i.test(parts.at(-1)) && !/[lr]e$/i.test(tok)) { const l = parts.pop(); parts[parts.length - 1] += l; }
        parts.forEach((p) => { const w = (/[aeiouy]+/i.exec(p) || ["a"])[0].toLowerCase(), v = /^(ee|ea|i|y|ie)$/.test(w) ? "i" : /^(oo|ou|u|ue)$/.test(w) ? "u" : /^(o|oa|ow)/.test(w) ? "o" : /^(e|ai|ay|ei)/.test(w) ? "e" : "a"; const c = (p[0] || "").toLowerCase(); out.push({ s: p, v, c: "pbtdkgsczjhmn".includes(c) ? ({ b: "p", d: "t", g: "k", z: "s" }[c] || c) : "" }); });
      } else if (/\d/.test(tok)) out.push({ s: tok, v: "i", c: "" });
    }
    return out.slice(0, 30);
  }
  /** 가사 한 줄 → 2마디(32스텝) 음표. contour: 음계 도수 배열(AI 또는 규칙 작곡이 정함) */
  function lineNotes(text, contour, chords, key, mode, seed, bars = 2) {
    const syl = syllables(text); if (!syl.length) return [];
    const total = bars * 16, grid = syl.length > total / 2.5 ? 1 : 2, span = total - (syl.length > 10 ? 4 : 8);
    let u = 0; const pos = syl.map((x) => { const p = u; u += 1 + (x.sp ? 0.7 : 0); return p; });
    const last = pos.at(-1) || 1; let prev = -grid; const r = rng(seed);
    const notes = syl.map((x, i) => {
      let st = Math.round((pos[i] / last) * span / grid) * grid; if (syl.length === 1) st = 0; if (st <= prev) st = prev + grid; prev = st;
      const ci = (i / Math.max(1, syl.length - 1)) * (contour.length - 1), base = contour[Math.round(ci)];
      let deg = base + (r() < 0.22 && i && i < syl.length - 1 ? (r() < 0.5 ? 1 : -1) : 0);
      const ch = parseChord(chords[Math.min(chords.length - 1, Math.floor(st / 16))]);
      if (ch && (st % 8 === 0 || i === syl.length - 1)) deg = snap(deg, ch, key, mode);
      return { step: st, deg, syl: x };
    });
    notes.forEach((n, i) => { const nx = notes[i + 1]; n.len = nx ? Math.max(1, Math.min(nx.step - n.step, n.syl.sp ? 4 : 8)) : Math.max(2, Math.min(8, total - n.step - 1)); });
    return notes.filter((n) => n.step < total);
  }
  function snap(deg, ch, key, mode) {
    const tones = ch.iv.map((i) => mod(ch.root + i, 12));
    for (const d of [0, -1, 1, -2, 2]) if (tones.includes(mod(NOTE[key] + SCALE[mode][mod(deg + d, 7)], 12))) return deg + d;
    return deg;
  }
  const degMidi = (key, mode, deg, base = 60) => { const k = NOTE[key]; return base + (k > 6 ? k - 12 : k) + SCALE[mode][mod(deg, 7)] + 12 * Math.floor(deg / 7); };
  /** 규칙 작곡: 섹션 종류별 음높이 윤곽 */
  function contour(type, seed) {
    const r = rng(seed), hi = type === "chorus" ? 5 : type === "bridge" ? 4 : 2, out = []; let d = hi + Math.floor(r() * 3) - 1;
    for (let i = 0; i < 8; i++) { out.push(d); d += [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)]; if (d > hi + 4) d -= 3; if (d < hi - 3) d += 3; }
    return out;
  }
  const progression = (genre, type, key, mode) => { const g = GENRES[genre]; return (type === "chorus" ? g.chorus : type === "bridge" ? [5, 3, 1, 4] : g.verse).map((d) => chordOf(key, mode, d, g.sev)); };

  /** 한 마디 편곡 → [{tr, t(마디 시작 기준 초), ...}]
   *  b: {genre,key,mode,bpm,chord,next,energy 0~1,notes(이 마디 음표),voice,fill,first,mute} */
  function bar(b) {
    const g = GENRES[b.genre], st = 60 / b.bpm / 4, ev = [], P = b.energy >= 0.62 ? g.hi : g.lo, ch = parseChord(b.chord) || parseChord("C"), e = b.energy;
    const at = (k) => k * st + (k % 2 ? 0 : k % 4 === 2 ? g.swing * 2 * st : 0);
    const add = (o) => ev.push(o), root = 36 + mod(ch.root + 4, 12) - 4;   // E1~D#2 근처
    if (e >= 0.2) for (let k = 0; k < 16; k++) {
      const fill = b.fill && k >= 12 && e >= 0.4 && P.s !== NO;
      if (P.k[k] === "x" && (e >= 0.35 || k === 0)) add({ tr: "drums", k: "kick", t: at(k), kit: g.kit, vol: 0.8 + e * 0.2 });
      if (fill) add({ tr: "drums", k: k % 2 ? "tom" : "snare", t: at(k), kit: g.kit, vol: 0.45 + (k - 12) * 0.12, f: 210 - (k - 12) * 25 });
      else if (P.s[k] === "x" && e >= 0.35) add({ tr: "drums", k: g.clap ? "clap" : "snare", t: at(k), kit: g.kit, vol: 0.6 + e * 0.4 });
      if (P.h[k] === "x" && !fill) add({ tr: "drums", k: "hat", t: at(k), kit: g.kit, open: e > 0.8 && k % 8 === 6, vol: k % 4 === 0 ? 1 : 0.65 });
      const bc = P.b[k]; if (bc !== "." && e >= 0.3) { let n = 1; while (k + n < 16 && P.b[k + n] === ".") n++; add({ tr: "bass", t: at(k), dur: Math.min(n, 6) * st * 0.95, m: root + (bc === "o" ? 12 : bc === "5" ? 7 : 0), inst: g.bass, vol: 0.85 + e * 0.15 }); }
    }
    if (b.first && e >= 0.6) add({ tr: "drums", k: "crash", t: 0, vol: 0.8 });
    const v = ch.iv.map((i) => { let m = 48 + ch.root + i; while (m > 66) m -= 12; while (m < 53) m += 12; return m; }).sort((x, y) => x - y);
    if (g.pad) for (const m of v) add({ tr: "chords", t: 0, dur: 16 * st, m, inst: "pad", vol: 0.5 + e * 0.5 });
    const tones = g.power ? [root + 12, root + 19, root + 24] : v; let ai = 0;
    for (let k = 0; k < 16; k++) if (P.c[k] === "x") {
      let n = 1; while (k + n < 16 && P.c[k + n] !== "x") n++;
      const vol = (0.65 + e * 0.35) * (k % 4 === 0 ? 1 : 0.8);
      if (g.arp) add({ tr: "chords", t: at(k), dur: st * 0.95, m: v[ai++ % v.length] + (ai % 8 > 4 ? 12 : 0), inst: "chip", vol });
      else tones.forEach((m, i) => add({ tr: "chords", t: at(k) + (g.comp === "guitar" ? i * 0.012 : 0), dur: Math.min(n, 8) * st * 0.92, m, inst: g.comp, vol }));
    }
    let from = null;
    for (const n of b.notes || []) {
      const m = degMidi(b.key, b.mode, n.deg, b.voice === "low" ? 48 : 60), tt = at(n.step), dur = n.len * st;
      add({ tr: "vocal", t: tt, dur: dur * 0.98, m, v: n.syl.v, c: n.syl.c, final: n.syl.f, high: b.voice !== "low", from, s: n.syl.s, line: n.line, si: n.si });
      if (e >= 0.75) add({ tr: "lead", t: tt, dur: dur * 0.9, m: m + (b.voice === "low" ? 12 : 0), inst: g.lead, vol: 0.4 });
      from = m;
    }
    for (const n of b.riff || []) add({ tr: "lead", t: at(n.step), dur: n.len * st * 0.95, m: degMidi(b.key, b.mode, n.deg, 60), inst: g.lead, vol: 0.95 });
    return ev;
  }
  /** 보컬이 없는 섹션(인트로·간주·아웃트로)의 리드 악기 가락 */
  function riff(seed, chord, key, mode, barIdx) {
    const r = rng(seed * 31 + (barIdx % 2) * 977), ch = parseChord(chord), out = []; let k = 0, d = 4 + Math.floor(r() * 3);
    while (k < 15) { const len = [2, 2, 3, 4, 4][Math.floor(r() * 5)]; if (r() < 0.8) out.push({ step: k, len: Math.min(len, 16 - k), deg: k % 8 === 0 && ch ? snap(d, ch, key, mode) : d }); d = clamp(d + [-2, -1, 1, 1, 2][Math.floor(r() * 5)], 1, 9); k += len; }
    return out;
  }
  return { NOTE, KEYS, SCALE, GENRES, mod, clamp, rng, hash, parseChord, transposeChord, chordOf, syllables, lineNotes, degMidi, contour, progression, bar, riff };
})();
