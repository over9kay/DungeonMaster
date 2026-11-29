import type { TableRoll } from "../../shared/protocol.ts";
import { diceFaces, naturalText, secretRollText, signed } from "../dice.ts";

/**
 * One roll of the Table's dice: big (the newest roll of a lane, or a GM roll in the story) or as a small chip.
 * The Table never says success or failure here: the GM adds the difficulty. It only flags a natural 12 or 2.
 */
export function RollCard({ roll, size }: { roll: TableRoll; size: "big" | "chip" }) {
  // Never the numbers of a roll the GM made in secret, wherever it turns up.
  if (roll.secret) return size === "chip" ? <span class="roll-chip roll-secret">{secretRollText}</span> : <p class="roll-secret">{secretRollText}</p>;
  const natural = naturalText(roll.natural);
  const naturalClass = roll.natural === 12 ? "is-mighty" : roll.natural === 2 ? "is-calamity" : "";
  const faces = (
    <span class="roll-dice" aria-hidden="true">
      {diceFaces(roll).map((f, i) => (
        <span class={`roll-die ${f.kept ? "" : "is-dropped"}`} key={i}>
          {f.value}
        </span>
      ))}
      {roll.modifier !== 0 && <span class="roll-mod">{signed(roll.modifier)}</span>}
    </span>
  );
  if (size === "chip") {
    return (
      <span class={`roll-chip ${naturalClass}`} title={`${roll.label ? `${roll.label}: ` : ""}${roll.text}`}>
        {roll.label && <span class="roll-chip-label">{roll.label}</span>}
        <b class="roll-chip-total">{roll.total}</b>
        {faces}
        {natural && <span class="roll-chip-natural">{roll.natural}!</span>}
      </span>
    );
  }
  return (
    <div class={`roll-card ${naturalClass}`} role="group" aria-label={`${roll.who}${roll.label ? `, ${roll.label}` : ""}: ${roll.text}`}>
      {roll.label && <div class="roll-label">{roll.label}</div>}
      {natural && <div class={`roll-natural ${naturalClass}`}>{natural}</div>}
      <div class="roll-main">
        <span class="roll-total">{roll.total}</span>
        {faces}
      </div>
    </div>
  );
}
