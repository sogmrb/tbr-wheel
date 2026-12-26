import { onLanguageChange, t } from "../i18n/index.js";
import { $ } from "../lib/dom.js";

const SLOW_AFTER_MS = 6000;

let text = "app.loading";
let timer;

export function startLoading() {
  const write = () => ($("loading-text").textContent = t(text));
  write();
  onLanguageChange(write);
  timer = setTimeout(() => {
    text = "app.slow";
    write();
  }, SLOW_AFTER_MS);
}

export function finishLoading() {
  clearTimeout(timer);
  $("loading").classList.add("done");
}
