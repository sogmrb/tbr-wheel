import { onLanguageChange, t } from "../i18n/index.js";
import { $ } from "../lib/dom.js";
import { onBooksChange, shelfBooks } from "../data/books.js";

const wideScreen = matchMedia("(min-width: 980px)");
const listeners = new Set();

export const onViewChange = (listener) => listeners.add(listener);

/** Shows "wheel", "shelf" or "accepted". */
export function showView(view) {
  document.body.dataset.view = view;
  // Wide screens show the wheel beside the shelf, so the shelf tab is the current one.
  const current = view === "wheel" && wideScreen.matches ? "shelf" : view;
  document.querySelectorAll("nav button").forEach((button) => {
    if (button.dataset.view === current) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  listeners.forEach((listener) => listener(view));
}

export function startNav() {
  document.querySelector("nav").onclick = (e) => {
    const button = e.target.closest("button");
    if (button) showView(button.dataset.view);
  };
  wideScreen.onchange = () => showView(document.body.dataset.view);
  onBooksChange(showCount);
  onLanguageChange(showCount);
  showCount();
}

function showCount() {
  $("shelf-count").textContent = t("nav.shelf", { count: shelfBooks().length });
}
