import { $ } from "../lib/dom.js";

export function startDialogs() {
  document.querySelectorAll("[data-close]").forEach((button) => {
    button.onclick = () => button.closest("dialog").close();
  });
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
