import { $ } from "../lib/dom.js";
import { getRows, onChange, saveRows } from "../data/cloud.js";
import { closeOnOutsideTap } from "./dialogs.js";

// js/theme.js sets window.theme before the page is drawn.
const { theme } = window;

const THEMES = {
  strawberry: "Strawberry milk",
  matcha: "Matcha latte",
  blueberry: "Blueberry sky",
  lavender: "Lavender dream",
  cocoa: "Cocoa evening",
  starry: "Starry night",
};

export function startThemes({ onSignOut }) {
  $("theme-list").innerHTML = Object.entries(THEMES)
    .map(
      ([id, name]) => `
        <button data-skin="${id}" data-theme-id="${id}">
          <span class="scene"><b></b></span><span>${name}</span>
        </button>`,
    )
    .join("");

  $("open-themes").onclick = () => {
    markCurrent();
    $("themes").showModal();
  };
  $("themes").onclick = (e) => {
    const id = e.target.closest("[data-theme-id]")?.dataset.themeId;
    if (!id || id === theme.get()) return;
    theme.set(id);
    markCurrent();
    saveRows("prefs", [["look", { skin: id }]]);
  };
  closeOnOutsideTap("themes");
  $("sign-out").onclick = onSignOut;

  // Follow a theme picked on another device.
  onChange(() => {
    const saved = getRows("prefs").look?.skin;
    if (!saved || saved === theme.get() || !(saved === "auto" || THEMES[saved])) return;
    theme.set(saved);
    markCurrent();
  });
}

export function showAccount(user) {
  $("account-email").textContent = user.email || user.user_metadata?.name || "";
  $("account").hidden = false;
}

function markCurrent() {
  $("themes")
    .querySelectorAll("[data-theme-id]")
    .forEach((button) => button.setAttribute("aria-pressed", button.dataset.themeId === theme.get()));
}
