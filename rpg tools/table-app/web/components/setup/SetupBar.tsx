import { useState } from "preact/hooks";
import type { ClientMsg } from "../../../shared/protocol.ts";
import type { UiState } from "../../store.ts";
import type { Speech } from "../../useSpeech.ts";
import { AccountsPanel } from "../AccountsPanel.tsx";
import { OptionsBar } from "../OptionsBar.tsx";
import { RulebooksPanel } from "../RulebooksPanel.tsx";

/**
 * The start page's top bar (the options, Accounts & keys, Rulebooks and Quit) and the two pages it opens. Accounts &
 * keys is also opened from the start page's own warning when Claude is not signed in, so whether it is open is the
 * start page's.
 */
export function SetupBar({ state, send, speech, online, accountsOpen, setAccountsOpen }: { state: UiState; send: (msg: ClientMsg) => boolean; speech: Speech; online: boolean; accountsOpen: boolean; setAccountsOpen: (open: boolean) => void }) {
  const [rulebooksOpen, setRulebooksOpen] = useState(false);
  const [quitting, setQuitting] = useState(false);
  return (
    <>
      <header class="topbar">
        <div class="brand">
          <span class="brand-name">The Table</span>
        </div>
        <span class="setup-note" role="status">
          {state.setupNote ?? ""}
        </span>
        <OptionsBar state={state} send={send} speech={speech}>
          <button type="button" class={`btn btn-small btn-toggle ${accountsOpen ? "is-on" : ""}`} title="The sign-ins and keys the Table uses: Claude, Google, ChatGPT, Cloudflare and Azure" onClick={() => setAccountsOpen(true)}>
            Accounts &amp; keys
          </button>
          <button type="button" class={`btn btn-small btn-toggle ${rulebooksOpen ? "is-on" : ""}`} title="Your rulebook PDFs: which one the Game Master may look things up in" onClick={() => setRulebooksOpen(true)}>
            Rulebooks
          </button>
          {quitting ? (
            <>
              <span class="leave-note">Stop the Table and close this window?</span>
              <button type="button" class="btn btn-small btn-primary" onClick={() => send({ type: "quit" })}>
                Yes, quit
              </button>
              <button type="button" class="btn btn-small" onClick={() => setQuitting(false)}>
                Stay
              </button>
            </>
          ) : (
            <button type="button" class="btn btn-small" title="Stops the Table: closes this tab and the black window" onClick={() => setQuitting(true)}>
              Quit
            </button>
          )}
        </OptionsBar>
      </header>
      {rulebooksOpen && <RulebooksPanel rulebooks={state.rulebooks} said={state.rulebooksSaid} online={online} send={send} onClose={() => setRulebooksOpen(false)} />}
      {accountsOpen && <AccountsPanel accounts={state.accounts} addons={state.addons} signIn={state.signIn} logNote={state.logNote} send={send} onClose={() => setAccountsOpen(false)} />}
    </>
  );
}
