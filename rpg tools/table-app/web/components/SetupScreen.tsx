import { useEffect, useRef, useState } from "preact/hooks";
import { DEFAULT_LOOK, isLook, LOOK_IDS, lookInfo } from "../../shared/looks.ts";
import type { CampaignInfo, ClientMsg } from "../../shared/protocol.ts";
import { setPageLook } from "../look.ts";
import { straysText, type UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { versionsLine } from "../versions.ts";
import { AccountsPanel } from "./AccountsPanel.tsx";
import { RulebooksPanel } from "./RulebooksPanel.tsx";
import { OptionsBar } from "./OptionsBar.tsx";
import { exportSagaFile, importSagaFile, saveFile, type ImportMode } from "../sagaTransfer.ts";
import { campaignReason, filterGames, gameOf, lookOf, MAX_LANES, playable, playedText, setupOffer, shownCampaigns, somethingToPutRight, wordsFor, type Game } from "../setupRules.ts";

/**
 * What the start page shows: the campaigns as cards; who sits down tonight (after "New evening" on a card); or the
 * three steps of a new campaign: its name, its rule system, who is playing.
 */
type View = { kind: "list" } | { kind: "seat"; folder: string } | { kind: "new"; step: 1 | 2 | 3 };
const STEPS: [1 | 2 | 3, string][] = [
  [1, "Name"],
  [2, "Rule system"],
  [3, "Who is playing"],
];

export function SetupScreen({ state, send, speech, online = true }: { state: UiState; send: (msg: ClientMsg) => boolean; speech: Speech; /** False while contact with the Table is lost. */ online?: boolean }) {
  const { campaigns, systems } = state;
  const games = playable(systems);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [rulebooksOpen, setRulebooksOpen] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [view, setView] = useState<View>({ kind: "list" });
  /** The game whose campaigns the cards show; null: all of them. */
  const [filter, setFilter] = useState<string | null>(null);
  const [heroes, setHeroes] = useState<string[]>([]);
  const [players, setPlayers] = useState<string[]>([]);
  const [playerDraft, setPlayerDraft] = useState("");
  const [sagaName, setSagaName] = useState("");
  /** The game chosen for a new campaign. With one game on this PC there is nothing to choose. */
  const [system, setSystem] = useState<string | null>(null);
  const [copyFrom, setCopyFrom] = useState("");
  /** The campaign being started ("" for a new one), from the click until the table opens or the Table refuses. */
  const [starting, setStarting] = useState<string | null>(null);
  /** The campaign whose menu (its look, Delete) is open. */
  const [menu, setMenu] = useState<string | null>(null);
  /** The campaign whose "are you sure?" question is showing. */
  const [deleting, setDeleting] = useState<string | null>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  // The safe answer has the focus, so a stray Enter keeps the campaign.
  useEffect(() => keepButton.current?.focus(), [deleting]);
  /** The campaign being exported right now, and the one whose export just failed. */
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportFailed, setExportFailed] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState<{ text: string; error: boolean } | null>(null);
  /** An imported file whose campaign is already on this PC: replace it, keep both, or cancel. */
  const [importClash, setImportClash] = useState<{ saga: string; file: File } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cancelImportButton = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelImportButton.current?.focus(), [importClash]);
  const nameInput = useRef<HTMLInputElement>(null);

  const seated = view.kind === "seat" ? campaigns.find((c) => c.folder === view.folder) : undefined;
  // When the campaign being seated is gone (deleted or moved meanwhile), back to the cards.
  useEffect(() => {
    if (view.kind === "seat" && !seated) setView({ kind: "list" });
    if (menu && !campaigns.some((c) => c.folder === menu)) setMenu(null);
    if (deleting && !campaigns.some((c) => c.folder === deleting)) setDeleting(null);
    if (filter && !filterGames(campaigns, systems).some((g) => g.id === filter)) setFilter(null);
    if (copyFrom && !campaigns.some((c) => c.folder === copyFrom)) setCopyFrom("");
  }, [campaigns, systems]);
  // With one game there is nothing to choose; a chosen game that is gone or broken is no choice any more.
  useEffect(() => {
    if (system && !games.some((g) => g.id === system)) setSystem(null);
    else if (!system && games.length === 1) setSystem(games[0].id);
  }, [systems]);
  // Characters come along only from a campaign of the chosen game: a choice that no longer fits is dropped.
  useEffect(() => {
    if (view.kind !== "new" || !copyFrom) return;
    const from = campaigns.find((c) => c.folder === copyFrom);
    if (!from || from.system !== system) (setCopyFrom(""), setHeroes([]));
  }, [system, campaigns, copyFrom]);
  // A delete question does not wait behind another page or a filter that hides its card.
  useEffect(() => {
    if (deleting) setDeleting(null);
  }, [view.kind, filter]);

  // A refusal from the server re-enables the buttons.
  useEffect(() => setStarting(null), [state.setupErrorId]);

  const isNew = view.kind === "new";
  const newGame: Game | undefined = games.find((g) => g.id === system);
  const game = isNew ? newGame : gameOf(seated, systems);
  const words = wordsFor(game);
  // Whose characters may sit down: the campaign's own, or for a new one those of the campaign they are brought from.
  const source = isNew ? campaigns.find((c) => c.folder === copyFrom) : seated;
  const available = source?.heroes ?? [];
  const picked = heroes.filter((h) => available.includes(h));
  const total = picked.length + players.length;
  const offer = setupOffer({ campaigns, systems, choice: isNew ? null : (seated?.folder ?? null), seats: total, newName: sagaName, system });
  // On the cards nothing is being seated: there the offer's complaint about seats means nothing.
  const problem = view.kind === "list" ? null : offer.problem;

  // The page wears the look of what is in hand: the campaign being seated, the game chosen for a new one; else the plain one.
  const pageLook = view.kind === "seat" ? lookOf(seated, systems) : view.kind === "new" && view.step > 1 && newGame ? newGame.look : DEFAULT_LOOK;
  useEffect(() => setPageLook(pageLook), [pageLook]);

  // What was wrong may have been put right in the meantime (a pack's file, a campaign.json): the page asks again
  // whenever the window is come back to, and on the "Look again" button.
  const lookAgain = somethingToPutRight(campaigns, systems);
  useEffect(() => {
    if (!lookAgain) return;
    const again = () => send({ type: "hello" });
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [lookAgain]);

  const toList = () => {
    setView({ kind: "list" });
    setPlayers([]);
    setPlayerDraft("");
  };
  const seat = (c: CampaignInfo) => {
    setHeroes(c.heroes);
    setPlayers([]);
    setPlayerDraft("");
    setMenu(null);
    setView({ kind: "seat", folder: c.folder });
  };
  const beginNew = () => {
    setHeroes([]);
    setPlayers([]);
    setPlayerDraft("");
    setCopyFrom("");
    setMenu(null);
    setView({ kind: "new", step: 1 });
  };
  useEffect(() => {
    if (view.kind === "new" && view.step === 1) nameInput.current?.focus();
  }, [view.kind === "new" && view.step]);
  const chooseSystem = (id: string) => {
    setSystem(id);
    // Characters come along only within one game.
    if (copyFrom && campaigns.find((c) => c.folder === copyFrom)?.system !== id) {
      setCopyFrom("");
      setHeroes([]);
    }
  };
  const toggleHero = (name: string) => setHeroes((h) => (h.includes(name) ? h.filter((x) => x !== name) : [...h, name]));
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
      // The new card is among those shown.
      setFilter(null);
    } else if (r.status === "exists") {
      setImportClash({ saga: r.saga, file });
    } else {
      setImportNote({ text: r.reason, error: true });
    }
  };

  const resume = (c: CampaignInfo) => {
    if (starting !== null) return;
    if (send({ type: "startEvening", folder: c.folder, newSaga: null, copyHeroesFrom: null, heroes: [], newPlayers: [], resume: true })) setStarting(c.folder);
  };
  const start = () => {
    if (starting !== null || problem !== null) return;
    const ok = send({
      type: "startEvening",
      folder: isNew ? null : seated!.folder,
      newSaga: isNew ? sagaName.trim() : null,
      ...(isNew && system ? { system } : {}),
      copyHeroesFrom: isNew && copyFrom ? copyFrom : null,
      heroes: picked,
      newPlayers: players,
      resume: false,
    });
    if (ok) setStarting(isNew ? "" : seated!.folder);
  };

  const signedOut = state.signIn?.state === "missing" || state.signIn?.state === "bad" || state.signIn?.state === "failed";
  const shown = shownCampaigns(campaigns, filter);
  const filters = filterGames(campaigns, systems);

  /** Who sits down: the characters as chips, players without one yet, and the field that adds a player. */
  const seats = (
    <>
      <h3 class="seat-count">
        At the table{" "}
        <span class="count">
          {total} of {MAX_LANES}
        </span>
      </h3>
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
              {p} <em>new {words.character}</em>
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
        <input type="text" value={playerDraft} maxLength={30} placeholder={`Player without a ${words.character} yet`} aria-label={`A player without a ${words.character} yet`} onInput={(e) => setPlayerDraft((e.target as HTMLInputElement).value)} />
        <button type="submit" class="btn" disabled={!playerDraft.trim()}>
          Add player
        </button>
      </form>
    </>
  );

  const card = (c: CampaignInfo) => {
    const itsGame = gameOf(c, systems);
    const reason = campaignReason(c, systems);
    const itsWords = wordsFor(itsGame);
    return (
      <article class={`camp-card ${c.problem ? "is-unplayable" : ""} ${deleting === c.folder ? "is-deleting" : ""}`} data-look={lookOf(c, systems)} key={c.folder} aria-label={c.saga}>
        <header class="camp-top">
          <span class="game-badge" title={itsGame?.name ?? c.systemName ?? ""}>
            {itsGame?.badge ?? c.systemName ?? c.system ?? "Unknown game"}
          </span>
          <span class="camp-played">{playedText(c.played, new Date())}</span>
          <button
            type="button"
            class={`camp-more ${menu === c.folder ? "is-on" : ""}`}
            aria-label={`More for ${c.saga}`}
            aria-expanded={menu === c.folder}
            title="Its look, and Delete"
            onClick={() => (setMenu(menu === c.folder ? null : c.folder), setDeleting(null))}
          >
            ⋯
          </button>
        </header>
        <h3 class="camp-name">{c.saga}</h3>
        <p class="camp-heroes">{reason ?? (c.heroes.length ? c.heroes.join(", ") : `no ${itsWords.characters} yet`)}</p>
        {deleting === c.folder ? (
          <div class="saga-confirm" role="alertdialog" aria-label={`Delete ${c.saga}?`}>
            <p>
              Are you sure? This deletes <b>{c.saga}</b> with its {itsWords.characters}, chronicle, pictures and transcripts. (The folder is moved to the Table's "deleted campaigns" folder, in case you ever want it back.)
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
        ) : menu === c.folder ? (
          <div class="camp-menu">
            {!c.problem && (
              <label class="picture-source" title={`The look of this ${itsWords.campaign}: on its card and at the table. "As the game has it" follows the game's own look.`}>
                Look
                <select
                  value={c.look ?? ""}
                  aria-label={`The look of ${c.saga}`}
                  onChange={(e) => {
                    const value = (e.target as HTMLSelectElement).value;
                    send({ type: "setCampaignLook", folder: c.folder, look: isLook(value) ? value : null });
                  }}
                >
                  <option value="">As the game has it ({lookInfo(itsGame?.look ?? DEFAULT_LOOK).name})</option>
                  {LOOK_IDS.map((id) => (
                    <option value={id} key={id} title={lookInfo(id).words}>
                      {lookInfo(id).name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button type="button" class="btn btn-small saga-delete" aria-label={`Delete ${c.saga}`} onClick={() => (setDeleting(c.folder), setMenu(null))}>
              Delete…
            </button>
          </div>
        ) : (
          <div class="camp-actions">
            {!c.problem && c.hasSavedEvening && (
              <button type="button" class="btn btn-small btn-primary" disabled={starting !== null} title="Carry on exactly where you stopped" onClick={() => resume(c)}>
                {starting === c.folder ? "Summoning the Game Master…" : "Resume"}
              </button>
            )}
            {!c.problem && (
              <button type="button" class={`btn btn-small ${c.hasSavedEvening ? "" : "btn-primary"}`} disabled={starting !== null} title="Choose who plays tonight; the evening begins with a short recap" onClick={() => seat(c)}>
                New evening
              </button>
            )}
            <button type="button" class="btn btn-small saga-export" aria-label={`Export ${c.saga}`} title={`Save this ${itsWords.campaign} as one file`} disabled={exporting !== null} onClick={() => void exportSaga(c.folder)}>
              {exporting === c.folder ? "Exporting…" : "Export"}
            </button>
          </div>
        )}
        {exportFailed === c.folder && deleting !== c.folder && (
          <p class="saga-export-failed" role="status">
            The {itsWords.campaign} could not be exported.
          </p>
        )}
      </article>
    );
  };

  return (
    <div class="setup-screen">
      <header class="topbar">
        <div class="brand">
          <span class="brand-name">The Table</span>
        </div>
        <span class="setup-note" role="status">
          {state.setupNote ?? ""}
        </span>
        <OptionsBar state={state} send={send} speech={speech}>
          <button type="button" class={`btn btn-small btn-toggle ${accountsOpen ? "is-on" : ""}`} title="The sign-ins and keys the Table uses: Claude, Google, ChatGPT, Cloudflare and Azure" onClick={() => setAccountsOpen(true)}>
            Accounts &amp; keys
          </button>
          <button type="button" class={`btn btn-small btn-toggle ${rulebooksOpen ? "is-on" : ""}`} title="Your rulebook PDFs: which one the Game Master may look things up in" onClick={() => setRulebooksOpen(true)}>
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
      <main class={`setup start is-${view.kind}`}>
        <header class="setup-head">
          <h1>The Table</h1>
          <p>One Game Master, your rule systems</p>
        </header>

        {signedOut && (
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

        {systems
          .filter((s) => s.problem)
          .map((s) => (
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

        {view.kind === "list" && (
          <>
            <section class="start-campaigns" aria-labelledby="start-campaigns">
              <div class="start-title">
                <div>
                  <h2 id="start-campaigns">Your campaigns</h2>
                  <p>Each campaign remembers its rule system, its characters and where you stopped.</p>
                </div>
                {filters.length > 0 && (
                  <div class="start-filter" role="group" aria-label="Show the campaigns of one rule system">
                    <button type="button" class={`chip ${filter === null ? "is-on" : ""}`} aria-pressed={filter === null} onClick={() => setFilter(null)}>
                      All
                    </button>
                    {filters.map((g) => (
                      <button type="button" class={`chip ${filter === g.id ? "is-on" : ""}`} aria-pressed={filter === g.id} key={g.id} onClick={() => setFilter(g.id)}>
                        {g.badge}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {state.setupError && <p class="setup-problem is-error">{state.setupError}</p>}
              <div class="camp-grid">
                {shown.map(card)}
                <button type="button" class="camp-card camp-new" onClick={beginNew}>
                  <span class="camp-name">+ New campaign</span>
                  <span class="camp-heroes">Name it, choose the rule system, seat the players.</span>
                </button>
                <div class="camp-card camp-import">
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
                  <h3 class="camp-name">Import a campaign</h3>
                  <p class="camp-heroes">Bring a campaign file from another PC. It stays the game it was. (Export on a card saves that campaign as one file, for example on a USB stick.)</p>
                  {importClash ? (
                    <div class="saga-confirm" role="alertdialog" aria-label={`${importClash.saga} is already here`}>
                      <p>
                        A campaign called <b>"{importClash.saga}"</b> is already on this PC.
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
                    <div class="camp-actions">
                      <button type="button" class="btn btn-small" disabled={importing} onClick={() => fileInput.current?.click()}>
                        {importing ? "Importing…" : "Choose a file…"}
                      </button>
                    </div>
                  )}
                  {!importClash && importNote && (
                    <p class={`saga-import-note ${importNote.error ? "is-error" : ""}`} role="status">
                      {importNote.text}
                    </p>
                  )}
                </div>
              </div>
            </section>
            <footer class="this-pc">
              <b>This PC</b>{" "}
              {[
                state.signIn?.state === "ok" ? "Signed in to Claude" : signedOut ? "Not signed in to Claude" : null,
                state.speech.status === "ready" ? "speech ready" : state.speech.status === "loading" ? "speech warming up" : state.speech.status === "failed" ? "speech not working" : "no speech",
                `${games.length} rule ${games.length === 1 ? "system" : "systems"} installed`,
              ]
                .filter(Boolean)
                .join(" · ")}
              {versionsLine(state.version, systems) && <span class="versions"> · {versionsLine(state.version, systems)}</span>}
            </footer>
          </>
        )}

        {view.kind === "seat" && seated && (
          <section class="panel seat" aria-labelledby="seat-title">
            <h2 id="seat-title">
              <span>
                Who is playing tonight? <b class="seat-saga">{seated.saga}</b>
              </span>
              {game && <span class="game-badge">{game.badge}</span>}
            </h2>
            {seats}
            {(state.setupError || problem) && <p class={`setup-problem ${state.setupError ? "is-error" : ""}`}>{state.setupError ?? problem}</p>}
            <div class="setup-actions">
              <button type="button" class="btn" disabled={starting !== null} onClick={toList}>
                Back to campaigns
              </button>
              <button type="button" class="btn btn-primary" disabled={starting !== null || problem !== null} onClick={start}>
                {starting !== null ? "Summoning the Game Master…" : "Start the evening"}
              </button>
            </div>
          </section>
        )}

        {view.kind === "new" && (
          <section class="panel seat" aria-label="New campaign">
            <ol class="steps">
              {STEPS.map(([n, name]) => (
                <li key={n}>
                  <button type="button" class={`step ${view.step === n ? "is-on" : ""}`} aria-current={view.step === n ? "step" : undefined} disabled={starting !== null || (n > 1 && !sagaName.trim()) || (n > 2 && !newGame)} onClick={() => setView({ kind: "new", step: n })}>
                    <b>{n}</b> {name}
                  </button>
                </li>
              ))}
            </ol>

            {view.step === 1 && (
              <form
                class="new-saga"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (sagaName.trim()) setView({ kind: "new", step: 2 });
                }}
              >
                <label>
                  Name of the campaign
                  <input ref={nameInput} type="text" value={sagaName} maxLength={80} placeholder="e.g. The Long Road North" onInput={(e) => setSagaName((e.target as HTMLInputElement).value)} />
                </label>
                <p class="step-note">It gets its own folder; nothing existing is touched.</p>
                <div class="setup-actions">
                  <button type="button" class="btn" onClick={toList}>
                    Back to campaigns
                  </button>
                  <button type="submit" class="btn btn-primary" disabled={!sagaName.trim()}>
                    Next: rule system
                  </button>
                </div>
              </form>
            )}

            {view.step === 2 && (
              <>
                <h3 class="seat-count">Which game is this campaign?</h3>
                <div class="game-grid" role="radiogroup" aria-label="The rule system">
                  {games.map((g) => (
                    <button type="button" role="radio" aria-checked={system === g.id} class={`game-card ${system === g.id ? "is-picked" : ""}`} data-look={g.look} key={g.id} onClick={() => chooseSystem(g.id)}>
                      <span class="game-name">{g.name}</span>
                      {g.about && <span class="game-about">{g.about}</span>}
                      {g.dice && (
                        <span class="game-line">
                          <b>Dice</b> {g.dice}
                        </span>
                      )}
                      {g.box.length > 0 && (
                        <span class="game-line">
                          <b>On every player box</b>{" "}
                          {g.box.map((short) => (
                            <span class="game-stat" key={short}>
                              {short}
                            </span>
                          ))}
                        </span>
                      )}
                      <span class="game-line">
                        <b>Look</b> {lookInfo(g.look).name}
                      </span>
                    </button>
                  ))}
                </div>
                {games.length === 0 && <p class="setup-problem">No rule system on this PC can be used at present.</p>}
                <p class="step-note">The rule system is fixed once the campaign exists. Its look can be changed later, on its card or under Settings at the table.</p>
                <div class="setup-actions">
                  <button type="button" class="btn" onClick={() => setView({ kind: "new", step: 1 })}>
                    Back
                  </button>
                  <button type="button" class="btn btn-primary" disabled={!newGame} onClick={() => setView({ kind: "new", step: 3 })}>
                    Next: who is playing
                  </button>
                </div>
              </>
            )}

            {view.step === 3 && (
              <>
                {offer.bringFrom.length > 0 && (
                  <div class="new-saga">
                    <label>
                      Bring {words.characters} along from
                      <select
                        value={copyFrom}
                        onChange={(e) => {
                          const folder = (e.target as HTMLSelectElement).value;
                          setCopyFrom(folder);
                          setHeroes(campaigns.find((c) => c.folder === folder)?.heroes ?? []);
                        }}
                      >
                        <option value="">nobody, new {words.characters}</option>
                        {offer.bringFrom.map((c) => (
                          <option value={c.folder} key={c.folder}>
                            {c.saga}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
                {seats}
                {(state.setupError || problem) && <p class={`setup-problem ${state.setupError ? "is-error" : ""}`}>{state.setupError ?? problem}</p>}
                <div class="setup-actions">
                  <button type="button" class="btn" disabled={starting !== null} onClick={() => setView({ kind: "new", step: 2 })}>
                    Back
                  </button>
                  <button type="button" class="btn btn-primary" disabled={starting !== null || problem !== null} onClick={start}>
                    {starting !== null ? "Summoning the Game Master…" : `Begin the ${words.campaign}`}
                  </button>
                </div>
              </>
            )}
            <p class="seat-summary">
              {sagaName.trim() && <b>{sagaName.trim()}</b>}
              {view.step > 1 && newGame && <span class="game-badge">{newGame.badge}</span>}
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
