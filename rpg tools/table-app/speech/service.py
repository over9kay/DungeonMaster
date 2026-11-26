"""The Table's speech service. Reached only by the Table's own server, on this PC."""
import io
import sys
import threading

import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

import speech

PORT = 4749
ALLOWED_HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
MAX_TEXT = 600
MAX_HINTS = 300
MAX_AUDIO_BYTES = 5 * 1024 * 1024

app = FastAPI()


@app.middleware("http")
async def local_only(request: Request, call_next):
    if request.headers.get("host") not in ALLOWED_HOSTS:
        return JSONResponse({"error": "local only"}, status_code=403)
    return await call_next(request)


def _require_ready() -> None:
    if not speech.is_ready():
        raise HTTPException(503, "loading")


@app.get("/health")
def health():
    return {"status": "ready" if speech.is_ready() else "loading", "voices": sorted(speech.DEFAULTS), "error": speech.load_error()}


class SpeakRequest(BaseModel):
    text: str
    lang: str
    # A particular voice from the voices folder, and for voices that have them, a mood.
    voice: str | None = None
    speaker: str | None = None


@app.get("/voices")
def voices():
    return {"voices": speech.list_voices(), "defaults": speech.DEFAULTS}


@app.post("/speak")
def speak(req: SpeakRequest):
    _require_ready()
    if req.lang not in speech.DEFAULTS:
        raise HTTPException(400, "unknown language")
    text = req.text.strip()[:MAX_TEXT]
    if not text:
        raise HTTPException(400, "no text")
    # Only voices that are really in the folder, matched by name: never a path.
    known = {v["name"]: v for v in speech.list_voices()}
    name = req.voice or speech.DEFAULTS[req.lang]
    if name not in known:
        raise HTTPException(400, "unknown voice")
    speaker = req.speaker if req.speaker in known[name]["speakers"] else None
    try:
        return Response(speech.speak(text, name, speaker), media_type="audio/wav")
    except Exception as e:  # noqa: BLE001
        raise HTTPException(500, f"{type(e).__name__}: {e}") from e


@app.post("/transcribe")
def transcribe(audio: UploadFile = File(...), hints: str = Form("")):
    _require_ready()
    data = audio.file.read(MAX_AUDIO_BYTES + 1)
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "recording too long")
    if len(data) < 1000:
        return {"text": "", "language": "", "seconds": 0.0, "audio_seconds": 0.0}
    try:
        return speech.transcribe(io.BytesIO(data), hints.strip()[:MAX_HINTS] or None)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(500, f"{type(e).__name__}: {e}") from e


def _load() -> None:
    try:
        speech.load_all()
        print("speech: ready", flush=True)
    except Exception as e:  # noqa: BLE001
        print(f"speech: failed to load: {e}", flush=True)
        # Exit so the Table's server sees the failure and can report it.
        import os

        os._exit(1)


def _exit_with_parent(pid: int) -> None:
    """Ends this service when the Table's own process ends, so nothing is left running.

    It waits on the Table's process itself. (Reading our stdin until it closes also works, but
    on Windows a blocked read on stdin can freeze later imports in other threads.)
    """
    import ctypes
    import os

    SYNCHRONIZE = 0x00100000
    handle = ctypes.windll.kernel32.OpenProcess(SYNCHRONIZE, False, pid)
    if not handle:
        # The Table is already gone (or cannot be watched): do not stay behind as an orphan.
        os._exit(0)
    ctypes.windll.kernel32.WaitForSingleObject(handle, 0xFFFFFFFF)
    os._exit(0)


def _parent_pid() -> int | None:
    if "--parent-pid" not in sys.argv:
        return None
    try:
        return int(sys.argv[sys.argv.index("--parent-pid") + 1])
    except (IndexError, ValueError):
        return None


if __name__ == "__main__":
    if _parent_pid() is not None:
        threading.Thread(target=_exit_with_parent, args=(_parent_pid(),), daemon=True).start()
    threading.Thread(target=_load, daemon=True).start()
    try:
        uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
    except KeyboardInterrupt:
        sys.exit(0)
