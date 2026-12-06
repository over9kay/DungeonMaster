import { expect, test } from "vitest";
import { exportSagaFile, fileNameFrom, importSagaFile, type FetchLike } from "../web/sagaTransfer.ts";

type Call = { url: string; init: RequestInit | undefined };

function fakeFetch(respond: (url: string, init?: RequestInit) => Response | Promise<Response>): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    fetch: async (url, init) => {
      calls.push({ url: String(url), init });
      return respond(String(url), init);
    },
  };
}
const failing: FetchLike = async () => {
  throw new TypeError("Failed to fetch");
};

// ---------- file name from Content-Disposition ----------

test("reads the UTF-8 file name, umlauts included", () => {
  const header = `attachment; filename*=UTF-8''${encodeURIComponent("Die Gärten von Ölm.lemuria")}`;
  expect(fileNameFrom(header)).toBe("Die Gärten von Ölm.lemuria");
});

test("the UTF-8 name wins over a plain one", () => {
  const header = `attachment; filename="Die Garten.lemuria"; filename*=UTF-8''${encodeURIComponent("Die Gärten.lemuria")}`;
  expect(fileNameFrom(header)).toBe("Die Gärten.lemuria");
});

test("reads a plain file name, quoted or not", () => {
  expect(fileNameFrom('attachment; filename="Black Galleys.lemuria"')).toBe("Black Galleys.lemuria");
  expect(fileNameFrom("attachment; filename=Galleys.lemuria")).toBe("Galleys.lemuria");
});

test("no header or no name gives the fallback", () => {
  expect(fileNameFrom(null)).toBe("saga.lemuria");
  expect(fileNameFrom("attachment")).toBe("saga.lemuria");
  expect(fileNameFrom(null, "Zalut.lemuria")).toBe("Zalut.lemuria");
});

test("a broken encoded name gives the fallback instead of throwing", () => {
  expect(fileNameFrom("attachment; filename*=UTF-8''%E0%A4%A", "x.lemuria")).toBe("x.lemuria");
});

test("path parts in the name are dropped", () => {
  expect(fileNameFrom(`attachment; filename*=UTF-8''${encodeURIComponent("..\\..\\evil.lemuria")}`)).toBe("evil.lemuria");
  expect(fileNameFrom('attachment; filename="a/b/c.lemuria"')).toBe("c.lemuria");
});

// ---------- export ----------

test("export posts the folder as JSON to the relative URL and returns the file", async () => {
  const f = fakeFetch(
    () =>
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent("Zalüt.lemuria")}` },
      }),
  );
  const r = await exportSagaFile("Zalut", f.fetch);
  expect(f.calls).toHaveLength(1);
  expect(f.calls[0].url).toBe("/api/export-saga");
  expect(f.calls[0].init?.method).toBe("POST");
  expect(new Headers(f.calls[0].init?.headers).get("Content-Type")).toBe("application/json");
  expect(JSON.parse(String(f.calls[0].init?.body))).toEqual({ folder: "Zalut" });
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.fileName).toBe("Zalüt.lemuria");
  expect(new Uint8Array(await r.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
});

test("export without a name header falls back to the folder name", async () => {
  const f = fakeFetch(() => new Response(new Uint8Array([9]), { status: 200 }));
  const r = await exportSagaFile("Zalut", f.fetch);
  expect(r.ok && r.fileName).toBe("Zalut.lemuria");
});

test("export fails plainly on an error status", async () => {
  const f = fakeFetch(() => new Response(JSON.stringify({ error: "No such saga." }), { status: 404 }));
  expect(await exportSagaFile("Gone", f.fetch)).toEqual({ ok: false });
});

test("export fails plainly when the server can not be reached", async () => {
  expect(await exportSagaFile("Zalut", failing)).toEqual({ ok: false });
});

// ---------- import ----------

test("import posts the raw file with mode=ask by default", async () => {
  const f = fakeFetch(() => Response.json({ status: "done", folder: "Zalut" }));
  const file = new Blob([new Uint8Array([80, 75, 3, 4])]);
  const r = await importSagaFile(file, "ask", f.fetch);
  expect(r).toEqual({ status: "done", folder: "Zalut" });
  expect(f.calls[0].url).toBe("/api/import-saga?mode=ask");
  expect(f.calls[0].init?.method).toBe("POST");
  expect(f.calls[0].init?.body).toBe(file);
  expect(new Headers(f.calls[0].init?.headers).get("Content-Type")).toBe("application/octet-stream");
});

test("import passes replace and keepBoth in the URL", async () => {
  const f = fakeFetch(() => Response.json({ status: "done", folder: "Zalut (2)" }));
  const file = new Blob([new Uint8Array([1])]);
  await importSagaFile(file, "replace", f.fetch);
  await importSagaFile(file, "keepBoth", f.fetch);
  expect(f.calls.map((c) => c.url)).toEqual(["/api/import-saga?mode=replace", "/api/import-saga?mode=keepBoth"]);
});

test("import hands back exists and refused as the server said", async () => {
  const exists = fakeFetch(() => Response.json({ status: "exists", saga: "Zalut" }));
  expect(await importSagaFile(new Blob([]), "ask", exists.fetch)).toEqual({ status: "exists", saga: "Zalut" });
  const refused = fakeFetch(() => Response.json({ status: "refused", reason: "This is not a saga file." }));
  expect(await importSagaFile(new Blob([]), "ask", refused.fetch)).toEqual({ status: "refused", reason: "This is not a saga file." });
});

test("import turns an error status into a plain refusal, using the server's error if it gave one", async () => {
  const f = fakeFetch(() => Response.json({ error: "The file is too big." }, { status: 413 }));
  expect(await importSagaFile(new Blob([]), "ask", f.fetch)).toEqual({ status: "refused", reason: "The file is too big." });
  const g = fakeFetch(() => new Response("<html>oops</html>", { status: 500 }));
  expect(await importSagaFile(new Blob([]), "ask", g.fetch)).toEqual({ status: "refused", reason: "The campaign could not be imported." });
});

test("import turns a strange answer or no answer into a plain refusal", async () => {
  const odd = fakeFetch(() => Response.json({ status: "whatever" }));
  expect(await importSagaFile(new Blob([]), "ask", odd.fetch)).toEqual({ status: "refused", reason: "The campaign could not be imported." });
  expect(await importSagaFile(new Blob([]), "ask", failing)).toEqual({ status: "refused", reason: "The campaign could not be imported." });
});
