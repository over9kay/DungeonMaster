import { expect, test } from "vitest";
import { gmHtml, withoutComments } from "../web/markdown.ts";

test("a hint on the label's line does not stop the label from showing in bold", () => {
  const html = gmHtml('<!-- voice: Tarsk, man --> **Tarsk:** "Hi there."');
  expect(html).toContain("<strong>Tarsk:</strong>");
  expect(html).not.toContain("**");
  expect(html).not.toContain("voice:");
});

test("a hint over two lines, with the label right after it, shows the label in bold", () => {
  const html = gmHtml('ok then.\n<!-- voice: Tarsk,\nman -->**Tarsk:** "Turn back!"');
  expect(html).toContain("<strong>Tarsk:</strong>");
  expect(html).toContain("ok then.");
  expect(html).not.toContain("voice:");
});

test("hints never take the words around them with them", () => {
  expect(withoutComments('<!-- a --> **T:** "x"\n<!-- b -->\nNext.')).toBe('**T:** "x"\n\nNext.');
  expect(withoutComments("> A\n> <!-- voice: Kesh, woman -->\n> B")).toBe("> A\n>\n> B");
  expect(withoutComments("He waits. <!-- still\nhidden -->She comes in.")).toBe("He waits. \nShe comes in.");
  expect(withoutComments("He waits. <!-- voice: Kes")).toBe("He waits. ");
});
