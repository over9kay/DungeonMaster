// A small stand-in for a browser: turns what a component without state returns into markup, so a test can hold a
// component's output to a record. Components that keep state (hooks) cannot be drawn this way.
const VOID = new Set(["br", "hr", "img", "input"]);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (s: string) => esc(s).replace(/"/g, "&quot;");

export function markup(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return esc(String(node));
  if (Array.isArray(node)) return node.map(markup).join("");
  const v = node as { type: unknown; props: Record<string, unknown> };
  if (typeof v.type === "function") return markup((v.type as (p: unknown) => unknown)(v.props));
  if (typeof v.type !== "string") throw new Error("cannot draw this");
  let out = `<${v.type}`;
  for (const [key, value] of Object.entries(v.props)) {
    if (key === "children" || key === "key" || key === "ref" || typeof value === "function" || value === null || value === undefined) continue;
    // As a browser has them: aria-pressed="false", but disabled only when it is on.
    if (typeof value === "boolean" && !key.startsWith("aria-")) {
      if (value) out += ` ${key}=""`;
      continue;
    }
    out += ` ${key}="${attr(String(value))}"`;
  }
  out += ">";
  if (VOID.has(v.type)) return out;
  return `${out}${markup(v.props.children)}</${v.type}>`;
}
