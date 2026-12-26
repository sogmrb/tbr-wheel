// iOS doesn't shrink the page for the on-screen keyboard; it slides the page up, under the clock.
// While someone types in a dialog, this tells the CSS which part of the page can still be seen.
const root = document.documentElement;
const viewport = window.visualViewport;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const MIN_KEYBOARD_HEIGHT = 120;

const focusedField = () => {
  const field = document.activeElement;
  return field?.matches("dialog[open] input:not([type=checkbox], [type=file])") ? field : null;
};

function update() {
  const hidden = innerHeight - viewport.height * viewport.scale;
  const wasTyping = root.classList.contains("typing");
  // Once the keyboard is up, only its closing ends this. Following focus instead would move the form
  // while a button is being tapped, and the tap would miss.
  const typing = hidden > MIN_KEYBOARD_HEIGHT && (wasTyping || Boolean(focusedField()));

  const dialog = document.querySelector("dialog[open]");
  const oldTop = dialog?.getBoundingClientRect().top;

  if (typing) {
    root.style.setProperty("--visible-top", `${viewport.offsetTop}px`);
    root.style.setProperty("--visible-height", `${viewport.height}px`);
  }
  if (typing === wasTyping) return;

  root.classList.toggle("typing", typing);
  if (typing) focusedField()?.scrollIntoView({ block: "nearest" });
  else scrollTo(0, 0); // iOS can leave the page slid up
  if (dialog) glideFrom(oldTop, dialog);
}

/** Moves a dialog smoothly from where it was to its new place, instead of jumping there. */
function glideFrom(oldTop, dialog) {
  const distance = oldTop - dialog.getBoundingClientRect().top;
  if (reducedMotion.matches || Math.abs(distance) < 2) return;
  dialog.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }], {
    duration: 260,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  });
}

export function startKeyboard() {
  if (!viewport) return;
  viewport.addEventListener("resize", update);
  viewport.addEventListener("scroll", update);
  document.addEventListener("focusin", () => {
    update();
    if (root.classList.contains("typing")) focusedField()?.scrollIntoView({ block: "nearest" });
  });
}
