# Installer Step 4: First Start on a New PC (Implementation Plan)

> Design chosen by an independent panel of three designers (player-first, failure-first, smallest-change) and a judge, 2026-11-28.
> Built on branch installer-phase-4-welcome.

## Status (2026-11-28): built, reviewed, checked and merged into `main`

**Commits:** 4 on `installer-phase-4-welcome`, 606 tests passing.

**How it was made:** the design came from a panel of three independent designers plus a judge. Three builders then wrote the parts in parallel, test-first, and Claude wired them together.

**Independent review:** four reviewers each took a different angle: correctness, security, wiring, and what a player sees. A skeptic then checked every finding, and 7 real defects were confirmed and fixed:
- Claude's current sign-in page address was not trusted, so the fallback link never appeared.
- A half-finished welcome could quietly re-create a campaigns folder that had disappeared.
- Claude's own settings folder (`~\.claude`) could be chosen as the campaigns folder.
- Mapped network drives were refused.
- A refused pasted code showed no message.
- A failed save showed nothing on steps 2 and 3.
- Accounts & keys showed a stale Claude line right after signing in.

**Fix check:** a second pass confirmed all 7 fixes. It also found one new gap, which was then fixed: a network path back to this PC (such as `\\localhost\C$`) could get past the folder checks.

**Checked live in the window** (throwaway folders, `LEMURIA_WELCOME=1`):
- Step 1 refuses `C:\` and accepts a new folder.
- Step 2 shows the Max-plan sign-in.
- Step 3 lists the add-ons.
- The start page then opens on the new folder.
- After that folder was deleted, the next start showed the repair screen, and Try again did not re-create the folder.
- A normal start on this PC shows no welcome and leaves `config.json` unchanged.

**Not checked:**
- A real sign-in from a signed-out PC. It would sign this PC out, or need a second Windows account.
- The folder dialog. The window was driven through its messages, not by clicks.

---

**Decisions on the panel's open questions (made by Claude, can be changed):**
1. Yes to the LEMURIA_WELCOME=1 switch, so the welcome can be tried from this development copy. It is ignored when LEMURIA_CAMPAIGNS is set.
2. The ChatGPT painter stays on Accounts & keys only, not on the welcome screen, since Step 6 leaves it out of the public build.
3. The repair screen ships now. Today a missing drive would make the Table re-create an empty folder there, or fail to start.

---

STEP 4: FIRST START ON A NEW PC. Final design (read-only; no files were changed, nothing was run)

## Scores (1-10)

| Design | Player clarity | Robustness | Fit with existing code | Testability | Total |
|---|---|---|---|---|---|
| player | 9 | 5 | 6 | 7 | 27 |
| robust | 7 | 9 | 8 | 9 | **33 (base)** |
| minimal | 7 | 7 | 9 | 8 | 31 |

- **Base:** robust.
- **From player:**
  - the wording
  - "This is one saga's folder" refusal
  - `app.getPath("documents")`
  - the email is not shown
  - AddonRow reuse
- **From minimal:**
  - one `claudeSignIn` message with an `action`
  - a new folder is made only when its parent exists
  - the real path is checked again (junctions)
  - checkClaude learns the auth-status shape
  - a sign-in box in Accounts & keys

## Claims the code contradicts (verified)

1. **Player, "a separate welcome message would be overwritten by `campaigns`":** false. store.ts's `campaigns` case already carries `accounts` and `addons` over; `welcome` and `signIn` are carried the same way.
2. **Player, skipping `mkdirSync` while the welcome waits:** that alone crashes the connection.
   - `listCampaigns` uses `readdirSync(root)` (campaigns.ts:39).
   - `table.snapshot()` is sent on connect without a catch (app.ts:291).
   - So the snapshot must tolerate a missing folder.
3. **Robust, "writeConfig must remove keys set to undefined":** it already does. `JSON.stringify({...current, ...change})` (paths.ts:80) drops them. A test is enough.
4. **Robust, "the setup screen's existing Claude warning remains":** SetupScreen.tsx has none. It gets added below.
5. **Minimal, "the queue serialises two Choose clicks":** the serial queue (app.ts:313) would hold every other message while a modal dialog is open. Welcome messages go outside the queue, with a `busy` guard.
6. **Minimal, `deps.root` "no longer readonly":** `TableDeps.root` is already mutable. Only the `deps` reference is readonly.
7. **Gap in all three:** `migrateLegacy(paths.campaigns)` runs on every start (app.ts:80). On the next start it would rename `campaign\` inside a folder chosen in the welcome. It must be gated (below).
8. **Gap in all three:** from the dev checkout, `legacyCampaignsFolder(PROGRAM)` is non-null. So `migrateToAppData` writes `campaignsFolder` into any fresh data folder, including a second Windows account or a temp `LEMURIA_DATA`. The welcome can never appear before the installer exists without a switch (see open question 1).
9. **Verified true:**
   - The GM root is read only at `startEvening` (table.ts:420, `projectRoot: root` at :488).
   - gm.ts:139-146 builds `cwd`, `canUseTool` and the PreToolUse hook from `opts.projectRoot` per session.
   - `readConfig` drops unknown keys.
   - `writeConfig` is tmp + rename.
   - Electron's `setWindowOpenHandler` already sends https links to `shell.openExternal`.
   - `AddonRow` is not exported.
   - index.ts uses `cmd /c start`, which must not be used for the sign-in URL because it contains `&`.

## 1. First-run rule

- Add `welcome?: "claude" | "addons"` to TableConfig. It is the step to resume at; it is absent when no welcome is pending.
- `readConfig` keeps only those two values.
- New `readConfigStatus(file): "missing" | "ok" | "damaged"` in paths.ts.
- The pure function `welcomeStart(o)` runs AFTER `migrateToAppData`. Rules, in order:
  1. `env.LEMURIA_CAMPAIGNS` is set → null.
  2. Config is damaged → null. On every connection, send a notice with level "error": "The Table's settings file is damaged, so a folder cannot be chosen. Sagas are read from {folder} for now."
  3. `env.LEMURIA_WELCOME === "1"` → folder step. This is the dev switch; open question 1.
  4. `config.welcome` is set → that step.
  5. `campaignsFolder` is missing, or refused by `validateCampaignsFolder` → folder step.
  6. `campaignsFolder` is valid but does not exist → folder step with `repair: true`. Today the Table would silently make it again, or fail to start on a missing drive.
  7. Otherwise → null.
- On this PC, rule 7 applies, so no welcome.
- `startupFolderPlan(start, campaigns, legacyRoot): {mkdir: boolean; migrateLegacy: boolean}`:
  - `mkdir` is false while the folder step is pending.
  - `migrateLegacy` is true only when `campaigns` equals `legacyCampaignsFolder(PROGRAM)` (this PC's layout).
  - A folder chosen in the welcome is never touched.

## 2. Protocol (shared/protocol.ts)

ClientMsg:
```
| { type: "welcomeFolder"; choice: "suggested" }
| { type: "welcomeFolder"; choice: "pick" }                    // Electron dialog
| { type: "welcomeFolder"; choice: "typed"; folder: string }   // browser mode
| { type: "welcomeFolder"; choice: "retry" }                   // repair: look again
| { type: "welcomeStep"; step: "folder" | "claude" | "addons" | "done" }
| { type: "claudeSignIn"; action: "check" | "start" | "cancel" }
| { type: "claudeSignIn"; action: "code"; code: string }
```
ServerMsg:
```
| { type: "welcome"; welcome: WelcomeInfo | null }
| { type: "signIn"; signIn: SignInInfo }
```
```
WelcomeInfo { step: "folder"|"claude"|"addons"; repair: boolean; chosen: string|null; suggested: string;
              canPick: boolean; sagas: string[]; problem: string|null; busy: boolean }
SignInInfo  { state: "checking"|"ok"|"missing"|"bad"|"unknown"|"signingIn"|"failed"; detail: string; url: string|null }
```
- On connect the server sends, in this order: `welcome`, then `signIn`, then the snapshot, then `addons`.
- `welcome` arrives before the snapshot, so the setup screen never flashes.

## 3. Server pieces

**server/welcome.ts (new)**
- `welcomeStart(o: {config; status; env; exists; home; program; appData}): {step; repair} | null`
- `startupFolderPlan(...)` (as in section 1)
- `prepareCampaignsFolder(folder, o: {home; program; appData; realpath?; probe?}): {dir: string; sagas: string[]} | {problem: string}`. In order:
  1. Trim and strip quotes ("Copy as path").
  2. `validateCampaignsFolder`.
  3. If the folder is missing, make it only when its parent exists (not recursive).
  4. `realpathSync.native`, then validate again.
  5. Refuse if `party.md` sits directly in the folder.
  6. Write and delete `.lemuria-write-test`.
  7. `listCampaigns(dir).map(c => c.saga)`.
  - It never renames anything.
- `class Welcome`:
  - Built with `{configFile, home, program, appData, suggested, start, pickFolder?, setRoot: (dir) => boolean, broadcast, announceSnapshot}`.
  - Members: `info(): WelcomeInfo|null`, `get active(): boolean`, `handle(msg): Promise<void>`.

**Committing a folder:**
1. `prepareCampaignsFolder`.
2. `writeConfig({campaignsFolder: dir, welcome: repair ? undefined : "claude"})`. If it returns false, show "The Table could not save its settings. Nothing was changed." and leave the root alone.
3. `setRoot(dir)`. This calls `table.setRoot` and also sets `paths.campaigns`.
4. Broadcast `welcome` (still at the folder step, with `chosen` and `sagas`) and the snapshot.
5. In repair mode, broadcast `welcome: null` instead.

**Step changes:**
- `welcomeStep`:
  - "claude" or "addons" → `writeConfig({welcome: step})`. Refused before a folder is chosen.
  - "done" → `writeConfig({welcome: undefined})`, then `welcome: null`.
- `pick` is ignored while `busy`, so only one dialog opens.

**server/claudeSignIn.ts (new)**
- `claudeExe(program)` gives `program\node_modules\@anthropic-ai\claude-agent-sdk-win32-x64\claude.exe`. Phase 5 adjusts this for `.asar.unpacked`.
- `claudeAuthStatus(exe, spawnFn = spawn, timeoutMs = 15_000): Promise<unknown>` runs `auth status --json` and returns the parsed JSON.
- `signInUrl(text): string | null`: the first `https://claude.ai/oauth/authorize…`, checked with `new URL`. The host must be exactly `claude.ai` and the protocol https.
- `class ClaudeSignIn`:
  - Built with `{exe, spawn?, status: () => Promise<AccountLine>, onChange, onSignedIn, timeoutMs = 600_000}`.
  - Methods: `info()`, `check()`, `start()`, `cancel()`, `sendCode(code)`, `stop()`.

**server/accounts.ts, `checkClaude` additions:**
- `loggedIn === false` → missing.
- `authMethod` other than "claude.ai" or "none", with no plan → bad (the existing developer-key sentence).
- The SDK `accountInfo` shapes are unchanged.

**server/table.ts:**
- `setRoot(dir): boolean` returns false while an evening runs.
- `snapshot()` lists campaigns through a guard: a missing or unreadable root gives `[]`.

**server/app.ts:**
- `StartOptions` gets `pickFolder?: (start: string) => Promise<string|null>` and `documentsDir?: string`.
- `suggested` = `join(documentsDir ?? join(home, "Documents"), "Lemuria Table")`.
- `void signIn.check()` runs once at start. It is a local call and does not use the model.
- Messages:
  - `welcomeFolder`, `welcomeStep` and `claudeSignIn` are routed before `table.handle` and outside the queue.
  - `startEvening` is refused while `welcome.active`, with the error notice "Finish the welcome first."
- `onSignedIn` runs `fetchModels(query)`, then `gmModels.setList` and `table.announceModels()`. The run at startup fails when no one is signed in.
- `signIn.stop()` runs in `shutdown()` and on process `exit`.

**electron/main.ts:**
- Passes `documentsDir: app.getPath("documents")`, which is right under OneDrive.
- Passes `pickFolder`, which reads `win` when it is called (it may be null) and runs `dialog.showOpenDialog(win ?? undefined, {properties: ["openDirectory"], defaultPath: start, title: "Choose the folder for your sagas"})`. It returns `filePaths[0]`, or null when cancelled.

**server/index.ts:** unchanged. With no `pickFolder`, `canPick` is false and the window shows a typed path.

## 4. The folder change takes effect without a restart

- No evening can run during the welcome: `setRoot` refuses while one does, and `startEvening` is blocked.
- `startEvening` reads `deps.root` when it starts, and the GmSession's `cwd`, `canUseTool` and PreToolUse hook are built from that value. So the GM's root follows the folder at once.
- `privateDirs`, undo copies and deleted campaigns live in app data and do not change.
- Only the pointer in config.json changes. Nothing is ever moved or deleted.
- After a crash:
  - before `writeConfig`, nothing has changed;
  - after it, the next start reads the new folder and resumes at step 2.

## 5. Sign-in

**`start()`:**
- If a sign-in is already running, it does nothing.
- If claude.exe is missing: failed, "The Claude part of the Table is missing. Please install the Table again."
- Otherwise it starts `spawn(exe, ["auth", "login", "--claudeai"], {windowsHide: true, stdio: "pipe", env: without ANTHROPIC_API_KEY})`, reads stdout and stderr up to 16 KB, takes `url = signInUrl(...)`, and sets the state to signingIn.

**Opening the page:**
- claude.exe opens the browser itself, so the Table never opens it a second time.
- The window shows the URL as an `<a target="_blank">` fallback: Electron sends it to `shell.openExternal`, and browser mode opens a new tab.
- The code box is always visible while signing in.
- A missing URL only means there is no fallback link. There is no 30-second kill.

**Ending:**
- **Exit:** `status()` decides, whatever the exit code.
  - ok → state ok, then `onSignedIn` (once).
  - Anything else → failed, "Sign-in did not finish. Press Try again."
  - There is no polling.
- **Cancel:** `child.kill()`, then state missing, "Sign-in stopped."
  - No `taskkill /T`, so a browser started from it is never closed.
- **10-minute limit:** kill, then failed, "Signing in took too long, so it was stopped. Press Try again."

**Paste code:**
- Trimmed, must match `^[A-Za-z0-9#_.~-]{1,500}$`, and is written to stdin with `\n`.
- It is never logged or broadcast.
- A bad code gives "That code does not look right. Copy it again from the Claude page."

## 6. Window

- **store.ts:** add `welcome` and `signIn` fields, and keep both in the `campaigns` case.
- **main.tsx:** on the setup screen, render `<WelcomeScreen>` when `state.welcome` is set, otherwise `<SetupScreen>`.
- **New web/components/WelcomeScreen.tsx:** exports `ClaudeSignInBox`. AccountsPanel's Claude section reuses it, so a skipped sign-in has a way back.
- **AccountsPanel.tsx:** export `AddonRow`, unchanged.
- **SetupScreen:** when `signIn.state` is missing or bad, show: "Claude is not signed in, so the Game Master cannot play. Sign in under Accounts & keys."

## 7. Exact screen wording

Every screen starts with "Welcome to the Lemuria Table" and "Step N of 3". The repair screen has no step line.

**Screen 1**
- Heading: "Where should your sagas be kept?"
- Text: "This is your campaigns folder: each saga gets its own folder inside it. The Game Master can only read and write inside this folder."
- Below the text: the suggested folder's path, then [Use this folder] and [Choose another folder…].
- In browser mode, [Choose another folder…] is replaced by a box labelled "Or type a folder's full path, like D:\Sagas" and the button [Use this folder].
- After a choice:
  - "Found 3 sagas here: A, B, C." or "No sagas here yet. Your first saga will be made here."
  - Buttons [Next] and [Choose another folder…].
- Small print: "Nothing in this folder is moved or deleted."
- Problems, shown in red:
  - the validator's own sentence
  - "This is one saga's folder. Choose the folder that holds your sagas."
  - "That folder does not exist, and neither does the folder around it. Check the path."
  - "The Table cannot write in this folder. Choose another one."
  - "The Table could not save its settings. Nothing was changed."

**Repair**
- Heading: "The campaigns folder cannot be found"
- Text: "The Table keeps your sagas in {folder}, but it cannot be found. If it is on a drive that is not plugged in, plug it in and press Try again. Or choose another folder."
- Buttons: [Try again] and [Choose another folder…]

**Screen 2**
- Heading: "Sign in to Claude"
- Text: "Claude is the Game Master. It plays on this PC's Claude subscription; nothing is billed per reply."
- By state:
  - checking: "Checking…"
  - ok: the checkClaude detail, with no email, then [Next].
  - missing or bad: the detail, then [Sign in to Claude].
  - unknown: the detail, then [Check again].
  - failed: the detail, then [Try again].
  - signingIn:
    - "A Claude page opens in your web browser. Sign in there, then come back here. This screen moves on by itself."
    - The link "No page opened? Open the sign-in page".
    - "If the Claude page shows a code, paste it here:" with a box and [Send].
    - [Cancel]
- Always: [Back].
- When not ok: [Skip for now], with "The Game Master cannot play until Claude is signed in. You can sign in later under Accounts & keys."

**Screen 3**
- Heading: "Speech and pictures on this PC (optional)"
- Text: "You can add these now or later under Accounts & keys. They download in the background; you can start playing meanwhile."
- One AddonRow per add-on.
- Buttons: [Back] and [Start playing].

## 8. Tests (in tests/)

**paths.test.ts**
- `readConfig keeps welcome claude/addons and drops other values`
- `writeConfig({welcome: undefined}) removes the key and keeps campaignsFolder`
- `readConfigStatus missing/ok/damaged`

**welcome.test.ts**
- welcomeStart:
  - `this PC's config → null`
  - `{migrated} only → folder`
  - `marker claude → claude`
  - `damaged → null`
  - `LEMURIA_CAMPAIGNS → null`
  - `campaignsFolder C:\ → folder`
  - `valid but missing → folder + repair`
  - `LEMURIA_WELCOME=1 → folder`
- startupFolderPlan:
  - `folder pending → no mkdir, no migrateLegacy`
  - `migrateLegacy only for the legacy root, also on the start after the welcome`
- prepareCampaignsFolder:
  - `refuses C:\, home, Program Files, program, appData`
  - `junction to a refused folder refused (realpath stub)`
  - `missing parent refused, nothing created`
  - `missing folder with parent created`
  - `saga folder itself refused`
  - `unwritable (EACCES stub) refused`
  - `old BarbariansOfLemuria-style folder lists its sagas and skips rpg tools`
  - `tree byte-identical before/after, including a legacy campaign\party.md`
  - `surrounding quotes stripped`
- Welcome class:
  - `writeConfig before setRoot (order spy); marker claude; snapshot broadcast`
  - `writeConfig false → problem, setRoot not called`
  - `pick null → nothing changes`
  - `second pick while busy ignored`
  - `step claude refused before a folder`
  - `done removes marker, info null`
  - `repair retry with folder back → null, no marker`

**claudeSignIn.test.ts** (fake spawn with PassThrough streams, fake timers)
- `signInUrl accepts claude.ai authorize; rejects http, other hosts, claude.ai.evil.com`
- `second start spawns once`
- `exit 0 + status ok → ok, onSignedIn once`
- `exit 1 + status ok → ok`
- `exit 0 + status missing → failed`
- `cancel kills, state missing, no onSignedIn`
- `10 min timeout kills → failed`
- `valid code written with \n; code with newline/space refused, nothing written`
- `code never in onChange payloads or console`
- `env has no ANTHROPIC_API_KEY`
- `missing exe → reinstall text`
- `stop() kills`
- `claudeAuthStatus parses JSON; timeout rejects`

**accounts.test.ts**
- `{loggedIn:false, authMethod:"none"} → missing`
- `{loggedIn:true, authMethod:"claude.ai", subscriptionType:"max"} → ok "Max plan"`
- `{loggedIn:true, authMethod:"api_key"} without a plan → bad`
- `existing SDK shapes unchanged`

**table.test.ts**
- `setRoot refused during an evening`
- `startEvening after setRoot → makeGm gets projectRoot = new root`
- `snapshot with a missing root → [] and no throw`

**store.test.ts**
- `welcome survives a later campaigns message; welcome null clears it; signIn kept`

## 9. Failure modes

| Problem | What happens |
|---|---|
| Window closed mid-welcome | The marker resumes the welcome at the right step. |
| Two windows | The state lives on the server and is broadcast. There is one child process and one dialog (`busy`). |
| Browser never returns | Cancel, the fallback link, the code box, the 10-minute limit, or Skip. |
| Quit during sign-in | `stop()` kills the child. |
| Offline | Sign-in does not finish, and the failed text plus Try again are shown. |
| claude.exe missing | Reinstall text. |
| Folder unwritable or drive gone | Refused before anything is written. On a later start the repair screen appears, and the folder is never made again silently. |
| Damaged config.json | No welcome; the Table plays from the fallback folder and shows a notice. |
| Model list empty after the first sign-in | Fetched again on ok. |
| Second Table | The existing lock is unchanged. |

**Checks to make while building (not questions for the user):**
- Does a hidden claude.exe open the browser itself?
- Does its URL use the localhost callback or the paste-a-code page?
- Does it exit by itself after success?
- What does `authMethod` say for an API-key login?

## Open questions for the user

1. **The dev switch.** From the dev checkout, `migrateToAppData` always writes this PC's folder into a fresh data folder, so the welcome cannot be seen before the installer exists. Options:
   - add the `LEMURIA_WELCOME=1` switch (recommended);
   - or test only from a copy of the program outside `rpg tools`.
2. **ChatGPT painter.** The plan's Phase 4 lists it on the add-ons screen. This design leaves it on Accounts & keys only, since it needs the separate Codex sign-in and Phase 6 drops it from the public build. Is that OK?
3. **Repair screen.** Should the repair screen for a missing campaigns folder (an unplugged drive) ship in Step 4, or wait? Today the Table re-creates an empty folder there, or fails to start on a missing drive.
