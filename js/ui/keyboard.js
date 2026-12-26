// iOS doesn't shrink the page for the on-screen keyboard; it slides the page up, under the clock.
// While someone types in a dialog, this tells the CSS which part of the page can still be seen.
const root = document.documentElement;
const viewport = window.visualViewport;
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

  root.classList.toggle("typing", typing);
  if (!typing) return;
  root.style.setProperty("--visible-top", `${viewport.offsetTop}px`);
  root.style.setProperty("--visible-height", `${viewport.height}px`);
  if (!wasTyping) focusedField()?.scrollIntoView({ block: "nearest" });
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
