# The Lemuria Table – Plan 2: Speech – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players hold their number key and speak instead of typing, and the GM's narration is read aloud, with a Mic button, a GM-voice button and a live speed slider; everything on this PC, and the Table still fully playable by typing when speech is unavailable.

**Architecture:** A small Python service (Whisper + Piper) in `table-app/speech` is started and supervised by the Node server and reached only through it (`/api/transcribe`, `/api/speak`), so the browser keeps one origin. The server turns the GM's streamed text into speakable sentences (pure, tested filter) and broadcasts them as `say` messages; the browser fetches audio per sentence, plays them in order, and owns mute, speed and push-to-talk.

**Tech Stack:** Python 3.12, faster-whisper 1.2.1 (`large-v3-turbo`, CUDA float16), piper-tts 1.8.0, FastAPI, uvicorn, `av` 15; Node side unchanged plus `fetch` to the service; browser `MediaRecorder` and `HTMLAudioElement`.

**Spec:** `rpg tools/docs/2026-11-25-table-app-design.md`, sections 8.3 and 8.4 including "Decided after the speech trial". Measurements and pitfalls: `rpg tools/research/04-speech-trial-results.md`. Working reference code: `rpg tools/speech-trial/speech.py`.

## Global Constraints

- Everything from Plan 1's Global Constraints still holds (paths, no paid services, GM tool gate, localhost only, UI text in English, nothing deleted from campaign folders).
- `APP` = `C:\AIProjects\BarbariansOfLemuria\rpg tools\table-app`. Speech service folder: `APP\speech`. Its Python environment: `APP\speech\.venv`, created from `C:\Users\Admin\AppData\Local\Programs\Python\Python312\python.exe`. `.venv` and `speech/voices/*.onnx` are git-ignored.
- Pinned versions in `speech/requirements.txt`: `faster-whisper==1.2.1`, `piper-tts==1.8.0`, `av>=13,<16`, `fastapi`, `uvicorn[standard]`, `python-multipart`, `nvidia-cublas-cu12`, `nvidia-cudnn-cu12>=9,<10`.
- Speech service listens on `127.0.0.1:4749` only and is never addressed by the browser directly.
- Voices: German `de_DE-karlsson-low`, English `en_GB-alan-medium`. No other voice is loaded.
- Recognition model: `large-v3-turbo`, `beam_size=5`, `vad_filter=True`, `condition_on_previous_text=False`.
- Speech never blocks play: if the service is missing, still loading or has failed, the Mic and GM-voice controls are disabled with a one-line reason and typing works exactly as in Plan 1.
- Never spoken: dice and status lines (code spans and code blocks), tables, picture or map captions, notices, and anything the players typed.
- Talk keys are the digit keys `1`–`6` (top row and numpad) matching lane ids. They act only while no text box, select or button has the keyboard focus and the Mic is on. `Esc` in a text box gives the focus back to the page.
- Audio is not stored: recordings and synthesized speech are kept in memory only.
- A recording is at most 60 seconds; a `/speak` text at most 600 characters.

## Review Focus

1. The speech service is not installed, crashes mid-evening or is slow to load → the Table starts and plays by typing, the controls say why they are off, and speech comes back by itself when the service is up again. (Task 4, Task 5)
2. A talk key is held while the window loses focus, is auto-repeating, or two players hold keys at once → exactly one recording, attributed to the first key, ended cleanly. (Task 7)
3. The GM voice is muted, or a talk key is pressed, in the middle of a long reply → silence at once, and no backlog of old sentences is spoken later. (Task 6)
4. A reply that is only mechanics (dice line, status line, table) → nothing is spoken, and nothing is left waiting in the queue. (Task 2)
5. The browser is refreshed mid-answer, or a second tab is open → the reply is not spoken twice and old messages are never re-read. (Task 5, Task 6)

---

## File Structure

```
table-app/
  speech/
    requirements.txt
    speech.py            Whisper + Piper helpers (from the trial, two voices only)
    service.py           FastAPI: /health, /transcribe, /speak
    voices/              the two chosen voices (.onnx + .onnx.json)
    smoke.py             end-to-end check without a microphone
  server/
    speechFilter.ts      GM markdown -> speakable text (pure)
    language.ts          "de" or "en" for a sentence (pure)
    speechStream.ts      incremental: text deltas in, finished sentences out (pure)
    speechService.ts     starts and watches the Python service, proxies requests
  shared/protocol.ts     + speech messages
  web/
    voiceQueue.ts        ordered playback queue logic (pure)
    talkKeys.ts          key -> lane decisions (pure)
    speechClient.ts      recorder, audio element, fetches (thin, browser-only)
    components/TableScreen.tsx   Mic / GM voice / speed controls, lane talk state
  tests/                 one test file per pure module + additions to table.test.ts
```

---

### Task 1: The speech service

**Files:**
- Create: `speech/requirements.txt`, `speech/speech.py`, `speech/service.py`, `speech/smoke.py`, `speech/voices/` (copy the two voices' `.onnx` and `.onnx.json` from `rpg tools/speech-trial/voices/`)
- Modify: `.gitignore` (add `speech/.venv`, `speech/voices/*.onnx`, `speech/__pycache__`)

**Interfaces:**
- Produces (HTTP on `127.0.0.1:4749`):
  - `GET /health` → `{"status": "loading" | "ready", "voices": ["de", "en"]}`. The server starts listening at once and loads Whisper and both voices in a background thread; `ready` only when all are loaded.
  - `POST /transcribe` (multipart field `audio`; optional form field `hints`, a comma-separated list of names, at most 300 characters) → `{"text": str, "language": str, "seconds": float, "audio_seconds": float}`. `hints` becomes Whisper's `initial_prompt` as `Names: <hints>.` Audio under 1000 bytes → `{"text": "", ...}` without calling Whisper. While loading → HTTP 503.
  - `POST /speak` JSON `{"text": str, "lang": "de" | "en"}` → `audio/wav`. Text is trimmed and cut to 600 characters; empty → 400; unknown `lang` → 400; while loading → 503. Always synthesized at normal speed (the browser changes speed during playback).
  - Requests whose `Host` header is not `127.0.0.1:4749` or `localhost:4749` → 403.

- [ ] **Step 1: Create the environment.** Run in `APP\speech`: `& "C:\Users\Admin\AppData\Local\Programs\Python\Python312\python.exe" -m venv .venv`, then `.venv\Scripts\python.exe -m pip install -r requirements.txt`. Expected: finishes without error; `pip list` shows `av` 15.x.
- [ ] **Step 2: Write `speech.py`** from the trial's version: keep `_add_gpu_dlls`, `transcribe(audio, hints=None)`, `speak(text, lang)`; replace voice listing with the fixed map `{"de": "de_DE-karlsson-low", "en": "en_GB-alan-medium"}`; add `load_all()` and `is_ready()`.
- [ ] **Step 3: Write `service.py`** to the interface above. `python service.py` runs uvicorn on `127.0.0.1:4749`, log level `warning`, and prints `speech: ready` on one line when loading has finished.
- [ ] **Step 4: Write `smoke.py`**: starts nothing itself; against a running service it polls `/health` until `ready` (fail after 120 s), calls `/speak` for `Ich schleiche die Treppe hinauf und lausche an der Tür.` (`de`) and `I kick the door in.` (`en`), posts each WAV back to `/transcribe` (the German one with `hints="Izzara, Urceb"`), and prints both transcripts, detected languages and timings.
- [ ] **Step 5: Run it.** Start `service.py` in one shell, `smoke.py` in another. Pass means: German transcript contains `Treppe` and is detected `de`; English contains `door` and is detected `en`; each `/transcribe` under 3 s and each `/speak` under 3 s; a request with header `Host: evil.example` returns 403.
- [ ] **Step 6: Commit** `feat: local speech service (Whisper + Piper)`.

---

### Task 2: What gets spoken (filter)

**Files:**
- Create: `server/speechFilter.ts`
- Test: `tests/speechFilter.test.ts`

**Interfaces:**
- Produces:

```ts
/** One complete line of GM markdown -> the text to speak for it, or null when the line is not spoken. */
export function speakableLine(line: string): string | null
/** Splits speakable text into sentences of sensible size for the voice. */
export function splitSentences(text: string): string[]
```

`speakableLine` rules: `null` for blank lines, table rows (start with `|`), table separators, horizontal rules (`---`, `***`), fence markers (lines starting with three backticks), and lines that consist only of one or more code spans plus punctuation or whitespace (the skill's roll and status lines). Lines inside a fenced block are handled by the stream (Task 3), not here. Otherwise: remove heading marks (`#`), list marks (`- `, `* `, `1. `), blockquote marks (`> `); remove code spans with their content; turn `[text](url)` into `text`; strip `*`, `_`, `~` emphasis marks and stray backticks; collapse whitespace; `null` if nothing but punctuation is left. `splitSentences` splits after `.`, `!`, `?`, `…` (optionally followed by a closing quote `"`, `”`, `“`, `'`, `»`) when followed by whitespace; never inside a number (`3.5`) or after a single capital letter (`J. R.`); merges a piece shorter than 12 characters into the next one; splits a piece longer than 400 characters at the last `,` or `;` before 400.

- [ ] **Step 1: Write the failing tests**

```ts
test("narration is spoken as written", () => {
  expect(speakableLine("The cellar smells of sour lees.")).toBe("The cellar smells of sour lees.");
});
test("a roll line is never spoken", () => {
  expect(speakableLine("`Wolf – Sneak: 2d6 = 9 +2 agility +1 thief = 12 → success.`")).toBeNull();
  expect(speakableLine("- `Bear – Attack: 10 +1 +3 = 14 → hit.`")).toBeNull();
  expect(speakableLine("`Bear – Lifeblood 13/15` · `Wolf – Lifeblood 11/11`")).toBeNull();
});
test("inline code inside narration is dropped, the rest is spoken", () => {
  expect(speakableLine("Bear, roll 2d6 `+3 melee` for the attack.")).toBe("Bear, roll 2d6 for the attack.");
});
test("tables, rules and fences are not spoken", () => {
  for (const line of ["| Bear | 13/15 |", "|---|---|", "---", "***", "```", "```text", "", "   "]) expect(speakableLine(line)).toBeNull();
});
test("markdown marks are removed", () => {
  expect(speakableLine("## The wine cellars of the **House of Nine Bones**")).toBe("The wine cellars of the House of Nine Bones");
  expect(speakableLine("- *Izzara* hisses a _Malakutian_ word.")).toBe("Izzara hisses a Malakutian word.");
  expect(speakableLine("> \"Stop him!\"")).toBe("\"Stop him!\"");
  expect(speakableLine("See [the rulebook](https://example.com/x).")).toBe("See the rulebook.");
});
test("a line of only marks is not spoken", () => { expect(speakableLine("**·**")).toBeNull(); });
test("German text keeps its characters", () => {
  expect(speakableLine("„Tut es leise“, flüstert Izzara.")).toBe("„Tut es leise“, flüstert Izzara.");
});
test("sentences split after end marks and closing quotes", () => {
  expect(splitSentences('The lantern falls. "Murder!" he screams. Then silence…  Nothing moves.')).toEqual(
    ["The lantern falls.", '"Murder!" he screams.', "Then silence…", "Nothing moves."]);
});
test("numbers and initials do not split", () => {
  expect(splitSentences("He owes 3.5 talents to J. R. Vhorza of Urceb.")).toEqual(["He owes 3.5 talents to J. R. Vhorza of Urceb."]);
});
test("very short pieces join the next sentence", () => {
  expect(splitSentences("No. He will not open the door.")).toEqual(["No. He will not open the door."]);
});
test("a very long sentence is cut at a comma", () => {
  const long = "a".repeat(200) + ", " + "b".repeat(300) + ".";
  const parts = splitSentences(long);
  expect(parts).toHaveLength(2);
  expect(parts[0].endsWith(",")).toBe(true);
  expect(parts.every(p => p.length <= 400)).toBe(true);
});
test("text without an end mark is one sentence", () => { expect(splitSentences("Bear, Wolf: what do you do")).toEqual(["Bear, Wolf: what do you do"]); });
```

- [ ] **Step 2: Run** `npx vitest run tests/speechFilter.test.ts` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS. **Step 5: Commit** `feat: speech filter`.

---

### Task 3: Language and the incremental stream

**Files:**
- Create: `server/language.ts`, `server/speechStream.ts`
- Test: `tests/language.test.ts`, `tests/speechStream.test.ts`

**Interfaces:**
- Consumes: `speakableLine`, `splitSentences`.
- Produces:

```ts
// language.ts
export type Lang = "de" | "en";
export function detectLanguage(text: string, fallback: Lang): Lang
// speechStream.ts
export interface Utterance { text: string; lang: Lang }
export class SpeechStream {
  constructor(startLang?: Lang);            // default "en"
  push(delta: string): Utterance[];         // sentences that became complete with this delta
  end(): Utterance[];                       // whatever is left when the message is done
}
```

`detectLanguage`: counts hits from two fixed lists of very common words (German: der die das und ist nicht ein eine ich du er sie wir ihr euch mit auf für von zu den dem des im sich auch noch nur wie was aber oder dann über unter; English: the and is not a an i you he she we they with on for of to in it that this but or then what from have has are was his her your) on lower-cased word tokens; any of `ä ö ü ß` adds 2 to German. Higher count wins; a tie or zero hits returns `fallback`. `SpeechStream` works line by line, because whether a line is spoken is only known once the line is complete: it buffers text until a newline, tracks fenced code blocks (lines between fence markers are skipped), passes each complete line through `speakableLine`, splits it with `splitSentences`, and tags each sentence with `detectLanguage(sentence, lastLang)`, updating `lastLang`. To let the voice start before a long paragraph ends, a line that has not ended yet is released early sentence by sentence **only if** the buffered line so far contains no backtick and does not start with `|`, `-`, `*` or `_` (a possible table row, rule or list of mechanics); the last (possibly unfinished) sentence of the buffer is always held back. `end()` treats the remaining buffer as a complete line.

- [ ] **Step 1: Write the failing tests**

```ts
// language
test("German and English sentences are told apart", () => {
  expect(detectLanguage("Der Keller ist lang und niedrig.", "en")).toBe("de");
  expect(detectLanguage("The cellar is long and low.", "de")).toBe("en");
});
test("umlauts tip a short sentence to German", () => { expect(detectLanguage("Fässer überall!", "en")).toBe("de"); });
test("names and exclamations keep the previous language", () => {
  expect(detectLanguage("Izzara!", "de")).toBe("de");
  expect(detectLanguage("Urceb.", "en")).toBe("en");
});
// stream
const texts = (u: Utterance[]) => u.map(x => x.text);
test("sentences come out as soon as they are complete, across deltas", () => {
  const s = new SpeechStream();
  expect(texts(s.push("The lantern fa"))).toEqual([]);
  expect(texts(s.push("lls. The second man "))).toEqual(["The lantern falls."]);
  expect(texts(s.push("turns.\n"))).toEqual(["The second man turns."]);
  expect(texts(s.end())).toEqual([]);
});
test("a roll line arriving in pieces is never spoken, not even partly", () => {
  const s = new SpeechStream();
  const out = [...s.push("He swings.\n\n`Bear – Att"), ...s.push("ack: 2d6 = 10 → hit.`\n\nThe guard"), ...s.push(" falls.\n"), ...s.end()];
  expect(texts(out)).toEqual(["He swings.", "The guard falls."]);
});
test("a line that starts as narration and turns out to hold code is held until its end", () => {
  const s = new SpeechStream();
  expect(texts(s.push("Roll it. Add `+3"))).toEqual([]);   // backtick seen: wait for the whole line
  expect(texts(s.push(" melee` now.\n"))).toEqual(["Roll it. Add now."]);
});
test("fenced blocks and tables are skipped", () => {
  const s = new SpeechStream();
  const out = [...s.push("Before.\n```\nBear 13/15\nWolf 11/11\n```\n| a | b |\n|---|---|\n| 1 | 2 |\nAfter.\n"), ...s.end()];
  expect(texts(out)).toEqual(["Before.", "After."]);
});
test("a reply of only mechanics yields nothing", () => {
  const s = new SpeechStream();
  expect([...s.push("`Wolf – priority: 9 → success.`\n`Round 2 · Bear 13/15`"), ...s.end()]).toEqual([]);
});
test("the last sentence comes out at the end even without a newline", () => {
  const s = new SpeechStream();
  s.push("Bear, Wolf: what do you do?");
  expect(texts(s.end())).toEqual(["Bear, Wolf: what do you do?"]);
});
test("language follows the text and sticks for names", () => {
  const s = new SpeechStream("en");
  const out = [...s.push("Der Wächter fällt mit einem dumpfen Schlag. Izzara! The drum stops above you.\n"), ...s.end()];
  expect(out.map(u => u.lang)).toEqual(["de", "de", "en"]);
});
test("windows line endings behave the same", () => {
  const s = new SpeechStream();
  expect(texts([...s.push("One sentence here.\r\n`roll`\r\nTwo sentences here.\r\n"), ...s.end()])).toEqual(["One sentence here.", "Two sentences here."]);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement both files.** **Step 4: Run** → PASS. **Step 5: Commit** `feat: language detection and speech stream`.

---

### Task 4: Running and reaching the speech service from Node

**Files:**
- Create: `server/speechService.ts`
- Modify: `server/index.ts` (start the service, add the two routes, stop it on exit), `server/config.ts` (add `SPEECH_PORT = 4749`, `SPEECH_DIR`)
- Test: `tests/speechService.test.ts`

**Interfaces:**
- Produces:

```ts
export type SpeechStatus = "off" | "loading" | "ready" | "failed";
export interface SpeechDeps {
  spawn: (command: string, args: string[], cwd: string) => { on(event: "exit", cb: (code: number | null) => void): void; kill(): void };
  fetch: typeof fetch;
  exists: (path: string) => boolean;
  setTimeout: (cb: () => void, ms: number) => unknown;
}
export class SpeechService {            // typed EventEmitter: "status" (status: SpeechStatus, reason: string)
  constructor(opts: { dir: string; port: number; deps?: Partial<SpeechDeps> });
  readonly status: SpeechStatus;
  readonly reason: string;              // one plain sentence for the players when not ready
  start(): void;
  stop(): void;
  transcribe(audio: Uint8Array, contentType: string, hints: string[]): Promise<{ text: string; language: string }>;
  speak(text: string, lang: "de" | "en"): Promise<Uint8Array>;   // WAV bytes
}
```

Behaviour: `start()` → if `dir\.venv\Scripts\python.exe` does not exist: status `off`, reason `Speech is not installed on this PC.` and nothing is spawned. Otherwise spawn it with `service.py` (cwd `dir`), status `loading`, reason `Speech is warming up…`, and poll `GET /health` every 1000 ms; first `ready` → status `ready`. If the process exits: status `failed`, reason `Speech stopped working. The Table is trying to bring it back.`, and one restart is attempted after 5000 ms; after 3 failed starts in a row it stays `failed` with reason `Speech could not be started. You can keep playing by typing.` A successful `ready` resets the count. `transcribe` and `speak` reject with `Error("speech not ready")` unless status is `ready`; a non-2xx answer rejects with `Error("speech failed")`. `hints` are joined with `, ` and cut to 300 characters. `stop()` kills the process and prevents restarts.

`index.ts` routes (both behind the existing local-Host check, plus the same Origin check as the WebSocket): `POST /api/transcribe?lane=<id>` with the raw recording as body (any `audio/*` content type, limit 5 MB) → asks `table.speechHints()` (Task 5) and answers `{ "text": string }`; `POST /api/speak` JSON `{ text, lang }` → `audio/wav`. Speech errors answer 503 with `{ "error": <reason> }`. `process.on("exit")` and `SIGINT` call `speech.stop()`.

- [ ] **Step 1: Write the failing tests** with fake `spawn` (returns an object whose `exit` callback the test can fire), fake `fetch` (scripted answers per URL), fake `setTimeout` (collects callbacks the test runs by hand).

```ts
test("without a Python environment speech is off and nothing is started", () => { /* exists → false; status "off"; reason "Speech is not installed on this PC."; spawn not called */ });
test("goes from loading to ready when health says ready", async () => { /* health answers loading, loading, ready → status events ["loading","ready"] */ });
test("requests are refused until ready", async () => { /* during loading: await expect(s.speak("x","de")).rejects.toThrow("speech not ready") */ });
test("speak posts text and language and returns the audio bytes", async () => { /* fetch called with http://127.0.0.1:4749/speak and body {"text":"Hallo","lang":"de"}; resolves to the bytes */ });
test("transcribe sends hints and returns text", async () => { /* form field hints === "Bear, Wolf, Izzara"; resolves { text: "ich lausche", language: "de" } */ });
test("hints are cut to 300 characters", async () => { /* 100 names → hints field length ≤ 300 */ });
test("a crash is reported and one restart is scheduled", async () => { /* fire exit(1) → status "failed"; run the 5000 ms timer → spawn called twice; health ready → status "ready" */ });
test("after three failed starts it gives up plainly", async () => { /* three exits without ready → reason "Speech could not be started. You can keep playing by typing."; no fourth spawn */ });
test("a failing answer rejects with speech failed", async () => { /* fetch → 500 → rejects "speech failed" */ });
test("stop kills the process and prevents a restart", async () => { /* stop(); fire exit → no new timer, spawn count unchanged */ });
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement `speechService.ts`, then wire `index.ts`.** **Step 4: Run** `npx vitest run` and `npx tsc --noEmit` → PASS, clean.
- [ ] **Step 5: Live check.** Start the Table with `--no-open`. Within 30 s the console prints nothing alarming; `Invoke-WebRequest -Method Post http://127.0.0.1:4747/api/speak -Headers @{Origin="http://localhost:4747"} -ContentType application/json -Body '{"text":"Hallo Welt.","lang":"de"}'` returns a WAV over 10 kB; the same request with `Origin: https://evil.example` returns 403. Stop the Table: no `python.exe` from `APP\speech\.venv` is left running (`Get-Process python`).
- [ ] **Step 6: Commit** `feat: speech service supervisor and routes`.

---

### Task 5: The Table speaks (server side)

**Files:**
- Modify: `shared/protocol.ts`, `server/table.ts`, `server/index.ts` (pass the speech status in)
- Test: `tests/table.test.ts` (additions)

**Interfaces:**
- Consumes: `SpeechStream`, `Utterance`, `SpeechStatus`.
- Produces (`shared/protocol.ts` additions):

```ts
export interface SpeechInfo { status: "off" | "loading" | "ready" | "failed"; reason: string }
// ServerMsg additions:
  | { type: "speech"; speech: SpeechInfo }
  | { type: "say"; gmId: string; seq: number; text: string; lang: "de" | "en" }
// "campaigns" and "evening" messages gain:  speech: SpeechInfo
```

- Produces (`Table` additions): `setSpeech(info: SpeechInfo): void` (stores it, broadcasts `speech`); `speechHints(): string[]` (lane labels, hero names, companion names taken from the companion titles without `Companion:` and without ` of …`, and the saga name; de-duplicated; empty when no evening runs). `TableDeps` gains nothing: `index.ts` calls `table.setSpeech` whenever `SpeechService` emits `status`.

Behaviour: for every GM message id the table keeps one `SpeechStream` (start language: the language of the previous utterance of this evening, initially `en`). GM `delta` → `stream.push(text)`; GM `done` → `stream.end()`, then the stream is dropped; each utterance is broadcast as `say` with a `seq` that counts up over the whole evening. `say` messages are broadcast only, never stored: `snapshot()` contains no speech backlog, so a refreshed or second browser never re-reads old text. The GM emits both deltas and a final `done` with the full text, so the stream is fed from the deltas only; a `done` for an id that had no deltas feeds the whole text once.

- [ ] **Step 1: Write the failing tests** (in `tests/table.test.ts`, using the existing `FakeGm`)

```ts
test("GM narration is broadcast as sentences to speak, mechanics are not", async () => {
  /* start evening; emit delta g1 "The lantern falls. ", delta g1 "`Bear – Attack: 10 → hit.`\n", delta g1 "The guard drops.", done g1 (full text)
     → say messages: ["The lantern falls.", "The guard drops."], seq 1,2, gmId "g1", lang "en" */ });
test("a reply that arrives only as a finished message is still spoken once", async () => {
  /* emit done g2 "Der Keller ist dunkel." with no deltas → exactly one say, lang "de" */ });
test("language carries over to the next reply's first short sentence", async () => {
  /* after a German reply, emit done g3 "Izzara!" → lang "de" */ });
test("say messages are not part of the snapshot", async () => {
  /* after some say messages, JSON.stringify(table.snapshot()) does not contain '"say"' and has no property named say or speechQueue */ });
test("speech status is broadcast and included in snapshots", async () => {
  /* table.setSpeech({status:"ready",reason:""}) → broadcast {type:"speech",...}; hello → campaigns message has speech.status "ready"; after startEvening the evening message has it too */ });
test("speech hints list heroes, companions and the saga", async () => {
  /* session-1 fixture → speechHints() contains "Bear", "Wolf", "Izzara", "The Dreamwine of Urceb"; before an evening → [] */ });
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `npx vitest run` → all PASS; `npx tsc --noEmit` clean (update `web/store.ts` for the new message types so it compiles: `speech` stored in `UiState.speech`, `say` ignored by the store).
- [ ] **Step 5: Commit** `feat: table broadcasts speakable sentences`.

---

### Task 6: GM voice in the browser

**Files:**
- Create: `web/voiceQueue.ts`, `web/speechClient.ts`
- Modify: `web/store.ts` (`speech: SpeechInfo`), `web/main.tsx` (route `say` messages to the voice), `web/components/TableScreen.tsx`, `web/styles.css`
- Test: `tests/voiceQueue.test.ts`

**Interfaces:**
- Produces (`web/voiceQueue.ts`, pure, no DOM):

```ts
export interface Say { gmId: string; seq: number; text: string; lang: "de" | "en" }
export interface VoiceState {
  enabled: boolean;          // GM voice button
  held: boolean;             // a talk key is down
  queue: Say[];              // waiting, in seq order
  playing: Say | null;
  lastSeq: number;           // highest seq ever accepted
}
export const initialVoice: VoiceState          // enabled false, held false, empty, lastSeq 0
export function enqueue(v: VoiceState, say: Say): VoiceState      // ignored when disabled, or seq <= lastSeq
export function next(v: VoiceState): VoiceState                   // playing ended or failed: start the following one unless held
export function setEnabled(v: VoiceState, on: boolean): VoiceState   // off: clears queue and playing; lastSeq kept
export function setHeld(v: VoiceState, held: boolean): VoiceState    // true: playing stays (the client pauses it); false: nothing lost
export function shouldFetch(v: VoiceState): Say[]                 // playing + the first 2 queued (prefetch)
```

`speechClient.ts` (browser-only, thin): one `HTMLAudioElement`; `fetchAudio(say)` → `POST /api/speak` → object URL, cached per `seq` and revoked after playing; plays `state.playing`, pauses while `held`, resumes on release; applies `audio.playbackRate = speed` and `audio.preservesPitch = true` immediately whenever the speed changes; on `ended` or `error` calls back so the store runs `next`. A failed fetch counts as ended. Controls in the top bar replace Plan 1's disabled placeholders: `GM voice: on/off` toggle and a speed slider `0.7×`–`1.4×`, step `0.05`, shown only while the voice is on, both remembered in `localStorage` (`table.voice`, `table.voiceSpeed`). When `speech.status` is not `ready` the toggle is disabled and its title is `speech.reason`. Turning the voice on never speaks text that arrived before it was turned on.

- [ ] **Step 1: Write the failing tests**

```ts
const say = (seq: number, text = "x"): Say => ({ gmId: "g1", seq, text, lang: "en" });
test("nothing is queued while the voice is off", () => { expect(enqueue(initialVoice, say(1)).queue).toEqual([]); });
test("the first sentence starts at once, later ones wait in order", () => {
  let v = setEnabled(initialVoice, true);
  v = enqueue(enqueue(enqueue(v, say(1)), say(2)), say(3));
  expect(v.playing?.seq).toBe(1); expect(v.queue.map(s => s.seq)).toEqual([2, 3]);
  v = next(v); expect(v.playing?.seq).toBe(2);
});
test("a sentence is never accepted twice", () => {
  let v = enqueue(setEnabled(initialVoice, true), say(1));
  v = enqueue(v, say(1)); expect(v.queue).toEqual([]);
  v = next(v); expect(enqueue(v, say(1)).playing).toBeNull();
});
test("muting silences at once and leaves no backlog for later", () => {
  let v = enqueue(enqueue(setEnabled(initialVoice, true), say(1)), say(2));
  v = setEnabled(v, false); expect(v.playing).toBeNull(); expect(v.queue).toEqual([]);
  v = setEnabled(v, true); expect(v.playing).toBeNull();
  expect(enqueue(v, say(2)).playing).toBeNull();      // seq 2 was already seen
  expect(enqueue(v, say(3)).playing?.seq).toBe(3);
});
test("holding a talk key stops the queue from advancing, releasing continues", () => {
  let v = enqueue(enqueue(setEnabled(initialVoice, true), say(1)), say(2));
  v = setHeld(v, true); v = next(v); expect(v.playing).toBeNull(); expect(v.queue.map(s => s.seq)).toEqual([2]);
  v = setHeld(v, false); expect(v.playing?.seq).toBe(2);
});
test("prefetch covers the playing sentence and the next two", () => {
  let v = setEnabled(initialVoice, true);
  for (const n of [1, 2, 3, 4]) v = enqueue(v, say(n));
  expect(shouldFetch(v).map(s => s.seq)).toEqual([1, 2, 3]);
});
test("reducers do not change the state they were given", () => { /* JSON before === JSON after for enqueue/next/setEnabled/setHeld */ });
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement `voiceQueue.ts`.** **Step 4: Run** → PASS. **Step 5: Implement `speechClient.ts`, the controls and styles.** `npx tsc --noEmit` clean, `npx vite build` succeeds.
- [ ] **Step 6: See and hear it** (start the Table; the checks that need ears are for the group, the rest can be read from the page): with the voice on, a GM reply produces `POST /api/speak` requests for narration sentences only, in order, never for a roll line (browser network log); turning the voice off stops requests and playback; turning it on again mid-reply continues with new sentences only; moving the slider changes `audio.playbackRate` while a sentence plays; a refresh mid-reply does not re-request sentences already spoken; with the speech service stopped (kill its `python.exe`) the toggle disables itself with the reason and comes back when the service is ready again.
- [ ] **Step 7: Commit** `feat: GM voice with mute and live speed`.

---

### Task 7: Push-to-talk

**Files:**
- Create: `web/talkKeys.ts`
- Modify: `web/speechClient.ts` (recorder), `web/components/TableScreen.tsx`, `web/styles.css`, `web/store.ts` (`talk: { laneId: number; phase: "listening" | "working" } | null`, `talkNote: { laneId: number; text: string } | null`)
- Test: `tests/talkKeys.test.ts`, additions to `tests/store.test.ts`

**Interfaces:**
- Produces (`web/talkKeys.ts`, pure):

```ts
export interface KeyInfo { code: string; repeat: boolean; ctrl: boolean; alt: boolean; meta: boolean; targetTag: string; targetEditable: boolean }
/** Lane id to start recording for, or null. */
export function laneForKeyDown(key: KeyInfo, ctx: { micOn: boolean; laneIds: number[]; activeLane: number | null }): number | null
/** True when this key-up ends the current recording. */
export function endsRecording(code: string, activeLane: number | null): boolean
export function laneOfCode(code: string): number | null      // "Digit3" | "Numpad3" -> 3; others null
```

Rules: `laneForKeyDown` returns `null` when the Mic is off, a recording is already active, the key repeats, a modifier is down, the target is `INPUT`, `TEXTAREA`, `SELECT`, `BUTTON` or editable, or the digit is not one of `laneIds`. `store.ts` additions: `appendSpoken(state, laneId, text)` adds the text to that lane's round text (separated by one space when the lane already has text, trimmed); `setTalk`, `setTalkNote`.

Recorder (`speechClient.ts`): asks for the microphone on the first use only (`echoCancellation` and `noiseSuppression` on) and keeps the stream; `MediaRecorder` records while held; released after less than 400 ms → nothing is sent and the lane shows `Hold the key while you speak.`; stops by itself at 60 s; sends `POST /api/transcribe?lane=<id>`; an empty result shows `Nothing understood. Try again.` on that lane; a refused microphone shows `The browser did not get the microphone. Allow it in the address bar.` in a notice and turns the Mic off. Window `blur` and `visibilitychange` end a recording as if the key were released.

UI: `Mic: on/off` toggle in the top bar (remembered in `localStorage` as `table.mic`; disabled with `speech.reason` when speech is not ready). Each lane's key badge becomes a hold-to-talk button (pointer down / up, same path as the key); the lane shows `Listening…` in the blood-red accent while recording and `Working it out…` while waiting. Recognised text lands in the lane's text box through `appendSpoken`, where it can be corrected; with `sendImmediately` on it is sent at once for that lane. Pressing any talk key or button calls `setHeld(true)` on the voice (GM pauses) and `setHeld(false)` when the text has arrived or the attempt ended. `Esc` inside a lane text box blurs it. A one-line hint under the lanes while the Mic is on: `Hold your number key to talk. Press Esc first if you were typing.`

- [ ] **Step 1: Write the failing tests**

```ts
const key = (code: string, over: Partial<KeyInfo> = {}): KeyInfo => ({ code, repeat: false, ctrl: false, alt: false, meta: false, targetTag: "BODY", targetEditable: false, ...over });
const ctx = { micOn: true, laneIds: [1, 2, 3], activeLane: null };
test("digit and numpad keys map to lanes", () => { expect(laneOfCode("Digit2")).toBe(2); expect(laneOfCode("Numpad6")).toBe(6); expect(laneOfCode("Digit7")).toBeNull(); expect(laneOfCode("KeyA")).toBeNull(); });
test("a lane key starts that lane", () => { expect(laneForKeyDown(key("Digit2"), ctx)).toBe(2); });
test("no lane, no start", () => { expect(laneForKeyDown(key("Digit5"), ctx)).toBeNull(); });
test("typing in a text box is never a talk key", () => {
  for (const targetTag of ["TEXTAREA", "INPUT", "SELECT", "BUTTON"]) expect(laneForKeyDown(key("Digit1", { targetTag }), ctx)).toBeNull();
  expect(laneForKeyDown(key("Digit1", { targetEditable: true }), ctx)).toBeNull();
});
test("mic off, key repeat and modifiers are ignored", () => {
  expect(laneForKeyDown(key("Digit1"), { ...ctx, micOn: false })).toBeNull();
  expect(laneForKeyDown(key("Digit1", { repeat: true }), ctx)).toBeNull();
  expect(laneForKeyDown(key("Digit1", { ctrl: true }), ctx)).toBeNull();
});
test("a second key while someone is talking is ignored", () => { expect(laneForKeyDown(key("Digit2"), { ...ctx, activeLane: 1 })).toBeNull(); });
test("only the talking lane's key ends the recording, top row or numpad", () => {
  expect(endsRecording("Digit1", 1)).toBe(true); expect(endsRecording("Numpad1", 1)).toBe(true);
  expect(endsRecording("Digit2", 1)).toBe(false); expect(endsRecording("Digit1", null)).toBe(false);
});
// store
test("spoken text is added to what the lane already holds", () => {
  let s = setRoundText(tableState, 1, "I duck");
  s = appendSpoken(s, 1, " and roll away. ");
  expect(s.round[1]).toBe("I duck and roll away.");
  expect(appendSpoken(tableState, 2, "Ich lausche.").round[2]).toBe("Ich lausche.");
  expect(appendSpoken(tableState, 2, "   ").round[2] ?? "").toBe("");
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement `talkKeys.ts` and the store additions.** **Step 4: Run** → PASS. **Step 5: Implement recorder, controls, lane states, hint, styles.** `npx vitest run`, `npx tsc --noEmit`, `npx vite build` all clean.
- [ ] **Step 6: Check without a microphone.** In the page's console, call the recorder's send path with a WAV fetched from `/api/speak` (`Ich lausche an der Tür.`, `de`) for lane 2 → lane 2's box shows that sentence; with text already in the box it is appended after a space; with the Mic off, pressing `2` does nothing; with focus in a text box, pressing `2` types a `2`; `Esc` blurs the box.
- [ ] **Step 7: Commit** `feat: push-to-talk on keys 1 to 6`.

---

### Task 8: Hand-over

**Files:**
- Modify: `README.md` (speech section: the three controls, talk keys and `Esc`, what is and is not read aloud, that speech runs on this PC, how to reinstall the speech environment, where the voices are)

- [ ] **Step 1: Update the README.**
- [ ] **Step 2: Full check** with `Start the Table.cmd`: speech reaches `ready` within 60 s of starting; one evening started, one typed round, one "spoken" round through the console path of Task 7 Step 6; GM voice requests appear for narration only; leaving the table stops playback; closing the black window leaves no `python.exe` of the speech environment running.
- [ ] **Step 3: Remove what the checks created** in the campaign folder (saved state and transcripts of the check evening), confirm `party.md`, `chronicle.md`, `gm-notes-SPOILERS.md` are byte-identical to `rpg tools/backup-before-migration`.
- [ ] **Step 4: Commit** `docs: speech in the readme`.
- [ ] **Step 5: With the group** (cannot be done without people): microphone permission prompt, real voices from the sofa, two players in turn, interrupting the GM by holding a key, the speed slider by ear. Their findings come back as fixes or as a short follow-up plan.

---

## Not in this plan

- Different voices or moods per NPC, a better German voice on the graphics card, hands-free listening, saving audio.
- Pictures (Plan 3) and maps (Plan 4).
- Removing `rpg tools/speech-trial` and `Try the speech.cmd`: ask the owner once speech works in the Table.
