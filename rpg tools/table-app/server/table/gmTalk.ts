// Talking to the Game Master: listening to what it writes, its first words of an evening, the players' rounds, and
// what happens when its memory of the evening is gone.
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { GROUP_LANE, type RoundEntry, type ClientMsg } from "../../shared/protocol.ts";
import { SpeechStream, type Utterance } from "../voice/speechStream.ts";
import { PROVIDER_NAME, providerOf, type GmProvider } from "../gm/gmProvider.ts";
import { statusWords } from "../../shared/sheet.ts";
import { statusPattern } from "../voice/speechFilter.ts";
import { formatRound, openingPrompt } from "./round.ts";
import { describeBoard, describeStaying, hasAnything } from "./fightBoard.ts";
import { stepsOf } from "../tools/dice.ts";
import { afterFor } from "../../shared/dice.ts";
import { untoldLine } from "./untold.ts";
import { isNews } from "./dice.ts";
import type { Evening } from "./evening.ts";
import { drawnByGm, NOW_DRAWN, NOW_PAINTED } from "./pictures.ts";
import { historyDir, onTurnEnd, points, WENT_BACK, type GoBackHost } from "./goBack.ts";
import type { TableDeps } from "../table.ts";
import { characterVoice, isNarratorOrHero } from "./voices.ts";

/** What talking to the GM needs from the Table besides the evening itself. */
export interface TalkHost extends GoBackHost {
  /** Whether the people of the story speak in voices of their own. */
  characterVoices(): boolean;
  announceVoices(): void;
  announceModels(): void;
}

/** Said to the players when Claude no longer has its memory of the saved evening. */
export const LOST_MEMORY =
  "The Game Master's memory of the earlier play is no longer on this PC (Claude keeps it for a limited time). It now reads the campaign's record and carries on from there. Nothing of the campaign is lost; going back to an earlier point is possible again from its next reply.";

/** Said to a GM that remembers the campaign's folder at another path. */
const movedLine = (campaignPath: string, campaign: string) =>
  `(Table: the ${campaign}'s folder has moved since we last played. It is now \`${campaignPath}\` inside the working folder, and its old path no longer exists. Use the new path for every file from now on.)`;

/** Said when another AI takes over an evening: it has no memory of it yet, and starts with a recap. */
export function otherGmLine(provider: GmProvider, campaign: string): string {
  return `The Game Master is now played by ${PROVIDER_NAME[provider]}. It has no memory of this evening yet, so its next reply starts with a short recap from the ${campaign}'s record. Points to go back to before now are gone.`;
}

/** The first words to the GM. One without its memory is also told what is on screen; one with its memory still knows. */
export function openingFor(e: Evening, o: { resume: boolean; noMemory: boolean; lastTranscript: string | null; isNewSaga: boolean }): string {
  const board = e.scene && o.noMemory && hasAnything(e.board, e.scene) ? describeBoard(e.scene, e.board, e.game.words) : null;
  // Otherwise only the hero conditions left from before are named (the board text already has them).
  const conditions = board || !e.scene ? null : describeStaying(e.scene, e.board);
  return openingPrompt({ resume: o.resume, noMemory: o.noMemory, lastTranscript: o.lastTranscript, lanes: e.lanes, isNewSaga: o.isNewSaga, board, conditions, campaign: e.game.words.campaign });
}

/** Listens to a GM for this evening: its words go to the windows, the saved evening and the voice. */
export function wireGm(host: TalkHost, e: Evening): void {
  const { broadcast } = host.deps;
  const say = (gmId: string, stream: SpeechStream, utterances: Utterance[]) => {
    // A hint comes before the character's first words, so it is taken first.
    let castChanged = false;
    for (const hint of stream.takeHints()) if (!isNarratorOrHero(e, hint.name)) castChanged = e.cast.hint(hint) || castChanged;
    for (const u of utterances) {
      e.lang = u.lang;
      // The voice is looked up now, so a narrator chosen a moment ago is never a character's voice.
      const cast = u.speaker ? characterVoice(host.deps, e, u.speaker, u.lang, host.characterVoices()) : { voice: null, changed: false };
      castChanged ||= cast.changed;
      broadcast({ type: "say", gmId, seq: ++e.saySeq, text: u.text, lang: u.lang, ...(u.speaker ? { speaker: u.speaker } : {}), ...(cast.voice ? { voice: cast.voice } : {}) });
    }
    if (castChanged) host.announceVoices();
  };
  const streamFor = (id: string) => {
    let stream = e.streams.get(id);
    if (!stream) e.streams.set(id, (stream = new SpeechStream(e.lang, statusPattern(statusWords(e.sheet)))));
    return stream;
  };
  e.gm.on("delta", (id, text) => {
    const full = (e.partial.get(id) ?? "") + text;
    e.partial.set(id, full);
    e.store.upsertGm(id, full, false);
    broadcast({ type: "gmDelta", id, text });
    const stream = streamFor(id);
    say(id, stream, stream.push(text));
  });
  e.gm.on("done", (id, text) => {
    // A message that never streamed is fed to the voice whole; otherwise only its tail is left.
    const streamed = e.streams.has(id);
    const stream = streamFor(id);
    const rest = streamed ? stream.end() : [...stream.push(text), ...stream.end()];
    e.streams.delete(id);
    e.partial.delete(id);
    e.store.upsertGm(id, text, true);
    broadcast({ type: "gmDone", id, text });
    say(id, stream, rest);
  });
  e.gm.on("busy", (busy) => {
    if (busy) e.picturesThisTurn = e.mapsThisTurn = 0;
    broadcast({ type: "busy", busy });
  });
  e.gm.on("session", (id) => e.store.setSession(id, e.gm.provider ?? "claude"));
  // Noted here and acted on in sendToGm, once the failed reply has fully ended.
  e.gm.on("lostMemory", () => {
    e.lostMemory = true;
  });
  e.gm.on("turn", (at, complete) => {
    // The GM wrote something: a request for a recap has reached it, and this run's own transcript now holds play.
    if (at !== null) {
      e.recapOwed = false;
      e.store.clearRecapFrom();
    }
    // A whole reply to a prompt that said where the campaign's folder is now: it need not be told again.
    if (complete && e.movedOwed) {
      e.movedOwed = false;
      e.store.setCampaignPath(e.campaignPath);
    }
    onTurnEnd(host, e, at, complete);
  });
  // With "usual" chosen, the GM itself reveals which model that is; the menu then names it.
  e.gm.on("model", (model) => {
    if (host.deps.models?.noteUsual?.(model)) host.announceModels();
  });
  e.gm.on("error", (text) => host.appendItem(e, { kind: "notice", id: randomUUID(), level: "error", text: withOtherGm(host.deps, e, text) }));
}

/**
 * When Claude's limit is reached and another AI can play on this PC, the players are told they may switch. (Google's
 * and ChatGPT's own sentences already say that another GM can be chosen.)
 */
function withOtherGm(deps: TableDeps, e: Evening, text: string): string {
  const provider = e.gm.provider ?? "claude";
  if (provider !== "claude" || !/usage limit/i.test(text)) return text;
  const options = deps.models?.info().options ?? [];
  const ready = (ai: GmProvider) => options.some((o) => providerOf(o.id) === ai && !o.disabled);
  const others = [ready("google") ? "a Google model" : null, ready("chatgpt") ? "a ChatGPT model" : null].filter((o) => o !== null);
  return others.length ? `${text} Or choose ${others.join(" or ")} in the GM menu under Settings to play on now; it starts with a short recap.` : text;
}

/**
 * Sends the GM its next prompt. When Claude turns out to have lost its memory of the evening, the GM is asked
 * again at once, this time to read the saga's record first: `withoutMemory` gives the prompt for that.
 */
export async function sendToGm(host: TalkHost, e: Evening, prompt: string, withoutMemory?: () => string): Promise<void> {
  // What a GM without its memory is sent instead: the request to read the saga's record, then the prompt itself
  // (an opening has its own words for that). The evening being resumed is named until this run has play of its own.
  const recap = () =>
    withoutMemory?.() ??
    `${openingFor(e, { resume: true, noMemory: true, lastTranscript: e.store.state?.recapFrom ?? (e.store.state?.transcriptFile || null), isNewSaga: false })}\n${prompt}`;
  try {
    await e.gm.send(e.recapOwed ? recap() : (e.movedOwed ? `${movedLine(e.campaignPath, e.game.words.campaign)}\n` : "") + prompt);
    if (!e.lostMemory || !host.isCurrent(e)) return;
    e.lostMemory = false;
    e.recapOwed = true;
    // The conversation that starts now is told today's path with its first words.
    e.movedOwed = false;
    // The points to go back to belong to the lost memory: none of them can be returned to any more.
    e.store.forgetSession();
    e.store.setCampaignPath(e.campaignPath);
    try {
      fs.rmSync(historyDir(host.deps, e.folder), { recursive: true, force: true });
    } catch (err) {
      // Only tidying: the copies are of no use any more, and the recap must go out whether or not they could be removed.
      console.error("The copies for going back could not be removed:", err);
    }
    host.deps.broadcast({ type: "points", points: points(e) });
    host.appendItem(e, { kind: "notice", id: randomUUID(), level: "info", text: LOST_MEMORY });
    await e.gm.send(recap());
    // Lost twice in a row cannot happen (the second try resumes nothing); never loop on it.
    e.lostMemory = false;
  } catch (err) {
    if (!host.isCurrent(e)) return;
    const reason = err instanceof Error && err.message === "busy" ? "The GM is still answering." : "The GM could not be reached.";
    host.appendItem(e, { kind: "notice", id: randomUUID(), level: "error", text: reason });
  }
}

/** The players' round goes to the GM, with the rolls that wait in their boxes and what changed on screen since its last reply. */
export async function sendRound(host: TalkHost, e: Evening | null, entries: Extract<ClientMsg, { type: "sendRound" }>["entries"], only = false): Promise<void> {
  if (!e) return;
  // Labels come from the server's own lanes, never from the browser; so do the dice (each lane's waiting rolls, once).
  const pending = e.store.state?.pendingRolls ?? [];
  const withRolls = new Set<number>();
  const clean = (Array.isArray(entries) ? entries : []).flatMap((entry): RoundEntry[] => {
    const lane = entry?.laneId === GROUP_LANE.id ? GROUP_LANE : e.lanes.find((l) => l.id === entry?.laneId);
    if (!lane) return [];
    const text = typeof entry?.text === "string" ? entry.text.trim() : "";
    // (A roll the GM has read and that still stands open goes again only when something was done to it since.)
    const rolls = lane.id !== GROUP_LANE.id && !withRolls.has(lane.id) ? pending.filter((r) => r.laneId === lane.id && isNews(r)) : [];
    if (rolls.length) withRolls.add(lane.id);
    if (!text && !rolls.length) return [];
    return [{ laneId: lane.id, label: lane.label, text, ...(rolls.length ? { rolls } : {}) }];
  });
  clean.sort((a, b) => a.laneId - b.laneId);
  const prompt = formatRound(clean);
  if (prompt === null) return;
  if (e.gm.busy) {
    // The rolls and the untold changes stay for the next try.
    host.deps.broadcast({
      type: "notice",
      item: { kind: "notice", id: randomUUID(), level: "error", text: "The GM is still answering." },
    });
    return;
  }
  host.appendItem(e, { kind: "players", id: randomUUID(), entries: clean });
  // What stays in the boxes: rolls of players who sent nothing, and, where the game lets something be done to a roll
  // late (an invoke once the GM has named the opposition), the rolls just sent, marked as read. A roll that was read
  // before is gone with this round, changed (it went again) or not. A round sent for one player alone (send at
  // once) leaves the others' read rolls open: their window ends with a round of their own or of the whole table.
  const left = pending.flatMap((r) => {
    if (r.laneId === null || !withRolls.has(r.laneId)) {
      const mine = r.laneId !== null && clean.some((en) => en.laneId === r.laneId);
      return r.sent !== undefined && !isNews(r) && (!only || mine) ? [] : [r];
    }
    if (r.sent !== undefined) return [];
    return afterFor(e.dice, r.roll).some((a) => a.late) ? [{ ...r, sent: stepsOf(r).length }] : [];
  });
  if (left.length !== pending.length || left.some((r, i) => r !== pending[i])) {
    e.store.setPendingRolls(left);
    host.deps.broadcast({ type: "pendingRolls", rolls: e.store.state?.pendingRolls ?? [] });
  }
  // Changes made with the buttons since the GM's last reply.
  const told = untoldLine(e.store.takeUntold());
  // After going back, the GM's memory is cut at its next reply; it is told why the files changed.
  const back = e.store.state?.resumeAt ? `${WENT_BACK}\n` : "";
  // The Pictures switch can change in the middle of an evening: the GM is told once, with the next round.
  const drawn = drawnByGm(host.deps);
  // After resuming, what the GM last heard is not known (the switch may have changed in between): it is said afresh.
  const note = e.canPaint && drawn !== e.toldDrawn ? `${drawn ? NOW_DRAWN : NOW_PAINTED}\n` : "";
  e.toldDrawn = drawn;
  await sendToGm(host, e, back + note + (told ? `${told}\n` : "") + prompt);
}
