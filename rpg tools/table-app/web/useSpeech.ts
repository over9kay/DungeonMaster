import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { GROUP_LANE, type ClientMsg, type ServerMsg } from "../shared/protocol.ts";
import { Recorder, transcribe, VoicePlayer } from "./speechClient.ts";
import { appendSpoken, setTalk, setTalkNote, type UiState } from "./store.ts";
import { endsRecording, laneForKeyDown } from "./talkKeys.ts";
import { enqueue, initialVoice, next, resetVoice, setEnabled, setHeld, type VoiceState } from "./voiceQueue.ts";

type SetState = (update: (s: UiState) => UiState) => void;

const MIN_SECONDS = 0.4;
const MAX_SECONDS = 60;
const SPEED_MIN = 0.7;
const SPEED_MAX = 1.4;

function remembered(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private browsing: the choice just does not survive a reload
  }
}

export interface Speech {
  ready: boolean;
  reason: string;
  voiceOn: boolean;
  setVoiceOn: (on: boolean) => void;
  speed: number;
  setSpeed: (speed: number) => void;
  micOn: boolean;
  setMicOn: (on: boolean) => void;
  startTalk: (laneId: number) => void;
  stopTalk: () => void;
  /** The GM voice is reading a sentence aloud or one is waiting, or a player is talking into the microphone:
   *  the background sound is turned down. */
  speaking: boolean;
  /** This tab is the one that reads aloud (and plays the background sound). */
  speaker: boolean;
  /** Feed every server message through here. */
  onServer: (msg: ServerMsg) => void;
}

/** All speech behaviour of the Table window: GM voice, speed, microphone and talk keys. */
export function useSpeech(state: UiState, setState: SetState, send: (msg: ClientMsg) => boolean): Speech {
  const ready = state.speech.status === "ready";
  const [voiceWanted, setVoiceWanted] = useState(() => remembered("table.voice", "0") === "1");
  const [micWanted, setMicWanted] = useState(() => remembered("table.mic", "0") === "1");
  const [speed, setSpeedState] = useState(() => {
    const n = Number(remembered("table.voiceSpeed", "1"));
    return Number.isFinite(n) ? Math.min(SPEED_MAX, Math.max(SPEED_MIN, n)) : 1;
  });
  const [voice, setVoice] = useState<VoiceState>(initialVoice);

  // A guest listens; the microphone is the host's (the Table takes no recording from a guest).
  const micOn = micWanted && ready && !state.guest;
  const latest = useRef({ state, micOn });
  latest.current = { state, micOn };

  const player = useMemo(() => new VoicePlayer(() => setVoice(next)), []);
  const recorder = useMemo(() => new Recorder(), []);
  /** The talk in progress, from key down until its text has arrived. */
  const talk = useRef<{ laneId: number; recording: boolean; released: boolean; timer: number } | null>(null);

  // Only one browser tab reads aloud, otherwise two tabs would speak every sentence together.
  // The lock is held for as long as this tab lives; when it closes, another tab takes over.
  const [speaker, setSpeaker] = useState(() => !("locks" in navigator));
  useEffect(() => {
    if (!("locks" in navigator)) return;
    void navigator.locks.request("lemuria-table-voice", () => {
      setSpeaker(true);
      return new Promise<void>(() => {});
    });
  }, []);

  // A page opened again with the voice still switched on: a phone lets it sound only after the first touch.
  useEffect(() => {
    if (!voiceWanted) return;
    const touched = () => player.unlock();
    window.addEventListener("pointerdown", touched, { once: true });
    return () => window.removeEventListener("pointerdown", touched);
  }, [voiceWanted]);

  // The voice is on only while it is wanted and speech works; it comes back by itself.
  useEffect(() => setVoice((v) => setEnabled(v, voiceWanted && ready && speaker)), [voiceWanted, ready, speaker]);
  useEffect(() => player.sync(voice, speed), [voice, speed]);
  // Nobody at a table: silence, and let go of the microphone.
  useEffect(() => {
    if (state.screen !== "table") {
      setVoice(resetVoice);
      recorder.release();
    }
  }, [state.screen]);

  const finishTalk = (note?: string) => {
    const t = talk.current;
    if (!t) return;
    window.clearTimeout(t.timer);
    talk.current = null;
    setState((s) => setTalkNote(setTalk(s, null), note ? { laneId: t.laneId, text: note } : null));
    setVoice((v) => setHeld(v, false));
  };

  const stopTalk = async () => {
    const t = talk.current;
    if (!t || t.released) return;
    t.released = true;
    // Let go before the microphone was ready (or while the browser was still asking for
    // permission): call the attempt off now, so no lane can stay on "Listening…".
    if (!t.recording) return finishTalk();
    const result = await recorder.stop();
    if (!result || result.seconds < MIN_SECONDS) return finishTalk("Hold the key while you speak.");
    setState((s) => setTalk(s, { laneId: t.laneId, phase: "working" }));
    try {
      const text = (await transcribe(result.blob, t.laneId)).trim();
      if (!text) return finishTalk("Nothing understood. Try again.");
      setState((s) => appendSpoken(s, t.laneId, text));
      const now = latest.current.state;
      if (now.sendImmediately && !now.busy) {
        const lane = t.laneId === GROUP_LANE.id ? GROUP_LANE : now.lanes.find((l) => l.id === t.laneId);
        const full = `${(now.round[t.laneId] ?? "").trim()} ${text}`.trim();
        if (lane && send({ type: "sendRound", entries: [{ laneId: lane.id, label: lane.label, text: full }], only: true })) {
          setState((s) => ({ ...s, round: { ...s.round, [t.laneId]: "" } }));
        }
      }
      finishTalk();
    } catch {
      finishTalk("Speech is not available right now.");
    }
  };

  const startTalk = async (laneId: number) => {
    if (!latest.current.micOn || talk.current || latest.current.state.screen !== "table") return;
    if (laneId !== GROUP_LANE.id && !latest.current.state.lanes.some((l) => l.id === laneId)) return;
    const t = { laneId, recording: false, released: false, timer: 0 };
    talk.current = t;
    setVoice((v) => setHeld(v, true));
    setState((s) => setTalkNote(setTalk(s, { laneId, phase: "listening" }), null));
    const ok = await recorder.start();
    if (talk.current !== t) {
      // The attempt was called off while the microphone was starting: discard what just began.
      if (ok) void recorder.stop();
      return;
    }
    if (!ok) {
      setMicOn(false);
      return finishTalk("The browser did not get the microphone. Allow it in the address bar, then switch the Mic on again.");
    }
    t.recording = true;
    t.timer = window.setTimeout(() => void stopTalk(), MAX_SECONDS * 1000);
  };

  const setMicOn = (on: boolean) => {
    setMicWanted(on);
    remember("table.mic", on ? "1" : "0");
    if (!on) recorder.release();
  };

  // Talk keys 1-6, and anything that should end a recording.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const lane = laneForKeyDown(
        {
          code: e.code,
          repeat: e.repeat,
          ctrl: e.ctrlKey,
          alt: e.altKey,
          meta: e.metaKey,
          targetTag: target?.tagName ?? "BODY",
          targetType: target instanceof HTMLInputElement ? target.type : "",
          targetEditable: target?.isContentEditable ?? false,
        },
        {
          micOn: latest.current.micOn,
          // Talk keys exist only at the table itself: not on the start page, and not while a
          // picture or a character sheet is open on top.
          laneIds:
            latest.current.state.screen === "table" && !document.querySelector(".modal-backdrop, .voice-panel:not(.settings-panel, .help-menu)")
              ? [GROUP_LANE.id, ...latest.current.state.lanes.map((l) => l.id)]
              : [],
          activeLane: talk.current?.laneId ?? null,
        },
      );
      if (lane === null) {
        // Space held for the group microphone repeats: it must not scroll the page or press a button.
        if (e.code === "Space" && talk.current?.laneId === GROUP_LANE.id) e.preventDefault();
        return;
      }
      e.preventDefault();
      void startTalk(lane);
    };
    const up = (e: KeyboardEvent) => {
      if (!endsRecording(e.code, talk.current?.laneId ?? null)) return;
      // Letting go of Space must not also "click" a button that happens to have the focus.
      e.preventDefault();
      void stopTalk();
    };
    const away = () => void stopTalk();
    const hidden = () => document.hidden && void stopTalk();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  return {
    ready,
    reason: state.speech.reason,
    voiceOn: voiceWanted && ready,
    setVoiceOn: (on) => {
      // Pressed by a finger: the moment a phone lets a page make sound from then on.
      if (on) player.unlock();
      setVoiceWanted(on);
      remember("table.voice", on ? "1" : "0");
    },
    speed,
    setSpeed: (value) => {
      const clamped = Math.min(SPEED_MAX, Math.max(SPEED_MIN, value));
      setSpeedState(clamped);
      remember("table.voiceSpeed", String(clamped));
    },
    micOn,
    setMicOn,
    startTalk: (laneId) => void startTalk(laneId),
    stopTalk: () => void stopTalk(),
    speaking: voice.playing !== null || voice.queue.length > 0 || voice.held,
    speaker,
    onServer: (msg) => {
      if (msg.type === "say") setVoice((v) => enqueue(v, msg));
      else if (msg.type === "campaigns") setVoice(resetVoice);
    },
  };
}
