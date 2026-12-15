// The PDF reader that runs inside the program: a real (hand-made) PDF goes in, each page's text comes out.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { openPdf } from "../server/rulebooks/pdfText.ts";
import { makePdf } from "./helpers/pdfHelper.ts";

test("a PDF's pages are read one by one, line by line", async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pdf-")), "book.pdf");
  fs.writeFileSync(file, makePdf([["Cover"], ["The Task Roll", "Roll 2d6 (and add)."], []]));
  const pdf = await openPdf(file);
  expect(pdf.pages).toBe(3);
  expect(await pdf.text(1)).toBe("Cover");
  expect(await pdf.text(2)).toBe("The Task Roll\nRoll 2d6 (and add).");
  expect(await pdf.text(3)).toBe("");
  await pdf.close();
});

test("a file that is no PDF is refused", async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pdf-")), "notes.pdf");
  fs.writeFileSync(file, "just some words, no PDF at all");
  await expect(openPdf(file)).rejects.toThrow();
});
