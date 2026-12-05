# Trial: a better narrator voice, and pictures made on this PC (26 Nov 2026)

Both run on the RTX 3070 (8 GB video memory). Samples and scripts are in `rpg tools\ai-trial`.
Speech recognition (Whisper) already uses about 1.5 GB of that memory while the Table runs.

## A better narrator voice: Chatterbox Multilingual

Samples: `rpg tools\ai-trial\voice-samples\` (German and English; normal, calm, dramatic).

| | Piper (in the Table now) | Chatterbox |
|---|---|---|
| Runs on | processor | graphics card, 3.7 GB video memory |
| 15 s of narration is ready in | under 1 s (German: about 2 s) | about 21 s |
| Speed | 5–30 times faster than real time | 0.7 times real time: slower than it speaks |
| One short sentence | well under 1 s | 4–5 s |
| Start-up | instant | first start downloaded about 3 GB; loading takes a while each start (not measured separately) |
| Can imitate a voice from a short recording | no | yes (not tried) |

What this means in play: the GM's voice would start several seconds after the text, and
because each sentence takes longer to make than to speak, pauses would build up between
sentences in a long reply. Whether the sound is worth that can only be judged by ear.

Not tried: other voice models that are faster on this card (for example XTTS-v2, which
supports German and usually runs faster than real time), and Piper's higher-quality German
voice `thorsten-high`, which was in the first trial but not chosen.

## Pictures made on this PC

Samples: `rpg tools\ai-trial\picture-samples\` (portrait, cellar, monster, jungle bridge).

| | Cloudflare (in the Table now) | SD-Turbo (local) | SDXL-Turbo (local) |
|---|---|---|---|
| Time per picture | 7–14 s | 0.2 s | 6 s |
| Size | 1024×1024 or 1280×768 | 512×512 | 768×512 |
| Video memory | none | 3.2 GB | 8.8 GB (more than the card has free) |
| Download | none | about 2.5 GB | about 7 GB |
| Daily limit | about 70–95 | none | none |
| Quality (Claude's view of the samples) | good, close to what was asked | rough: muddled figures, wrong number of people, garbled marks | clearly better, painterly; still gets counts and details wrong |
| Keeps heroes looking the same | yes (reference portraits) | no | no |
| Content filter | did not refuse anything in the trial | none | none |

- SD-Turbo fits next to speech recognition with room to spare and is instant. It is a
  "sketch" level of quality.
- SDXL-Turbo needs more memory than is free while speech is running. It can be made to fit
  by loading parts of it on demand, which makes it slower; that was not measured.
- Neither local model can use the heroes' portraits, so Bear and Wolf will look different in
  every local picture. Their written looks are still put into the prompt.

## Problems met
- The voice software pins an old version of the picture library, so voices and pictures
  need separate Python environments (`.venv` and `.venv-pictures`).
- First downloads were slow (8–22 minutes per model).
