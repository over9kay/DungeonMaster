import { useEffect, useMemo, useState } from "preact/hooks";
import type { SceneId } from "../shared/ambience.ts";
import type { ClientMsg } from "../shared/protocol.ts";
import { ambienceTarget, clampVolume, parseSoundOn, parseVolume, RESTORE_DELAY_MS } from "./ambience.ts";
import { AmbiencePlayer } from "./ambiencePlayer.ts";
import type { UiState } from "./store.ts";
import type { Speech } from "./useSpeech.ts";

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private browsing: the choice just does not survive a reload
  }
}

export interface Ambience {
  /** This window's Sound button. */
  on: boolean;
  setOn: (on: boolean) => void;
  /** This window's volume, 0..1. */
  volume: number;
  setVolume: (volume: number) => void;
  /** Picks the shared scene for every window; null for silence. */
  setScene: (scene: SceneId | null) => void;
}

/** The background sound of this window: its own on/off and volume, the shared scene, and the player. */
export function useAmbience(state: UiState, speech: Speech, send: (msg: ClientMsg) => boolean): Ambience {
  const [on, setOnState] = useState(() => parseSoundOn(stored("table.sound")));
  const [volume, setVolumeState] = useState(() => parseVolume(stored("table.soundVolume")));
  const player = useMemo(() => new AmbiencePlayer(), []);
  useEffect(() => () => player.dispose(), []);

  // Down at once when the GM starts to speak; back up only after a second of quiet,
  // so the sound does not pump between sentences.
  const [ducked, setDucked] = useState(false);
  useEffect(() => {
    if (speech.speaking) {
      setDucked(true);
      return;
    }
    const timer = window.setTimeout(() => setDucked(false), RESTORE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [speech.speaking]);

  const target = ambienceTarget({
    scene: state.scene,
    onTable: state.screen === "table",
    enabled: on,
    volume,
    speaker: speech.speaker,
    speaking: speech.speaking || ducked,
  });
  useEffect(() => player.sync(target), [target.scene, target.gain]);

  return {
    on,
    setOn: (value) => {
      setOnState(value);
      store("table.sound", value ? "1" : "0");
    },
    volume,
    setVolume: (value) => {
      const v = clampVolume(value);
      setVolumeState(v);
      store("table.soundVolume", String(v));
    },
    setScene: (scene) => void send({ type: "setScene", scene }),
  };
}
