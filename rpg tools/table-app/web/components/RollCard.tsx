import type { DiceDef } from "../../shared/dice.ts";
import type { TableRoll } from "../../shared/protocol.ts";
import { diceFaces, faceText, firstTotal, poolUnit, rollNews, rollSteps, secretRollText, signed, totalText } from "../dice.ts";

/** A chip shows a roll's dice only up to this many: a large pool keeps its count and its hits. */
const CHIP_DICE = 12;

/**
 * One roll of the Table's dice: big (the newest roll of a lane, or a GM roll in the story) or as a small chip.
 * The Table never says success or failure here: the GM adds the difficulty. It only flags what the game's pack
 * names as special (a natural 12 or 2, a glitch). `dice`: the game's pack, for those words.
 */
export function RollCard({ roll, size, dice }: { roll: TableRoll; size: "big" | "chip"; dice?: DiceDef }) {
  // Never the numbers of a roll the GM made in secret, wherever it turns up.
  if (roll.secret) return size === "chip" ? <span class="roll-chip roll-secret">{secretRollText}</span> : <p class="roll-secret">{secretRollText}</p>;
  const news = rollNews(roll, dice);
  const newsClass = news?.tone === "good" ? "is-mighty" : news?.tone === "bad" ? "is-calamity" : "";
  const kind = roll.engine ? ` is-${roll.engine}` : "";
  const faces = (
    <span class={`roll-dice${kind}`} aria-hidden="true">
      {diceFaces(roll).map((f, i) => (
        <span class={`roll-die ${f.kept ? "" : "is-dropped"}`} key={i}>
          {faceText(roll, f.value)}
        </span>
      ))}
      {roll.modifier !== 0 && <span class="roll-mod">{signed(roll.modifier)}</span>}
    </span>
  );
  /** What a pool's number counts, and a fate total's word. */
  const unit = roll.engine === "pool" ? poolUnit(roll) : roll.ladder;
  /** What was done to the roll after it was made: "Invoke, Reroll", and what it showed first. */
  const steps = rollSteps(roll);
  const was = steps.length ? `${steps.map((s) => s.name).join(", ")} (was ${firstTotal(roll)})` : null;
  if (size === "chip") {
    return (
      <span class={`roll-chip ${newsClass}${was ? " has-after" : ""}`} title={`${roll.label ? `${roll.label}: ` : ""}${roll.text}`}>
        {roll.label && <span class="roll-chip-label">{roll.label}</span>}
        <b class="roll-chip-total">{totalText(roll)}</b>
        {unit && <span class="roll-chip-unit">{unit}</span>}
        {roll.dice.length <= CHIP_DICE && faces}
        {was && <span class="roll-chip-after">{was}</span>}
        {news && <span class="roll-chip-natural">{news.short}</span>}
      </span>
    );
  }
  return (
    <div class={`roll-card ${newsClass}`} role="group" aria-label={`${roll.who}${roll.label ? `, ${roll.label}` : ""}: ${roll.text}`}>
      {roll.label && <div class="roll-label">{roll.label}</div>}
      {news && <div class={`roll-natural ${newsClass}`}>{news.text}</div>}
      <div class="roll-main">
        <span class="roll-total">{totalText(roll)}</span>
        {unit && <span class="roll-unit">{unit}</span>}
        {faces}
      </div>
      {was && <div class="roll-after">{was}</div>}
    </div>
  );
}
