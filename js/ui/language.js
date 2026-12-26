import { getLanguage, LANGUAGES, onLanguageChange, setLanguage } from "../i18n/index.js";

/** Fills every element that has data-languages with a button for each language. */
export function startLanguage() {
  const groups = document.querySelectorAll("[data-languages]");
  groups.forEach((group) => {
    group.innerHTML = Object.entries(LANGUAGES)
      .map(([code, name]) => `<button type="button" lang="${code}" data-language="${code}">${name}</button>`)
      .join("");
    group.onclick = (e) => {
      const { language } = e.target.dataset;
      if (language) setLanguage(language);
    };
  });
  const markCurrent = () =>
    document.querySelectorAll("[data-language]").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.language === getLanguage());
    });
  onLanguageChange(markCurrent);
  markCurrent();
}
