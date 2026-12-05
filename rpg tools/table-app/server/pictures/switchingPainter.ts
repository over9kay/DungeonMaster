import type { PicturesInfo, PictureSource } from "../../shared/protocol.ts";
import { PictureError, type PictureRequest } from "./cloudflare.ts";

export type { PictureSource } from "../../shared/protocol.ts";

// With "claude" the GM draws the scenes itself; only hero portraits still come to a painter, as in automatic.
const SOURCES: PictureSource[] = ["auto", "cloudflare", "cloudflareFine", "local", "chatgpt", "claude"];
const CHAT_WAIT = "ChatGPT is painting this one. It takes a minute or two.";
const CLOUD_PAUSE_MS = 30 * 60 * 1000;

/** Paints with Cloudflare, with this PC, or with Cloudflare first and this PC when that fails. */
export class SwitchingPainter {
  private source: PictureSource;
  private note: string | null = null;
  private readonly cloud: { readonly available: boolean; generate(req: PictureRequest): Promise<Buffer> };
  private readonly local: { readonly installed: boolean; generate(req: PictureRequest): Promise<Buffer> };
  /** The slow, best painter on the ChatGPT sign-in. Absent when it is not installed. */
  private readonly chat: { readonly installed: boolean; generate(req: PictureRequest): Promise<Buffer> } | null;
  private readonly onSource: (source: PictureSource) => void;
  private readonly now: () => number;

  constructor(opts: {
    source: PictureSource;
    cloud: SwitchingPainter["cloud"];
    local: SwitchingPainter["local"];
    chat?: NonNullable<SwitchingPainter["chat"]>;
    onSource?: (source: PictureSource) => void;
    now?: () => number;
  }) {
    this.now = opts.now ?? (() => Date.now());
    this.source = SOURCES.includes(opts.source) ? opts.source : "auto";
    this.cloud = opts.cloud;
    this.local = opts.local;
    this.chat = opts.chat ?? null;
    this.onSource = opts.onSource ?? (() => {});
  }

  get available(): boolean {
    return this.cloud.available || this.local.installed || this.chatInstalled;
  }

  private get chatInstalled(): boolean {
    return this.chat?.installed === true;
  }

  info(): PicturesInfo {
    return { source: this.source, cloudflare: this.cloud.available, local: this.local.installed, chatgpt: this.chatInstalled };
  }

  /** ChatGPT paints everything when it is the chosen source, and the fine pictures in automatic. */
  private usesChat(req: { quality?: string; portrait?: boolean }): boolean {
    if (!this.chatInstalled || req.portrait || this.now() < this.chatPausedUntil) return false;
    return this.source === "chatgpt" || (this.source === "auto" && req.quality === "fine");
  }

  /** Something to tell the players before a picture that will take long. */
  waitNote(req: { quality?: string; portrait?: boolean }): string | null {
    return this.usesChat(req) ? CHAT_WAIT : null;
  }

  private chatPausedUntil = 0;

  setSource(source: PictureSource): void {
    if (!SOURCES.includes(source)) return;
    this.source = source;
    // Choosing again is a fresh start: Cloudflare gets another try.
    this.pausedUntil = 0;
    this.chatPausedUntil = 0;
    this.onSource(source);
  }

  /** In automatic: Cloudflare said its allowance is used up, and is left alone until this time. */
  private pausedUntil = 0;

  private get cloudPaused(): boolean {
    return this.now() < this.pausedUntil;
  }

  /** True when the next picture is expected to come out of Cloudflare's daily allowance. */
  metered(): boolean {
    if (this.source === "chatgpt" && this.usesChat({})) return false;
    return this.source === "cloudflare" || this.source === "cloudflareFine" || (this.source !== "local" && this.cloud.available && !this.cloudPaused);
  }

  /** Something the players should be told about the last picture, once. */
  takeNote(): string | null {
    const note = this.note;
    this.note = null;
    return note;
  }

  async generate(req: PictureRequest): Promise<Buffer> {
    this.note = null;
    if (this.usesChat(req)) {
      try {
        return await this.chat!.generate(req);
      } catch (err) {
        // ChatGPT could not: one of the quick painters takes over, and the players are told.
        if (!(err instanceof PictureError) || !(this.cloud.available || this.local.installed)) throw err;
        if (/used up|signed in/i.test(err.message)) this.chatPausedUntil = this.now() + CLOUD_PAUSE_MS;
        const bytes = await this.quick(req);
        this.note = `${err.message} This one was painted by the quick painter instead.`;
        return bytes;
      }
    }
    if (this.source === "cloudflare") return this.cloud.generate(req);
    // Cloudflare's bigger model for every picture; a hero's portrait stays with the simple one.
    if (this.source === "cloudflareFine") return this.cloud.generate(req.portrait ? req : { ...req, quality: "fine" });
    if (this.source === "local") return this.local.generate(req);
    return this.quick(req);
  }

  /** Cloudflare, and this PC when Cloudflare cannot. */
  private async quick(req: PictureRequest): Promise<Buffer> {
    if (!this.cloud.available || (this.cloudPaused && this.local.installed)) return this.local.generate(req);
    try {
      return await this.cloud.generate(req);
    } catch (err) {
      if (!(err instanceof PictureError) || !this.local.installed) throw err;
      // An empty allowance stays empty: do not ask again (and wait for the answer) before every
      // picture, and do not repeat the note. A passing failure is simply tried again next time.
      if (/used up/i.test(err.message)) this.pausedUntil = this.now() + CLOUD_PAUSE_MS;
      const bytes = await this.local.generate(req);
      this.note = `${err.message} This one was painted on this PC instead.`;
      return bytes;
    }
  }
}
