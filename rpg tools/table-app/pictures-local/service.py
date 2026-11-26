"""The Table's own picture maker: SDXL-Turbo on this PC's graphics card.

Reached only by the Table's server. The model is loaded when the first picture is asked for
and visits the graphics card only while it paints, so speech keeps its share of the memory.
"""
import io
import os
import sys
import threading

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

PORT = 4750
ALLOWED_HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
MODEL = "stabilityai/sdxl-turbo"
SIZES = {(1024, 640), (768, 768), (640, 1024)}
MAX_PROMPT = 2000

app = FastAPI()
_pipe = None
_load_error: str | None = None
_lock = threading.Lock()  # one picture at a time


@app.middleware("http")
async def local_only(request: Request, call_next):
    if request.headers.get("host") not in ALLOWED_HOSTS:
        return JSONResponse({"error": "local only"}, status_code=403)
    return await call_next(request)


def _load():
    """Loads the model on first use. Raises with a plain reason when that is not possible."""
    global _pipe, _load_error
    if _pipe is not None:
        return _pipe
    try:
        import torch
        from diffusers import AutoPipelineForText2Image

        if not torch.cuda.is_available():
            raise RuntimeError("no usable graphics card")
        pipe = AutoPipelineForText2Image.from_pretrained(MODEL, torch_dtype=torch.float16, variant="fp16")
        # Each part of the model is on the card only while it works; idle, the card is free again.
        pipe.enable_model_cpu_offload()
        pipe.vae.enable_tiling()
        pipe.set_progress_bar_config(disable=True)
        _pipe = pipe
        _load_error = None
        return pipe
    except Exception as e:  # noqa: BLE001
        _load_error = f"{type(e).__name__}: {e}"
        raise


@app.get("/health")
def health():
    return {"status": "ready", "loaded": _pipe is not None, "error": _load_error}


class PaintRequest(BaseModel):
    prompt: str
    width: int = 1024
    height: int = 640


@app.post("/paint")
def paint(req: PaintRequest):
    prompt = req.prompt.strip()[:MAX_PROMPT]
    if not prompt:
        raise HTTPException(400, "no prompt")
    if (req.width, req.height) not in SIZES:
        raise HTTPException(400, "size not offered")
    with _lock:
        try:
            pipe = _load()
            image = pipe(prompt=prompt, num_inference_steps=2, guidance_scale=0.0, width=req.width, height=req.height).images[0]
        except Exception as e:  # noqa: BLE001
            print(f"pictures: failed: {type(e).__name__}: {e}", flush=True)
            raise HTTPException(500, "could not paint") from e
    out = io.BytesIO()
    image.save(out, format="JPEG", quality=90)
    return Response(out.getvalue(), media_type="image/jpeg")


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
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
