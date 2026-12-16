import { useEffect, useRef, useState } from "preact/hooks";
import { importSagaFile, type ImportMode } from "../../sagaTransfer.ts";

/**
 * Bringing in a campaign file: whether one is being read, what came of it, and a file whose campaign is already on
 * this PC. Kept by the start page, so that it outlasts a look at its other views. `onImported`: a campaign came in.
 */
export function useSagaImport(onImported: () => void) {
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState<{ text: string; error: boolean } | null>(null);
  /** An imported file whose campaign is already on this PC: replace it, keep both, or cancel. */
  const [importClash, setImportClash] = useState<{ saga: string; file: File } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cancelImportButton = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelImportButton.current?.focus(), [importClash]);
  const importSaga = async (file: File, mode: ImportMode) => {
    if (importing) return;
    setImporting(true);
    setImportNote(null);
    setImportClash(null);
    const r = await importSagaFile(file, mode);
    setImporting(false);
    if (r.status === "done") {
      setImportNote({ text: `Imported "${r.folder}".`, error: false });
      // The new card is among those shown.
      onImported();
    } else if (r.status === "exists") {
      setImportClash({ saga: r.saga, file });
    } else {
      setImportNote({ text: r.reason, error: true });
    }
  };
  return { importing, importNote, importClash, setImportClash, fileInput, cancelImportButton, importSaga };
}
export type SagaImport = ReturnType<typeof useSagaImport>;

/** The card that brings in a campaign file from another PC (Export on a campaign's card makes one). */
export function ImportCard({ imports }: { imports: SagaImport }) {
  const { importing, importNote, importClash, setImportClash, fileInput, cancelImportButton, importSaga } = imports;
  return (
    <div class="camp-card camp-import">
      <input
        ref={fileInput}
        type="file"
        accept=".lemuria"
        hidden
        onChange={(e) => {
          const input = e.target as HTMLInputElement;
          const file = input.files?.[0];
          input.value = "";
          if (file) void importSaga(file, "ask");
        }}
      />
      <h3 class="camp-name">Import a campaign</h3>
      <p class="camp-heroes">Bring a campaign file from another PC. It stays the game it was. (Export on a card saves that campaign as one file, for example on a USB stick.)</p>
      {importClash ? (
        <div class="saga-confirm" role="alertdialog" aria-label={`${importClash.saga} is already here`}>
          <p>
            A campaign called <b>"{importClash.saga}"</b> is already on this PC.
            <br />
            <small>The one on this PC is moved to deleted campaigns first.</small>
          </p>
          <button type="button" class="btn btn-small btn-danger" disabled={importing} onClick={() => void importSaga(importClash.file, "replace")}>
            Replace it
          </button>
          <button type="button" class="btn btn-small" disabled={importing} onClick={() => void importSaga(importClash.file, "keepBoth")}>
            Keep both
          </button>
          <button type="button" class="btn btn-small" ref={cancelImportButton} onClick={() => setImportClash(null)}>
            Cancel
          </button>
        </div>
      ) : (
        <div class="camp-actions">
          <button type="button" class="btn btn-small" disabled={importing} onClick={() => fileInput.current?.click()}>
            {importing ? "Importing…" : "Choose a file…"}
          </button>
        </div>
      )}
      {!importClash && importNote && (
        <p class={`saga-import-note ${importNote.error ? "is-error" : ""}`} role="status">
          {importNote.text}
        </p>
      )}
    </div>
  );
}
