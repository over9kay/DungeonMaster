# Speech options for the AI game master (researched 25 Nov 2026)

Claude's built-in voice features do not cover what we want, so the table app needs its own
speech-to-text (STT, players speak) and text-to-speech (TTS, GM speaks) pipeline.

Cost figures assume a 3-hour session: up to 180 min of microphone audio and about 60,000
characters (~75 min) of GM narration. Claude's own cost is not included.

## What Claude offers out of the box

| Feature | What it does | Why it is not enough |
|---|---|---|
| Claude Code `/voice` | Dictation: hold/tap Space, speak, text appears. German supported, works on Windows, needs claude.ai login. | Input only, the GM never speaks. Only in the interactive CLI / VS Code, not in a custom app. |
| Claude app voice mode (beta) | Spoken conversation in the Claude apps. | Claude Code / Cowork only get dictation; unclear whether skills (our GM skill) work in it. Not verified on Windows desktop. |
| VoiceMode MCP (local Whisper + Kokoro) | Two-way voice plugin for Claude Code. | On Windows runs only under WSL. Kokoro has no official German voice. |
| Small TTS hooks (Herald, punt-tts, claude-voice, mcp-voice-hooks) | Read Claude Code replies aloud. | Untested; no per-player chat, no images. |

## Three realistic setups

### A. Cheapest (about $0 - 0.15 per session)
- TTS: the browser's built-in `speechSynthesis` (free, instant, robotic Windows voices).
- STT: Groq `whisper-large-v3-turbo`, $0.04 per audio hour (needs a free Groq API key).
- Zero-key alternative for STT: browser `SpeechRecognition` (Chrome/Edge only, audio goes to Google).

### B. Best quality (about $3 - 6 per session)
- ElevenLabs for both directions, one API key.
- TTS: Flash v2.5 $0.04 / 1K chars (~$2.40 per session); v3 / Multilingual v2 $0.08 / 1K (~$4.80).
  The Text-to-Dialogue API gives every NPC its own voice plus emotion tags. German supported.
- STT: Scribe v2 Realtime $0.22 / h (~$0.66 per session).
- STT alternative: Deepgram Nova-3 multilingual streaming with speaker separation, ~$1.40 per
  session, $200 signup credit.
- Free tier (10-20K chars) does not cover a whole session.

### C. Fully local ($0, no keys, nothing leaves the PC)
- STT: faster-whisper `large-v3-turbo` on the RTX 3070 (German fine-tunes exist).
- TTS: Piper (native German voices, CPU only, lower quality) or Chatterbox Multilingual
  (better, German supported, wants the GPU).
- Caveat: the 3070 has 8 GB VRAM. Speech and local image generation cannot comfortably share it.

## Things that change the choice
- OpenAI's current speech endpoints are being retired (TTS models 6 Jan 2027, Whisper /
  gpt-4o-transcribe 26 Feb 2027). Do not build on them.
- Kokoro (popular local TTS) has no official German voice.
- XTTS-v2 is non-commercial; German support not confirmed.

## Other services checked
| Option | Price | Notes |
|---|---|---|
| AssemblyAI streaming | $0.30/h + $0.12/h speaker separation | German streaming not confirmed |
| Cartesia Sonic | ~$3-4 per session | German supported |
| Google Chirp 3 HD | $30 / 1M chars, first 1M per month free | price from a search snippet |
| Azure Neural | ~$14-15 / 1M chars | aggregator figure only |
| Hume Octave 2 | no public price | German support unclear |

## How it plugs into our app
- Who is speaking: give each player their own push-to-talk key or button. This identifies the
  speaker for free and is more reliable than separating voices from one microphone.
- Hands-free: `@ricky0123/vad-web` (Silero voice detection in the browser) can cut speech into
  utterances automatically, but table chatter triggers it. Keep the mute button.
- API keys stay on the local backend, never in the browser page.
- GM voice: split Claude's streamed reply into sentences and send each to a streaming TTS, so
  the GM starts talking before the whole reply is written.
- Delay: the speech services add ~0.2-0.5 s; Claude's thinking time dominates.

## Not verified
- Real latency of any STT option; speed of local models on this PC.
- Quality of the Windows German system voices.
- Azure and Hume pricing; Deepgram's rates are labelled promotional.

## Sources
- https://code.claude.com/docs/en/voice-dictation.md
- https://support.claude.com/en/articles/11101966-use-voice-mode
- https://github.com/mbailey/voicemode
- https://elevenlabs.io/pricing/api
- https://elevenlabs.io/docs/overview/capabilities/text-to-dialogue
- https://developers.openai.com/api/docs/pricing
- https://deepgram.com/pricing
- https://console.groq.com/docs/speech-to-text
- https://www.assemblyai.com/pricing
- https://cartesia.ai/pricing
- https://cloud.google.com/text-to-speech/pricing
- https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md
- https://resemble.ai/introducing-chatterbox-multilingual-open-source-tts-for-23-languages
- https://huggingface.co/primeline/whisper-large-v3-turbo-german
- https://docs.vad.ricky0123.com/user-guide/browser/
- https://github.com/al3xjohnson/herald
- https://github.com/johnmatthewtennant/mcp-voice-hooks
