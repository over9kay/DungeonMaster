// Shared by the table*.test.ts files: a fake GM, a Table with fake parts, and a throwaway campaigns folder per test.
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { GmOptions, GmSession } from "../server/gm.ts";
import { Table } from "../server/table.ts";
import type { ClientMsg, ServerMsg } from "../shared/protocol.ts";
import { PictureError, type PictureRequest } from "../server/pictures/cloudflare.ts";
import { loadPack, type Pack } from "../server/systems/registry.ts";
import type { NoteGame } from "../server/round.ts";

/** The games' packs as they are in the skill folder beside the program. */
/** The games' packs as they are in the skill folder beside the program. */
const REAL_SYSTEMS = path.resolve(import.meta.dirname, "..", "..", "GMSkill", "systems");
// WHILE STAGE 3 IS BUILT ONLY: the Lemuria pack in the skill folder is what the owner's shortcut plays, so it gets its
// look in the last commit. Until then the tests take the pack with fixtures/packs-next/bol/system.json laid over it.
const NEXT = path.join(import.meta.dirname, "fixtures", "packs-next");
function systemsWithNext(): string {
  if (!fs.existsSync(NEXT)) return REAL_SYSTEMS;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lemuria-systems-"));
  fs.cpSync(REAL_SYSTEMS, dir, { recursive: true });
  fs.cpSync(NEXT, dir, { recursive: true });
  return dir;
}
export const SYSTEMS_DIR = systemsWithNext();
const bol = loadPack(path.join(SYSTEMS_DIR, "bol"));
if (!bol.ok) throw new Error(bol.problem);
/** The Lemuria pack, and what the Table's notes need of it. */
export const BOL: Pack = bol.pack;
export const bolGame: NoteGame = { name: BOL.system.name, words: BOL.system.words, table: BOL.table };

export const fixture = fs.readFileSync(path.join(import.meta.dirname, "fixtures", "party-session1.md"), "utf8");
export const SAGA = "The Dreamwine of Urceb";

export class FakeGm extends EventEmitter {
  busy = false;
  sessionId: string | undefined;
  sent: string[] = [];
  stopped = 0;
  models: (string | null)[] = [];
  setModel(model: string | null) {
    this.models.push(model);
  }
  rewound: string[] = [];
  rewindTo(at: string) {
    this.rewound.push(at);
  }
  /** One whole GM turn: its words, then its end. */
  turn(text: string, at: string, complete = true) {
    const id = `gm-${at}`;
    this.emit("done", id, text);
    this.emit("turn", at, complete);
    return id;
  }
  constructor(public opts: GmOptions) {
    super();
    this.sessionId = opts.sessionId;
  }
  async send(prompt: string) {
    this.sent.push(prompt);
  }
  stop() {
    this.stopped++;
  }
}

export let root: string;
export let sent: ServerMsg[];
export let gms: FakeGm[];

export let painted: PictureRequest[];
/** The Table's dice in the tests: the values handed out in turn (3 when the list is empty). */
export let dice: number[];
const rng = () => (dice.length ? dice.shift()! : 3);

export const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]);

/** How a test makes the fake painter or the fake recycle bin fail, and sees what was thrown away. */
export interface Fakes {
  paintError: () => string | null;
  paintCrash: () => boolean;
  trashFails: () => boolean;
  trashed: () => string[];
}
export const noFakes: Fakes = { paintError: () => null, paintCrash: () => false, trashFails: () => false, trashed: () => [] };

export function makeTable(settings = { model: null as string | null, sendImmediately: false }, dataDir = path.join(root, "rpg tools"), fakes: Fakes = noFakes) {
  return new Table({
    root,
    undoDir: path.join(dataDir, "undo-history"),
    deletedDir: path.join(dataDir, "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings,
    rng,
    painter: {
      generate: async (req) => {
        if (fakes.paintCrash()) throw new Error("secret internal detail");
        const paintError = fakes.paintError();
        if (paintError) throw new PictureError(paintError);
        painted.push(req);
        return JPEG;
      },
    },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
    trash: async (dir) => {
      if (fakes.trashFails()) throw new Error("recycle bin unavailable");
      fakes.trashed().push(dir);
      fs.rmSync(dir, { recursive: true });
    },
  });
}

export function tableWithSwitch(state: { source: string; note: string | null; metered: boolean }) {
  return new Table({
    root,
    undoDir: path.join(root, "rpg tools", "undo-history"),
    deletedDir: path.join(root, "rpg tools", "deleted campaigns"),
    skillsDir: "C:\\skills",
    systemsDir: SYSTEMS_DIR,
    settings: { model: null, sendImmediately: false },
    painter: {
      available: true,
      generate: async (req) => (painted.push(req), JPEG),
      info: () => ({ source: state.source as any, cloudflare: true, local: true }),
      setSource: (s) => void (state.source = s),
      takeNote: () => {
        const n = state.note;
        state.note = null;
        return n;
      },
      metered: () => state.metered,
    },
    makeGm: (opts) => {
      const gm = new FakeGm(opts);
      gms.push(gm);
      return gm as unknown as GmSession;
    },
    broadcast: (msg) => sent.push(structuredClone(msg)),
  });
}

export const start = (over: Partial<Extract<ClientMsg, { type: "startEvening" }>> = {}): ClientMsg => ({
  type: "startEvening",
  folder: SAGA,
  newSaga: null,
  copyHeroesFrom: null,
  heroes: ["Bear", "Wolf"],
  newPlayers: [],
  resume: false,
  ...over,
});

export const last = <T extends ServerMsg["type"]>(type: T) =>
  sent.filter((m) => m.type === type).at(-1) as Extract<ServerMsg, { type: T }> | undefined;

export const kennels = {
  title: "The Kennels",
  width: 8,
  height: 6,
  areas: [{ id: "cell", name: "The cell", terrain: "stone", x: 1, y: 1, w: 2, h: 2 }],
  tokens: [{ id: "bear", name: "Bear", kind: "hero", x: 1, y: 1 }],
};

/** Each test gets a fresh campaigns folder with one saga in it. Call it from beforeEach. */
export function resetTable() {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "table-root-"));
  fs.mkdirSync(path.join(root, SAGA));
  fs.writeFileSync(path.join(root, SAGA, "party.md"), fixture);
  fs.writeFileSync(path.join(root, SAGA, "chronicle.md"), "CHRONICLE");
  sent = [];
  gms = [];
  painted = [];
  dice = [];
}
