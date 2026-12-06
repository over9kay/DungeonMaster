// Which look the page wears: an attribute on the page's root, which the looks' style files answer to (themes\*.css).
import { DEFAULT_LOOK, type LookId } from "../shared/looks.ts";

export function setPageLook(look: LookId | null | undefined): void {
  document.documentElement.dataset.look = look ?? DEFAULT_LOOK;
}
