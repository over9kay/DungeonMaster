import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg } from "../../shared/protocol.ts";
import type { UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { AccountsPanel } from "./AccountsPanel.tsx";
import { OptionsBar } from "./OptionsBar.tsx";

const MAX_LANES = 6;
const NEW = "\u0000new";

export function SetupScreen({ state, send, speech }: { state: UiState; send: (msg: ClientMsg) => boolean; speech: Speech }) {
  const { campaigns } = state;
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [choice, setChoice] = useState<string>(campaigns[0]?.folder ?? NEW);
  const [heroes, setHeroes] = useState<string[]>(campaigns[0]?.heroes ?? []);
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
  // When the chosen campaign is gone (it was just deleted), choose again from what is left.
  useEffect(() => {
    if (choice === NEW || campaigns.some((c) => c.folder === choice)) return;
    setChoice(campaigns[0]?.folder ?? NEW);
    setHeroes(campaigns[0]?.heroes ?? []);
  }, [campaigns]);

  // A refusal from the server re-enables the button.
  useEffect(() => setStarting(false), [state.setupErrorId]);

  const isNew = choice === NEW;
  const current = campaigns.find((c) => c.folder === (isNew ? copyFrom : choice));
  const available = current?.heroes ?? [];
  const picked = heroes.filter((h) => available.includes(h));
  const total = picked.length + players.length;
  const tooMany = total > MAX_LANES;
  const problem = tooMany
    ? `The table seats at most ${MAX_LANES} players.`
    : total === 0
      ? "Pick at least one hero or add a player."
      : isNew && !sagaName.trim()
        ? "Give the new saga a name."
        : null;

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
      {accountsOpen && <AccountsPanel accounts={state.accounts} addons={state.addons} signIn={state.signIn} logNote={state.logNote} send={send} onClose={() => setAccountsOpen(false)} />}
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

      <section class="panel">
        <h2>Saga</h2>
        <div class="saga-list">
          {campaigns.map((c) => (
            <div class={`saga-row ${deleting === c.folder ? "is-deleting" : ""}`} key={c.folder}>
              <label class={`saga ${choice === c.folder ? "is-picked" : ""}`}>
                <input type="radio" name="saga" checked={choice === c.folder} onChange={() => pick(c.folder)} />
                <span class="saga-name">{c.saga}</span>
                <span class="saga-meta">{c.heroes.length ? c.heroes.join(", ") : "no heroes yet"}</span>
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
                <button type="button" class="btn btn-small saga-delete" aria-label={`Delete ${c.saga}`} onClick={() => setDeleting(c.folder)}>
                  Delete
                </button>
              )}
            </div>
          ))}
          <label class={`saga ${isNew ? "is-picked" : ""}`}>
            <input type="radio" name="saga" checked={isNew} onChange={() => (setChoice(NEW), setHeroes([]))} />
            <span class="saga-name">Begin a new saga</span>
            <span class="saga-meta">gets its own folder; nothing existing is touched</span>
          </label>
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
                  {campaigns.map((c) => (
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
        {!isNew && campaigns.find((c) => c.folder === choice)?.hasSavedEvening && (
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
