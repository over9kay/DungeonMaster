import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg } from "../../shared/protocol.ts";
import { straysText, type UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { AccountsPanel } from "./AccountsPanel.tsx";
import { RulebooksPanel } from "./RulebooksPanel.tsx";
import { OptionsBar } from "./OptionsBar.tsx";
import { exportSagaFile, importSagaFile, saveFile, type ImportMode } from "../sagaTransfer.ts";
import { campaignReason, firstCampaign, MAX_LANES, setupOffer, somethingToPutRight } from "../setupRules.ts";

const NEW = "\u0000new";

export function SetupScreen({ state, send, speech, online = true }: { state: UiState; send: (msg: ClientMsg) => boolean; speech: Speech; /** False while contact with the Table is lost. */ online?: boolean }) {
  const { campaigns } = state;
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [rulebooksOpen, setRulebooksOpen] = useState(false);
  const [quitting, setQuitting] = useState(false);
  /** The campaign picked at first: the one played last that can be played now. */
  const first = () => firstCampaign(campaigns);
  const [choice, setChoice] = useState<string>(first()?.folder ?? NEW);
  const [heroes, setHeroes] = useState<string[]>(first()?.heroes ?? []);
  const [players, setPlayers] = useState<string[]>([]);
  const [playerDraft, setPlayerDraft] = useState("");
  const [sagaName, setSagaName] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
  const [starting, setStarting] = useState(false);
  /** The campaign whose "are you sure?" question is showing. */
  const [deleting, setDeleting] = useState<string | null>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  // The safe answer has the focus, so a stray Enter keeps the campaign.
  useEffect(() => keepButton.current?.focus(), [deleting]);
  /** The saga being exported right now, and the one whose export just failed. */
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportFailed, setExportFailed] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState<{ text: string; error: boolean } | null>(null);
  /** An imported file whose saga is already on this PC: replace it, keep both, or cancel. */
  const [importClash, setImportClash] = useState<{ saga: string; file: File } | null>(null);
  /** The saga just imported, picked as soon as the saga list shows it. */
  const [pickAfterImport, setPickAfterImport] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cancelImportButton = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelImportButton.current?.focus(), [importClash]);
  // When the chosen campaign is gone (it was just deleted), choose again from what is left.
  useEffect(() => {
    if (choice === NEW || campaigns.some((c) => c.folder === choice)) return;
    setChoice(first()?.folder ?? NEW);
    setHeroes(first()?.heroes ?? []);
  }, [campaigns]);
  useEffect(() => {
    if (pickAfterImport && campaigns.some((c) => c.folder === pickAfterImport)) {
      pick(pickAfterImport);
      setPickAfterImport(null);
    }
  }, [campaigns, pickAfterImport]);

  // A refusal from the server re-enables the button.
  useEffect(() => setStarting(false), [state.setupErrorId]);

  const isNew = choice === NEW;
  const current = campaigns.find((c) => c.folder === (isNew ? copyFrom : choice));
  const available = current?.heroes ?? [];
  const picked = heroes.filter((h) => available.includes(h));
  const total = picked.length + players.length;
  // A campaign whose game cannot be told, or whose rules pack cannot be used, can be exported or deleted, not played.
  const offer = setupOffer({ campaigns, systems: state.systems, choice: isNew ? null : choice, seats: total, newName: sagaName });
  const { problem } = offer;
  // What was wrong may have been put right in the meantime (a pack's file, a campaign.json): the page asks again
  // whenever the window is come back to, and on the "Look again" button.
  const lookAgain = somethingToPutRight(campaigns, state.systems);
  useEffect(() => {
    if (!lookAgain) return;
    const again = () => send({ type: "hello" });
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [lookAgain]);

  const pick = (folder: string) => {
    setChoice(folder);
    setHeroes(campaigns.find((c) => c.folder === folder)?.heroes ?? []);
  };
  const toggleHero = (name: string) =>
    setHeroes((h) => (h.includes(name) ? h.filter((x) => x !== name) : [...h, name]));
  const addPlayer = () => {
    const name = playerDraft.trim();
    if (name && !players.some((p) => p.toLowerCase() === name.toLowerCase())) setPlayers([...players, name]);
    setPlayerDraft("");
  };

  const exportSaga = async (folder: string) => {
    if (exporting) return;
    setExporting(folder);
    setExportFailed(null);
    const r = await exportSagaFile(folder);
    setExporting(null);
    if (r.ok) saveFile(r.blob, r.fileName);
    else setExportFailed(folder);
  };

  const importSaga = async (file: File, mode: ImportMode) => {
    if (importing) return;
    setImporting(true);
    setImportNote(null);
    setImportClash(null);
    const r = await importSagaFile(file, mode);
    setImporting(false);
    if (r.status === "done") {
      setImportNote({ text: `Imported "${r.folder}".`, error: false });
      setPickAfterImport(r.folder);
    } else if (r.status === "exists") {
      setImportClash({ saga: r.saga, file });
    } else {
      setImportNote({ text: r.reason, error: true });
    }
  };

  const start = (resume: boolean) => {
    if (starting) return;
    const ok = send({
      type: "startEvening",
      folder: isNew ? null : choice,
      newSaga: isNew ? sagaName.trim() : null,
      copyHeroesFrom: isNew && copyFrom ? copyFrom : null,
      heroes: resume ? [] : picked,
      newPlayers: resume ? [] : players,
      resume,
    });
    if (ok) setStarting(true);
  };

  return (
    <div class="setup-screen">
      <header class="topbar">
        <div class="brand">The Lemuria Table</div>
        <span class="setup-note" role="status">
          {state.setupNote ?? ""}
        </span>
        <OptionsBar state={state} send={send} speech={speech}>
          <button
            type="button"
            class={`btn btn-small btn-toggle ${accountsOpen ? "is-on" : ""}`}
            title="The sign-ins and keys the Table uses: Claude, ChatGPT, Cloudflare and Azure"
            onClick={() => setAccountsOpen(true)}
          >
            Accounts &amp; keys
          </button>
          <button
            type="button"
            class={`btn btn-small btn-toggle ${rulebooksOpen ? "is-on" : ""}`}
            title="Your rulebook PDFs: which one the Game Master may look things up in"
            onClick={() => setRulebooksOpen(true)}
          >
            Rulebooks
          </button>
          {quitting ? (
            <>
              <span class="leave-note">Stop the Table and close this window?</span>
              <button type="button" class="btn btn-small btn-primary" onClick={() => send({ type: "quit" })}>
                Yes, quit
              </button>
              <button type="button" class="btn btn-small" onClick={() => setQuitting(false)}>
                Stay
              </button>
            </>
          ) : (
            <button type="button" class="btn btn-small" title="Stops the Table: closes this tab and the black window" onClick={() => setQuitting(true)}>
              Quit
            </button>
          )}
        </OptionsBar>
      </header>
      {rulebooksOpen && <RulebooksPanel rulebooks={state.rulebooks} said={state.rulebooksSaid} online={online} send={send} onClose={() => setRulebooksOpen(false)} />}
      {accountsOpen && <AccountsPanel accounts={state.accounts} addons={state.addons} signIn={state.signIn} logNote={state.logNote} backups={state.backups} backupNote={state.backupNote} send={send} onClose={() => setAccountsOpen(false)} />}
    <main class="setup">
      <header class="setup-head">
        <h1>The Lemuria Table</h1>
        <p>Who sits down tonight?</p>
      </header>

      {(state.signIn?.state === "missing" || state.signIn?.state === "bad" || state.signIn?.state === "failed") && (
        <p class="setup-warning" role="status">
          Claude is not signed in, so the Game Master cannot play. Sign in under{" "}
          <button type="button" class="link-button" onClick={() => setAccountsOpen(true)}>
            Accounts &amp; keys
          </button>
          .
        </p>
      )}

      {state.strays && (
        <p class="setup-warning" role="status">
          {straysText(state.strays)}
        </p>
      )}

      {state.systems.filter((s) => s.problem).map((s) => (
        <p class="setup-warning" role="status" key={s.id}>
          {s.problem}
        </p>
      ))}

      {lookAgain && (
        <p class="setup-again">
          <button type="button" class="btn btn-small" onClick={() => send({ type: "hello" })}>
            Look again
          </button>{" "}
          once you have put it right. Nothing needs to be restarted.
        </p>
      )}

      <section class="panel">
        <h2>Saga</h2>
        <div class="saga-list">
          {campaigns.map((c) => (
            <div class={`saga-row ${deleting === c.folder ? "is-deleting" : ""}`} key={c.folder}>
              <label class={`saga ${choice === c.folder ? "is-picked" : ""} ${c.problem ? "is-unplayable" : ""}`}>
                <input type="radio" name="saga" checked={choice === c.folder} onChange={() => pick(c.folder)} />
                <span class="saga-name">{c.saga}</span>
                <span class="saga-meta">{campaignReason(c, state.systems) ?? (c.heroes.length ? c.heroes.join(", ") : "no heroes yet")}</span>
              </label>
              {deleting === c.folder ? (
                <div class="saga-confirm" role="alertdialog" aria-label={`Delete ${c.saga}?`}>
                  <p>
                    Are you sure? This deletes <b>{c.saga}</b> with its heroes, chronicle, pictures and transcripts. (The folder is moved to
                    the Table's "deleted campaigns" folder, in case you ever want it back.)
                  </p>
                  <button
                    type="button"
                    class="btn btn-small btn-danger"
                    onClick={() => {
                      if (send({ type: "deleteCampaign", folder: c.folder })) setDeleting(null);
                    }}
                  >
                    Yes, delete it
                  </button>
                  <button type="button" class="btn btn-small" ref={keepButton} onClick={() => setDeleting(null)}>
                    Keep it
                  </button>
                </div>
              ) : (
                <div class="saga-buttons">
                  <button
                    type="button"
                    class="btn btn-small saga-export"
                    aria-label={`Export ${c.saga}`}
                    title="Save this saga as one file"
                    disabled={exporting !== null}
                    onClick={() => void exportSaga(c.folder)}
                  >
                    {exporting === c.folder ? "Exporting…" : "Export"}
                  </button>
                  <button type="button" class="btn btn-small saga-delete" aria-label={`Delete ${c.saga}`} onClick={() => setDeleting(c.folder)}>
                    Delete
                  </button>
                </div>
              )}
              {exportFailed === c.folder && deleting !== c.folder && (
                <p class="saga-export-failed" role="status">
                  The saga could not be exported.
                </p>
              )}
            </div>
          ))}
          <label class={`saga ${isNew ? "is-picked" : ""}`}>
            <input type="radio" name="saga" checked={isNew} onChange={() => (setChoice(NEW), setHeroes([]))} />
            <span class="saga-name">Begin a new saga</span>
            <span class="saga-meta">gets its own folder; nothing existing is touched</span>
          </label>
        </div>

        <div class="saga-import">
          <input
            ref={fileInput}
            type="file"
            accept=".lemuria"
            hidden
            onChange={(e) => {
              const input = e.target as HTMLInputElement;
              const file = input.files?.[0];
              input.value = "";
              if (file) void importSaga(file, "ask");
            }}
          />
          <button type="button" class="btn btn-small" disabled={importing} onClick={() => fileInput.current?.click()}>
            {importing ? "Importing…" : "Import a saga…"}
          </button>
          <p class="saga-import-help">Export saves a saga as one file, for example on a USB stick, to play it on another PC.</p>
          {importClash ? (
            <div class="saga-confirm" role="alertdialog" aria-label={`${importClash.saga} is already here`}>
              <p>
                A saga called <b>"{importClash.saga}"</b> is already on this PC.
                <br />
                <small>The one on this PC is moved to deleted campaigns first.</small>
              </p>
              <button type="button" class="btn btn-small btn-danger" disabled={importing} onClick={() => void importSaga(importClash.file, "replace")}>
                Replace it
              </button>
              <button type="button" class="btn btn-small" disabled={importing} onClick={() => void importSaga(importClash.file, "keepBoth")}>
                Keep both
              </button>
              <button type="button" class="btn btn-small" ref={cancelImportButton} onClick={() => setImportClash(null)}>
                Cancel
              </button>
            </div>
          ) : (
            importNote && (
              <p class={`saga-import-note ${importNote.error ? "is-error" : ""}`} role="status">
                {importNote.text}
              </p>
            )
          )}
        </div>

        {isNew && (
          <div class="new-saga">
            <label>
              Name of the saga
              <input
                type="text"
                value={sagaName}
                maxLength={80}
                placeholder="e.g. The Black Galleys of Zalut"
                onInput={(e) => setSagaName((e.target as HTMLInputElement).value)}
              />
            </label>
            {campaigns.length > 0 && (
              <label>
                Bring heroes along from
                <select
                  value={copyFrom}
                  onChange={(e) => {
                    const folder = (e.target as HTMLSelectElement).value;
                    setCopyFrom(folder);
                    setHeroes(campaigns.find((c) => c.folder === folder)?.heroes ?? []);
                  }}
                >
                  <option value="">nobody, new heroes</option>
                  {offer.bringFrom.map((c) => (
                    <option value={c.folder} key={c.folder}>
                      {c.saga}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </section>

      <section class="panel">
        <h2>
          At the table <span class="count">{total} of {MAX_LANES}</span>
        </h2>
        {available.length > 0 && (
          <div class="hero-picks">
            {available.map((name) => (
              <label class={`chip ${picked.includes(name) ? "is-on" : ""}`} key={name}>
                <input type="checkbox" checked={picked.includes(name)} onChange={() => toggleHero(name)} />
                {name}
              </label>
            ))}
          </div>
        )}
        {players.length > 0 && (
          <div class="hero-picks">
            {players.map((p) => (
              <span class="chip is-on is-new" key={p}>
                {p} <em>new hero</em>
                <button type="button" aria-label={`Remove ${p}`} onClick={() => setPlayers(players.filter((x) => x !== p))}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <form
          class="add-player"
          onSubmit={(e) => {
            e.preventDefault();
            addPlayer();
          }}
        >
          <input
            type="text"
            value={playerDraft}
            maxLength={30}
            placeholder="Player without a hero yet"
            onInput={(e) => setPlayerDraft((e.target as HTMLInputElement).value)}
          />
          <button type="submit" class="btn" disabled={!playerDraft.trim()}>
            Add player
          </button>
        </form>
      </section>

      {(state.setupError || problem) && <p class={`setup-problem ${state.setupError ? "is-error" : ""}`}>{state.setupError ?? problem}</p>}

      <div class="setup-actions">
        {offer.canResume && (
          <button type="button" class="btn" disabled={starting} onClick={() => start(true)}>
            Resume last evening
          </button>
        )}
        <button type="button" class="btn btn-primary" disabled={starting || problem !== null} onClick={() => start(false)}>
          {starting ? "Summoning the Game Master…" : isNew ? "Begin the saga" : "Start a new evening"}
        </button>
      </div>
    </main>
    </div>
  );
}
