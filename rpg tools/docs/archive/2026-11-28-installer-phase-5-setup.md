# Installer Step 5: Setup.exe (Implementation Plan)

> Carried out natively, with independent reviews run as workflows. Branch `installer-phase-5-setup`.

## Status (2026-11-28): built, reviewed, tested on this PC and merged into `main`

**What was built**
- Two commits on `installer-phase-5-setup`; 609 tests pass.
- `dist-installer\The Lemuria Table Setup 1.0.0.exe` is 278 MB. Installed, the Table takes about 790 MB, mostly `claude.exe` (400 MB) and Electron.
- The build check passes: nothing private is inside, and every part the Table needs is there.
- uv 0.13.10 was checked against its published SHA-256.
- The GM skill backup is copied byte for byte.
- The icon is original: a bronze sword over a red crescent moon.

**Downloads during the build:** electron-builder and its helper programs, NSIS, and uv, all approved beforehand. Electron's packaged program (about 110 MB) was also downloaded during the first build, which was not in the list asked about beforehand.

**Independent review:** three reviewers looked at what is in the build, whether it runs, and installing and removing it. They confirmed three defects, all fixed:
- The uninstall question was never shown, because the one-click uninstaller turns silent before the removal starts. It is now asked at the start of the uninstall.
- Add-on models were downloaded into the user's Hugging Face cache, so removing the add-ons left about 8 GB behind. They now go into the add-on's own folder. The hand-made setup on this PC keeps using the existing cache, so nothing is downloaded again.
- The build check's test had stopped testing most of its rules partway through.

Six other claims were refuted.

**Tested on this PC**
- A silent install created the Start-menu and desktop shortcuts with no admin prompt.
- The installed Table was started on fresh throwaway folders. The welcome appeared, Claude showed as signed in, and speech and pictures were offered with Install buttons. A real GM turn was answered in 17 s, and Quit closed everything. No empty `Documents\Lemuria Table` folder was made.
- Installing again over the existing copy (an update) worked.
- A normal uninstall showed "Are you sure?" and then the question about speech and pictures, with No as the default. Answered Yes, it removed the add-ons folder, the program and both shortcuts.
- Your data folder (161 files) and your sagas were untouched.

**Not tested**
- A real install of speech or pictures through uv (you chose "Not now").
- Installing on a second PC.
- SmartScreen's first-run warning, which will appear because the installer is unsigned.

---

**Goal:** `npm run dist` builds `dist-installer\The Lemuria Table Setup <version>.exe`, a per-user installer with no admin prompt. It adds a Start-menu and a desktop shortcut and has the Table's own icon. Updating or uninstalling never touches campaigns, settings or keys.

**Architecture:** electron-builder with NSIS. The app is copied as plain files, not packed into an asar archive, because `claude.exe`, `uv.exe` and the Python helper code have to be real files on disk. That also keeps every path the code already uses (`PROGRAM\node_modules\...`, `PROGRAM\speech`, `PROGRAM\tools\uv.exe`, `PROGRAM\gm-skill`) the same in the installed app. A preparation script fetches uv, after checking its published checksum, and copies the GM skill's backup `SKILL.md` unchanged into `gm-skill\`. A check script then refuses the build if anything private got in.

**Tech stack:** electron-builder 26.18 (NSIS), uv 0.13.10, Electron 45.5 (already here).

## Global constraints

- **$0:** the installer is not code-signed, so SmartScreen warns on first run.
- **Never in the installer:**
  - `*.env`
  - `settings.json`
  - `azure-usage.json`
  - `config.json`
  - any campaign file (`party.md`, `chronicle.md`, `gm-notes-SPOILERS.md`, `table-state.json`, `transcripts`)
  - PDFs
  - `.venv`
  - Piper `.onnx` voices, which add-ons download instead
  - tests, trials, TypeScript sources
  - `.git`
  - the Codex package (`@openai/codex`, 0.5 GB; a later add-on)
- **Per-user install** into `%LOCALAPPDATA%\Programs`. Uninstall keeps `%APPDATA%\Lemuria Table` and the campaigns. It asks before removing the add-ons, and the answer defaults to keeping them.
- **Same app id on every build**, so a newer Setup.exe updates the installed one in place.

## Tasks

1. **`scripts/get-uv.mjs`:** downloads the pinned uv zip and its `.sha256` into a new temporary folder. It checks the SHA-256 and copies only `uv.exe` into `tools\`.
2. **`scripts/prepare-dist.mjs`:** runs get-uv when `tools\uv.exe` is missing, and copies `..\GMSkill\SKILL.md` to `gm-skill\SKILL.md` byte for byte. It fails if the source is missing.
3. **`electron-builder.yml`:** app id, product name, `asar: false`, the files allow-list (with `!node_modules/@openai/**`), the NSIS settings, the icon, and `nsis/uninstall.nsh` with the add-ons question.
4. **`scripts/check-dist.mjs`:** walks `dist-installer\win-unpacked` and fails on any forbidden name or extension. It also requires `claude.exe`, `uv.exe`, `gm-skill\SKILL.md`, `build\electron-main.mjs` and `dist\index.html`. Unit-tested on a fake tree.
5. **Icon:** an original emblem drawn as SVG and turned into `build-resources\icon.png` (512 px) by Electron itself, with no extra tool.
6. **Scripts:** `npm run dist` runs build, then prepare-dist, then electron-builder, then check-dist.
7. **Live test:**
   - Install from Setup.exe, then start the installed Table. To keep this PC's real data out of it, it is pointed at throwaway folders (`LEMURIA_DATA`, `LEMURIA_CAMPAIGNS`, `LEMURIA_ADDONS`).
   - Confirm the welcome appears on a fresh data folder, and that a GM turn works.
   - Install the same version over it as an update, then uninstall. Confirm the data and campaigns folders are untouched.
