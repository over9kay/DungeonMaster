"""Whisper (players speak) and Piper (GM speaks), all on this PC."""
from __future__ import annotations

import io
import json
import os
import site
import threading
import time
import wave
from pathlib import Path

HERE = Path(__file__).parent
# The Table says where the voices are (the add-on's own folder); otherwise they sit beside this file.
VOICES_DIR = Path(os.environ.get("LEMURIA_VOICES") or HERE / "voices")
# The voices used when the Table has not been told otherwise.
DEFAULTS = {"de": "de_DE-karlsson-low", "en": "en_GB-alan-medium"}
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
from piper import PiperVoice, SynthesisConfig  # noqa: E402

_whisper: WhisperModel | None = None
_voices: dict[str, PiperVoice] = {}
_ready = False
_error: str | None = None
# One request at a time per engine: neither model is safe to call from two threads at once.
_whisper_lock = threading.Lock()
_piper_lock = threading.Lock()


def list_voices() -> list[dict]:
    """Every Piper voice in the voices folder: its name, language and (for some) its moods."""
    out = []
    for onnx in sorted(VOICES_DIR.glob("*.onnx")):
        config = VOICES_DIR / (onnx.name + ".json")
        lang = onnx.stem[:2].lower()
        if lang not in ("de", "en") or not config.is_file():
            continue
        try:
            speakers = json.loads(config.read_text(encoding="utf-8")).get("speaker_id_map") or {}
        except (OSError, ValueError):
            continue
        out.append({"name": onnx.stem, "lang": lang, "speakers": sorted(speakers, key=speakers.get)})
    return out


def _voice(name: str) -> PiperVoice:
    """Loads a voice the first time it is used (well under a second) and keeps it."""
    if name not in _voices:
        _voices[name] = PiperVoice.load(VOICES_DIR / f"{name}.onnx")
    return _voices[name]


def _cuda_devices() -> int:
    """How many NVIDIA graphics cards CTranslate2 (under faster-whisper) can use; 0 when none or unknown."""
    try:
        import ctranslate2

        return int(ctranslate2.get_cuda_device_count())
    except Exception:  # noqa: BLE001
        return 0


def load_all() -> None:
    """Loads the recognition model and the two default voices. Call once, in a background thread."""
    global _whisper, _ready, _error
    try:
        available = {v["name"] for v in list_voices()}
        for name in DEFAULTS.values():
            if name in available:
                _voice(name)
        _whisper = None
        # The big model is only worth downloading (about 1.6 GB) on a PC with an NVIDIA graphics card.
        if _cuda_devices() > 0:
            try:
                _whisper = WhisperModel(WHISPER_MODEL, device="cuda", compute_type="float16")
            except Exception as gpu_error:  # noqa: BLE001
                print(f"speech: graphics card not usable ({gpu_error}); using the processor", flush=True)
        if _whisper is None:
            # No usable graphics card: recognition still works with the small model, just slower.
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


def speak(text: str, voice: str, speaker: str | None = None) -> bytes:
    """Returns WAV bytes at normal speed. voice is the name of a voice in the voices folder."""
    buf = io.BytesIO()
    with _piper_lock:
        piper_voice = _voice(voice)
        speaker_id = (piper_voice.config.speaker_id_map or {}).get(speaker) if speaker else None
        with wave.open(buf, "wb") as w:
            piper_voice.synthesize_wav(text, w, syn_config=SynthesisConfig(speaker_id=speaker_id))
    return buf.getvalue()
