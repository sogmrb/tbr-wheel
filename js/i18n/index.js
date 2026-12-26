import en from "./en.js";
import tr from "./tr.js";

const TEXTS = { en, tr };
const STORAGE_KEY = "tbr-language";
export const LANGUAGES = { en: "English", tr: "Türkçe" };

const listeners = new Set();
let language = savedLanguage() ?? deviceLanguage();

function savedLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved in TEXTS ? saved : null;
  } catch {
    return null;
  }
}

/** The first of the device's languages that the app speaks. */
function deviceLanguage() {
  const codes = (navigator.languages ?? [navigator.language]).map((code) => code.slice(0, 2).toLowerCase());
  return codes.find((code) => code in TEXTS) ?? "en";
}

/** The text for a key in the current language. Texts with moving parts take them in `values`. */
export function t(key, values = {}) {
  const text = TEXTS[language][key] ?? en[key];
  return typeof text === "function" ? text(values) : text;
}

export const getLanguage = () => language;
export const onLanguageChange = (listener) => listeners.add(listener);

/** Choosing the device's own language goes back to following the device. */
export function setLanguage(code) {
  try {
    if (code === deviceLanguage()) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, code);
  } catch {}
  switchTo(code);
}

function switchTo(code) {
  if (code === language) return;
  language = code;
  translatePage();
  listeners.forEach((listener) => listener());
}

addEventListener("languagechange", () => switchTo(savedLanguage() ?? deviceLanguage()));

/**
 * Fills in the HTML. data-t sets an element's text; data-t-placeholder, data-t-aria-label and
 * data-t-href set that attribute.
 */
export function translatePage() {
  document.documentElement.lang = language;
  document.title = t("app.name");
  document.querySelectorAll("[data-t]").forEach((element) => (element.textContent = t(element.dataset.t)));
  for (const attribute of ["placeholder", "aria-label", "href"]) {
    document.querySelectorAll(`[data-t-${attribute}]`).forEach((element) => {
      element.setAttribute(attribute, t(element.getAttribute(`data-t-${attribute}`)));
    });
  }
}
