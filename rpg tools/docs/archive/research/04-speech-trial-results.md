# Speech trial on this PC (25 Nov 2026)

Everything runs locally: RTX 3070 (8 GB), Python 3.12 in `rpg tools\speech-trial\.venv`.
Start the try-it page with `rpg tools\Try the speech.cmd`.

## Measured

### Players speak (Whisper, on the graphics card)
| Model | 20 s of German | 22 s of English | Language detected | Video memory |
|---|---|---|---|---|
| large-v3-turbo | 1.0 s | 0.9 s | correct, both | about 1.5–2 GB while loaded |
| small | 1.1 s | 1.1 s | correct, both | less |

- A short sentence (3 s of speech) came back as text in about 1 s.
- The large model is as fast as the small one here, so there is no reason to use the small one.
- The test audio was synthetic speech from Piper, not a real voice in a real room. Accuracy with
  the group's own voices, accents, hero names and background talk is what the try-it page is for.
- Loading the model takes about 4 s after the first download.

### GM speaks (Piper, on the processor)
| Voice | Language | 20 s of speech made in |
|---|---|---|
| thorsten-high | German | 3.5 s |
| thorsten_emotional-medium (8 moods: neutral, amused, angry, disgusted, drunk, sleepy, surprised, whisper) | German | 0.8 s |
| karlsson-low | German | 2.2 s |
| pavoque-low | German | 0.6 s |
| ryan-high | English (US) | 3.8 s |
| lessac-high | English (US) | 3.6 s |
| joe-medium | English (US) | 0.8 s |
| alan-medium | English (British) | 0.9 s |
| northern_english_male-medium | English (British) | 0.7 s |

- Every voice is at least 5 times faster than real time, so the GM can start speaking a
  sentence well under a second after it is written.
- Piper does not use the graphics card, so it does not compete with Whisper.
- The "emotional" German voice makes different moods possible for NPCs later (whisper, angry, drunk).

## Problems met and solved
- `faster-whisper` 1.2.1 does not work with the newest audio library (`av` 19); `av` 15 works.
- The NVIDIA libraries installed by pip must be added to the DLL search path by hand on Windows
  (done in `speech.py`).
- Python 3.14 was not tried; the trial uses a separate Python 3.12.

## Still to be decided by listening
- Which German and which English narrator voice.
- Whether recognition is good enough from the sofa, with the room's microphone.
- Preferred speaking speed.
