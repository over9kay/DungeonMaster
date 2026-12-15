import { useEffect, useRef, useState } from "preact/hooks";
import type { AccountLine, AccountsInfo, AddonInfo, BackupInfo, ClientMsg, KeyService, SignInInfo } from "../../shared/protocol.ts";
import { AllowanceList } from "./Allowance.tsx";
import { ClaudeSignInBox, PRIVACY_TEXT } from "./WelcomeScreen.tsx";

const STATE_WORD: Record<AccountLine["state"], string> = { ok: "Ready", missing: "Not set up", bad: "Problem", unknown: "Not checked" };

function Status({ line }: { line: AccountLine | null }) {
  if (!line) return <span class="account-state is-unknown">Checking…</span>;
  return <span class={`account-state is-${line.state}`}>{STATE_WORD[line.state]}</span>;
}

function Link({ href, children }: { href: string; children: string }) {
  return (
    <a class="btn btn-small" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

const ADDON_STATE: Record<AddonInfo["status"], [string, AccountLine["state"]]> = {
  installed: ["Installed", "ok"],
  installing: ["Installing…", "unknown"],
  missing: ["Not installed", "missing"],
  failed: ["Did not install", "bad"],
};

/** Speech or pictures on this PC: what state it is in, and Install or Remove. */
export function AddonRow({ a, others, send }: { a: AddonInfo; others: boolean; send: (msg: ClientMsg) => boolean }) {
  const [confirm, setConfirm] = useState(false);
  const [word, cls] = ADDON_STATE[a.status];
  return (
    <div class="addon">
      <div class="account-head">
        <h4>{a.label}</h4>
        <span class={`account-state is-${cls}`}>{word}</span>
      </div>
      {a.status === "installing" && (
        <p>
          {a.step} This takes a while (it downloads {a.size}); you can keep playing meanwhile.
        </p>
      )}
      {a.status === "installed" && a.where === "program" && <p>Set up by hand in the Table's program folder. It is used as it is.</p>}
      {a.status === "failed" && <p class="accounts-said is-error">{a.error}</p>}
      {(a.status === "missing" || a.status === "failed") &&
        (a.unavailable ? (
          <p>{a.unavailable}</p>
        ) : (
          <>
            {/* What will be downloaded and under which terms, before anything is. */}
            {a.licences.length > 0 && (
              <ul class="addon-licences">
                {a.licences.map((l) => (
                  <li key={l.part}>
                    {l.part}: {l.terms}{" "}
                    <a href={l.url} target="_blank" rel="noopener noreferrer">
                      Licence
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <button type="button" class="btn btn-small" disabled={others} onClick={() => send({ type: "installAddon", id: a.id })}>
                {a.status === "failed" ? "Try again" : "Install"}
              </button>{" "}
              Downloads {a.size} from the internet, each part from its own makers, under the terms above. Nothing to sign up for.
            </p>
          </>
        ))}
      {a.status === "installed" &&
        a.where === "addon" &&
        (confirm ? (
          <span class="account-confirm" role="alertdialog" aria-label={`Remove ${a.label}?`}>
            Remove it from this PC? It can be installed again later.
            <button type="button" class="btn btn-small btn-danger" onClick={() => (send({ type: "removeAddon", id: a.id }), setConfirm(false))}>
              Yes, remove it
            </button>
            <button type="button" class="btn btn-small" onClick={() => setConfirm(false)}>
              Keep it
            </button>
          </span>
        ) : (
          <button type="button" class="btn btn-small" disabled={others} onClick={() => setConfirm(true)}>
            Remove
          </button>
        ))}
    </div>
  );
}

/**
 * The page for every sign-in and key the Table uses. Keys can be typed in and stored here;
 * a stored key is never shown again, only whether it works.
 */
export function AccountsPanel({ accounts, addons, signIn, logNote, backups, backupNote, send, onClose }: { accounts: AccountsInfo | null; addons: AddonInfo[] | null; signIn: SignInInfo | null; logNote?: { text: string; seq: number } | null; backups?: BackupInfo | null; backupNote?: { text: string; seq: number } | null; send: (msg: ClientMsg) => boolean; onClose: () => void }) {
  const [waiting, setWaiting] = useState(true);
  const [cf, setCf] = useState({ accountId: "", token: "" });
  const [az, setAz] = useState({ key: "", region: "" });
  const [removing, setRemoving] = useState<KeyService | null>(null);
  /** A window for installing Google's CLI or signing in to Google was opened on this PC; the page checks again when it closes. */
  const [googleWindow, setGoogleWindow] = useState<"install" | "signIn" | null>(null);
  /** The same for OpenAI's Codex, through which ChatGPT plays. */
  const [chatgptWindow, setChatgptWindow] = useState<"install" | "signIn" | null>(null);
  /** Copy log was pressed; its answer arrives as a note on the page behind this panel. */
  const [logAsked, setLogAsked] = useState(false);
  /** The answer that was there before this click: only a newer one is shown. */
  const logBefore = useRef(logNote);
  /** Back up now was pressed: the answer that was there before this click is not shown, only a newer one. */
  const [backupAsked, setBackupAsked] = useState(false);
  const backupBefore = useRef(backupNote);
  const backupWaiting = backupAsked && backupNote?.seq === backupBefore.current?.seq;
  const closeButton = useRef<HTMLButtonElement>(null);
  /** What was known before this visit: not shown, it may be long out of date. */
  const before = useRef(accounts);

  useEffect(() => {
    closeButton.current?.focus();
    send({ type: "getAccounts" });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // An answer has arrived: what was typed is forgotten once it is stored.
  useEffect(() => {
    if (!accounts || accounts === before.current) return;
    setWaiting(false);
    setGoogleWindow(null);
    setChatgptWindow(null);
    if (accounts.said?.ok) {
      setCf({ accountId: "", token: "" });
      setAz({ key: "", region: "" });
    }
  }, [accounts]);

  const ask = (msg: ClientMsg) => {
    if (send(msg)) setWaiting(true);
    setRemoving(null);
  };
  // Signed in right here: the Claude line above was checked before that, so it is asked for again.
  const signInBefore = useRef(signIn?.state);
  useEffect(() => {
    if (signIn?.state === "ok" && signInBefore.current !== undefined && signInBefore.current !== "ok") ask({ type: "getAccounts" });
    signInBefore.current = signIn?.state;
  }, [signIn?.state]);
  // Until the first answer of this visit, an older answer is not shown as if it were fresh.
  const shown = accounts === before.current ? null : accounts;
  const line = (name: "claude" | "google" | "chatgpt" | "cloudflare" | "azure") => (waiting ? null : (shown?.[name] ?? null));
  const detail = (name: "claude" | "google" | "chatgpt" | "cloudflare" | "azure") => shown?.[name]?.detail ?? "";
  const stored = (name: KeyService) => shown !== null && shown[name].state !== "missing";

  const removal = (service: KeyService, name: string, loses: string) =>
    removing === service ? (
      <span class="account-confirm" role="alertdialog" aria-label={`Remove the ${name} key?`}>
        Remove the {name} key from this PC? {loses}
        <button type="button" class="btn btn-small btn-danger" onClick={() => ask({ type: "removeKey", service })}>
          Yes, remove it
        </button>
        <button type="button" class="btn btn-small" onClick={() => setRemoving(null)}>
          Keep it
        </button>
      </span>
    ) : (
      stored(service) && (
        <button type="button" class="btn btn-small" disabled={waiting} onClick={() => setRemoving(service)}>
          Remove key
        </button>
      )
    );

  return (
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Accounts and keys" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="accounts">
        <header>
          <h2>Accounts &amp; keys</h2>
          <div class="accounts-head-actions">
            <button type="button" class="btn btn-small" disabled={waiting} onClick={() => ask({ type: "getAccounts" })}>
              {waiting ? "Checking…" : "Check again"}
            </button>
            <button type="button" class="btn btn-small" ref={closeButton} onClick={onClose}>
              Close
            </button>
          </div>
        </header>
        <p class="accounts-intro">
          Everything the Table uses. Nothing here is billed per use: the Game Master (Claude, Google or ChatGPT) and ChatGPT's pictures run on your subscriptions,
          Cloudflare and Azure on their free allowances. A key you store stays on this PC and is never shown again.
        </p>
        {shown?.said && !waiting && (
          <p class={`accounts-said ${shown.said.ok ? "" : "is-error"}`} role="status">
            {shown.said.text}
          </p>
        )}

        <section class="account">
          <div class="account-head">
            <h3>Claude</h3>
            <span class="account-use">the Game Master</span>
            <Status line={line("claude")} />
          </div>
          {/* Not signed in (or a sign-in skipped in the welcome): signing in happens right here. */}
          {signIn && signIn.state !== "ok" ? (
            <ClaudeSignInBox signIn={signIn} send={send} />
          ) : (
            // Right after a sign-in the older account answer is not shown while a fresh one is on its way.
            <p>{waiting && signIn?.state === "ok" ? signIn.detail : detail("claude")}</p>
          )}
          <p class="account-how">
            The Table uses the Claude sign-in of this PC; no developer key is used. Your plan and how much of it is left are on Claude's own page. Which model
            (and which AI) plays the GM is the "GM" menu under Settings.
          </p>
          <div class="account-actions">
            <Link href="https://claude.ai/settings">Open Claude's settings</Link>
          </div>
        </section>

        {(accounts?.google || shown?.google) && (
          <section class="account">
            <div class="account-head">
              <h3>Google</h3>
              <span class="account-use">the Game Master, if you like</span>
              <Status line={line("google")} />
            </div>
            <p>{detail("google")}</p>
            {!waiting && shown?.google?.allowance?.length ? <AllowanceList allowance={shown.google.allowance} plan="Google AI plan" /> : null}
            <p class="account-how">
              Google plays the GM through Google's Antigravity CLI on this PC (not the Antigravity app), signed in with your Google account: a Google AI plan or
              the free one. No developer key is used; the plan's own limits apply, and what is left of them shows here. Choose a Google model in the "GM" menu
              under Settings.
            </p>
            <div class="account-actions">
              {shown?.google?.installed === false ? (
                <>
                  <button type="button" class="btn btn-small" disabled={waiting || googleWindow !== null} onClick={() => send({ type: "googleInstall" }) && setGoogleWindow("install")}>
                    Install the Antigravity CLI
                  </button>
                  <Link href="https://antigravity.google/download">Get it from Google</Link>
                </>
              ) : (
                <button type="button" class="btn btn-small" disabled={waiting || googleWindow !== null} onClick={() => send({ type: "googleSignIn" }) && setGoogleWindow("signIn")}>
                  Sign in to Google
                </button>
              )}
            </div>
            {googleWindow && (
              <p class="account-how" role="status">
                {googleWindow === "install"
                  ? "A window opened in which winget, Windows' own installer, fetches Google's Antigravity CLI. Answer its questions there."
                  : "A window opened in which you sign in with your Google account (it opens your browser)."}{" "}
                When that window closes, this page checks again by itself.
              </p>
            )}
          </section>
        )}

        <section class="account">
          <div class="account-head">
            <h3>ChatGPT</h3>
            <span class="account-use">the Game Master, if you like, and the best pictures</span>
            <Status line={line("chatgpt")} />
          </div>
          <p>{detail("chatgpt")}</p>
          {!waiting && shown?.chatgpt?.allowance?.length ? <AllowanceList allowance={shown.chatgpt.allowance} plan="ChatGPT plan" /> : null}
          <p class="account-how">
            ChatGPT plays the GM and paints through OpenAI's Codex on this PC, signed in with your ChatGPT account. No developer key is used; the plan's own limits
            apply, and what is left of them shows here. Choose a ChatGPT model in the "GM" menu under Settings.
          </p>
          <div class="account-actions">
            {shown?.chatgpt?.installed === false ? (
              <>
                <button type="button" class="btn btn-small" disabled={waiting || chatgptWindow !== null} onClick={() => send({ type: "chatgptInstall" }) && setChatgptWindow("install")}>
                  Install Codex
                </button>
                <Link href="https://github.com/openai/codex">Get it from OpenAI</Link>
              </>
            ) : (
              <button type="button" class="btn btn-small" disabled={waiting || chatgptWindow !== null} onClick={() => send({ type: "chatgptSignIn" }) && setChatgptWindow("signIn")}>
                Sign in to ChatGPT
              </button>
            )}
          </div>
          {chatgptWindow && (
            <p class="account-how" role="status">
              {chatgptWindow === "install"
                ? "A window opened in which OpenAI's own installer fetches Codex. Answer its questions there."
                : "A window opened in which you sign in with your ChatGPT account (it opens your browser)."}{" "}
              When that window closes, this page checks again by itself.
            </p>
          )}
        </section>

        <section class="account">
          <div class="account-head">
            <h3>Cloudflare</h3>
            <span class="account-use">quick pictures</span>
            <Status line={line("cloudflare")} />
          </div>
          <p>{detail("cloudflare")}</p>
          <form
            class="account-form"
            autocomplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              ask({ type: "saveKey", service: "cloudflare", accountId: cf.accountId, token: cf.token });
            }}
          >
            <label>
              Account ID
              <input type="text" value={cf.accountId} spellcheck={false} autocomplete="off" placeholder="32 letters and digits" onInput={(e) => setCf({ ...cf, accountId: (e.target as HTMLInputElement).value })} />
            </label>
            <label>
              API token
              <input type="password" value={cf.token} autocomplete="new-password" placeholder={stored("cloudflare") ? "stored; type a new one to replace it" : "paste the token"} onInput={(e) => setCf({ ...cf, token: (e.target as HTMLInputElement).value })} />
            </label>
            <button type="submit" class="btn btn-small" disabled={waiting || !cf.accountId.trim() || !cf.token.trim()}>
              Store key
            </button>
          </form>
          <div class="account-actions">
            <Link href="https://dash.cloudflare.com/">Open Cloudflare</Link>
            {removal("cloudflare", "Cloudflare", "Quick pictures then come from this PC only.")}
          </div>
        </section>

        <section class="account">
          <div class="account-head">
            <h3>Microsoft Azure</h3>
            <span class="account-use">natural narrator voices</span>
            <Status line={line("azure")} />
          </div>
          <p>{detail("azure")}</p>
          <form
            class="account-form"
            autocomplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              ask({ type: "saveKey", service: "azure", key: az.key, region: az.region });
            }}
          >
            <label>
              Speech key
              <input type="password" value={az.key} autocomplete="new-password" placeholder={stored("azure") ? "stored; type a new one to replace it" : "paste KEY 1"} onInput={(e) => setAz({ ...az, key: (e.target as HTMLInputElement).value })} />
            </label>
            <label>
              Region
              <input type="text" value={az.region} spellcheck={false} autocomplete="off" placeholder="e.g. westeurope" onInput={(e) => setAz({ ...az, region: (e.target as HTMLInputElement).value })} />
            </label>
            <button type="submit" class="btn btn-small" disabled={waiting || !az.key.trim() || !az.region.trim()}>
              Store key
            </button>
          </form>
          <div class="account-actions">
            <Link href="https://portal.azure.com/">Open Azure</Link>
            {removal("azure", "Azure", "The narrator then speaks with the voices on this PC.")}
          </div>
        </section>

        <section class="account">
          <div class="account-head">
            <h3>This PC</h3>
            <span class="account-use">no account needed</span>
          </div>
          {(addons ?? []).map((a) => (
            <AddonRow key={a.id} a={a} others={(addons ?? []).some((o) => o.status === "installing")} send={send} />
          ))}
          <p>The GM's own drawings and maps need nothing at all.</p>
        </section>

        <section class="account">
          <div class="account-head">
            <h3>Help</h3>
          </div>
          <p>{PRIVACY_TEXT}</p>
          <p class="account-how">
            Something not working? In the Table's own window, "Copy log" puts the Table's log on the clipboard, so you can paste it into a message to
            whoever helps you. When the Table runs in a web browser, the log is the text in the black window. Nothing is sent by itself.
          </p>
          <div class="account-actions">
            {/* Not ask(): no accounts answer follows, so the page must not wait for one. */}
            <button type="button" class="btn btn-small" onClick={() => {
                logBefore.current = logNote ?? null;
                setLogAsked(send({ type: "copyLog" }));
              }}
            >
              Copy log
            </button>
          </div>
          {/* Each answer is new (its number grows), so pressing again shows the answer again. */}
          {logAsked && logNote && logNote.seq !== logBefore.current?.seq && <p class="accounts-said">{logNote.text}</p>}
          {backups && (
            <p class="account-how">
              Backups go to {backups.folder}. Last backup: {backups.last ? new Date(backups.last).toLocaleString() : "none yet"}.
            </p>
          )}
          <div class="account-actions">
            <button type="button" class="btn btn-small" disabled={backupWaiting} onClick={() => {
                backupBefore.current = backupNote ?? null;
                setBackupAsked(send({ type: "backupNow" }));
              }}
            >
              {backupWaiting ? "Backing up…" : "Back up now"}
            </button>
          </div>
          {backupAsked && backupNote && backupNote.seq !== backupBefore.current?.seq && <p class="accounts-said">{backupNote.text}</p>}
        </section>
      </div>
    </div>
  );
}
