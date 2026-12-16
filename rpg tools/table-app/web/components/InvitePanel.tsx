import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMsg } from "../../shared/protocol.ts";
import type { UiState } from "../store.ts";
import { PANEL_OPENS } from "./OptionsBar.tsx";

/**
 * "Invite friends": the host types their friends' email addresses, starts the invitation and sends them the link.
 * Each friend opens it in a browser, types their email, gets a code by mail from Cloudflare, and is at this table.
 * It all runs through this PC and its AI plan, for as long as the Table is open.
 */
export function InviteFriends({ state, send, onOpen }: { state: UiState; send: (msg: ClientMsg) => boolean; onOpen: () => void }) {
  const invite = state.invite;
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    send({ type: "invite", action: "get" });
    onOpen();
    window.dispatchEvent(new CustomEvent(PANEL_OPENS));
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onOther = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    // Another panel of the bar opens in the same place. (Our own announcement above was heard before this listens.)
    const later = window.setTimeout(() => window.addEventListener(PANEL_OPENS, onOther), 0);
    return () => {
      window.clearTimeout(later);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(PANEL_OPENS, onOther);
    };
  }, [open]);
  useEffect(() => setCopied(false), [invite?.link]);
  if (!invite) return null;
  const emails = typed ?? invite.emails.join("\n");
  const on = invite.status === "on";
  const starting = invite.status === "starting";
  const copy = () => invite.link && void navigator.clipboard?.writeText(invite.link).then(() => setCopied(true), () => setCopied(false));
  return (
    <>
      <button type="button" class={`btn btn-small btn-toggle ${open || on ? "is-on" : ""}`} aria-expanded={open} title="Let friends join this table from their own phone or computer" onClick={() => setOpen(!open)}>
        {on ? "Friends: invited" : "Invite friends"}
      </button>
      {open && (
        <div class="voice-panel invite-panel" role="dialog" aria-label="Invite friends">
          <header>
            <h2>Invite friends</h2>
            <button type="button" class="btn btn-small" ref={close} onClick={() => setOpen(false)}>
              Close
            </button>
          </header>
          <p class="invite-text">
            Friends join this table from their own phone or computer, in a browser. They play on this PC and on your AI plan, and only while the Table is open here. Each friend picks a character; you start
            and end the evening.
          </p>
          {!invite.installed ? (
            <>
              <p class="invite-text">This needs Cloudflare's small tunnel program on this PC (free, about 60 MB, no account). It connects this Table to the internet without opening your router.</p>
              <div class="invite-actions">
                <button type="button" class="btn btn-primary" onClick={() => send({ type: "invite", action: "install" })}>
                  Install it
                </button>
                <button type="button" class="btn" onClick={() => send({ type: "invite", action: "get" })}>
                  Check again
                </button>
              </div>
            </>
          ) : (
            <>
              <label class="invite-emails">
                Your friends' email addresses, one on each line
                <textarea rows={4} value={emails} disabled={on || starting} spellcheck={false} placeholder={"anna@example.com\nben@example.com"} onInput={(e) => setTyped((e.target as HTMLTextAreaElement).value)} />
              </label>
              <p class="invite-small">Only these addresses get in: Cloudflare mails each friend a code when they open the link. Nobody needs an account or a password.</p>
              {on && invite.link && (
                <div class="invite-link">
                  <span class="welcome-path">{invite.link}</span>
                  <button type="button" class="btn btn-small" onClick={copy}>
                    {copied ? "Copied" : "Copy link"}
                  </button>
                </div>
              )}
              {on && <p class="invite-small">Send this link to your friends. It works until you end the invitation or close the Table, and it is a new one each time you start.</p>}
              {starting && (
                <p class="invite-small" role="status">
                  Asking Cloudflare for an address…
                </p>
              )}
              {invite.problem && (
                <p class="welcome-problem" role="alert">
                  {invite.problem}
                </p>
              )}
              <div class="invite-actions">
                {on || starting ? (
                  <button type="button" class="btn" onClick={() => send({ type: "invite", action: "stop" })}>
                    End the invitation
                  </button>
                ) : (
                  <button type="button" class="btn btn-primary" onClick={() => send({ type: "invite", action: "start", emails })}>
                    Start the invitation
                  </button>
                )}
                {invite.problem?.includes("Install") && (
                  <button type="button" class="btn" onClick={() => send({ type: "invite", action: "install" })}>
                    Install
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
