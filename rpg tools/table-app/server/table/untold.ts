// Changes the players made on screen with the buttons that the GM has not been told about yet.
// They are told in one line at the start of the next prompt, then forgotten.

/**
 * One change. For kind "change", `label` names the number ("Bear Lifeblood") and from/to are
 * its values. For kind "condition", `label` is the fighter's name, the key is
 * `cond:<name>:<condition in lower case>`, and from/to are "on" or "off".
 */
export interface Untold {
  key: string;
  label: string;
  from: string;
  to: string;
  kind: "change" | "condition";
}

const MAX_UNTOLD = 50;

/** Adds changes: per key the first `from` and the last `to` are kept; a change undone again drops out. At most 50, the newest. */
export function mergeUntold(list: Untold[], add: Untold[]): Untold[] {
  const out = list.map((u) => ({ ...u }));
  for (const change of add) {
    const at = out.findIndex((u) => u.key === change.key);
    if (at === -1) out.push({ ...change });
    else out[at] = { ...out[at], to: change.to, label: change.label };
  }
  return out.filter((u) => u.from !== u.to).slice(-MAX_UNTOLD);
}

function conditionOf(u: Untold): string {
  const prefix = `cond:${u.label}:`;
  return u.key.startsWith(prefix) ? u.key.slice(prefix.length) : u.key.split(":").at(-1) ?? "";
}

function part(u: Untold): string {
  if (u.kind === "condition") return `${u.label} is ${u.to === "on" ? "now" : "no longer"} ${conditionOf(u)}`;
  return `${u.label} ${u.from} → ${u.to}`;
}

/** The line that opens the next prompt, or null when there is nothing to tell. */
export function untoldLine(list: Untold[]): string | null {
  if (!list.length) return null;
  return `(Table: since your last reply the players changed on screen: ${list.map(part).join("; ")}. party.md and the fight already show this; read party.md again before you edit it.)`;
}
