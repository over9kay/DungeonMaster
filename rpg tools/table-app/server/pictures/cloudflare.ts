import fs from "node:fs";

/** A picture could not be made. The message is one plain sentence, safe to show the players. */
export class PictureError extends Error {}

export interface CloudflareKey {
  accountId: string;
  token: string;
}

/** Reads cloudflare.env. Null when the file is missing or not filled in. */
export function readKey(file: string): CloudflareKey | null {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
    if (m) values[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  const accountId = values.CLOUDFLARE_ACCOUNT_ID;
  const token = values.CLOUDFLARE_API_TOKEN;
  return accountId && token ? { accountId, token } : null;
}

export interface PictureRequest {
  prompt: string;
  /** A shorter prompt for the model on this PC, which reads only about the first 60 words. */
  localPrompt?: string;
  width: number;
  height: number;
  /** Reference pictures (JPEG bytes), e.g. hero portraits. */
  references: Buffer[];
  /** "fine": the bigger model that follows the description more closely, at about 14 times the cost. */
  quality?: "normal" | "fine";
  /** A hero's reference portrait: always painted by the quick painters, in the same file format. */
  portrait?: boolean;
}

// The one model on Cloudflare's free tier that is cheap enough (about 100 Neurons a picture),
// accepts reference pictures and did not refuse pulp prompts in the trial.
const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
// Its bigger sister: clearly more faithful to the prompt, about 1,400 Neurons a picture
// (some six a day on the free tier), so only for the few pictures that matter most.
const FINE_MODEL = "@cf/black-forest-labs/flux-2-klein-9b";
const TIMEOUT_MS = 90_000;

const MESSAGE = {
  notSetUp: "Pictures are not set up on this PC.",
  badKey: "The picture service did not accept the key in cloudflare.env.",
  usedUp: "Today's free pictures are used up. They come back tomorrow.",
  refused: "The picture service refused this picture.",
  unreachable: "The picture service could not be reached.",
  failed: "The picture service could not paint this picture.",
};

/** Makes pictures with Cloudflare Workers AI. The picture source is this one class: swap it to change service. */
export class CloudflarePainter {
  private readonly key: () => CloudflareKey | null;
  private readonly fetch: typeof fetch;

  constructor(deps: { key: () => CloudflareKey | null; fetch?: typeof fetch }) {
    this.key = deps.key;
    this.fetch = deps.fetch ?? ((...args) => fetch(...args));
  }

  get available(): boolean {
    return this.key() !== null;
  }

  async generate(req: PictureRequest): Promise<Buffer> {
    const key = this.key();
    if (!key) throw new PictureError(MESSAGE.notSetUp);

    const form = new FormData();
    form.append("prompt", req.prompt);
    form.append("width", String(req.width));
    form.append("height", String(req.height));
    req.references.forEach((bytes, i) => {
      form.append(`input_image_${i}`, new Blob([bytes as BlobPart], { type: "image/jpeg" }), `reference-${i}.jpg`);
    });

    let res: Response;
    try {
      res = await this.fetch(`https://api.cloudflare.com/client/v4/accounts/${key.accountId}/ai/run/${req.quality === "fine" ? FINE_MODEL : MODEL}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key.token}` },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new PictureError(MESSAGE.unreachable);
    }

    if (res.ok && (res.headers.get("content-type") ?? "").startsWith("image/")) {
      return Buffer.from(await res.arrayBuffer());
    }
    const body = (await res.json().catch(() => null)) as any;
    const image = body?.result?.image ?? body?.image;
    if (res.ok && typeof image === "string" && image.length > 0) return Buffer.from(image, "base64");

    // The service's own wording may echo request details, so it is only used to pick a sentence.
    const detail = JSON.stringify(body?.errors ?? "").toLowerCase();
    if (res.status === 401 || res.status === 403 || detail.includes("authentication")) throw new PictureError(MESSAGE.badKey);
    if (res.status === 429 || detail.includes("daily free allocation") || detail.includes("neurons")) throw new PictureError(MESSAGE.usedUp);
    if (detail.includes("nsfw") || detail.includes("safety") || detail.includes("flagged")) throw new PictureError(MESSAGE.refused);
    throw new PictureError(MESSAGE.failed);
  }
}
