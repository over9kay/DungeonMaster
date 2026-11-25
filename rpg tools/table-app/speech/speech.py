"""Whisper (players speak) and Piper (GM speaks), all on this PC."""
from __future__ import annotations

import io
import os
import site
import threading
import time
import wave
from pathlib import Path

HERE = Path(__file__).parent
VOICES_DIR = HERE / "voices"
VOICES = {"de": "de_DE-karlsson-low", "en": "en_GB-alan-medium"}
WHISPER_MODEL = "large-v3-turbo"


def _add_gpu_dlls() -> None:
    """Make the NVIDIA libraries installed by pip findable on Windows."""
    for base in site.getsitepackages():
        for sub in ("nvidia/cublas/bin", "nvidia/cudnn/bin", "nvidia/cuda_nvrtc/bin"):
            d = Path(base) / sub
            if d.is_dir():
                os.add_dll_directory(str(d))
                os.environ["PATH"] = str(d) + os.pathsep + os.environ["PATH"]


_add_gpu_dlls()

from faster_whisper import WhisperModel  # noqa: E402
from piper import PiperVoice  # noqa: E402

_whisper: WhisperModel | None = None
_voices: dict[str, PiperVoice] = {}
_ready = False
_error: str | None = None
# One request at a time per engine: neither model is safe to call from two threads at once.
_whisper_lock = threading.Lock()
_piper_lock = threading.Lock()


def load_all() -> None:
    """Loads the recognition model and both voices. Call once, in a background thread."""
    global _whisper, _ready, _error
    try:
        for lang, name in VOICES.items():
            _voices[lang] = PiperVoice.load(VOICES_DIR / f"{name}.onnx")
        try:
            _whisper = WhisperModel(WHISPER_MODEL, device="cuda", compute_type="float16")
        except Exception as gpu_error:  # noqa: BLE001
            # No usable graphics card: recognition still works, just slower.
            print(f"speech: graphics card not usable ({gpu_error}); using the processor", flush=True)
            _whisper = WhisperModel("small", device="cpu", compute_type="int8")
        _ready = True
    except Exception as e:  # noqa: BLE001
        _error = f"{type(e).__name__}: {e}"
        raise


def is_ready() -> bool:
    return _ready


def load_error() -> str | None:
    return _error


def transcribe(audio, hints: str | None = None) -> dict:
    """audio: a file-like object (wav, webm, ogg, ...)."""
    assert _whisper is not None
    started = time.perf_counter()
    with _whisper_lock:
        segments, info = _whisper.transcribe(
            audio,
            beam_size=5,
            vad_filter=True,
            condition_on_previous_text=False,
            initial_prompt=f"Names: {hints}." if hints else None,
        )
        text = " ".join(s.text.strip() for s in segments).strip()
    return {
        "text": text,
        "language": info.language,
        "audio_seconds": round(float(info.duration), 2),
        "seconds": round(time.perf_counter() - started, 2),
    }


def speak(text: str, lang: str) -> bytes:
    """Returns WAV bytes at normal speed."""
    voice = _voices[lang]
    buf = io.BytesIO()
    with _piper_lock:
        with wave.open(buf, "wb") as w:
            voice.synthesize_wav(text, w)
    return buf.getvalue()
