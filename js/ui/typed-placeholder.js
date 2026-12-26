const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const START_DELAY_MS = 350;
const LETTER_MS = 90;

const timers = new WeakMap();

/** Writes an input's placeholder one letter at a time. Calling it again starts over. */
export function typePlaceholder(input, text) {
  clearTimeout(timers.get(input));
  if (reducedMotion.matches) {
    input.placeholder = text;
    return;
  }

  const letters = [...text];
  let shown = 0;
  const typeNext = () => {
    shown++;
    const done = shown >= letters.length;
    input.placeholder = letters.slice(0, shown).join("") + (done ? "" : "|");
    // A little unevenness makes it feel typed by hand.
    if (!done) timers.set(input, setTimeout(typeNext, LETTER_MS * (0.7 + Math.random() * 0.6)));
  };
  input.placeholder = "|";
  timers.set(input, setTimeout(typeNext, START_DELAY_MS));
}
