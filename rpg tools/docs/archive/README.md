# Archive: history, not current reference

Everything in this folder is a record of how the Table was planned and built. It was moved here unchanged on
2026-11-29 (the overhaul's handoff on 2026-12-15). Paths, test counts and plans inside these files describe the day they were written, not today. For how
things are now, read `..\STATUS.md`, `..\DEVELOPING.md` and `table-app\README.md`.

## Plans and records

- `2026-11-25-table-app-design.md`: the original design of the Table (chat, sheets, speech, pictures, maps), approved on 25 Nov. History: it describes the browser-only layout with data under `rpg tools`.
- `2026-11-25-table-app-plan-1-chat-and-sheets.md`: the build plan for the chat and character sheets. History.
- `2026-11-25-table-app-plan-2-speech.md`: the build plan for local speech (Whisper and Piper). History; it names a `speech-trial` folder that no longer exists.
- `2026-11-28-project-review.md`: the project review of 28 Nov. History; its counts and paths are stale. The items still open are carried in `..\STATUS.md`.
- `2026-11-28-windows-installer-plan.md`: the six-phase plan for Setup.exe. History. Its sharing part (Phase 6 publishing, Anthropic approval, open source, GitHub Releases, signing) is superseded by the decision of 28 Nov: no publishing.
- `2026-11-28-installer-phase-1-paths.md`: step 1, separating the program from the data (`%APPDATA%\Lemuria Table`). History.
- `2026-11-28-installer-phase-2-window.md`: step 2, the Table in its own window (Electron). History.
- `2026-11-28-installer-phase-3-addons.md`: step 3, speech and pictures installed from Accounts & keys. History; its status line ("not merged", "no real install was run") is out of date: it was merged, and a real speech install passed on 28 Nov.
- `2026-11-28-installer-phase-4-welcome.md`: step 4, the welcome on a new PC and the repair screen. History.
- `2026-11-28-installer-phase-5-setup.md`: step 5, Setup.exe with electron-builder. History; it was the record of the first installer test on this PC.
- `2026-11-28-anthropic-approval-request-DRAFT.md`: a draft request to Anthropic, needed only for publishing. History; obsolete since "no publishing". Never sent.

- `2026-12-07-overhaul-handoff.md`: the handoff that grew with the overhaul to several games (stages 0 to 7, Shadowrun at full depth): what each stage changed, how it was checked, what the reviews changed, "The switch" to the new skill. History; moved here on 2026-12-15. The server files it names were sorted into folders that day and it names their new places.

## Research (`research\`)

The trials of 25 and 26 Nov that chose the parts of the Table. History. The trial folders they mention
(`speech-trial`, `ai-trial`, `picture-trial`) no longer exist.

- `research\01-speech-options.md`: speech-to-text and text-to-speech options. History.
- `research\02-image-and-map-options.md`: picture and map options. History.
- `research\03-other-tools-and-app-architecture.md`: other AI roleplaying tools and how to build the Table. History.
- `research\04-speech-trial-results.md`: the speech trial on this PC. History.
- `research\05-picture-trial-results.md`: the Cloudflare picture trial. History.
- `research\06-better-voice-and-local-pictures-trial.md`: the better-voice and local-pictures trial. History.
