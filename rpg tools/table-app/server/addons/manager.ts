import type { AddonInfo } from "../../shared/protocol.ts";
import { ADDONS, InstallError } from "./install.ts";
import { addonDir, type AddonId, type Located } from "./locate.ts";

export interface AddonManagerDeps {
  addons: string;
  /** True when this PC has an NVIDIA graphics card. */
  nvidia: boolean;
  locate: (id: AddonId) => Located | null;
  install: (id: AddonId, onStep: (text: string, n: number, total: number) => void) => Promise<void>;
  /** Deletes an add-on's folder. */
  remove: (dir: string) => void;
  onChange: (list: AddonInfo[]) => void;
  /** An add-on was installed or removed: its helper starts or stops. */
  onInstalled: (id: AddonId) => void;
  onRemoved?: (id: AddonId) => void;
}

const NO_NVIDIA = "Needs an NVIDIA graphics card, and this PC has none. Cloudflare or the GM's own drawings still work.";
const UNEXPECTED = "The install did not work. Details are in the Table's log.";

/** Installs and removes speech and pictures on this PC, one at a time, and reports how it goes. */
export class AddonManager {
  private readonly deps: AddonManagerDeps;
  private busy: AddonId | null = null;
  private step: string | null = null;
  private readonly errors = new Map<AddonId, string>();

  constructor(deps: AddonManagerDeps) {
    this.deps = deps;
  }

  private unavailable(id: AddonId): string | null {
    return ADDONS[id].needsNvidia && !this.deps.nvidia ? NO_NVIDIA : null;
  }

  info(): AddonInfo[] {
    return (Object.keys(ADDONS) as AddonId[]).map((id) => {
      const found = this.busy === id ? null : this.deps.locate(id);
      const error = this.errors.get(id) ?? null;
      const status: AddonInfo["status"] = this.busy === id ? "installing" : found ? "installed" : error ? "failed" : "missing";
      return {
        id,
        label: ADDONS[id].label,
        size: ADDONS[id].size,
        status,
        where: found?.where ?? null,
        unavailable: this.unavailable(id),
        step: this.busy === id ? this.step : null,
        error: status === "failed" ? error : null,
        licences: ADDONS[id].licences,
      };
    });
  }

  private changed(): void {
    try {
      this.deps.onChange(this.info());
    } catch (e) {
      console.error("add-on listener failed:", e);
    }
  }

  /** Installs an add-on. False when it could not start (another install runs, not possible here) or failed. */
  async install(id: AddonId): Promise<boolean> {
    if (this.busy || !(id in ADDONS) || this.unavailable(id)) return false;
    this.busy = id;
    this.step = "Starting";
    this.errors.delete(id);
    this.changed();
    let ok = false;
    try {
      await this.deps.install(id, (text, n, total) => {
        this.step = `${text} (${n} of ${total})`;
        this.changed();
      });
      ok = true;
    } catch (e) {
      console.error(`Installing ${id} failed:`, e);
      this.errors.set(id, e instanceof InstallError && e.message ? e.message : UNEXPECTED);
    } finally {
      this.busy = null;
      this.step = null;
    }
    this.changed();
    if (ok) this.deps.onInstalled(id);
    return ok;
  }

  /** Removes an add-on installed from the window. One made by hand in the program folder is left alone. */
  remove(id: AddonId): boolean {
    if (this.busy || !(id in ADDONS) || this.deps.locate(id)?.where !== "addon") return false;
    this.deps.onRemoved?.(id);
    this.deps.remove(addonDir(this.deps.addons, id));
    this.changed();
    return true;
  }
}
