import fs from "node:fs";

// Reads the text of a PDF, page by page, with a PDF library that runs inside the program (unpdf, which carries
// Mozilla's pdf.js). Nothing is installed for it and nothing leaves the PC.

export interface OpenPdf {
  /** How many pages the file has. */
  pages: number;
  /** The text of one page (pages count from 1), line by line as the page has it. */
  text: (page: number) => Promise<string>;
  close: () => Promise<void>;
}

/** Throws when the file is not a PDF that can be read (damaged, or locked with a password). */
export async function openPdf(file: string): Promise<OpenPdf> {
  // Loaded when first needed: most evenings never open a PDF.
  const { getDocumentProxy } = await import("unpdf");
  // The file as it was read: unpdf looks at these bytes where they are, so the book is in memory once.
  const pdf = await getDocumentProxy(fs.readFileSync(file));
  return {
    pages: pdf.numPages,
    text: async (n) => {
      const page = await pdf.getPage(n);
      try {
        const content = await page.getTextContent();
        let text = "";
        for (const item of content.items) {
          if (!("str" in item)) continue;
          text += item.str;
          if (item.hasEOL) text += "\n";
        }
        // Lines without trailing blanks, and no heaps of empty lines.
        return text.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
      } finally {
        page.cleanup();
      }
    },
    close: async () => {
      await pdf.loadingTask.destroy();
    },
  };
}
