/** Export a saga as one ".lemuria" file and import one, through the Table's own /api endpoints. */

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export type ImportMode = "ask" | "replace" | "keepBoth";
/** The same shape the server's importSaga answers with. */
export type ImportResult = { status: "done"; folder: string } | { status: "exists"; saga: string } | { status: "refused"; reason: string };
export type ExportResult = { ok: true; fileName: string; blob: Blob } | { ok: false };

const SAGA_EXT = ".lemuria";
const IMPORT_FAILED = "The campaign could not be imported.";

const defaultFetch: FetchLike = (url, init) => fetch(url, init);

/** Keeps only the last part of a name, so a file name can never point into another folder. */
function baseName(name: string): string {
  const parts = name.split(/[\\/]/);
  return (parts[parts.length - 1] ?? "").trim();
}

/** The file name from a Content-Disposition header: filename*=UTF-8'' first, then filename=, else the fallback. */
export function fileNameFrom(header: string | null, fallback = "saga" + SAGA_EXT): string {
  if (!header) return fallback;
  const star = /filename\*\s*=\s*([^;]*)/i.exec(header);
  if (star) {
    const m = /^\s*"?([^']*)'[^']*'([^";]*)"?\s*$/.exec(star[1]);
    if (m) {
      try {
        const name = baseName(decodeURIComponent(m[2]));
        if (name) return name;
      } catch {
        return fallback;
      }
    }
  }
  const plain = /(?:^|;)\s*filename\s*=\s*(?:"([^"]*)"|([^;]*))/i.exec(header);
  if (plain) {
    const name = baseName(plain[1] ?? plain[2] ?? "");
    if (name) return name;
  }
  return fallback;
}

/** Asks the server for the saga's file. Never throws. */
export async function exportSagaFile(folder: string, fetchFn: FetchLike = defaultFetch): Promise<ExportResult> {
  try {
    const res = await fetchFn("/api/export-saga", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder }),
    });
    if (!res.ok) return { ok: false };
    const blob = await res.blob();
    return { ok: true, fileName: fileNameFrom(res.headers.get("Content-Disposition"), baseName(folder) + SAGA_EXT), blob };
  } catch {
    return { ok: false };
  }
}

function asImportResult(v: unknown): ImportResult | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.status === "done" && typeof o.folder === "string") return { status: "done", folder: o.folder };
  if (o.status === "exists" && typeof o.saga === "string") return { status: "exists", saga: o.saga };
  if (o.status === "refused" && typeof o.reason === "string") return { status: "refused", reason: o.reason };
  return null;
}

/** Sends a chosen ".lemuria" file to the server as it is. Never throws: trouble comes back as "refused". */
export async function importSagaFile(file: Blob, mode: ImportMode, fetchFn: FetchLike = defaultFetch): Promise<ImportResult> {
  try {
    const res = await fetchFn(`/api/import-saga?mode=${encodeURIComponent(mode)}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) {
      const error = body && typeof body === "object" ? (body as Record<string, unknown>).error : null;
      return { status: "refused", reason: typeof error === "string" && error.trim() ? error : IMPORT_FAILED };
    }
    return asImportResult(body) ?? { status: "refused", reason: IMPORT_FAILED };
  } catch {
    return { status: "refused", reason: IMPORT_FAILED };
  }
}

/** Hands a file to the browser to save: the Table's window shows Windows' save dialog, a browser puts it in Downloads. */
export function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the save a moment to pick the file up before letting go of it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
