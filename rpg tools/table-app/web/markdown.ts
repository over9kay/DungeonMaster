import { marked } from "marked";

/**
 * The GM's voice hints (<!-- voice: … -->) are never shown. They are taken out before the
 * markdown is read, because a line that starts with a comment is not read as markdown at all:
 * "<!-- voice: Tarsk --> **Tarsk:** …" would show its stars instead of a bold name.
 */
export function withoutComments(text: string): string {
  return (
    text
      // A comment on its own line(s): the line stays as an empty one, so paragraphs keep apart (also inside a quote).
      .replace(/^([ \t>]*)<!--(?:(?!-->)[\s\S])*-->[ \t]*$/gm, (_c, lead: string) => lead.trimEnd())
      // A comment before the words of its line goes; one in the middle of a line that runs over
      // several lines leaves a line break, so what came before and after it stay on their own lines.
      .replace(/(^[ \t>]*)?<!--[\s\S]*?-->[ \t]*/gm, (c: string, lead?: string) => (lead !== undefined ? lead : c.includes("\n") ? "\n" : ""))
      // One still being written hides the rest, as it will once it is closed.
      .replace(/<!--[\s\S]*$/, "")
  );
}

/** The GM's markdown as HTML. Not yet sanitized: the window does that. */
export function gmHtml(text: string): string {
  return marked.parse(withoutComments(text), { async: false, breaks: true, gfm: true }) as string;
}
