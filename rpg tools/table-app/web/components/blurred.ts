/**
 * Every dice button gives the keyboard back at once: Space and Enter are the talk and send keys, and a
 * focused button would catch them (and click itself again).
 */
export function blurred(run: () => void) {
  return (e: Event) => {
    (e.currentTarget as HTMLElement).blur();
    run();
  };
}
