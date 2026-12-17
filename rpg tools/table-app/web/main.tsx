import { render } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useAmbience } from "./useAmbience.ts";
import { useSpeech, type Speech } from "./useSpeech.ts";
import type { ClientMsg } from "../shared/protocol.ts";
import { SetupScreen } from "./components/SetupScreen.tsx";
import { SheetModal } from "./components/SheetModal.tsx";
import { TableScreen } from "./components/TableScreen.tsx";
import { WelcomeScreen } from "./components/WelcomeScreen.tsx";
import { connect } from "./socket.ts";
import { applyServer, initialState, type UiState } from "./store.ts";
import { setPageLook } from "./look.ts";
import "./themes/torchlit.css";
import "./themes/lantern.css";
import "./themes/neon.css";
import "./styles.css";

/** A guest who came by an invitation says what they are called: the name the host and the other players see. */
function NameStep({ send }: { send: (msg: ClientMsg) => boolean }) {
  const [name, setName] = useState(() => localStorage.getItem("table.guestName") ?? "");
  const say = (value: string) => {
    const said = value.trim();
    if (!said) return;
    localStorage.setItem("table.guestName", said);
    send({ type: "name", name: said });
  };
  // A page that comes back (a phone that slept) says the name it said before.
  useEffect(() => say(name), []);
  return (
    <form
      class="connecting name-step"
      onSubmit={(e) => {
        e.preventDefault();
        say(name);
      }}
    >
      <h1>The Table</h1>
      <label>
        Your own name, not your hero's. You choose a hero once the evening starts.
        <input type="text" value={name} maxLength={24} autoFocus autocomplete="given-name" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </label>
      <button type="submit" class="btn btn-primary" disabled={!name.trim()}>
        Join the table
      </button>
    </form>
  );
}

function App() {
  const [state, setState] = useState<UiState>(initialState);
  const [online, setOnline] = useState(false);
  const speechRef = useRef<Speech | null>(null);
  const socket = useMemo(
    () =>
      connect((msg) => {
        setState((s) => applyServer(s, msg));
        speechRef.current?.onServer(msg);
      }, setOnline),
    [],
  );
  const send = (msg: ClientMsg) => socket.send(msg);
  const speech = useSpeech(state, setState, send);
  speechRef.current = speech;
  // Made here, not at the table, so the sound can still fade out after leaving it.
  const ambience = useAmbience(state, speech, send);

  // Quit: the tab closes itself where the browser allows that; otherwise the goodbye page stays.
  useEffect(() => {
    if (state.screen === "closed" && !state.guest) window.close();
  }, [state.screen, state.guest]);

  // The look of a running evening. Before one, the start page sets the look of the campaign that is picked.
  useEffect(() => {
    if (state.look) setPageLook(state.look);
  }, [state.look]);

  useEffect(() => {
    document.title = state.saga ? `${state.saga} – The Table` : "The Table";
  }, [state.saga]);

  return (
    <>
      {!online && state.screen !== "connecting" && state.screen !== "closed" && (
        <div class="offline" role="status">
          {state.guest ? "Lost contact with the Table. Your host's PC may be off, or the Table closed. Trying again…" : "Lost contact with the Table. Is the black window still open? Trying again…"}
        </div>
      )}
      {state.askName && <NameStep send={send} />}
      {state.screen === "connecting" && !state.askName && (
        <div class="connecting">
          <h1>The Table</h1>
          <p>Setting the table…</p>
        </div>
      )}
      {state.screen === "closed" && (
        <div class="connecting">
          <h1>The Table</h1>
          <p>{state.guest ? "Your host has closed the Table. This page comes back by itself when it opens again." : "The Table is closed. You can close this tab."}</p>
        </div>
      )}
      {/* A new PC (or a campaigns folder that cannot be found) gets the welcome before the start page. */}
      {/* A guest never sees the host's start page: only that no evening is being played yet. */}
      {state.screen === "setup" && state.guest && (
        <div class="connecting">
          <h1>The Table</h1>
          <p>No evening is being played yet. This page fills by itself as soon as your host starts one.</p>
          <p class="guest-who">You are here as {state.guest}.</p>
        </div>
      )}
      {state.screen === "setup" && !state.guest && (state.welcome ? <WelcomeScreen state={state} send={send} /> : <SetupScreen state={state} send={send} speech={speech} online={online} />)}
      {state.screen === "table" && <TableScreen state={state} setState={setState} send={send} speech={speech} ambience={ambience} />}
      {state.screen === "table" && state.openSheet !== null && <SheetModal state={state} setState={setState} send={send} />}
    </>
  );
}

render(<App />, document.getElementById("app")!);
