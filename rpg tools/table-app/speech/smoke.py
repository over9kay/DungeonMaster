"""End-to-end check of a running speech service, without a microphone."""
import json
import sys
import time
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:4749"


def get(path, headers=None):
    req = urllib.request.Request(BASE + path, headers=headers or {})
    with urllib.request.urlopen(req, timeout=10) as r:
        return r.status, r.read()


def post_json(path, payload):
    req = urllib.request.Request(BASE + path, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def post_audio(wav, hints=""):
    boundary = uuid.uuid4().hex
    parts = [
        f'--{boundary}\r\nContent-Disposition: form-data; name="hints"\r\n\r\n{hints}\r\n'.encode(),
        f'--{boundary}\r\nContent-Disposition: form-data; name="audio"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode() + wav + b"\r\n",
        f"--{boundary}--\r\n".encode(),
    ]
    req = urllib.request.Request(BASE + "/transcribe", data=b"".join(parts), headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())


deadline = time.time() + 120
while True:
    try:
        if json.loads(get("/health")[1])["status"] == "ready":
            break
    except (urllib.error.URLError, ConnectionError):
        pass
    if time.time() > deadline:
        sys.exit("FAIL: service not ready after 120 s")
    time.sleep(1)
print("ready")

ok = True
for lang, text, word, hints in [
    ("de", "Ich schleiche die Treppe hinauf und lausche an der Tür. Izzara wartet in Urceb.", "Treppe", "Izzara, Urceb"),
    ("en", "I kick the door in.", "door", ""),
]:
    t0 = time.perf_counter()
    wav = post_json("/speak", {"text": text, "lang": lang})
    t_speak = time.perf_counter() - t0
    t0 = time.perf_counter()
    r = post_audio(wav, hints)
    t_hear = time.perf_counter() - t0
    good = word in r["text"] and r["language"] == lang and t_speak < 3 and t_hear < 3
    ok = ok and good
    print(f"{'OK  ' if good else 'FAIL'} {lang}: speak {t_speak:.2f}s ({len(wav)} bytes), transcribe {t_hear:.2f}s, detected {r['language']}: {r['text']}")

try:
    get("/health", {"Host": "evil.example"})
    print("FAIL: foreign Host header was served")
    ok = False
except urllib.error.HTTPError as e:
    good = e.code == 403
    ok = ok and good
    print(f"{'OK  ' if good else 'FAIL'} foreign Host header -> HTTP {e.code}")

sys.exit(0 if ok else 1)
