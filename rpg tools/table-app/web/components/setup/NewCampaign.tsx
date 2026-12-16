import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { lookInfo } from "../../../shared/looks.ts";
import type { CampaignInfo } from "../../../shared/protocol.ts";
import type { Game } from "../../setupRules.ts";
import type { GameWords } from "../../words.ts";

export type NewStep = 1 | 2 | 3;
const STEPS: [NewStep, string][] = [
  [1, "Name"],
  [2, "Rule system"],
  [3, "Who is playing"],
];

/**
 * A new campaign in three steps: its name, its rule system, who is playing. What is chosen is the start page's, so
 * that a step back loses nothing.
 */
export function NewCampaign({
  step,
  goTo,
  toList,
  starting,
  sagaName,
  setSagaName,
  games,
  newGame,
  system,
  chooseSystem,
  bringFrom,
  copyFrom,
  bring,
  words,
  seats,
  problem,
  start,
}: {
  step: NewStep;
  goTo: (step: NewStep) => void;
  toList: () => void;
  /** The campaign being started ("" for this new one): meanwhile nothing else is. */
  starting: string | null;
  sagaName: string;
  setSagaName: (name: string) => void;
  /** The games this PC can play, the one chosen (its id) and the chosen one when it can be played. */
  games: Game[];
  system: string | null;
  newGame: Game | undefined;
  chooseSystem: (id: string) => void;
  /** The campaigns whose characters may come along, the one they come from ("" for none), and choosing it. */
  bringFrom: CampaignInfo[];
  copyFrom: string;
  bring: (folder: string) => void;
  words: GameWords;
  /** Who sits down (Seats). */
  seats: ComponentChildren;
  /** What keeps the campaign from being begun, if anything. */
  problem: string | null;
  start: () => void;
}) {
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (step === 1) nameInput.current?.focus();
  }, [step]);
  return (
    <section class="panel seat" aria-label="New campaign">
      <ol class="steps">
        {STEPS.map(([n, name]) => (
          <li key={n}>
            <button type="button" class={`step ${step === n ? "is-on" : ""}`} aria-current={step === n ? "step" : undefined} disabled={starting !== null || (n > 1 && !sagaName.trim()) || (n > 2 && !newGame)} onClick={() => goTo(n)}>
              <b>{n}</b> {name}
            </button>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <form
          class="new-saga"
          onSubmit={(e) => {
            e.preventDefault();
            if (sagaName.trim()) goTo(2);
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

      {step === 2 && (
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
            <button type="button" class="btn" onClick={() => goTo(1)}>
              Back
            </button>
            <button type="button" class="btn btn-primary" disabled={!newGame} onClick={() => goTo(3)}>
              Next: who is playing
            </button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          {bringFrom.length > 0 && (
            <div class="new-saga">
              <label>
                Bring {words.characters} along from
                <select value={copyFrom} onChange={(e) => bring((e.target as HTMLSelectElement).value)}>
                  <option value="">nobody, new {words.characters}</option>
                  {bringFrom.map((c) => (
                    <option value={c.folder} key={c.folder}>
                      {c.saga}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {seats}
          <div class="setup-actions">
            <button type="button" class="btn" disabled={starting !== null} onClick={() => goTo(2)}>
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
        {step > 1 && newGame && <span class="game-badge">{newGame.badge}</span>}
      </p>
    </section>
  );
}
