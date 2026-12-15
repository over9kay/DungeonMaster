// What the game calls the players' characters, for the sentences the Game Master reads.


/**
 * What the game calls a player's character, one and several ("hero", "heroes"; Shadowrun: "runner"), for what the
 * Game Master reads. Lemuria's words when left out.
 */
export interface PartyWords {
  character: string;
  characters: string;
}
export const HERO_WORDS: PartyWords = { character: "hero", characters: "heroes" };
/** "a hero", "an investigator" */
export const aWord = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
export const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
