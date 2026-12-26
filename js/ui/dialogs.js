import { $ } from "../lib/dom.js";

const GAP_BELOW_STATUS_BAR = 6;

export function startDialogs() {
  document.querySelectorAll("[data-close]").forEach((button) => {
    button.onclick = () => button.closest("dialog").close();
  });

  // Runs when a dialog opens or changes size, and when the screen does.
  const dialogs = [...document.querySelectorAll("dialog")];
  const onOpen = new MutationObserver((changes) => changes.forEach(({ target }) => keepPeekClear(target)));
  const onResize = new ResizeObserver((entries) => entries.forEach(({ target }) => keepPeekClear(target)));
  for (const dialog of dialogs) {
    onOpen.observe(dialog, { attributeFilter: ["open"] });
    onResize.observe(dialog);
  }
  addEventListener("resize", () => dialogs.forEach(keepPeekClear));
}

let probe;

/** The space the status bar takes: --top-space from css/safe-area.css, in pixels. */
function statusBarHeight() {
  if (!probe) {
    probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;height:var(--top-space)";
    document.body.append(probe);
  }
  return probe.offsetHeight;
}

/**
 * Dialogs are centered. On a short phone a tall one would lift the character peeking over its top
 * into the clock or the Dynamic Island, so there it is moved down just enough.
 */
function keepPeekClear(dialog) {
  const peek = dialog.querySelector(".peek");
  if (!dialog.open || !peek) return;
  dialog.classList.remove("clear-peek");
  const centeredTop = (innerHeight - dialog.offsetHeight) / 2;
  // How far it stands above the card. The opening animation scales both, so that is divided out.
  const card = dialog.getBoundingClientRect();
  const peekAbove = (card.top - peek.getBoundingClientRect().top) / (card.height / dialog.offsetHeight);
  const neededTop = statusBarHeight() + GAP_BELOW_STATUS_BAR + peekAbove;
  if (centeredTop >= neededTop) return;
  dialog.style.setProperty("--clear-top", `${Math.ceil(neededTop)}px`);
  dialog.classList.add("clear-peek");
}

/** Lets a tap outside the dialog close it. */
export function closeOnOutsideTap(id, allowed = () => true) {
  const dialog = $(id);
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog || !allowed()) return;
    const box = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
}
