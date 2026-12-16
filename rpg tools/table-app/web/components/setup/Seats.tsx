import type { UiState } from "../../store.ts";
import { MAX_LANES } from "../../setupRules.ts";
import type { GameWords } from "../../words.ts";

/**
 * Who sits down: the characters as chips, players without one yet, and the field that adds a player. Below them
 * what keeps the evening from starting, if anything does: the Table's refusal, else what the page itself sees.
 */
export function Seats({
  total,
  available,
  picked,
  toggleHero,
  players,
  setPlayers,
  playerDraft,
  setPlayerDraft,
  addPlayer,
  words,
  error,
  problem,
}: {
  /** Characters and new players together. */
  total: number;
  /** The characters who may sit down, and those picked. */
  available: string[];
  picked: string[];
  toggleHero: (name: string) => void;
  /** Players without a character yet. */
  players: string[];
  setPlayers: (players: string[]) => void;
  playerDraft: string;
  setPlayerDraft: (draft: string) => void;
  addPlayer: () => void;
  words: GameWords;
  error: UiState["setupError"];
  problem: string | null;
}) {
  return (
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
      {(error || problem) && <p class={`setup-problem ${error ? "is-error" : ""}`}>{error ?? problem}</p>}
    </>
  );
}
