import { useRef } from "preact/hooks";

/**
 * A divider between two areas: drag it, or focus it and use the arrow keys; a double click
 * puts the sizes back. `axis` "x" is an upright bar moved sideways, "y" a lying bar moved up and down.
 */
export function Splitter({ name, axis, label, onDrag, onDone, onReset }: { name: string; axis: "x" | "y"; label: string; onDrag: (by: number, fresh: boolean) => void; onDone: () => void; onReset: () => void }) {
  const from = useRef<number | null>(null);
  const [less, more] = axis === "x" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
  const end = () => {
    if (from.current === null) return;
    from.current = null;
    onDone();
  };
  return (
    <div
      class={`splitter splitter-${name}`}
      role="separator"
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-label={label}
      title={`${label}: drag to resize, double-click to reset`}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        from.current = axis === "x" ? e.clientX : e.clientY;
        onDrag(0, true);
      }}
      onPointerMove={(e) => {
        if (from.current !== null) onDrag((axis === "x" ? e.clientX : e.clientY) - from.current, false);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onDblClick={onReset}
      onKeyDown={(e) => {
        if (e.key !== less && e.key !== more) return;
        e.preventDefault();
        onDrag(e.key === less ? -24 : 24, true);
        onDone();
      }}
    />
  );
}
