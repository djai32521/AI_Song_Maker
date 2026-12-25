/* AI 송 메이커 — 대화로 곡 전체를 만들고 고치는 웹 작곡실
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출(BYOK). 키가 없으면 songs.js의 규칙 엔진이 같은 편집 연산(ops)을 만듭니다. */
(() => {
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const API = "https://generativelanguage.googleapis.com/v1beta/models/", MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"];
const Q = new URLSearchParams(location.search), DEMO = Q.has("demo"), NS = "songmaker.";
const B = Band, G = B.GENRES, ls = { get: (k) => { try { return localStorage.getItem(NS + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(NS + k, v); } catch { /* 저장 공간 없음 */ } } };
const state = { lang: Q.get("lang") || ls.get("lang") || "ko", key: ls.get("key") || "", model: ls.get("model") || MODELS[0], sound: ls.get("sound") !== "off", genre: "citypop", song: null, hist: [], cur: -1, chat: [], fresh: new Set() };
if (!I18N[state.lang]) state.lang = "ko";
const t = (k, v = {}) => String(I18N[state.lang][k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function toast(m) { const e = $("#toast"); e.textContent = m; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove("on"), 2800); }
const engine = () => (DEMO ? "demo" : state.key ? "ai" : "rule");
const gName = (g) => G[g][state.lang], keyName = (s) => `${s.key} ${t(s.mode)}`;

/* ---------- Gemini ---------- */
async function gemini(text, schema, temperature = 0.9) {
  if (!state.key) throw new Error(t("needKey"));
  const r = await fetch(API + encodeURIComponent(state.model) + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": state.key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature, responseMimeType: "application/json", responseSchema: schema } }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error?.message || r.statusText);
  return JSON.parse(j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "{}");
}
const S = (description, x = {}) => ({ type: "STRING", description, ...x }), I = (description) => ({ type: "INTEGER", description }), A = (items, description) => ({ type: "ARRAY", items, description });
const TYPES = ["intro", "verse", "chorus", "bridge", "inter", "outro"];
const SEC = { type: "OBJECT", properties: { type: S("section type", { enum: TYPES }), energy: { type: "NUMBER", description: "0.2~1" }, chords: A(S("e.g. Am7"), "4 chords, one per bar"), lines: A(S("one lyric line = 2 bars, 7~13 syllables"), "verse/chorus 4 lines, bridge 2 lines, others empty"), melody: A(I("scale degree, 0=tonic, 7=octave, -3~10"), "8 degrees: contour of phrase 1 and 3"), melody2: A(I("scale degree"), "8 degrees: answer phrase 2 and 4") }, required: ["type", "energy", "chords", "lines"] };
const SONG_SCHEMA = { type: "OBJECT", properties: { title: S("song title"), cover: S("one emoji"), genre: S("genre", { enum: Object.keys(G) }), bpm: I("60~180"), key: S("tonic", { enum: B.KEYS }), mode: S("mode", { enum: ["major", "minor"] }), comment: S("one or two sentences to the user about the idea of the song"), sections: A(SEC) }, required: ["title", "cover", "genre", "bpm", "key", "mode", "comment", "sections"] };
const OPS = ["set_tempo", "transpose", "restyle", "extend", "remove_section", "set_energy", "set_lyrics", "set_chords", "new_melody", "mute_track", "set_title", "set_voice", "translate"];
const CHAT_SCHEMA = { type: "OBJECT", properties: { reply: S("short reply to the user"), ops: A({ type: "OBJECT", properties: { op: S("operation", { enum: OPS }), section: I("section index"), target: S("section type or all"), value: { type: "NUMBER" }, genre: S("genre", { enum: Object.keys(G) }), text: S("title / voice(high|low) / language code"), track: S("track", { enum: Synth.TRACKS }), on: { type: "BOOLEAN", description: "true = mute" }, lines: A(S("lyric line")), chords: A(S("chord")), melody: A(I("scale degree")), sections: A({ type: "OBJECT", properties: { type: S("type for extend"), section: I("index for translate"), lines: A(S("lyric line")) } }) }, required: ["op"] }) }, required: ["reply", "ops"] };

/** Gemini(또는 데모)의 곡 JSON을 검증해 내부 곡으로 */
function fromAI(j, base) {
  const song = { title: String(j.title || "Untitled").slice(0, 60), cover: String(j.cover || "🎵").slice(0, 4), topic: base.topic, theme: Songs.themeOf(base.topic), genre: G[j.genre] ? j.genre : base.genre, voice: base.voice, lang: base.lang, seed: base.seed, key: B.NOTE[j.key] !== undefined ? j.key : "C", mode: j.mode === "minor" ? "minor" : "major", bpm: B.clamp(Math.round(+j.bpm || 100), 60, 180), sections: [], mix: {} };
  const deg = (a) => (Array.isArray(a) && a.length > 2 ? a.slice(0, 16).map((d) => B.clamp(Math.round(+d) || 0, -3, 11)) : null);
  for (const x of (j.sections || []).slice(0, 14)) {
    if (!TYPES.includes(x.type)) continue; const s = Songs.section(song, x.type, (x.lines || []).map(String).filter(Boolean).slice(0, 6)), ch = (x.chords || []).filter((c) => B.parseChord(c)), a = deg(x.melody), b = deg(x.melody2);
    if (ch.length) s.chords = ch; if (a) s.melody = [a, b || a]; s.energy = B.clamp(+x.energy || 0.5, 0.2, 1); song.sections.push(s);
  }
  if (!song.sections.length) throw new Error("empty song"); return song;
}
async function makeSong() {
  const base = { topic: $("#topicIn").value.trim() || t("topics")[0] || "", genre: state.genre, voice: $("#voiceSel").value, lang: $("#lyrSel").value, form: $("#formSel").value, seed: 1 + Math.floor(Math.random() * 99999) };
  const btn = $("#makeBtn"); btn.disabled = true; btn.textContent = t("making");
  try {
    let song, note = "";
    if (DEMO) { const j = DEMO_DATA.song[base.lang]; await wait(900); song = fromAI(j, { ...base, seed: 5 }); note = j.comment; }
    else if (state.key) {
      const forms = { short: "intro, verse, chorus, outro", full: "intro, verse, chorus, verse, chorus, bridge, chorus, outro", long: "intro, verse, chorus, inter, verse, chorus, bridge, chorus, verse, chorus, outro" };
      const j = await gemini(`You are a songwriter. Write one complete ORIGINAL song. Never quote or imitate existing lyrics, melodies or named artists.\nTopic: ${base.topic}\nGenre: ${base.genre}\nLyric language: ${base.lang === "ko" ? "Korean" : "English"}\nForm: ${forms[base.form]}\nRules: chords use the chosen key; repeat the chorus lyrics exactly; concrete images instead of cliches; each lyric line 7~13 syllables; verse melody around degrees 0~5, chorus higher around 4~9, mostly stepwise, end phrases on chord tones. Write comment in ${state.lang === "ko" ? "Korean" : "English"}.`, SONG_SCHEMA);
      song = fromAI(j, base); note = j.comment || "";
    } else song = Songs.compose(base);
    state.hist = []; state.cur = -1; state.chat = []; state.fresh.clear(); openStudio(); commit(song, t("v_new"));
    say("ai", t("hello", { t: song.title, g: gName(song.genre), b: song.bpm, k: keyName(song) }) + (note ? "\n" + note : ""), [], engine());
  } catch (e) { toast(t("err") + e.message); } finally { btn.disabled = false; btn.innerHTML = `<span>${t("make")}</span>`; }
}
const DEMO_DATA = window.DEMO, wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- 대화 → ops ---------- */
function say(who, text, done = [], src = "") { state.chat.push({ who, text, done, src }); drawChat(); }
function drawChat(pending) {
  $("#msgs").innerHTML = state.chat.map((m) => `<div class="msg ${m.who === "me" ? "me" : "ai"}">${esc(m.text)}${m.done?.length ? `<div class="did">${[...new Set(m.done)].map((d) => `<span>${esc(I18N[state.lang].ops[d] || d)}</span>`).join("")}</div>` : ""}${m.src ? `<small>${t("tag_" + m.src)}</small>` : ""}</div>`).join("") + (pending ? `<div class="msg ai wait"></div>` : "");
  $("#msgs").scrollTop = 1e9;
}
async function chat(text) {
  if (!text || !state.song || chat.busy) return; chat.busy = true; say("me", text); drawChat(true); $("#chatSend").disabled = true;
  try {
    let reply = "", ops = [], src = "rule", extra = [];
    const d = DEMO && DEMO_DATA.chat[state.lang].find((x) => x.re.test(text) && (!x.tr || demoPairs(state.song, x.tr)));
    if (d) { await wait(700); src = "demo"; reply = d.reply; ops = d.tr ? [demoPairs(state.song, d.tr), ...d.ops] : d.ops; if (d.ops[0].op === "extend") ops = [{ op: "extend", sections: d.ops[0].sections.map((s) => ({ ...s, lines: state.song.lang === state.lang ? s.lines : swapLines(s.lines, state.song.lang) })) }]; }
    else if (state.key && !DEMO) {
      src = "ai"; const s = state.song, brief = { title: s.title, genre: s.genre, bpm: s.bpm, key: s.key, mode: s.mode, voice: s.voice, lyricLang: s.lang, mutedTracks: Object.keys(s.mix).filter((k) => s.mix[k] === 0), sections: s.sections.map((x, i) => ({ i, type: x.type, bars: x.bars, energy: +x.energy.toFixed(2), chords: x.chords, lines: x.lines })) };
      const j = await gemini(`You edit a song through operations. Song JSON:\n${JSON.stringify(brief)}\nRecent chat:\n${state.chat.slice(-7, -1).map((m) => m.who + ": " + m.text).join("\n")}\nUser request: ${text}\n
Operations: set_tempo{value bpm}; transpose{value semitones}; restyle{genre, value bpm optional}; extend{sections:[{type,lines}]} inserts before the outro; remove_section{section or target}; set_energy{section or target, value 0.2~1}; set_lyrics{section, lines}; set_chords{section or target, chords in current key}; new_melody{section or target, melody: 8 scale degrees 0=tonic 7=octave}; mute_track{track,on:true to mute}; set_title{text}; set_voice{text: high|low}; translate{text: language code, sections:[{section,lines}] for EVERY section that has lyrics}.
Translate so each line keeps nearly the same syllable count and stays singable; write Japanese in hiragana. New lyrics must be original and match the song's language and story. Use only the operations the user asked for. If nothing needs changing, return an empty ops array. Reply in ${state.lang === "ko" ? "Korean" : "English"}, one or two sentences.`, CHAT_SCHEMA, 0.7);
      reply = j.reply || ""; ops = j.ops || [];
    } else {
      await wait(250); const r = Songs.parse(text, state.song); ops = r.ops;
      for (const m of r.miss) extra.push(m === "lang" ? t("langMiss") : t("pairMiss", { n: m.split(":")[1] }));
    }
    const before = new Set(state.song.sections.map((s) => s.id)), r = Songs.applyOps(state.song, ops);
    if (r.done.length) { state.fresh = new Set(r.song.sections.filter((s) => !before.has(s.id)).map((s) => s.id)); commit(r.song, text); }
    const asked = ops.some((o) => o.op === "extend") && !r.done.includes("extend");
    say("ai", [reply || (r.done.length ? t("ok") : asked ? t("maxLen") : extra.length ? "" : t("dunno")), ...extra].filter(Boolean).join("\n"), r.done, src);
  } catch (e) { say("ai", t("err") + e.message); } finally { chat.busy = false; $("#chatSend").disabled = false; }
}
/* 데모 곡의 짝 가사(한↔영) */
const dLines = (l) => DEMO_DATA.song[l].sections.flatMap((s) => s.lines).concat(DEMO_DATA.chat[l][0].ops[0].sections.flatMap((s) => s.lines));
const swapLines = (lines, to) => { const a = dLines(to === "en" ? "ko" : "en"), b = dLines(to); return lines.map((l) => { const i = a.indexOf(l); return i < 0 ? l : b[i]; }); };
function demoPairs(song, to) { const sections = song.sections.map((s, i) => ({ section: i, lines: swapLines(s.lines, to), old: s.lines })).filter((x) => x.lines.some((l, k) => l !== x.old[k])); return sections.length ? { op: "translate", text: to, sections } : null; }

/* ---------- 버전 기록 ---------- */
function commit(song, label) {
  state.hist = state.hist.slice(0, state.cur + 1); state.hist.push({ song: structuredClone(song), label: String(label).slice(0, 60) }); if (state.hist.length > 40) state.hist.shift(); state.cur = state.hist.length - 1; load(song);
}
function load(song) { const frac = P.on || P.pos ? songPos() / (F?.dur || 1) : 0, on = P.on, sameLen = F && song.sections.length === state.song?.sections.length; state.song = song; F = Songs.flatten(song); if (on) stopNodes(); P.pos = sameLen ? frac * F.dur : Math.min(P.pos || (frac * F.dur), F.dur - 0.01); if (!on && !sameLen) P.pos = Math.min(P.pos, F.dur - 0.01); drawAll(); if (on) { startNodes(); drawPlay(); } if (!DEMO) ls.set("song", JSON.stringify(song)); }
function goVersion(i) { if (!state.hist[i]) return; state.cur = i; state.fresh.clear(); load(structuredClone(state.hist[i].song)); }

/* ---------- 재생: 앞으로 0.35초치 이벤트를 WebAudio에 예약 ---------- */
let AC = null, R = null, F = null; const P = { on: false, pos: 0, t0: 0, ac0: 0, i: 0 }; const perf = Q.get("clock") === "perf";
const clock = () => (perf || !AC ? performance.now() / 1000 : AC.currentTime), songPos = () => (P.on ? Math.max(P.pos, clock() - P.t0) : P.pos);
function startNodes() {
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume();
  const master = AC.createGain(); master.gain.value = state.sound ? 1 : 0; master.connect(AC.destination); R = Synth.rig(AC, master, { mix: state.song.mix }); R.master = master;
  if (P.pos >= F.dur - 0.05) P.pos = 0; P.t0 = clock() + 0.08 - P.pos; P.ac0 = AC.currentTime + 0.08 - P.pos; P.i = F.ev.findIndex((e) => e.t >= P.pos - 0.01); if (P.i < 0) P.i = F.ev.length; P.on = true;
}
function stopNodes() { if (P.on) P.pos = Math.min(songPos(), F.dur); P.on = false; if (R) { const r = R; r.master.gain.setTargetAtTime(0, AC.currentTime, 0.015); setTimeout(() => r.master.disconnect(), 150); R = null; } }
function pump() { if (!P.on) return; const now = songPos(); while (P.i < F.ev.length && F.ev[P.i].t < now + 0.35) { const e = F.ev[P.i++], w = P.ac0 + e.t; Synth.play(R, e, Math.max(AC.currentTime + 0.002, w)); } if (now >= F.dur + 0.8) { stopNodes(); P.pos = 0; drawPlay(); } }
setInterval(pump, 60);
function togglePlay() { P.on ? stopNodes() : startNodes(); drawPlay(); }
function seek(x) { const on = P.on; if (on) stopNodes(); P.pos = B.clamp(x, 0, F.dur - 0.05); if (on) startNodes(); }
function drawPlay() { $("#playBtn").textContent = P.on ? "❚❚" : "▶"; $("#playBtn").setAttribute("aria-label", P.on ? "pause" : "play"); }

/* ---------- 화면 ---------- */
const COL = { vocal: "#ffb43b", lead: "#ff8a70", chords: "#4fb3a9", bass: "#7fa4d6", drums: "#b9a899" };
const SC = { intro: "#6d6259", outro: "#6d6259", verse: "#2c4a6e", chorus: "#cf3f2b", bridge: "#8a4a78", inter: "#1d7a78" };
const TAPE = { ballad: ["#8a4a78", "#d9a5b3", "#f0d9c0"], citypop: ["#cf3f2b", "#e2a02c", "#1d7a78"], lofi: ["#8b6b4a", "#c9a36b", "#5f7d6a"], edm: ["#5a3fc0", "#d94fa0", "#36b5d9"], rock: ["#222", "#cf3f2b", "#999"], hiphop: ["#3c6e47", "#e2c02c", "#222"], trot: ["#d9306b", "#f0b429", "#3aa66b"], folk: ["#6b8f4e", "#c9b45a", "#a0623a"], chip: ["#2f6fd0", "#46c06a", "#e2d02c"] };
let lastKara = "";
function drawAll() {
  const s = state.song; if (!s) return;
  $("#titleIn").value = s.title; $("#tapeTitle").textContent = [...s.title].length > 15 ? [...s.title].slice(0, 14).join("") + "…" : s.title; $("#tapeSub").textContent = `${s.cover} ${gName(s.genre)} · ${s.bpm} BPM`;
  TAPE[s.genre].forEach((c, i) => $("#tape").style.setProperty("--c" + (i + 1), c));
  $("#meta").innerHTML = `<span><b>${G[s.genre].icon} ${gName(s.genre)}</b></span><span>${s.bpm} BPM</span><span>${keyName(s)}</span><span>${t("bars", { n: F.bars.length })}</span>`;
  $("#tDur").textContent = mmss(F.dur); $("#undoBtn").disabled = state.cur <= 0;
  $("#strip").innerHTML = s.sections.map((x, i) => `<button data-i="${i}" class="s-${x.type} ${state.fresh.has(x.id) ? "fresh" : ""}" style="--b:${x.bars}" title="${I18N[state.lang].sec[x.type]}">${I18N[state.lang].sec[x.type]}<small>${t("bars", { n: x.bars })}</small></button>`).join("");
  $("#p_lyr").innerHTML = s.sections.map((x, i) => `<div class="sec s-${x.type}" data-i="${i}"><header><b>${i + 1}. ${I18N[state.lang].sec[x.type]}</b><div>${[["mel", "🎲", "bMel"], ["up", "←", "bUp"], ["down", "→", "bDown"], ["dup", "⧉", "bDup"], ["del", "✕", "bDel"]].map(([a, ic, l]) => `<button data-a="${a}" title="${t(l)}" aria-label="${t(l)}">${ic}</button>`).join("")}</div></header>
    <input type="text" data-f="chords" value="${esc(x.chords.join(" "))}" aria-label="chords"><textarea data-f="lines" rows="${Math.max(2, x.lines.length)}" placeholder="${t("noLyr")}">${esc(x.lines.join("\n"))}</textarea><label>${t("energy")}<input type="range" data-f="energy" min="0.2" max="1" step="0.05" value="${x.energy}"></label></div>`).join("");
  $("#p_mix").innerHTML = Synth.TRACKS.map((k) => { const v = s.mix[k] ?? 1; return `<div class="ch" data-t="${k}"><b style="border-left:6px solid ${COL[k]};padding-left:8px">${I18N[state.lang].tr[k]}</b><input type="range" min="0" max="1.3" step="0.05" value="${v}" aria-label="${k}"><span>${Math.round(v * 100)}%</span><button class="ghost ${v === 0 ? "on" : ""}">${t("mute")}</button></div>`; }).join("");
  $("#p_ver").innerHTML = state.hist.map((h, i) => `<div class="ver ${i === state.cur ? "cur" : ""}"><span>v${i + 1} · ${esc(h.label)} <small>${gName(h.song.genre)} · ${h.song.bpm} BPM · ${t("bars", { n: h.song.sections.reduce((a, x) => a + x.bars, 0) })}</small></span>${i === state.cur ? `<b>${t("cur")}</b>` : `<button class="ghost" data-v="${i}">${t("back")}</button>`}</div>`).reverse().join("");
  lastKara = ""; drawPlay();
}
const cv = $("#roll"), cx = cv.getContext("2d");
function drawRoll(now) {
  const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); } if (cv.height !== Math.round(h * dpr)) cv.height = Math.round(h * dpr);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = "#211a17"; cx.fillRect(0, 0, w, h);
  const span = F.bd * (w < 520 ? 2.4 : 4.5), x0 = now - span * 0.28, X = (tt) => ((tt - x0) / span) * w, lo = 34, hi = 86, top = 24, bot = h - 34, Y = (m) => bot - ((m - lo) / (hi - lo)) * (bot - top);
  for (const s of F.secs) { if (s.t1 < x0 || s.t0 > x0 + span) continue; const a = X(s.t0), b = X(s.t1); cx.fillStyle = SC[s.type]; cx.globalAlpha = 0.9; cx.fillRect(a, 0, b - a - 2, 20); cx.globalAlpha = 1; cx.fillStyle = "#fff"; cx.font = "700 12px system-ui,'Malgun Gothic'"; cx.fillText(I18N[state.lang].sec[s.type], Math.max(a, 0) + 8, 14.5); }
  for (let b = Math.max(0, Math.floor(x0 / F.bd)); b * F.bd < x0 + span && b <= F.bars.length; b++) { const x = X(b * F.bd); cx.fillStyle = "#4a3d35"; cx.fillRect(x, 20, 1.5, h); if (F.bars[b]) { cx.fillStyle = "#cbb9a7"; cx.font = "600 12px system-ui"; cx.fillText(F.bars[b], x + 7, 36); } for (let q = 1; q < 4; q++) { cx.fillStyle = "#322823"; cx.fillRect(x + (q * F.bd / 4 / span) * w, 20, 1, h); } }
  const mut = state.song.mix, DY = { kick: 27, snare: 18, clap: 18, tom: 18, hat: 9, crash: 9 };
  let i = F.ev.findIndex((e) => e.t > x0 - F.bd * 1.1); if (i < 0) i = F.ev.length; const voc = [];
  for (; i < F.ev.length && F.ev[i].t < x0 + span; i++) {
    const e = F.ev[i], x = X(e.t), act = P.on && now >= e.t && now < e.t + Math.max(0.12, e.dur || 0), off = mut[e.tr] === 0;
    if (e.tr === "vocal") { voc.push([e, x, act, off]); continue; }
    cx.globalAlpha = off ? 0.12 : act ? 1 : e.tr === "lead" ? 0.55 : 0.6;
    if (e.tr === "drums") { cx.fillStyle = act ? "#fff" : COL.drums; cx.beginPath(); cx.arc(x + 3, h - DY[e.k] + 2, act ? 4.5 : 3, 0, 7); cx.fill(); }
    else { cx.fillStyle = COL[e.tr]; const ww = Math.max(3, (e.dur / span) * w - 2); cx.beginPath(); cx.roundRect(x, Y(e.m) - 3, ww, e.inst === "pad" ? 3 : 6, 3); cx.globalAlpha *= e.inst === "pad" ? 0.4 : 1; cx.fill(); }
  }
  for (const [e, x, act, off] of voc) { const ww = Math.max(12, (e.dur / span) * w - 1); cx.globalAlpha = off ? 0.15 : 1; cx.fillStyle = act ? "#fff" : COL.vocal; cx.beginPath(); cx.roundRect(x, Y(e.m) - 10, ww, 20, 6); cx.fill(); cx.fillStyle = "#2a211c"; cx.font = "700 13px system-ui,'Malgun Gothic'"; cx.save(); cx.beginPath(); cx.rect(x, 0, ww + 3, h); cx.clip(); cx.fillText(e.s, x + 4, Y(e.m) + 4.5); cx.restore(); }
  cx.globalAlpha = 1; cx.fillStyle = "#cf3f2b"; cx.fillRect(w * 0.28 - 1, 20, 3, h);
}
function frame() {
  requestAnimationFrame(frame); if (!F || $("#studio").hidden) return;
  const now = Math.min(songPos(), F.dur), p = now / F.dur; drawRoll(now); $("#tNow").textContent = mmss(now);
  const a = (now * 150) % 360; $("#reelL").setAttribute("transform", `rotate(${a} 96 102)`); $("#reelR").setAttribute("transform", `rotate(${a} 204 102)`); $("#rollL").setAttribute("r", 23 - p * 8); $("#rollR").setAttribute("r", 15 + p * 8);
  const cur = F.secs.findIndex((s) => now >= s.t0 && now < s.t1);
  $$("#strip button").forEach((b, i) => { const s = F.secs[i]; b.style.setProperty("--p", B.clamp((now - s.t0) / (s.t1 - s.t0), 0, 1) * 100 + "%"); }); if (cur !== frame.cur) { frame.cur = cur; $$(".sec").forEach((e, i) => e.classList.toggle("now", i === cur)); }
  const L = F.lyr.find((l) => now >= l.t0 - 0.3 && now < l.t1 - 0.3), html = L ? L.syl.map((x) => `<i class="${now >= x.t ? "on" : ""}">${esc(x.s)}</i>${x.sp ? " " : ""}`).join("") : cur >= 0 ? `<i>♪ ${I18N[state.lang].sec[F.secs[cur].type]}</i>` : ""; if (html !== lastKara) $("#kara").innerHTML = lastKara = html;
}

/* ---------- 내보내기 ---------- */
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(t("saved", { f: name })); }
const renderWav = (onP) => Synth.renderAll(F.ev, F.dur + 1.8, { mix: state.song.mix, onP });
const fname = () => (state.song.title.replace(/[\\/:*?"<>|]/g, "").trim() || "song");
async function doExport(k) {
  const s = state.song; $("#expMenu").hidden = true; $("#expBtn").setAttribute("aria-expanded", "false");
  if (k === "wav") { const b = $("#expBtn"); b.disabled = true; try { const buf = await renderWav((p) => (b.textContent = t("rendering", { p }))); download(Synth.wav(buf), fname() + ".wav"); } catch (e) { toast(t("err") + e.message); } b.disabled = false; b.textContent = t("exportB"); }
  else if (k === "mid") download(Songs.midi(s), fname() + ".mid");
  else if (k === "txt") download(new Blob([`${s.title}\n${gName(s.genre)} · ${s.bpm} BPM · ${keyName(s)}\n\n` + s.sections.map((x) => `[${I18N[state.lang].sec[x.type]}] ${x.chords.join(" - ")}\n${x.lines.join("\n")}`).join("\n\n")], { type: "text/plain;charset=utf-8" }), fname() + ".txt");
  else if (k === "json") download(new Blob([JSON.stringify({ app: "AI_Song_Maker", v: 1, song: s }, null, 1)], { type: "application/json" }), fname() + ".song.json");
  else $("#fileIn").click();
}
function validSong(s) { return s && typeof s.title === "string" && G[s.genre] && B.NOTE[s.key] !== undefined && B.SCALE[s.mode] && s.bpm >= 60 && s.bpm <= 180 && Array.isArray(s.sections) && s.sections.length && s.sections.length <= 60 && s.sections.every((x) => TYPES.includes(x.type) && x.bars > 0 && x.bars <= 32 && Array.isArray(x.lines) && x.chords?.length && x.chords.every((c) => B.parseChord(c)) && Array.isArray(x.melody) && x.melody.every((m) => Array.isArray(m) && m.length && m.every(Number.isFinite))); }

/* ---------- 이벤트 ---------- */
function openStudio() { stopNodes(); P.pos = 0; $("#start").hidden = true; $("#studio").hidden = false; $("#newBtn").hidden = false; scrollTo(0, 0); }
function openStart() { stopNodes(); drawPlay(); $("#start").hidden = false; $("#studio").hidden = true; $("#newBtn").hidden = true; }
function applyLang() {
  document.documentElement.lang = state.lang; $$("[data-i18n]").forEach((e) => (e.innerHTML = t(e.dataset.i18n))); $$("[data-i18n-ph]").forEach((e) => (e.placeholder = t(e.dataset.i18nPh))); $("#langBtn").textContent = state.lang === "ko" ? "EN" : "한국어"; $("#soundBtn").textContent = state.sound ? "🔊" : "🔇";
  const chips = (el, k) => ($(el).innerHTML = I18N[state.lang][k].map((x) => `<button type="button">${esc(x)}</button>`).join("")); chips("#topicChips", "topics"); chips("#chatChips", "chips");
  $("#genres").innerHTML = Object.keys(G).map((k) => `<button type="button" role="radio" aria-checked="${k === state.genre}" class="${k === state.genre ? "on" : ""}" data-g="${k}"><i>${G[k].icon}</i>${gName(k)}</button>`).join("");
  $("#engineNote").textContent = t("note_" + engine(), { m: state.model }); $("#engineTag").textContent = t("tag_" + engine()); $("#demoBadge").hidden = !DEMO;
  $("#modelSel").innerHTML = MODELS.map((m, i) => `<option value="${m}">${m} — ${t("m" + i)}</option>`).join("") + `<option value="custom">${t("custom")}</option>`; drawAll(); drawChat();
}
$("#langBtn").onclick = () => { state.lang = state.lang === "ko" ? "en" : "ko"; ls.set("lang", state.lang); $("#lyrSel").value = state.lang; applyLang(); };
$("#soundBtn").onclick = () => { state.sound = !state.sound; ls.set("sound", state.sound ? "on" : "off"); $("#soundBtn").textContent = state.sound ? "🔊" : "🔇"; if (R) R.master.gain.setTargetAtTime(state.sound ? 1 : 0, AC.currentTime, 0.02); };
$("#newBtn").onclick = openStart; $("#newForm").onsubmit = (e) => { e.preventDefault(); makeSong(); };
$("#topicChips").onclick = (e) => { if (e.target.tagName === "BUTTON") $("#topicIn").value = e.target.textContent; };
$("#genres").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; state.genre = b.dataset.g; $$("#genres button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); }); };
$("#chatForm").onsubmit = (e) => { e.preventDefault(); const v = $("#chatIn").value.trim(); if (chat.busy) return; $("#chatIn").value = ""; chat(v); };
$("#chatChips").onclick = (e) => { if (e.target.tagName === "BUTTON") chat(e.target.textContent); };
$("#playBtn").onclick = togglePlay; $("#stopBtn").onclick = () => { stopNodes(); P.pos = 0; drawPlay(); }; $("#undoBtn").onclick = () => goVersion(state.cur - 1);
$("#strip").onclick = (e) => { const b = e.target.closest("button"); if (b) { seek(F.secs[+b.dataset.i].t0); $(`.sec[data-i="${b.dataset.i}"]`)?.classList.add("now"); } };
cv.onclick = (e) => { const w = cv.clientWidth, span = F.bd * (w < 520 ? 2.4 : 4.5); seek(songPos() + ((e.offsetX / w) - 0.28) * span); };
$("#expBtn").onclick = () => { const m = $("#expMenu"); m.hidden = !m.hidden; $("#expBtn").setAttribute("aria-expanded", String(!m.hidden)); }; $("#expMenu").onclick = (e) => { if (e.target.dataset.x) doExport(e.target.dataset.x); };
document.addEventListener("click", (e) => { if (!e.target.closest(".exp")) $("#expMenu").hidden = true; });
$("#fileIn").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const j = JSON.parse(await f.text()); if (!validSong(j.song)) throw 0; j.song.mix ||= {}; j.song.seed = Math.floor(+j.song.seed) || 1; j.song.cover = String(j.song.cover || "🎵"); j.song.sections = j.song.sections.map((x) => ({ ...Songs.section(j.song, x.type), ...x, id: Math.random(), lines: x.lines.map(String), energy: B.clamp(+x.energy || 0.5, 0.2, 1) })); openStudio(); commit(j.song, t("v_load")); } catch { toast(t("badFile")); } };
$$(".tabs button").forEach((b) => (b.onclick = () => { $$(".tabs button").forEach((x) => x.classList.toggle("on", x === b)); for (const k of ["lyr", "mix", "ver"]) $("#p_" + k).hidden = k !== b.dataset.tab; }));
$("#titleIn").onchange = (e) => { const s = structuredClone(state.song); s.title = e.target.value.trim() || s.title; commit(s, t("v_edit")); };
$("#p_lyr").addEventListener("change", (e) => {
  const c = e.target.closest(".sec"), f = e.target.dataset.f; if (!c || !f) return; const s = structuredClone(state.song), x = s.sections[+c.dataset.i], v = e.target.value;
  if (f === "energy") x.energy = +v; else if (f === "chords") { const a = v.split(/[\s,|-]+/).filter((y) => B.parseChord(y)); if (a.length) x.chords = a; } else { x.lines = v.split("\n").map((y) => y.trim()).filter(Boolean).slice(0, 8); x.bars = Math.max(x.bars, x.lines.length * 2); }
  commit(s, `${t("v_edit")}: ${I18N[state.lang].sec[x.type]}`);
});
$("#p_lyr").addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]"); if (!b) return; const i = +b.closest(".sec").dataset.i, s = structuredClone(state.song), S_ = s.sections, a = b.dataset.a;
  if (a === "del") { if (S_.length < 2) return; S_.splice(i, 1); } else if (a === "dup") { const c = structuredClone(S_[i]); c.id = Math.random(); if (F.bars.length + c.bars > Songs.MAXBARS) return toast(t("maxLen")); state.fresh = new Set([c.id]); S_.splice(i + 1, 0, c); }
  else if (a === "mel") S_[i].melody = Songs.melodyFor({ seed: Math.floor(Math.random() * 1e6) }, S_[i].type); else { const j = i + (a === "up" ? -1 : 1); if (j < 0 || j >= S_.length) return; [S_[i], S_[j]] = [S_[j], S_[i]]; }
  commit(s, `${t("v_edit")}: ${b.title}`);
});
$("#p_mix").addEventListener("input", (e) => { const c = e.target.closest(".ch"); if (!c) return; setMix(c, +e.target.value); });
$("#p_mix").addEventListener("click", (e) => { const c = e.target.closest(".ch"); if (c && e.target.tagName === "BUTTON") { const v = state.song.mix[c.dataset.t] === 0 ? 1 : 0; c.querySelector("input").value = v; setMix(c, v); } });
function setMix(c, v) { const k = c.dataset.t; state.song.mix[k] = v; state.hist[state.cur].song.mix[k] = v; c.querySelector("span").textContent = Math.round(v * 100) + "%"; c.querySelector("button").classList.toggle("on", v === 0); if (R) Synth.setMix(R, k, v); if (!DEMO) ls.set("song", JSON.stringify(state.song)); }
$("#p_ver").onclick = (e) => { if (e.target.dataset.v) goVersion(+e.target.dataset.v); };
document.addEventListener("keydown", (e) => { if (e.code === "Space" && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) && !$("#studio").hidden) { e.preventDefault(); togglePlay(); } });
$("#keyBtn").onclick = () => { $("#keyIn").value = state.key; const c = !MODELS.includes(state.model); $("#modelSel").value = c ? "custom" : state.model; $("#modelCustom").hidden = !c; $("#modelCustom").value = c ? state.model : ""; $("#keyDlg").showModal(); };
$("#modelSel").onchange = (e) => ($("#modelCustom").hidden = e.target.value !== "custom");
$("#keySave").onclick = () => { state.key = $("#keyIn").value.trim(); const m = $("#modelSel").value; state.model = m === "custom" ? $("#modelCustom").value.trim() || MODELS[0] : m; ls.set("key", state.key); ls.set("model", state.model); applyLang(); toast(t("keyOk")); };

$("#lyrSel").value = state.lang; openStart();
if (DEMO) { $("#topicIn").value = t("topics")[0]; applyLang(); if (!Q.has("start")) makeSong(); }
else { try { const s = JSON.parse(ls.get("song") || "null"); if (validSong(s)) { s.mix ||= {}; openStudio(); commit(s, t("v_load")); say("ai", t("hello", { t: s.title, g: gName(s.genre), b: s.bpm, k: keyName(s) }), [], engine()); } } catch { /* 저장된 곡 없음 */ } applyLang(); }
frame();
window.__song = { state, P, chat, seek, togglePlay, renderWav, get F() { return F; } };
})();
