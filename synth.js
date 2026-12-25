/* synth.js — 음원 파일 없이 WebAudio 노드만으로 연주하는 신시사이저
 * 드럼 · 베이스 · 화음 악기 · 리드 · 보컬 신스(모음 포먼트). AudioContext와 OfflineAudioContext 양쪽에서 같은 코드로 동작합니다. */
window.Synth = (() => {
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const TRACKS = ["drums", "bass", "chords", "lead", "vocal"];
  const LEVEL = { drums: 1.1, bass: 0.45, chords: 1.5, lead: 1.6, vocal: 1.5 };

  function noiseBuf(ctx, sec = 1) {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0);
    let s = 1234567; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823.5) - 1; }
    return b;
  }
  function roomIR(ctx, sec = 1.4) {
    const n = Math.ceil(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    let s = 424243; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = ((s / 1073741823.5) - 1) * Math.pow(1 - i / n, 3.2); } }
    return b;
  }
  /** 마스터: 컴프레서 + 리미터. 입력 노드를 돌려줍니다 */
  function chain(ctx, dest) {
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 3.5; c.attack.value = 0.006; c.release.value = 0.18;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; lim.knee.value = 0;
    c.connect(lim).connect(dest); return c;
  }
  /** 트랙별 버스 + 리버브 + (선택) 마스터 컴프레서 */
  function rig(ctx, dest, { master = true, mix = {} } = {}) {
    const R = { ctx, noise: noiseBuf(ctx), bus: {}, lastV: null };
    R.out = ctx.createGain(); R.out.gain.value = 0.72;
    R.out.connect(master ? chain(ctx, dest) : dest);
    const rv = ctx.createConvolver(); rv.buffer = roomIR(ctx); const rg = ctx.createGain(); rg.gain.value = 0.5; rv.connect(rg).connect(R.out);
    for (const k of TRACKS) {
      const g = ctx.createGain(); g.gain.value = LEVEL[k] * (mix[k] ?? 1); g.connect(R.out);
      const send = ctx.createGain(); send.gain.value = { drums: 0.06, bass: 0, chords: 0.22, lead: 0.3, vocal: 0.3 }[k]; g.connect(send).connect(rv);
      R.bus[k] = g;
    }
    return R;
  }
  const setMix = (R, k, v) => R.bus[k].gain.setTargetAtTime(LEVEL[k] * v, R.ctx.currentTime, 0.02);

  const env = (g, t, a, peak, d) => { g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function osc(R, type, f, t, end, out, det = 0) { const o = R.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(out); o.start(t); o.stop(end); return o; }
  const gain = (R, v = 0) => { const g = R.ctx.createGain(); g.gain.value = v; return g; };
  const filt = (R, type, f, q = 0.7) => { const b = R.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  function nz(R, t, dur, type, f, q, peak, out, a = 0.001) {
    const s = R.ctx.createBufferSource(); s.buffer = R.noise; s.loop = true; const b = filt(R, type, f, q), g = gain(R);
    env(g.gain, t, a, peak, dur); s.connect(b).connect(g).connect(out); s.start(t, (t * 7.13) % 0.9); s.stop(t + dur + a + 0.05);
  }

  /* 드럼 키트: acoustic / 808 / lofi / chip */
  function drum(R, e, t) {
    const out = R.bus.drums, v = e.vol ?? 1, kit = e.kit || "acoustic", end = t + 0.6;
    if (e.k === "kick") {
      const g = gain(R), long = kit === "808" ? 0.5 : kit === "chip" ? 0.12 : 0.26, o = osc(R, kit === "chip" ? "square" : "sine", kit === "808" ? 120 : 155, t, t + long + 0.1, g);
      o.frequency.exponentialRampToValueAtTime(kit === "808" ? 40 : 46, t + (kit === "808" ? 0.12 : 0.09)); env(g.gain, t, 0.002, (kit === "chip" ? 0.35 : 0.95) * v, long); g.connect(out);
      if (kit === "acoustic") nz(R, t, 0.015, "highpass", 2500, 0.7, 0.18 * v, out);
    } else if (e.k === "snare") {
      const f = { acoustic: 1900, 808: 2600, lofi: 1300, chip: 4000 }[kit];
      nz(R, t, kit === "808" ? 0.13 : 0.18, "bandpass", f, 0.6, 0.55 * v, out);
      const g = gain(R), o = osc(R, "triangle", 230, t, t + 0.16, g); o.frequency.exponentialRampToValueAtTime(150, t + 0.07); env(g.gain, t, 0.001, 0.3 * v, 0.1); g.connect(out);
    } else if (e.k === "clap") { for (const d of [0, 0.012, 0.024]) nz(R, t + d, d === 0.024 ? 0.15 : 0.012, "bandpass", 1500, 1.1, 0.42 * v, out); }
    else if (e.k === "hat") nz(R, t, e.open ? 0.22 : 0.04, "highpass", kit === "lofi" ? 5200 : 8000, 0.7, (kit === "lofi" ? 0.1 : 0.15) * v, out);
    else if (e.k === "crash") nz(R, t, 1.1, "highpass", 5200, 0.5, 0.2 * v, out);
    else if (e.k === "tom") { const g = gain(R), o = osc(R, "sine", e.f || 160, t, end, g); o.frequency.exponentialRampToValueAtTime((e.f || 160) * 0.55, t + 0.2); env(g.gain, t, 0.002, 0.55 * v, 0.25); g.connect(out); }
  }
  function bass(R, e, t) {
    const g = gain(R), f = filt(R, "lowpass", 700, 1.2), d = e.dur, v = e.vol ?? 1, end = t + d + 0.1, F = hz(e.m);
    if (e.inst === "sub") { osc(R, "sine", F, t, end, g); osc(R, "triangle", F, t, end, f); f.frequency.value = 400; f.connect(g); }
    else if (e.inst === "square") { osc(R, "square", F, t, end, f); f.frequency.value = 900; f.connect(g); }
    else { osc(R, "sawtooth", F, t, end, f); osc(R, "sine", F, t, end, g); f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(260, t + d); f.connect(g); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.34 * v, t + 0.006); g.gain.setTargetAtTime(0.2 * v, t + 0.02, 0.12); g.gain.setTargetAtTime(0.0001, t + d * 0.92, 0.02);
    g.connect(R.bus.bass);
  }
  function keys(R, e, t, busName = "chords") {
    const v = (e.vol ?? 1), d = e.dur, F = hz(e.m), out = R.bus[busName], g = gain(R);
    if (e.inst === "pad") {
      const f = filt(R, "lowpass", 1500), end = t + d + 0.5; for (const x of [-7, 7]) osc(R, "sawtooth", F, t, end, f, x);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045 * v, t + Math.min(0.3, d * 0.4)); g.gain.setValueAtTime(0.045 * v, t + d * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.45); f.connect(g).connect(out);
    } else if (e.inst === "piano") {
      const f = filt(R, "lowpass", 3800), D = Math.max(0.9, d * 1.3), end = t + D + 0.1; f.frequency.setValueAtTime(4600, t); f.frequency.exponentialRampToValueAtTime(900, t + D);
      osc(R, "triangle", F, t, end, f); const h = gain(R, 0.3); osc(R, "sine", F * 2.002, t, end, h); h.connect(f); const h3 = gain(R, 0.12); osc(R, "sawtooth", F, t, end, h3); h3.connect(f);
      env(g.gain, t, 0.004, 0.15 * v, D); f.connect(g).connect(out);
    } else if (e.inst === "epiano") {
      const D = Math.max(0.7, d * 1.2), end = t + D + 0.1, mg = R.ctx.createGain(), c = osc(R, "sine", F, t, end, g); mg.gain.setValueAtTime(F * 1.4, t); mg.gain.exponentialRampToValueAtTime(F * 0.05, t + 0.5);
      osc(R, "sine", F * 2, t, end, mg); mg.connect(c.frequency); env(g.gain, t, 0.005, 0.13 * v, D); g.connect(out);
    } else if (e.inst === "guitar" || e.inst === "pluck") {
      const D = e.inst === "guitar" ? Math.min(1.1, Math.max(0.45, d)) : 0.4, end = t + D + 0.05, f = filt(R, "lowpass", 3000, 2); f.frequency.setValueAtTime(e.inst === "guitar" ? 3800 : 5200, t); f.frequency.exponentialRampToValueAtTime(700, t + D * 0.6);
      osc(R, "sawtooth", F, t, end, f); osc(R, "triangle", F, t, end, f, 5); env(g.gain, t, 0.002, 0.1 * v, D); f.connect(g).connect(out);
    } else if (e.inst === "drive") {
      const ws = R.ctx.createWaveShaper(); ws.curve = drive(); const pre = gain(R, 0.7), f = filt(R, "lowpass", 2600), end = t + d + 0.08; osc(R, "sawtooth", F, t, end, pre, -4); osc(R, "sawtooth", F, t, end, pre, 5);
      pre.connect(ws).connect(f).connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.055 * v, t + 0.006); g.gain.setValueAtTime(0.055 * v, t + d * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.03); g.connect(out);
    } else if (e.inst === "chip") {
      const end = t + d + 0.02; osc(R, "square", F, t, end, g); g.gain.setValueAtTime(0.09 * v, t); g.gain.setValueAtTime(0.055 * v, t + d * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + d); g.connect(out);
    } else { // supersaw
      const f = filt(R, "lowpass", 4200), end = t + d + 0.15; for (const x of [-14, 0, 13]) osc(R, "sawtooth", F, t, end, f, x);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.055 * v, t + 0.01); g.gain.setTargetAtTime(0.03 * v, t + 0.04, 0.1); g.gain.setTargetAtTime(0.0001, t + d * 0.9, 0.03); f.connect(g).connect(out);
    }
  }
  let _drive; const drive = () => { if (!_drive) { _drive = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; _drive[i] = Math.tanh(x * 5); } } return _drive; };

  /* 보컬 신스: 톱니파(성대) → 모음 포먼트 대역통과 3개 병렬. 자음은 짧은 잡음/여닫힘으로 흉내만 냅니다. */
  const VOW = { a: [800, 1250, 2700], ae: [660, 1750, 2500], e: [500, 1900, 2550], eo: [600, 1000, 2550], o: [430, 800, 2600], u: [330, 850, 2400], eu: [370, 1350, 2350], i: [300, 2250, 3000] };
  function vocal(R, e, t) {
    const v = e.vol ?? 1, d = Math.max(0.08, e.dur), F = hz(e.m), end = t + d + 0.12, c = e.c || "", out = R.bus.vocal;
    const fm = VOW[e.v] || VOW.a, up = e.high ? 1.14 : 1;
    const delay = "pbtk".includes(c) && c ? 0.02 : "sjch".includes(c) && c ? 0.045 : 0.005;
    if ("sj".includes(c) && c) nz(R, t, 0.06, "highpass", 5500, 0.7, 0.07 * v, out, 0.01);
    else if ("ctkp".includes(c) && c) nz(R, t, 0.028, "bandpass", c === "p" ? 1400 : 3200, 0.8, 0.12 * v, out);
    else if (c === "h") nz(R, t, 0.05, "bandpass", fm[1], 1, 0.09 * v, out, 0.012);
    const src = gain(R, 1), g = gain(R), o = osc(R, "sawtooth", F, t, end, src), o2 = osc(R, "sawtooth", F, t, end, src, 6);
    if (e.from) for (const x of [o, o2]) { x.frequency.setValueAtTime(hz(e.from), t); x.frequency.exponentialRampToValueAtTime(F, t + Math.min(0.07, d * 0.4)); }
    if (d > 0.3) { const l = R.ctx.createOscillator(), lg = gain(R); l.frequency.value = 5.4; lg.gain.setValueAtTime(0, t + 0.18); lg.gain.linearRampToValueAtTime(22, t + 0.5); l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); l.start(t); l.stop(end); }
    const amp = [1, 0.62, 0.25];
    fm.forEach((f, i) => { const b = filt(R, "bandpass", f * up, [5, 8, 9][i]), a = gain(R, amp[i]); if (c === "m" || c === "n") { b.frequency.setValueAtTime(i ? f * 0.75 : 260, t); b.frequency.linearRampToValueAtTime(f * up, t + 0.07); } src.connect(b).connect(a).connect(g); });
    const body = filt(R, "lowpass", 420), ba = gain(R, 0.22); src.connect(body).connect(ba).connect(g);
    const s = t + delay; g.gain.setValueAtTime(0.0001, t); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.42 * v, s + 0.025); g.gain.setTargetAtTime(0.33 * v, s + 0.05, 0.15); g.gain.setTargetAtTime(0.0001, t + d * 0.93, e.final ? 0.018 : 0.03);
    g.connect(out);
  }
  function play(R, e, t) {
    if (e.tr === "drums") drum(R, e, t); else if (e.tr === "bass") bass(R, e, t); else if (e.tr === "vocal") vocal(R, e, t); else keys(R, e, t, e.tr);
  }
  /** 이벤트 목록 → AudioBuffer. 8초 조각마다 새 OfflineAudioContext로 렌더해 이어 붙이고(잔향 꼬리 포함) 마지막에 마스터를 겁니다. */
  async function renderAll(ev, dur, { mix = {}, sr = 44100, onP } = {}) {
    const N = Math.ceil(dur * sr), L = new Float32Array(N), Rr = new Float32Array(N), STEP = 8, TAIL = 4; let i = 0;
    for (let T = 0; T < dur; T += STEP) {
      const oc = new OfflineAudioContext(2, (STEP + TAIL) * sr, sr), r = rig(oc, oc.destination, { master: false, mix });
      while (i < ev.length && ev[i].t < T + STEP) { play(r, ev[i], Math.max(0, ev[i].t - T)); i++; }
      const b = await oc.startRendering(), o = Math.round(T * sr);
      [L, Rr].forEach((dst, c) => { const d = b.getChannelData(c), n = Math.min(d.length, N - o); for (let k = 0; k < n; k++) dst[o + k] += d[k]; });
      onP?.(Math.min(99, Math.round(((T + STEP) / dur) * 100)));
    }
    const oc = new OfflineAudioContext(2, N, sr), buf = oc.createBuffer(2, N, sr), s = oc.createBufferSource(); buf.copyToChannel(L, 0); buf.copyToChannel(Rr, 1); s.buffer = buf; s.connect(chain(oc, oc.destination)); s.start();
    return oc.startRendering();
  }
  /** AudioBuffer → 16bit WAV Blob */
  function wav(buf) {
    const ch = Math.min(2, buf.numberOfChannels), n = buf.length, dv = new DataView(new ArrayBuffer(44 + n * ch * 2)), s = (o, x) => [...x].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
    s(0, "RIFF"); dv.setUint32(4, 36 + n * ch * 2, true); s(8, "WAVEfmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); s(36, "data"); dv.setUint32(40, n * ch * 2, true);
    const D = []; for (let c = 0; c < ch; c++) D.push(buf.getChannelData(c)); let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const x = Math.max(-1, Math.min(1, D[c][i])); dv.setInt16(o, x < 0 ? x * 32768 : x * 32767, true); o += 2; }
    return new Blob([dv.buffer], { type: "audio/wav" });
  }
  return { TRACKS, rig, chain, setMix, play, renderAll, wav, hz, noiseBuf };
})();
