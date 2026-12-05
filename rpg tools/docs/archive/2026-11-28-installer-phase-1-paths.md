# Installer Step 1 — Separate Program from Data — Implementation Plan

> **For agentic workers:** carried out natively in the session that wrote it (superpowers:executing-plans).
> Steps use checkbox (`- [ ]`) syntax.

**Status (2026-11-28): Tasks 1–4 done, Task 5 partly.** Six commits on branch `installer-phase-1-paths`,
merged into `main`. The real Table was started on the new code: it copied settings, keys, Azure usage, undo copies and
deleted campaigns into `%APPDATA%\Lemuria Table`, listed the usual campaigns, moved a throwaway campaign into the
new `deleted campaigns` on Delete, and Quit wrote `quit.flag` where the launcher now looks. **Not checked live:** a
GM turn and going back (covered by tests only, including one with the data folder outside the campaigns).
Known leftovers: the original key files in `table-app` and the old `rpg tools\undo-history` / `deleted campaigns`
are still there (copies, now unused).

**Goal:** the same Table, started the same way, but every folder comes from one place (`server/paths.ts`)
and nothing is written into the program folder while playing.

**Architecture:** `resolvePaths()` decides the program, app-data and campaigns folders, from (in order)
environment overrides, `%APPDATA%\Lemuria Table\config.json`, the old layout, and defaults. A one-time copy
moves settings, keys, undo copies and deleted campaigns from the old places to app data (originals are left in
place). The GM's world becomes "the campaigns folder, minus private folders".

**Tech stack:** TypeScript on Node, vitest. No new packages.

**Spec:** `2026-11-28-windows-installer-plan.md`, Phase 1.

## Global constraints

- App data folder: `%APPDATA%\Lemuria Table` (override `LEMURIA_DATA`). Campaigns override: `LEMURIA_CAMPAIGNS`.
- `config.json` in app data holds `{ "campaignsFolder": string, "migrated": string }`.
- On this PC the campaigns folder stays `C:\AIProjects\BarbariansOfLemuria`; no campaign is moved.
- The one-time copy never overwrites a file that already exists in app data and never deletes the original.
- The GM still can never reach `rpg tools`, `.claude`, the program folder or the app-data folder.
- Tests never touch the real `%APPDATA%` or any real campaign; temp folders only.
- Speech/picture Python environments, `dist` and Codex stay in the program folder (Step 3 moves add-ons).

## Review focus

1. Campaigns folder in `config.json` that is a drive root, the user folder, Windows or the program/app-data
   folder → ignored with a console message, falls back to the next source. (Task 1 tests.)
2. Campaigns on another drive than app data → deleting a campaign must still work (copy, then remove). (Task 2.)
3. App data already has a `settings.json` (second start) → the old one is not copied over it. (Task 4.)
4. `config.json` with a typo → treated as absent, never overwritten blindly. (Task 1/4.)
5. The GM asking for a path inside the app-data folder when it lies inside the campaigns folder → denied. (Task 3.)

---

### Task 1: `server/paths.ts`

**Interfaces — Produces:**
- `interface AppPaths { program; appData; campaigns; configFile; settingsFile; cloudflareEnv; azureEnv; azureUsage; quitFlag; undoHistory; deletedCampaigns; skillBackup: string; privateDirs: string[] }`
- `resolvePaths(opts: { program: string; env: Record<string, string | undefined>; home: string; exists?: (p: string) => boolean }): AppPaths`
- `validateCampaignsFolder(folder: string, opts: { home: string; program: string; appData: string }): string | null` (null = fine, else a plain reason)
- `legacyCampaignsFolder(program: string): string | null` — `<x>` when the program sits at `<x>\rpg tools\table-app`.
- `readConfig(file): { campaignsFolder?: string; migrated?: string }`, `writeConfig(file, change)` (temp file + rename, keeps other keys, never overwrites an unreadable file).

- [ ] Tests `tests/paths.test.ts`: override order (env > config > legacy > `home\Documents\Lemuria Table`); invalid config folder ignored; `skillBackup` prefers `<program>\gm-skill` when it exists, else `<program>\..\GMSkill`; `privateDirs` = program and app data; validation refuses `C:\`, home itself, `C:\Windows`, `C:\Program Files`, the program and app-data folders and folders inside them, accepts `C:\AIProjects\BarbariansOfLemuria`.
- [ ] Implement; run `npx vitest run tests/paths.test.ts` → pass. Commit.

### Task 2: settings, keys, undo copies and deleted campaigns read from `AppPaths`

- `config.ts`: drop `APP`/`PROJECT_ROOT`; export `PROGRAM`; `loadSettings(file)`/`saveSettings(change, file)` require the file. One `GM_SKILL` (in `skill.ts`) and one `TOOLS_FOLDER` (in `config.ts`) — review Q2.
- `campaigns.ts`: `setAsideCampaign(root, folder, bin, at?)`; falls back to copy + remove when rename fails with `EXDEV`.
- `table.ts`: new required dep `dataDir` (undo copies in `dataDir\undo-history`, deleted campaigns in
  `dataDir\deleted campaigns`); skill notices no longer name `rpg tools\GMSkill`; the undone log names the real folder.
- `index.ts`: everything from `resolvePaths`; `quit.flag` in app data; `Start the Table.cmd` looks there.
- `SetupScreen.tsx`: delete text no longer says `rpg tools\deleted campaigns`.
- Tests: Table tests pass `dataDir: <root>\rpg tools` (the old layout, so existing expectations hold); new test for the `EXDEV` fallback. Run all tests → pass. Commit.

### Task 3: GM access — campaigns folder minus private folders

- `isPathAllowed(tool, path, root, skillsDir, privateDirs = [])`, same for `makeCanUseTool` / `makePreToolUseHook`; `GmOptions.privateDirs`.
- Test: with app data inside the root, Read/Write/Glob into it are denied (written path and junction).
- Run all tests → pass. Commit.

### Task 4: one-time copy from the old places — `server/dataMigration.ts`

- `migrateToAppData(paths: AppPaths, legacyRoot: string | null): string[]` (returns what was copied). Copies `settings.json`, `cloudflare.env`, `azure.env`, `azure-usage.json` from the program folder, and `undo-history`, `deleted campaigns` from `<legacyRoot>\rpg tools`, each only when absent in app data; writes `campaignsFolder` (when legacy root found and none set) and `migrated` to `config.json`; does nothing when `migrated` is set.
- Tests: copies once; never overwrites; originals stay; second run copies nothing.
- `settings.json` leaves version control (`git rm --cached`, `.gitignore`) — review S3.
- Run all tests and `npx tsc -p .` → pass. Commit.

### Task 5: check on the real Table

- README "Where things are" and "Settings" updated (review D1).
- Start the server with `--no-open`, voice off; check console shows the app-data folder, the campaign list is the
  usual one, app data now holds the copied files, and `git status` in `table-app` is clean afterwards.
  Play a throwaway saga only (never `Test` or a real campaign), delete it, confirm it lands in
  `%APPDATA%\Lemuria Table\deleted campaigns`, then remove it from there.
