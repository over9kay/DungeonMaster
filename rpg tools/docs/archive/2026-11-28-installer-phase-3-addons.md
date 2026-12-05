# Installer Step 3 — Add-ons That Install Themselves — Implementation Plan

> Carried out natively in the session that wrote it (superpowers:executing-plans). Branch `installer-phase-3-addons`.

**Status (2026-11-28): Tasks 1–5 done; Task 6 done in part.** Five commits on `installer-phase-3-addons`,
not merged, with 530 tests passing. On this PC the page shows both add-ons as "Set up by hand in the Table's program
folder", and speech starts as before. **No real install was run.** You chose not to download uv (15.6 MB) or the
roughly 3 GB of speech software, so the real `uv` commands, the downloads from Hugging Face and the PyTorch index
are untested. They need checking before Step 5 ships.

**Goal:** speech and local pictures can be installed from the Accounts & keys page with one click and a progress line,
and removed again, without Python being installed on the PC and without touching what already works on this PC.

**Architecture:** an add-on is a folder `%LOCALAPPDATA%\Lemuria Table\addons\<id>` that holds a Python environment
(`venv`), for speech also its voices, and a marker file `installed.json` written last. A folder without the marker
is a broken install and is cleared before the next try. `uv.exe` (shipped in the program's `tools` folder) fetches
Python 3.12 and the packages. The Python code stays in the program (`speech\`, `pictures-local\`); only the
environment moves. On this PC the old hand-made environments in the program folder keep working and are shown as
"installed by hand".

**Tech stack:** TypeScript, vitest, uv (Astral, free, single exe).

**Spec:** `2026-11-28-windows-installer-plan.md`, Phase 3.

## Global constraints

- Add-ons folder: `%LOCALAPPDATA%\Lemuria Table\addons` (override `LEMURIA_ADDONS`); never in the program folder,
  never in the campaigns folder.
- Speech: `faster-whisper`, `piper-tts` etc. from `speech\requirements.txt` plus the two default voices
  `de_DE-karlsson-low` and `en_GB-alan-medium` from the Piper voices repository on Hugging Face. About 3 GB.
- Pictures: `torch==2.6.0` from `https://download.pytorch.org/whl/cu124`, then `pictures-local\requirements.txt`.
  About 5 GB, plus the model (about 7 GB) on the first picture. Offered only when an NVIDIA card is found.
- Only one add-on installs at a time. Removing deletes only that add-on's folder, never a hand-made environment.
- Downloads only happen when a player presses Install. Tests never download anything.

## Review focus

1. The download is cut off (network, PC sleeps, window closed) → next start shows "not installed", Install starts
   clean. (Marker test.)
2. No NVIDIA card → pictures Install is not offered and says why; speech still installs (it can run on the CPU).
3. `uv.exe` missing → Install says plainly that the installer tool is missing; nothing else breaks.
4. Install pressed twice, or in two windows → one install only.
5. Speech is installed while the Table runs → speech starts right away, no restart needed.

---

### Task 1: where add-ons are, and which one is used — `server/addons/locate.ts`
- `paths.ts`: `AppPaths.addons`.
- `locateAddon(id, { addons, program, exists }): { python, codeDir, voicesDir?, where: "addon" | "program" } | null`
  — the add-on folder (with marker) first, then the old `.venv` in the program folder.
- Tests: add-on preferred over the old place; folder without marker ignored; old place recognised; none → null.

### Task 2: the install steps — `server/addons/install.ts`
- `ADDONS`: specs for `speech` and `pictures` (label, size text, needsNvidia, steps).
- `installAddon(spec, deps): Promise<void>` with `deps = { uv, addonsDir, program, run, download, onStep }`;
  clears an unfinished folder, runs `uv python install 3.12`, `uv venv`, the pip installs, the downloads,
  then writes `installed.json`. Any failure leaves no marker and throws a plain sentence.
- `hasNvidia(exists)`.
- Tests with a fake runner/downloader: the exact commands in order; failure halfway leaves no marker; voices are
  downloaded for speech only; torch index only for pictures.

### Task 3: `AddonManager` — `server/addons/manager.ts`
- States `missing | installing | installed | failed`, `where`, `step`, `error`; one install at a time; `remove(id)`.
- `onChange` → server broadcasts `{ type: "addons", addons }`; after speech installs the speech helper starts.
- Tests: second install refused while one runs; failure shown; remove of a hand-made one refused.

### Task 4: helpers take their Python from `locateAddon`
- `SpeechService` and `LocalPainter` take `locate: () => Located | null` instead of a fixed folder;
  speech passes `LEMURIA_VOICES` to `speech.py` (which falls back to its own `voices` folder).
- Existing tests adapted.

### Task 5: the page
- Protocol: `installAddon`, `removeAddon` (client); `addons` (server). Store keeps `addons`.
- Accounts & keys → "This PC": one row per add-on with its state, size, Install / Remove (with confirm), and the
  current step while installing.

### Task 6: check on this PC
- All tests, type check, build. Start the window: both add-ons show "installed by hand", speech starts as before.
- A real install of speech into a throwaway add-ons folder needs downloading uv (about 35 MB from GitHub) and about
  3 GB of packages, so it is done only with your OK.
