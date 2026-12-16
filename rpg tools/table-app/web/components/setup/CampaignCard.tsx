import type { Ref } from "preact";
import { useState } from "preact/hooks";
import { DEFAULT_LOOK, isLook, LOOK_IDS, lookInfo } from "../../../shared/looks.ts";
import type { CampaignInfo, ClientMsg, SystemInfo } from "../../../shared/protocol.ts";
import { exportSagaFile, saveFile } from "../../sagaTransfer.ts";
import { campaignReason, gameOf, lookOf, playedText, wordsFor } from "../../setupRules.ts";

/** Saving a campaign as one file: the campaign being exported right now, and the one whose export just failed. */
export function useSagaExport() {
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportFailed, setExportFailed] = useState<string | null>(null);
  const exportSaga = async (folder: string) => {
    if (exporting) return;
    setExporting(folder);
    setExportFailed(null);
    const r = await exportSagaFile(folder);
    setExporting(null);
    if (r.ok) saveFile(r.blob, r.fileName);
    else setExportFailed(folder);
  };
  return { exporting, exportFailed, exportSaga };
}
export type SagaExport = ReturnType<typeof useSagaExport>;

/**
 * One campaign's card: the badge and look of its game, when it was last played, its characters; Resume, New evening
 * and Export; behind its menu (⋯) its look and Delete, and the question that makes sure.
 */
export function CampaignCard({
  c,
  systems,
  send,
  menu,
  setMenu,
  deleting,
  setDeleting,
  keepButton,
  starting,
  resume,
  seat,
  exports,
}: {
  c: CampaignInfo;
  systems: SystemInfo[];
  send: (msg: ClientMsg) => boolean;
  /** The campaign whose menu (its look, Delete) is open. */
  menu: string | null;
  setMenu: (folder: string | null) => void;
  /** The campaign whose "are you sure?" question is showing. */
  deleting: string | null;
  setDeleting: (folder: string | null) => void;
  /** The question's safe answer, which has the focus. */
  keepButton: Ref<HTMLButtonElement>;
  /** The campaign being started ("" for a new one): meanwhile no other is. */
  starting: string | null;
  resume: (c: CampaignInfo) => void;
  seat: (c: CampaignInfo) => void;
  exports: SagaExport;
}) {
  const { exporting, exportFailed, exportSaga } = exports;
  const itsGame = gameOf(c, systems);
  const reason = campaignReason(c, systems);
  const itsWords = wordsFor(itsGame);
  return (
    <article class={`camp-card ${c.problem ? "is-unplayable" : ""} ${deleting === c.folder ? "is-deleting" : ""}`} data-look={lookOf(c, systems)} key={c.folder} aria-label={c.saga}>
      <header class="camp-top">
        <span class="game-badge" title={itsGame?.name ?? c.systemName ?? ""}>
          {itsGame?.badge ?? c.systemName ?? c.system ?? "Unknown game"}
        </span>
        <span class="camp-played">{playedText(c.played, new Date())}</span>
        <button
          type="button"
          class={`camp-more ${menu === c.folder ? "is-on" : ""}`}
          aria-label={`More for ${c.saga}`}
          aria-expanded={menu === c.folder}
          title="Its look, and Delete"
          onClick={() => (setMenu(menu === c.folder ? null : c.folder), setDeleting(null))}
        >
          ⋯
        </button>
      </header>
      <h3 class="camp-name">{c.saga}</h3>
      <p class="camp-heroes">{reason ?? (c.heroes.length ? c.heroes.join(", ") : `no ${itsWords.characters} yet`)}</p>
      {deleting === c.folder ? (
        <div class="saga-confirm" role="alertdialog" aria-label={`Delete ${c.saga}?`}>
          <p>
            Are you sure? This deletes <b>{c.saga}</b> with its {itsWords.characters}, chronicle, pictures and transcripts. (The folder is moved to the Table's "deleted campaigns" folder, in case you ever want it back.)
          </p>
          <button
            type="button"
            class="btn btn-small btn-danger"
            onClick={() => {
              if (send({ type: "deleteCampaign", folder: c.folder })) setDeleting(null);
            }}
          >
            Yes, delete it
          </button>
          <button type="button" class="btn btn-small" ref={keepButton} onClick={() => setDeleting(null)}>
            Keep it
          </button>
        </div>
      ) : menu === c.folder ? (
        <div class="camp-menu">
          {!c.problem && (
            <label class="picture-source" title={`The look of this ${itsWords.campaign}: on its card and at the table. "As the game has it" follows the game's own look.`}>
              Look
              <select
                value={c.look ?? ""}
                aria-label={`The look of ${c.saga}`}
                onChange={(e) => {
                  const value = (e.target as HTMLSelectElement).value;
                  send({ type: "setCampaignLook", folder: c.folder, look: isLook(value) ? value : null });
                }}
              >
                <option value="">As the game has it ({lookInfo(itsGame?.look ?? DEFAULT_LOOK).name})</option>
                {LOOK_IDS.map((id) => (
                  <option value={id} key={id} title={lookInfo(id).words}>
                    {lookInfo(id).name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" class="btn btn-small saga-delete" aria-label={`Delete ${c.saga}`} onClick={() => (setDeleting(c.folder), setMenu(null))}>
            Delete…
          </button>
        </div>
      ) : (
        <div class="camp-actions">
          {!c.problem && c.hasSavedEvening && (
            <button type="button" class="btn btn-small btn-primary" disabled={starting !== null} title="Carry on exactly where you stopped" onClick={() => resume(c)}>
              {starting === c.folder ? "Summoning the Game Master…" : "Resume"}
            </button>
          )}
          {!c.problem && (
            <button type="button" class={`btn btn-small ${c.hasSavedEvening ? "" : "btn-primary"}`} disabled={starting !== null} title="Choose who plays tonight; the evening begins with a short recap" onClick={() => seat(c)}>
              New evening
            </button>
          )}
          <button type="button" class="btn btn-small saga-export" aria-label={`Export ${c.saga}`} title={`Save this ${itsWords.campaign} as one file`} disabled={exporting !== null} onClick={() => void exportSaga(c.folder)}>
            {exporting === c.folder ? "Exporting…" : "Export"}
          </button>
        </div>
      )}
      {exportFailed === c.folder && deleting !== c.folder && (
        <p class="saga-export-failed" role="status">
          The {itsWords.campaign} could not be exported.
        </p>
      )}
    </article>
  );
}
