# 📼 AI 송 메이커 (AI Song Maker)

> **Google AI Studio · Gemini API**로 만든 무료 웹 작곡실
> 주제 한 줄로 **가사·코드·멜로디·편곡이 있는 곡 전체**를 만들고, 대화로 **연장·장르 변경·가사 번역·편집**까지 합니다. 소리는 음원 파일 없이 브라우저가 WebAudio로 직접 합성합니다.

**🔗 바로 사용:** https://djai32521.github.io/AI_Song_Maker/
**🧪 데모 모드(사전 준비된 예시, API 키 불필요):** https://djai32521.github.io/AI_Song_Maker/?demo

![AI 송 메이커 작업 화면](docs/studio_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| ✍️ 곡 전체 만들기 | 주제·장르 9종·보컬 음역·길이·가사 언어 → 인트로부터 아웃트로까지 완성된 곡 |
| 💬 대화로 편집 | "한 절 더 연장해 줘", "로파이로 바꿔 줘", "영어로 번역해 줘", "키를 2 올려 줘", "드럼 빼 줘" |
| 🧩 하나의 편집 연산 | Gemini 응답도, 규칙 엔진도, 버튼도 모두 같은 13가지 연산(ops)으로 곡을 바꿈 → 언제든 되돌리기 |
| 🎤 보컬 신스 | 한글 자모·영어·가나를 음절로 나눠 음표에 배치하고, 모음 포먼트로 노래하는 느낌을 합성 |
| 🎹 움직이는 악보 | 보컬 음절, 코드, 베이스, 드럼이 흐르는 피아노 롤 + 가사 하이라이트 |
| 📝 가사·섹션 시트 | 섹션별 가사·코드·에너지 직접 편집, 순서 변경·복제·삭제·새 멜로디 |
| 🎚️ 믹서 / 버전 기록 | 트랙 5개 볼륨·음소거, 바꿀 때마다 쌓이는 버전 |
| 💾 내보내기 | WAV, MIDI(가사 포함 5트랙), 가사 TXT, 프로젝트 JSON |
| 📱 모바일 · 🌐 한/영 | 반응형, `?lang=en` |

## 키가 없을 때와 있을 때

| | 키 없음(규칙 엔진) | 키 있음(Gemini) |
|---|---|---|
| 새 곡 | 준비된 가사집 6종에서 주제에 맞게 고르고, 코드·멜로디는 규칙과 난수로 작곡 | 가사·코드·멜로디 윤곽을 새로 씀 |
| 대화 편집 | 정해진 표현을 해석 | 자유로운 요청 |
| 번역 | 준비된 가사의 한↔영 | 직접 쓴 가사와 다른 언어까지 |

`?demo`는 Gemini 응답과 같은 형식으로 **손으로 준비한 예시**입니다. 실시간 AI 생성이 아닙니다.

## 사용 방법

1. 주제를 적고 장르를 고른 뒤 **곡 만들기**.
2. ▶(또는 스페이스바)로 듣고, 왼쪽 대화창에 바꾸고 싶은 점을 적습니다.
3. Gemini를 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 **Get API key**로 키를 발급해 오른쪽 위 **API 키**에 넣습니다. 기본 모델 `gemini-4-neon`, 최고 성능 `gemini-4-carbon`, 가벼운 `gemini-helium`, 직접 입력 가능.
4. **내보내기**로 WAV·MIDI를 저장합니다.

## 핵심 코드 — 대화를 '편집 연산'으로

```js
// Gemini는 곡을 통째로 다시 쓰지 않고, 바꿀 연산만 JSON으로 돌려줍니다.
{ "reply": "브리지를 넣고 마지막 후렴으로 돌아오게 했어요.",
  "ops": [{ "op": "extend", "sections": [{ "type": "bridge", "lines": ["…", "…"] }] },
          { "op": "set_tempo", "value": 108 }] }

// 앱은 검증한 연산만 복사본에 적용하고 새 버전으로 쌓습니다.
const { song, done } = Songs.applyOps(state.song, ops);
```

## 파일 구조

```
index.html  화면 구조 + SEO 메타태그
app.js      Gemini 호출, 대화, 재생 스케줄러, 피아노 롤, 내보내기, 버전 기록
songs.js    가사집, 규칙 작곡, 편집 연산(ops), 명령 해석, MIDI 쓰기
band.js     장르 프리셋, 음절 분해, 가사→멜로디, 한 마디 편곡
synth.js    WebAudio 신시사이저(드럼·베이스·화음·리드·보컬), WAV 쓰기
i18n.js     한국어/영어 문구 + 데모 예시
```

## 로컬 실행

```bash
git clone https://github.com/djai32521/AI_Song_Maker.git
cd AI_Song_Maker
npx serve .
```

## 알아 두기

- 보컬 신스는 **모음 소리를 흉내** 낼 뿐, 가사를 사람처럼 또렷이 발음하지 않습니다. 데모(가이드 보컬) 용도입니다.
- 키와 곡은 브라우저 localStorage에만 저장되고, AI 기능을 쓸 때만 Google Gemini API로 전송됩니다.

## 시리즈: AI Studio 신작 10선

3번째 도구입니다. 다른 도구는 [GitHub 프로필](https://github.com/djai32521)에서 확인하세요.

## 라이선스

MIT

---

### English

**AI Song Maker** turns one line of topic into a whole song (lyrics, chords, melody, arrangement) and lets you reshape it by chatting: extend it, change the genre, translate the lyrics, edit sections. All sound is synthesized in the browser with WebAudio. Without an API key a rule engine composes and understands common commands; with your own Gemini key (default `gemini-4-neon`) requests can be free-form. `?demo` shows hand-prepared examples, not live AI output. Exports WAV, MIDI, lyrics and project JSON. The vocal synth imitates vowels and does not pronounce lyrics clearly.
