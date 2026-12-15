import type { PlanAllowance } from "../../shared/protocol.ts";

/** Where a window of a plan's allowance ends, in plain words: "this week", "today", "in the current 5-hour window". */
function windowWords(window: string): string {
  if (window === "week") return "this week";
  if (window === "day") return "today";
  if (window === "month") return "this month";
  const hours = /^(\d+)h$/.exec(window);
  if (hours) return `in the current ${hours[1]}-hour window`;
  return `(${window})`;
}

/** One window of a plan's allowance in plain words: "98% left this week (full again Mon 21 Dec, 12:09)". */
export function allowanceText(a: PlanAllowance): string {
  const when = a.resets ? new Date(a.resets) : null;
  const again =
    when && Number.isFinite(when.getTime()) ? ` (full again ${when.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })})` : "";
  const left = a.left <= 0 ? `Used up ${windowWords(a.window)}` : `${a.left}% left ${windowWords(a.window)}`;
  return `${a.group ? `${a.group}: ` : ""}${left}${again}`;
}

/** What is left of a plan's included use, one line and one bar for each of its windows. */
export function AllowanceList({ allowance, plan }: { allowance: PlanAllowance[]; plan: string }) {
  return (
    <ul class="account-allowance" aria-label={`What is left of your ${plan}`}>
      {allowance.map((a) => (
        <li key={`${a.group ?? ""}/${a.window}`}>
          <span class={`allowance-bar${a.left <= 10 ? " is-low" : ""}`} aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(100, a.left))}%` }} />
          </span>
          <span>{allowanceText(a)}</span>
        </li>
      ))}
    </ul>
  );
}
