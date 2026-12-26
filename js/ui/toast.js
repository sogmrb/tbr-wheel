import { t } from "../i18n/index.js";
import { $ } from "../lib/dom.js";

let timer;

/** Shows a short message. Pass `undo` to add an Undo button. */
export function showToast(message, { undo, duration = 5000 } = {}) {
  const toast = $("toast");
  const [text, button] = toast.children;
  const hide = () => (toast.hidden = true);

  text.textContent = message;
  button.hidden = !undo;
  button.textContent = undo ? t("undo") : "";
  toast.onclick = (e) => {
    hide();
    if (e.target === button) undo?.();
  };

  toast.hidden = false;
  try {
    // Reopening moves it above any open dialog.
    toast.hidePopover?.();
    toast.showPopover?.();
  } catch {}
  clearTimeout(timer);
  timer = setTimeout(hide, duration);
}
