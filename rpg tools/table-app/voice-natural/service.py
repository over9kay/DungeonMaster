"""The Table's natural-sounding voice: Chatterbox Multilingual on this PC's graphics card.

Reached only by the Table's server, and started only while this voice is chosen. It sounds
much more human than the standard voices, but on an 8 GB card it needs longer to make a
sentence than the sentence takes to say, and it holds about 3.7 GB of video memory.
"""
import io
import os
import sys
import threading

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

PORT = 4751
ALLOWED_HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
LANGS = {"de", "en"}
MAX_TEXT = 600

app = FastAPI()
_model = None
_load_error: str | None = None
_lock = threading.Lock()  # one sentence at a time


@app.middleware("http")
async def local_only(request: Request, call_next):
    if request.headers.get("host") not in ALLOWED_HOSTS:
        return JSONResponse({"error": "local only"}, status_code=403)
    return await call_next(request)


def _load():
    global _model, _load_error
    if _model is not None:
        return _model
    try:
        import torch
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS

        if not torch.cuda.is_available():
            raise RuntimeError("no usable graphics card")
        _model = ChatterboxMultilingualTTS.from_pretrained(device="cuda")
        _load_error = None
        return _model
    except Exception as e:  # noqa: BLE001
        _load_error = f"{type(e).__name__}: {e}"
        raise


@app.get("/health")
def health():
    return {"status": "ready", "loaded": _model is not None, "error": _load_error}


class SpeakRequest(BaseModel):
    text: str
    lang: str


@app.post("/speak")
def speak(req: SpeakRequest):
    text = req.text.strip()[:MAX_TEXT]
    if not text:
        raise HTTPException(400, "no text")
    if req.lang not in LANGS:
        raise HTTPException(400, "unknown language")
    with _lock:
        try:
            import torchaudio

            model = _load()
            wav = model.generate(text, language_id=req.lang)
            out = io.BytesIO()
            torchaudio.save(out, wav.cpu(), model.sr, format="wav")
        except Exception as e:  # noqa: BLE001
            print(f"natural voice: failed: {type(e).__name__}: {e}", flush=True)
            raise HTTPException(500, "could not speak") from e
    return Response(out.getvalue(), media_type="audio/wav")


def _exit_with_parent(pid: int) -> None:
    """Ends this service when the Table's own process ends, so nothing is left running."""
    import ctypes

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
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
