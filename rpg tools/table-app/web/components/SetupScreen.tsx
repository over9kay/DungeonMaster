import { useEffect, useRef, useState } from "preact/hooks";
import { DEFAULT_LOOK } from "../../shared/looks.ts";
import type { CampaignInfo, ClientMsg } from "../../shared/protocol.ts";
import { setPageLook } from "../look.ts";
import { straysText, type UiState } from "../store.ts";
import type { Speech } from "../useSpeech.ts";
import { versionsLine } from "../versions.ts";
import { filterGames, gameOf, lookOf, playable, setupOffer, shownCampaigns, somethingToPutRight, wordsFor, type Game } from "../setupRules.ts";
import { CampaignCard, useSagaExport } from "./setup/CampaignCard.tsx";
import { ImportCard, useSagaImport } from "./setup/ImportCard.tsx";
import { NewCampaign, type NewStep } from "./setup/NewCampaign.tsx";
import { Seats } from "./setup/Seats.tsx";
import { SetupBar } from "./setup/SetupBar.tsx";

/**
 * What the start page shows: the campaigns as cards; who sits down tonight (after "New evening" on a card); or the
 * three steps of a new campaign: its name, its rule system, who is playing. Its parts are in setup\.
 */
type View = { kind: "list" } | { kind: "seat"; folder: string } | { kind: "new"; step: NewStep };

export function SetupScreen({ state, send, speech, online = true }: { state: UiState; send: (msg: ClientMsg) => boolean; speech: Speech; /** False while contact with the Table is lost. */ online?: boolean }) {
  const { campaigns, systems } = state;
  const games = playable(systems);
  const [accountsOpen, setAccountsOpen] = useState(false);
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
  const exports = useSagaExport();
  const imports = useSagaImport(() => setFilter(null));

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

  /** Who sits down, on a campaign's "New evening" and in a new campaign's last step. */
  const seats = (
    <Seats
      total={total}
      available={available}
      picked={picked}
      toggleHero={toggleHero}
      players={players}
      setPlayers={setPlayers}
      playerDraft={playerDraft}
      setPlayerDraft={setPlayerDraft}
      addPlayer={addPlayer}
      words={words}
      error={state.setupError}
      problem={problem}
    />
  );

  return (
    <div class="setup-screen">
      <SetupBar state={state} send={send} speech={speech} online={online} accountsOpen={accountsOpen} setAccountsOpen={setAccountsOpen} />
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
                {shown.map((c) => (
                  <CampaignCard key={c.folder} c={c} systems={systems} send={send} menu={menu} setMenu={setMenu} deleting={deleting} setDeleting={setDeleting} keepButton={keepButton} starting={starting} resume={resume} seat={seat} exports={exports} />
                ))}
                <button type="button" class="camp-card camp-new" onClick={beginNew}>
                  <span class="camp-name">+ New campaign</span>
                  <span class="camp-heroes">Name it, choose the rule system, seat the players.</span>
                </button>
                <ImportCard imports={imports} />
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
          <NewCampaign
            step={view.step}
            goTo={(step) => setView({ kind: "new", step })}
            toList={toList}
            starting={starting}
            sagaName={sagaName}
            setSagaName={setSagaName}
            games={games}
            system={system}
            newGame={newGame}
            chooseSystem={chooseSystem}
            bringFrom={offer.bringFrom}
            copyFrom={copyFrom}
            bring={(folder) => {
              setCopyFrom(folder);
              setHeroes(campaigns.find((c) => c.folder === folder)?.heroes ?? []);
            }}
            words={words}
            seats={seats}
            problem={problem}
            start={start}
          />
        )}
      </main>
    </div>
  );
}
