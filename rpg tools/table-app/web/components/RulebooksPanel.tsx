import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg, RulebookInfo, RulebooksInfo } from "../../shared/protocol.ts";
import { SHOWN_FILES, bookState, offeredFiles } from "../rulebookRules.ts";

/** The number of the last answer this page had on screen, kept while the page is closed: an answer that arrives meanwhile is shown when it opens again. */
let lastOnScreen: number | undefined;

/**
 * The Rulebooks page: which PDF in the owner's rulebooks folder is which book of a game. The Table reads a chosen
 * book once and keeps its text page by page, so that the Game Master can look things up in it.
 */
export function RulebooksPanel({
  rulebooks,
  said,
  online,
  send,
  onClose,
}: {
  rulebooks: RulebooksInfo | null;
  said: { ok: boolean; text: string; seq: number } | null;
  /** False while contact with the Table is lost. */
  online: boolean;
  send: (msg: ClientMsg) => boolean;
  onClose: () => void;
}) {
  /** The book a PDF is being picked for ("game/book"), or null. */
  const [picking, setPicking] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  /** An answer the page has shown before is old: only a newer one is shown. */
  const [saidBefore, setSaidBefore] = useState(lastOnScreen);
  /** Something new was asked for: what was answered before no longer belongs on the page. */
  const forget = () => setSaidBefore(said?.seq);
  /** What was known before this visit may be out of date: nothing is shown until the Table has answered. */
  const before = useRef(rulebooks);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Asked when the page opens, and again whenever contact with the Table is back: what it answered meanwhile never arrived.
  useEffect(() => {
    if (!online || send({ type: "getRulebooks" })) return;
    const again = setInterval(() => send({ type: "getRulebooks" }) && clearInterval(again), 1000);
    return () => clearInterval(again);
  }, [online]);

  useEffect(() => {
    if (said) lastOnScreen = said.seq;
  }, [said?.seq]);

  const shown = rulebooks === before.current ? null : rulebooks;
  const busy = shown?.books.some((b) => b.working) ?? false;
  const key = (b: RulebookInfo) => `${b.system}/${b.id}`;

  const picker = (book: RulebookInfo) => {
    const offered = offeredFiles(shown!.files, book, typed);
    return (
      <div class="rulebook-picker">
        <label>
          Type part of the file's name
          <input type="text" value={typed} onInput={(e) => setTyped((e.target as HTMLInputElement).value)} placeholder="for example: lemuria" />
        </label>
        {offered.length === 0 ? (
          <p class="account-how">
            {shown!.files.length === 0 ? "There is no PDF in the rulebooks folder yet. Put the book there and press Look again." : "No PDF in the rulebooks folder has that in its name."}
          </p>
        ) : (
          <ul class="rulebook-files">
            {offered.slice(0, SHOWN_FILES).map((f) => (
              <li key={f.path}>
                <button
                  type="button"
                  class="rulebook-file"
                  onClick={() => {
                    if (!send({ type: "chooseBook", system: book.system, book: book.id, file: f.path })) return;
                    forget();
                    // The list goes away with the button that was pressed: the keyboard goes on from Close.
                    closeButton.current?.focus();
                    setPicking(null);
                  }}
                >
                  <span>{f.path}</span>
                  <span class="rulebook-size">{f.mb} MB</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {offered.length > SHOWN_FILES && (
          <p class="account-how">
            {offered.length - SHOWN_FILES} more. Type part of the name to find the one you mean.
          </p>
        )}
        {shown!.more && <p class="account-how">The folder holds more PDFs than the Table lists. Move the book into a folder nearer the top, or take PDFs you do not need out of the rulebooks folder.</p>}
      </div>
    );
  };

  return (
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Rulebooks" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="accounts">
        <header>
          <h2>Rulebooks</h2>
          <div class="accounts-head-actions">
            <button
              type="button"
              class="btn btn-small"
              onClick={() => {
                if (!send({ type: "getRulebooks" })) return;
                forget();
              }}
            >
              Look again
            </button>
            <button type="button" class="btn btn-small" ref={closeButton} onClick={onClose}>
              Close
            </button>
          </div>
        </header>
        <p class="accounts-intro">
          The Game Master can look things up in your own rulebooks. Say here which PDF is which book. The Table reads it once and keeps its text, page by
          page, in a folder of its own inside your rulebooks folder. Nothing leaves this PC, and your PDF is never changed. Without a book the Game Master
          rules from its own summary of the rules, as before.
        </p>
        {said && said.seq !== saidBefore && (
          <p class={`accounts-said ${said.ok ? "" : "is-error"}`} role="status">
            {said.text}
          </p>
        )}
        {shown === null ? (
          <p class="account-how">Looking…</p>
        ) : (
          <>
            {shown.folder === null && (
              <p class="accounts-said is-error" role="status">
                There is no rulebooks folder yet. Make the folder {shown.expected}, put your rulebook PDFs into it, then press Look again.
              </p>
            )}
            {shown.books.length === 0 && <p class="account-how">No rules pack on this PC names a rulebook.</p>}
            {shown.books.map((book) => {
              const state = bookState(book);
              return (
                <section class="account" key={key(book)}>
                  <div class="account-head">
                    <h3>{book.title}</h3>
                    <span class="account-use">
                      {book.edition} · for {book.systemName}
                    </span>
                    <span class={`account-state is-${state.kind}`}>{state.label}</span>
                  </div>
                  <p class="account-how">The right file: {book.printing}</p>
                  {book.file && <p>{book.file}</p>}
                  {book.problem && (
                    <p class="accounts-said is-error" role="status">
                      {book.problem}
                    </p>
                  )}
                  {shown.folder !== null && (
                    <div class="account-actions">
                      <button
                        type="button"
                        class="btn btn-small"
                        disabled={busy}
                        onClick={() => {
                          setTyped("");
                          setPicking(picking === key(book) ? null : key(book));
                        }}
                      >
                        {picking === key(book) ? "Cancel" : book.file ? "Choose another PDF" : "Choose the PDF"}
                      </button>
                      {book.file && (
                        <button
                          type="button"
                          class="btn btn-small"
                          disabled={busy}
                          onClick={() => {
                            if (!send({ type: "removeBook", system: book.system, book: book.id })) return;
                            forget();
                          }}
                        >
                          Take it away from the Game Master
                        </button>
                      )}
                    </div>
                  )}
                  {picking === key(book) && shown.folder !== null && picker(book)}
                </section>
              );
            })}
            {shown.folder !== null && <p class="account-how">The Table looks for PDFs in {shown.folder} and its subfolders.</p>}
          </>
        )}
      </div>
    </div>
  );
}
