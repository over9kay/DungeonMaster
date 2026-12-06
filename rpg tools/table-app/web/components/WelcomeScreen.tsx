import { useEffect, useState } from "preact/hooks";
import type { ClientMsg, SignInInfo, WelcomeInfo } from "../../shared/protocol.ts";
import { sagasFoundText, type UiState } from "../store.ts";
import { AddonRow } from "./AccountsPanel.tsx";

type Send = (msg: ClientMsg) => boolean;

/** What the Table sends where. Shown in the welcome and under Help in Accounts & keys, worded the same in both. */
export const PRIVACY_TEXT =
  "Nothing you play is sent anywhere except to the services you choose: Claude for the Game Master, and Cloudflare, Azure or ChatGPT only if you set them up. The Table collects no statistics.";

/**
 * Signing this PC in to Claude, whatever state it is in. Shown on the welcome's second step and in
 * Accounts & keys, so a sign-in that was skipped has a way back.
 */
export function ClaudeSignInBox({ signIn, send, onNext }: { signIn: SignInInfo | null; send: Send; onNext?: () => void }) {
  const [code, setCode] = useState("");
  // A fresh look when the box appears: the PC may have been signed in elsewhere since. A sign-in under way is left alone.
  useEffect(() => {
    if (signIn?.state !== "signingIn" && signIn?.state !== "checking") send({ type: "claudeSignIn", action: "check" });
  }, []);
  // The code box starts empty for every new sign-in.
  useEffect(() => {
    if (signIn?.state !== "signingIn") setCode("");
  }, [signIn?.state]);

  const act = (action: "check" | "start" | "cancel") => send({ type: "claudeSignIn", action });
  const state = signIn?.state ?? "checking";
  const detail = signIn?.detail ?? "";

  if (state === "checking") return <p class="signin-box">Checking…</p>;
  if (state === "signingIn") {
    return (
      <div class="signin-box">
        <p>A Claude page opens in your web browser. Sign in there, then come back here. This screen moves on by itself.</p>
        {/* A pasted code that was refused says so here. */}
        {detail && <p class="accounts-said is-error">{detail}</p>}
        {signIn?.url && (
          <p>
            No page opened?{" "}
            <a href={signIn.url} target="_blank" rel="noopener noreferrer">
              Open the sign-in page
            </a>
          </p>
        )}
        <form
          class="signin-code"
          autocomplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            // The code is sent once and not kept in the window.
            if (send({ type: "claudeSignIn", action: "code", code: code.trim() })) setCode("");
          }}
        >
          <label>
            If the Claude page shows a code, paste it here:
            <input type="text" value={code} spellcheck={false} autocomplete="off" onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
          </label>
          <button type="submit" class="btn btn-small" disabled={!code.trim()}>
            Send
          </button>
        </form>
        <div class="account-actions">
          <button type="button" class="btn btn-small" onClick={() => act("cancel")}>
            Cancel
          </button>
        </div>
      </div>
    );
  }
  return (
    <div class="signin-box">
      <p class={state === "failed" || state === "bad" ? "accounts-said is-error" : ""}>{detail}</p>
      <div class="account-actions">
        {state === "ok" && onNext && (
          <button type="button" class="btn btn-primary" onClick={onNext}>
            Next
          </button>
        )}
        {(state === "missing" || state === "bad") && (
          <button type="button" class="btn btn-primary" onClick={() => act("start")}>
            Sign in to Claude
          </button>
        )}
        {state === "unknown" && (
          <button type="button" class="btn" onClick={() => act("check")}>
            Check again
          </button>
        )}
        {state === "failed" && (
          <button type="button" class="btn btn-primary" onClick={() => act("start")}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

/** In the browser no folder dialog can open, so the path is typed. */
function TypedFolder({ busy, send }: { busy: boolean; send: Send }) {
  const [folder, setFolder] = useState("");
  return (
    <form
      class="welcome-typed"
      onSubmit={(e) => {
        e.preventDefault();
        send({ type: "welcomeFolder", choice: "typed", folder: folder.trim() });
      }}
    >
      <label>
        Or type a folder's full path, like D:\Sagas
        <input type="text" value={folder} spellcheck={false} autocomplete="off" onInput={(e) => setFolder((e.target as HTMLInputElement).value)} />
      </label>
      <button type="submit" class="btn" disabled={busy || !folder.trim()}>
        Use this folder
      </button>
    </form>
  );
}

/** [Choose another folder…]: the Table's own dialog, or in the browser a box to type the path into. */
function ChooseAnother({ w, send, typing, setTyping }: { w: WelcomeInfo; send: Send; typing: boolean; setTyping: (on: boolean) => void }) {
  if (!w.canPick && typing) return <TypedFolder busy={w.busy} send={send} />;
  return (
    <button type="button" class="btn" disabled={w.busy} onClick={() => (w.canPick ? send({ type: "welcomeFolder", choice: "pick" }) : setTyping(true))}>
      Choose another folder…
    </button>
  );
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p class="welcome-problem" role="alert">
      {text}
    </p>
  ) : null;
}

function FolderStep({ w, send }: { w: WelcomeInfo; send: Send }) {
  const [typing, setTyping] = useState(false);
  // A new choice closes the typing box again.
  useEffect(() => setTyping(false), [w.chosen]);
  return (
    <>
      <h2>Where should your campaigns be kept?</h2>
      <p>This is your campaigns folder: each campaign gets its own folder inside it (or inside its Campaigns folder, when it has one). The Game Master can only read and write in the campaign being played.</p>
      {w.chosen === null ? (
        <>
          <p class="welcome-path">{w.suggested}</p>
          <div class="welcome-actions">
            <button type="button" class="btn btn-primary" disabled={w.busy} onClick={() => send({ type: "welcomeFolder", choice: "suggested" })}>
              Use this folder
            </button>
            {w.canPick && <ChooseAnother w={w} send={send} typing={typing} setTyping={setTyping} />}
          </div>
          {!w.canPick && <TypedFolder busy={w.busy} send={send} />}
        </>
      ) : (
        <>
          <p class="welcome-path">{w.chosen}</p>
          <p>{sagasFoundText(w.sagas)}</p>
          <div class="welcome-actions">
            <button type="button" class="btn btn-primary" disabled={w.busy} onClick={() => send({ type: "welcomeStep", step: "claude" })}>
              Next
            </button>
            <ChooseAnother w={w} send={send} typing={typing} setTyping={setTyping} />
          </div>
        </>
      )}
      <Problem text={w.problem} />
      <p class="welcome-small">Nothing in this folder is moved or deleted.</p>
    </>
  );
}

function RepairStep({ w, send }: { w: WelcomeInfo; send: Send }) {
  const [typing, setTyping] = useState(false);
  return (
    <>
      <h2>The campaigns folder cannot be found</h2>
      <p>
        The Table keeps your campaigns in <span class="welcome-path is-inline">{w.chosen ?? ""}</span>, but it cannot be found. If it is on a drive that is not
        plugged in, plug it in and press Try again. Or choose another folder.
      </p>
      <div class="welcome-actions">
        <button type="button" class="btn btn-primary" disabled={w.busy} onClick={() => send({ type: "welcomeFolder", choice: "retry" })}>
          Try again
        </button>
        <ChooseAnother w={w} send={send} typing={typing} setTyping={setTyping} />
      </div>
      <Problem text={w.problem} />
    </>
  );
}

function ClaudeStep({ signIn, problem, send }: { signIn: SignInInfo | null; problem: string | null; send: Send }) {
  const ok = signIn?.state === "ok";
  return (
    <>
      <h2>Sign in to Claude</h2>
      <p>Claude is the Game Master. It plays on this PC's Claude subscription; nothing is billed per reply.</p>
      <ClaudeSignInBox signIn={signIn} send={send} onNext={() => send({ type: "welcomeStep", step: "addons" })} />
      {!ok && <p class="welcome-small">The Game Master cannot play until Claude is signed in. You can sign in later under Accounts &amp; keys.</p>}
      {/* Moving on can fail too (the Table's settings could not be saved): say so here. */}
      <Problem text={problem} />
      <div class="welcome-actions">
        <button type="button" class="btn" onClick={() => send({ type: "welcomeStep", step: "folder" })}>
          Back
        </button>
        {!ok && (
          <button type="button" class="btn" onClick={() => send({ type: "welcomeStep", step: "addons" })}>
            Skip for now
          </button>
        )}
      </div>
    </>
  );
}

function AddonsStep({ state, problem, send }: { state: UiState; problem: string | null; send: Send }) {
  const addons = state.addons ?? [];
  const installing = addons.some((a) => a.status === "installing");
  return (
    <>
      <h2>Speech and pictures on this PC (optional)</h2>
      <p>You can add these now or later under Accounts &amp; keys. They download in the background; you can start playing meanwhile.</p>
      <div class="account">
        {addons.map((a) => (
          <AddonRow key={a.id} a={a} others={installing} send={send} />
        ))}
      </div>
      <p class="welcome-small">Pictures from Cloudflare and natural voices from Azure are free but need their own keys; set them up later under Accounts &amp; keys.</p>
      <p class="welcome-small">{PRIVACY_TEXT}</p>
      <div class="welcome-actions">
        <button type="button" class="btn" onClick={() => send({ type: "welcomeStep", step: "claude" })}>
          Back
        </button>
        <button type="button" class="btn btn-primary" onClick={() => send({ type: "welcomeStep", step: "done" })}>
          Start playing
        </button>
      </div>
      <Problem text={problem} />
    </>
  );
}

const STEP_NUMBER: Record<WelcomeInfo["step"], number> = { folder: 1, claude: 2, addons: 3 };

/** The first start on a new PC: where the sagas live, the Claude sign-in, then speech and pictures. Also the repair screen. */
export function WelcomeScreen({ state, send }: { state: UiState; send: Send }) {
  const w = state.welcome;
  if (!w) return null;
  return (
    <main class="welcome">
      <header class="welcome-head">
        <h1>Welcome to the Table</h1>
        {!w.repair && <p class="welcome-step">Step {STEP_NUMBER[w.step]} of 3</p>}
      </header>
      <section class="panel welcome-panel">
        {w.repair ? (
          <RepairStep w={w} send={send} />
        ) : w.step === "folder" ? (
          <FolderStep w={w} send={send} />
        ) : w.step === "claude" ? (
          <ClaudeStep signIn={state.signIn} problem={w.problem} send={send} />
        ) : (
          <AddonsStep state={state} problem={w.problem} send={send} />
        )}
      </section>
    </main>
  );
}
