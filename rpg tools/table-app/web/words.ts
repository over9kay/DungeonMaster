// What the running game calls things, for the words on the page. Before an evening, and with a Table from before
// the packs' words reached the page, the plain words stand in.
import type { UiState } from "./store.ts";

export interface GameWords {
  /** "hero", "heroes", "Heroes", "saga". */
  character: string;
  characters: string;
  Characters: string;
  campaign: string;
}

export const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export function wordsOf(game: Pick<GameWords, "character" | "characters" | "campaign"> | null | undefined): GameWords {
  const g = game ?? { character: "character", characters: "characters", campaign: "campaign" };
  return { character: g.character, characters: g.characters, Characters: capital(g.characters), campaign: g.campaign };
}

export const gameWords = (state: Pick<UiState, "game">): GameWords => wordsOf(state.game);
