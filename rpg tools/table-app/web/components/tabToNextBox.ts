/**
 * [Tab] goes straight to the next player's box (and from the last one to the Everyone box), skipping the
 * buttons in between; [Shift]+[Tab] goes back. From the last box, Tab leaves the boxes as usual.
 */
export function tabToNextBox(e: KeyboardEvent): void {
  if (e.key !== "Tab" || e.ctrlKey || e.altKey || e.metaKey) return;
  const boxes = [...document.querySelectorAll<HTMLTextAreaElement>("textarea.lane-input")];
  const at = boxes.indexOf(e.target as HTMLTextAreaElement);
  const next = boxes[at + (e.shiftKey ? -1 : 1)];
  if (at < 0 || !next) return;
  e.preventDefault();
  next.focus();
}
