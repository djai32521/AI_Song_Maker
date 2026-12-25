/* songs.js — 키 없이도 동작하는 규칙 작곡 엔진: 한/영 짝 가사 은행 + 곡 구조 + 대화 명령 해석 */
window.Songs = (() => {
  const B = window.Band;
  /* 가사 은행(직접 씀). 한 줄 = [한국어, English]. v1/v2 벌스 4줄, c 코러스 4줄, b 브리지 2줄, x 연장용 새 벌스 4줄 */
  const BANK = {
    rain: { re: /비|우산|장마|밤|새벽|rain|night|umbrella|midnight/i, title: ["비 오는 밤의 신호등", "Traffic Lights in the Rain"], cover: "☔",
      v1: [["젖은 골목 끝에 네온이 번져", "Neon is bleeding on the wet back street"], ["작은 우산 하나 나눠 들고서", "One small umbrella and the two of us"], ["말없이 걷던 그 밤의 온도", "Warm was the night we walked without a word"], ["아직도 손끝에 남아 있어", "Still on my fingertips it wants to stay"]],
      v2: [["막차가 떠난 정류장 앞에", "Out by the stop where the last bus is gone"], ["빗소리만 우리 이름을 불러", "Only the rain is calling out our names"], ["괜찮다는 말 대신 너는", "Instead of saying it will be alright"], ["내 어깨에 살며시 기대", "You gently leaned upon my shoulder then"]],
      c: [["빨간불이면 좋겠어 조금만 더", "I wish the light stays red a little more"], ["이 길 위에 우리 멈춰 있게", "So we can stand here frozen on this road"], ["초록불이 켜지면 너는 가겠지", "The light turns green and you will walk away"], ["비야 천천히 내려 줘 오늘은", "Rain won't you slowly fall for us tonight"]],
      b: [["우산을 접으면 별이 보일까", "If I should fold it will the stars come out"], ["젖어도 좋아 너와 함께라면", "I do not mind the rain if you are here"]],
      x: [["아침이 와도 길은 젖어 있고", "Morning has come and still the road is wet"], ["네가 두고 간 우산을 말려", "I hang the old umbrella up to dry"], ["창가에 앉아 구름을 세면", "Sit by the window counting every cloud"], ["다시 비가 오길 기다려", "Waiting for one more rainy day with you"]] },
    sea: { re: /바다|여행|여름|파도|휴가|기차|sea|ocean|travel|trip|summer|wave|road/i, title: ["첫차 타고 바다로", "First Train to the Sea"], cover: "🌊",
      v1: [["가방엔 칫솔과 노래 몇 곡", "Toothbrush and a few songs inside my bag"], ["알람보다 먼저 눈을 떴어", "I woke up well before the morning bell"], ["창밖은 아직 파란 새벽빛", "Outside the glass the dawn is turning blue"], ["우리 자리는 바다 쪽 창가", "We took the seats that face the ocean side"]],
      v2: [["모래 위에 이름을 적으면", "Whenever we write names upon the sand"], ["파도가 와서 읽고 돌아가", "The waves come in to read and go back home"], ["주머니 속에 조개 하나가", "A single seashell in my pocket now"], ["여름을 통째로 품고 있어", "Is holding on to all of summertime"]],
      c: [["달려가자 파도가 부르잖아", "Run with me now the waves are calling out"], ["신발은 벗어 손에 들고서", "Take off your shoes and hold them in your hand"], ["지도에 없는 길이면 어때", "Who cares about a road not on the map"], ["오늘의 끝은 우리가 정해", "Tonight we get to choose the way it ends"]],
      b: [["돌아가는 표는 아직 접어 둬", "Keep the return ticket folded for now"], ["해가 질 때까지 조금만 더", "Just a bit longer till the sun goes down"]],
      x: [["소금기 묻은 바람을 타고", "Riding along a breeze that tastes of salt"], ["갈매기 한 마리 따라오네", "A single seagull comes along with us"], ["사진엔 다 안 담길 이 빛을", "This light will never fit inside a frame"], ["눈 속에 가만히 넣어 둘게", "So I will keep it quiet in my eyes"]] },
    cheer: { re: /응원|꿈|도전|시험|힘|희망|시작|취업|dream|cheer|hope|exam|start|brave|challenge/i, title: ["한 걸음 더", "One More Step"], cover: "🏃",
      v1: [["넘어진 자리에 꽃이 피었네", "A flower bloomed right where I took a fall"], ["무릎의 흙을 툭툭 털고서", "I brush the dirt away from both my knees"], ["느려도 괜찮아 내 발자국은", "It is okay if all my steps are slow"], ["지워지지 않고 이어지니까", "They never fade they carry on and on"]],
      v2: [["비교하던 거울을 닫아 두고", "I put away the mirror I would blame"], ["어제의 나와만 달리기로", "And only race the me of yesterday"], ["숨이 차오를 때 들리는 건", "And when I lose my breath what I can hear"], ["아직 뛰고 있는 내 심장", "Is my own heart that keeps on beating still"]],
      c: [["한 걸음 더 하늘이 가까워져", "One more step and the sky is drawing near"], ["떨리는 손을 높이 들어 봐", "Lift up your shaking hands into the air"], ["끝이라 믿은 그 문을 열면", "Open the door you thought would be the end"], ["새로운 아침이 기다려", "A brand new morning waits for you and me"]],
      b: [["혼자가 아니야 귀 기울여 봐", "You're not alone if you will only hear"], ["같은 박자로 뛰는 발소리", "The sound of feet that run in time with you"]],
      x: [["돌아보면 멀리도 왔구나", "Look back and see how very far we came"], ["작은 불빛들이 길이 되고", "The little lights have turned into a road"], ["다음 언덕엔 무엇이 있을까", "What will be waiting on the other hill"], ["두근거림을 신고서 가자", "Put on your beating heart and let us go"]] },
    home: { re: /퇴근|회사|월요일|커피|일상|고양이|집|work|office|coffee|monday|home|cat|daily/i, title: ["퇴근길 세레나데", "Off-Work Serenade"], cover: "🌆",
      v1: [["마지막 메일을 보내고 나면", "After I send the final mail today"], ["의자도 나처럼 한숨을 쉬어", "My chair lets out a sigh the same as me"], ["엘리베이터 거울 속에서", "Inside the elevator looking glass"], ["하루치 표정을 벗어 두고", "I leave the face I wore for the whole day"]],
      v2: [["편의점 불빛에 이끌려서", "Drawn by the light of a corner store"], ["계란 두 개랑 우유를 샀어", "I bought a pair of eggs and some milk"], ["골목 고양이가 아는 척하면", "And when the alley cat pretends to know"], ["오늘도 수고했단 말 같아", "It feels like someone telling me well done"]],
      c: [["집으로 가자 천천히 걸어가자", "Let us go home and take it nice and slow"], ["노을이 등을 밀어 주니까", "The evening glow is pushing on my back"], ["별일 없던 하루가 고마워", "I thank the day when nothing much went on"], ["이 노래만큼만 쉬어 가자", "And rest as long as this song carries on"]],
      b: [["내일 걱정은 신발장 위에", "Tomorrow's worry stays above the shoes"], ["오늘은 여기까지만 할래", "I think this is enough for me today"]],
      x: [["물이 끓는 소리를 들으며", "Listening to the water start to boil"], ["창문을 조금 열어 두었어", "I left the window open just a bit"], ["건너편 집에 불이 켜지면", "And when the light across the street comes on"], ["모두 무사히 돌아왔구나", "Everybody made it safely home"]] },
    love: { re: /./, title: ["네가 오는 쪽으로", "Toward You"], cover: "💌",
      v1: [["커피가 식는 줄도 모르고", "I never saw my coffee getting cold"], ["문이 열릴 때마다 고개를 들어", "I lift my head each time the door swings wide"], ["별거 아닌 척 연습한 인사가", "The casual hello that I rehearsed"], ["네 앞에선 자꾸만 엉켜", "Keeps getting tangled up in front of you"]],
      v2: [["네가 웃으면 봄이 한 뼘 자라", "And when you smile the spring grows by an inch"], ["횡단보도도 짧게 느껴져", "The crosswalk feels a little shorter now"], ["주머니 속에 접어 둔 마음", "The heart I folded in my pocket here"], ["구겨지기 전에 줄게", "I'll give it to you now before it creases"]],
      c: [["네가 오는 쪽으로 해가 떠", "The sun comes up from where you walk to me"], ["나는 자꾸 그쪽으로 기울어", "I lean that way again and then again"], ["한 마디면 돼 내 이름을 불러 줘", "One word will do so won't you call my name"], ["온 세상이 돌아볼 만큼", "Enough to make the whole world turn around"]],
      b: [["서툰 고백도 노래가 되면", "If clumsy words can turn into a song"], ["조금은 용기가 날 것 같아", "I think I might be brave enough for once"]],
      x: [["계절이 바뀌어도 그 자리에", "The seasons change and in the same old place"], ["우리가 앉던 초록 벤치에", "The green old bench where you and I would sit"], ["먼저 와 있을게 걱정 말고", "I will be early so do not you fear"], ["천천히 와도 돼 늘 하던 대로", "Come slowly like the way you always do"]] },
  };
  const PAIRS = new Map(); for (const b of Object.values(BANK)) for (const k of ["v1", "v2", "c", "b", "x"]) for (const p of b[k]) { PAIRS.set(p[0], p); PAIRS.set(p[1], p); }
  for (const b of Object.values(BANK)) { PAIRS.set(b.title[0], b.title); PAIRS.set(b.title[1], b.title); }
  const themeOf = (topic) => Object.keys(BANK).find((k) => BANK[k].re.test(topic || "")) || "love";
  let uid = 1;
  const ENERGY = { intro: 0.35, verse: 0.5, chorus: 0.92, bridge: 0.45, inter: 0.7, outro: 0.32 };
  const LYRIC = { v1: "verse", v2: "verse", x: "verse", c: "chorus", b: "bridge" };
  /** 섹션 하나 만들기. 같은 종류(type)는 같은 멜로디 윤곽을 써서 후렴이 반복되게 합니다. */
  function section(song, type, lines = [], over = {}) {
    const vocal = ["verse", "chorus", "bridge"].includes(type), bars = over.bars || (vocal ? Math.max(4, lines.length * 2) : 4);
    return { id: uid++, type, bars, energy: ENERGY[type] ?? 0.5, chords: B.progression(song.genre, type, song.key, song.mode), lines: lines.slice(), melody: melodyFor(song, type), ...over };
  }
  function melodyFor(song, type) {
    const s = B.hash(type) + song.seed * 101, a = B.contour(type, s), b = B.contour(type, s + 7); return [a, b, a, [...b.slice(0, 6), type === "chorus" ? 7 : 2, type === "chorus" ? 7 : 0]];
  }
  const FORMS = { short: ["intro", "v1", "c", "outro"], full: ["intro", "v1", "c", "v2", "c", "b", "c", "outro"], long: ["intro", "v1", "c", "inter", "v2", "c", "b", "c", "x", "c", "outro"] };
  function compose({ topic = "", genre = "citypop", voice = "high", lang = "ko", form = "full", seed = 1 }) {
    const g = B.GENRES[genre], th = themeOf(topic), bank = BANK[th], r = B.rng(seed * 131 + B.hash(topic + genre)), li = lang === "en" ? 1 : 0;
    const song = { title: bank.title[li], cover: bank.cover, topic, theme: th, genre, voice, lang, seed, mode: g.mode, key: ["C", "D", "Eb", "F", "G", "A", "Bb"][Math.floor(r() * 7)], bpm: Math.round(g.bpm + (r() - 0.5) * 8), sections: [], mix: {} };
    song.sections = FORMS[form].map((k) => LYRIC[k] ? section(song, LYRIC[k], bank[k].map((p) => p[li])) : section(song, k));
    const ch = song.sections.filter((s) => s.type === "chorus"); if (ch.length > 1) ch.at(-1).energy = 1;
    return song;
  }

  /* ---------- 곡 → 마디 → 이벤트 ---------- */
  function flatten(song) {
    const bars = [], ev = [], secs = [], bd = 240 / song.bpm, lyr = [];
    let bi = 0;
    song.sections.forEach((s, si) => {
      const t0 = bi * bd, notes = []; secs.push({ i: si, id: s.id, type: s.type, t0, t1: t0 + s.bars * bd, bar0: bi, bars: s.bars });
      s.lines.forEach((ln, li) => {
        if (li * 2 >= s.bars) return;
        const cs = [0, 1].map((k) => s.chords[(li * 2 + k) % s.chords.length]);
        const ns = B.lineNotes(ln, s.melody[li % s.melody.length] || [2, 2], cs, song.key, song.mode, song.seed + li * 13 + B.hash(s.type)).map((n, k) => ({ ...n, step: n.step + li * 32, line: li, si: k }));
        lyr.push({ si, li, t0: t0 + li * 2 * bd, t1: t0 + (li * 2 + 2) * bd, syl: ns.map((n) => ({ s: n.syl.s, sp: n.syl.sp, t: t0 + (n.step / 16) * bd, d: (n.len / 16) * bd })) }); notes.push(...ns);
      });
      for (let b = 0; b < s.bars; b++) {
        const spec = { genre: song.genre, key: song.key, mode: song.mode, bpm: song.bpm, voice: song.voice, energy: s.energy, chord: s.chords[b % s.chords.length], first: b === 0, fill: b === s.bars - 1 && si < song.sections.length - 1, notes: notes.filter((n) => Math.floor(n.step / 16) === b).map((n) => ({ ...n, step: n.step % 16 })) };
        if (!s.lines.length) spec.riff = B.riff(song.seed + B.hash(s.type), spec.chord, song.key, song.mode, b);
        for (const e of B.bar(spec)) ev.push({ ...e, t: e.t + bi * bd, sec: si }); bars.push(spec.chord); bi++;
      }
    });
    ev.sort((a, b) => a.t - b.t);
    return { ev, secs, bars, lyr, dur: bi * bd, bd };
  }

  /* ---------- 편집 연산(ops): 대화 명령·Gemini 응답·버튼이 모두 이 함수 하나로 곡을 바꿉니다 ---------- */
  const MAXBARS = 200;
  function applyOps(song, ops) {
    const s = structuredClone(song), done = [];
    const sec = (o) => { if (Number.isInteger(o.section) && s.sections[o.section]) return [o.section]; if (o.target) return s.sections.map((x, i) => (x.type === o.target ? i : -1)).filter((i) => i >= 0); return []; };
    for (const o of ops || []) {
      if (o.op === "set_tempo" && +o.value) { s.bpm = B.clamp(Math.round(+o.value), 60, 180); done.push(o.op); }
      else if (o.op === "transpose" && +o.value) { const n = B.clamp(Math.round(+o.value), -11, 11); s.key = B.KEYS[B.mod(B.NOTE[s.key] + n, 12)]; for (const x of s.sections) x.chords = x.chords.map((c) => B.transposeChord(c, n)); done.push(o.op); }
      else if (o.op === "restyle" && B.GENRES[o.genre]) {
        const g = B.GENRES[o.genre]; s.genre = o.genre; s.bpm = +o.value ? B.clamp(Math.round(+o.value), 60, 180) : g.bpm;
        for (const x of s.sections) x.chords = B.progression(s.genre, x.type, s.key, s.mode); done.push(o.op);
      }
      else if (o.op === "extend") {
        const add = (o.sections?.length ? o.sections : [{ type: "verse", lines: o.lines || [] }]).map((x) => section(s, ENERGY[x.type] !== undefined ? x.type : "verse", (x.lines || []).slice(0, 4)));
        const used = s.sections.reduce((a, x) => a + x.bars, 0); if (used + add.reduce((a, x) => a + x.bars, 0) > MAXBARS) continue;
        const at = s.sections.at(-1)?.type === "outro" ? s.sections.length - 1 : s.sections.length; s.sections.splice(at, 0, ...add); done.push(o.op);
      }
      else if (o.op === "remove_section") { const ix = sec(o); if (ix.length && ix.length < s.sections.length) { s.sections = s.sections.filter((_, i) => !ix.includes(i)); done.push(o.op); } }
      else if (o.op === "set_energy") { const ix = o.target === "all" ? s.sections.map((_, i) => i) : sec(o); ix.forEach((i) => (s.sections[i].energy = B.clamp(o.delta ? s.sections[i].energy + o.delta : +o.value, 0.2, 1))); if (ix.length) done.push(o.op); }
      else if (o.op === "set_lyrics" && o.lines?.length) { const ix = sec(o); ix.forEach((i) => { s.sections[i].lines = o.lines.map(String).slice(0, 6); s.sections[i].bars = Math.max(s.sections[i].bars, s.sections[i].lines.length * 2); }); if (ix.length) done.push(o.op); }
      else if (o.op === "set_chords" && o.chords?.length) { const c = o.chords.filter((x) => B.parseChord(x)), ix = sec(o); if (c.length && ix.length) { ix.forEach((i) => (s.sections[i].chords = c)); done.push(o.op); } }
      else if (o.op === "new_melody") { const ix = o.target === "all" ? s.sections.map((_, i) => i) : sec(o); const k = Math.floor(Math.random() * 1e6); ix.forEach((i) => { const m = Array.isArray(o.melody) && o.melody.length >= 2 ? [o.melody.map((d) => B.clamp(Math.round(+d) || 0, -3, 11))] : melodyFor({ seed: k }, s.sections[i].type); s.sections[i].melody = m; }); if (ix.length) done.push(o.op); }
      else if (o.op === "mute_track" && Synth.TRACKS.includes(o.track)) { s.mix[o.track] = o.on === false ? 1 : 0; done.push(o.op); }
      else if (o.op === "set_title" && o.text) { s.title = String(o.text).slice(0, 60); done.push(o.op); }
      else if (o.op === "set_voice" && /^(high|low)$/.test(o.text)) { s.voice = o.text; done.push(o.op); }
      else if (o.op === "translate" && o.sections?.length) { o.sections.forEach((x) => { if (s.sections[x.section] && x.lines?.length) s.sections[x.section].lines = x.lines.map(String).slice(0, 6); }); s.lang = o.text || s.lang; done.push(o.op); }
    }
    return { song: s, done };
  }
  /** 가사 은행의 짝 문장으로 번역(키 없이). 직접 쓴 줄은 짝이 없어 그대로 남고 miss로 셉니다. */
  function pairTranslate(song, lang) {
    const li = lang === "en" ? 1 : 0; let miss = 0, hit = 0;
    const sections = song.sections.map((x, i) => ({ section: i, lines: x.lines.map((l) => { const p = PAIRS.get(l); p ? hit++ : miss++; return p ? p[li] : l; }) })).filter((x) => x.lines.length);
    const tp = PAIRS.get(song.title); const ops = [{ op: "translate", text: lang, sections }]; if (tp) ops.push({ op: "set_title", text: tp[li] });
    return { ops, miss, hit };
  }
  const GRE = { ballad: /발라드|ballad/i, citypop: /시티\s*팝|city\s*pop/i, lofi: /로파이|lo-?fi/i, edm: /edm|이디엠|일렉|댄스|electronic|dance/i, rock: /록|락(?!\S*다운)|rock|밴드/i, hiphop: /힙합|랩|hip-?hop|trap/i, trot: /트로트|뽕|trot/i, folk: /포크|어쿠스틱|통기타|folk|acoustic/i, chip: /8\s*비트|칩튠|게임\s*음악|chiptune|8-?bit/i };
  const TRE = { drums: /드럼|drum/i, bass: /베이스|bass/i, chords: /화음|코드 악기|반주|chords?|accomp/i, lead: /리드|멜로디 악기|lead/i, vocal: /보컬|목소리|노래 소리|vocal|voice/i };
  const SRE = { intro: /인트로|전주|intro/i, chorus: /후렴|코러스|사비|chorus|hook/i, bridge: /브리지|브릿지|bridge/i, outro: /아웃트로|끝부분|outro/i, inter: /간주|interlude|instrumental/i, verse: /벌스|절|verse/i };
  /** 규칙 기반 명령 해석기: 한국어/영어 자연어 → ops */
  function parse(text, song) {
    const q = text.trim(), ops = [], miss = [];
    const target = Object.keys(SRE).find((k) => SRE[k].test(q)), genre = Object.keys(GRE).find((k) => GRE[k].test(q)), track = Object.keys(TRE).find((k) => TRE[k].test(q)), num = (/-?\d+/.exec(q) || [])[0];
    const ti = /제목(?:을|은)?\s*["'“‘]?(.+?)["'”’]?\s*(?:으로|로)\s*(?:바|변|해)/.exec(q) || /title\s+(?:to|as)\s+["']?(.+?)["']?$/i.exec(q);
    if (ti) return { ops: [{ op: "set_title", text: ti[1] }], miss };
    if (/번역|translate|영어로|한국어로|in english|to english|in korean|to korean/i.test(q)) {
      const lang = /영어|english/i.test(q) ? "en" : /한국어|한글|korean/i.test(q) ? "ko" : /일본|japan|중국|chin|스페인|spanish|프랑스|french/i.test(q) ? null : song.lang === "ko" ? "en" : "ko";
      if (!lang) return { ops: [], miss: ["lang"] };
      const r = pairTranslate(song, lang); if (r.miss) miss.push("pair:" + r.miss); return { ops: r.hit ? r.ops : [], miss };
    }
    if (genre) ops.push({ op: "restyle", genre });
    if (/연장|늘려|길게|더 만들|이어|추가|extend|longer|add/i.test(q) && !track) {
      const bank = BANK[song.theme] || BANK.love, li = song.lang === "en" ? 1 : 0, L = (k) => bank[k].map((p) => p[li]);
      if (target === "bridge") ops.push({ op: "extend", sections: [{ type: "bridge", lines: L("b") }] });
      else if (target === "inter" || target === "intro") ops.push({ op: "extend", sections: [{ type: "inter" }] });
      else if (target === "chorus") ops.push({ op: "extend", sections: [{ type: "chorus", lines: chorusLines(song, L("c")) }] });
      else { const have = new Set(song.sections.flatMap((s) => s.lines)), k = ["v2", "x", "v1"].find((k) => !L(k).some((l) => have.has(l))) || "x"; ops.push({ op: "extend", sections: [{ type: "verse", lines: L(k) }, { type: "chorus", lines: chorusLines(song, L("c")) }] }); }
      return { ops, miss };
    }
    if (track && /빼|꺼|없애|음소거|mute|remove|without|off/i.test(q)) ops.push({ op: "mute_track", track, on: true });
    else if (track && /켜|넣|살려|다시|unmute|bring back|on\b/i.test(q)) ops.push({ op: "mute_track", track, on: false });
    else if (target && /빼|삭제|지워|없애|remove|delete|drop/i.test(q)) ops.push({ op: "remove_section", target });
    if (/bpm|템포|빠르기|빠르게|느리게|빨리|천천히|tempo|faster|slower/i.test(q)) ops.push({ op: "set_tempo", value: num && +num >= 50 ? +num : /느리|천천|내려|낮|slow|down/i.test(q) ? song.bpm - 10 : song.bpm + 10 });
    if (/키(?:를|\s|만)|조옮김|음정|반음|key|semitone|transpose/i.test(q)) { const n = Math.abs(+num || 2); ops.push({ op: "transpose", value: /내려|낮|down|lower/i.test(q) ? -n : n }); }
    if (/신나|강하게|세게|크게|풍성|더 힘|energ|bigger|louder|hype/i.test(q)) ops.push({ op: "set_energy", target: target || "all", delta: 0.2 });
    else if (/잔잔|조용|차분|약하게|부드럽|calm|quiet|softer|gentle/i.test(q)) ops.push({ op: "set_energy", target: target || "all", delta: -0.25 });
    if (/멜로디|가락|melody/i.test(q) && /새|다시|바꿔|다르게|new|change|another|different/i.test(q)) ops.push({ op: "new_melody", target: target || "all" });
    if (/남자|저음|낮은 목소리|male voice|low voice/i.test(q) && !/여자|female/i.test(q)) ops.push({ op: "set_voice", text: "low" }); else if (/여자|고음|높은 목소리|female|high voice/i.test(q)) ops.push({ op: "set_voice", text: "high" });
    return { ops, miss };
  }
  const chorusLines = (song, d) => song.sections.find((s) => s.type === "chorus" && s.lines.length)?.lines.slice() || d;

  /* ---------- MIDI 파일(타입 1) ---------- */
  function midi(song) {
    const F = flatten(song), PPQ = 480, tk = (t) => Math.round((t * song.bpm / 60) * PPQ), str = (s) => [...s].map((c) => c.charCodeAt(0)), u32 = (n) => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
    const vlq = (n) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; }, utf = (s) => [...new TextEncoder().encode(s)];
    const trk = (evs) => { evs.sort((a, b) => a[0] - b[0] || a[2] - b[2]); let p = 0; const d = []; for (const [t, bytes] of evs) { d.push(...vlq(Math.max(0, t - p)), ...bytes); p = t; } d.push(0, 255, 47, 0); return [...str("MTrk"), ...u32(d.length), ...d]; };
    const us = Math.round(6e7 / song.bpm), nm = utf(song.title), tracks = [trk([[0, [255, 3, ...vlq(nm.length), ...nm], 0], [0, [255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255], 0]])];
    const DR = { kick: 36, snare: 38, clap: 39, hat: 42, crash: 49, tom: 45 }, PG = { bass: [1, 38], chords: [2, 4], lead: [3, 81], vocal: [4, 53] };
    for (const tr of ["vocal", "lead", "chords", "bass", "drums"]) {
      const [c, pg] = PG[tr] || [9, 0], evs = [[0, [255, 3, tr.length, ...str(tr)], 0], [0, [192 | c, pg], 0]];
      for (const e of F.ev) if (e.tr === tr) { const n = tr === "drums" ? DR[e.k] : e.m, on = tk(e.t), off = Math.max(on + 30, tk(e.t + (e.dur || 0.1))), v = B.clamp(Math.round((e.vol ?? 0.9) * 100), 20, 120); if (e.s) { const u = utf(e.s); evs.push([on, [255, 5, ...vlq(u.length), ...u], 1]); } evs.push([on, [144 | c, n, v], 2], [off, [128 | c, n, 0], 0]); }
      tracks.push(trk(evs));
    }
    return new Blob([new Uint8Array([...str("MThd"), 0, 0, 0, 6, 0, 1, 0, tracks.length, PPQ >> 8, PPQ & 255, ...tracks.flat()])], { type: "audio/midi" });
  }
  return { BANK, compose, section, melodyFor, flatten, applyOps, pairTranslate, parse, midi, themeOf, ENERGY, MAXBARS };
})();
