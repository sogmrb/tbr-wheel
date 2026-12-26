import { t } from "../i18n/index.js";
import { $ } from "../lib/dom.js";
import { getRows, onChange, saveRows } from "../data/cloud.js";
import { closeOnOutsideTap } from "./dialogs.js";
import { showToast } from "./toast.js";

// js/theme.js sets window.theme before the page is drawn.
const { theme } = window;

const THEMES = ["strawberry", "matcha", "blueberry", "lavender", "cocoa", "starry"];

/** onDeleteAccount deletes everything and leaves the page; if it throws, the account is still there. */
export function startSettings({ onSignOut, onDeleteAccount }) {
  $("theme-list").innerHTML = THEMES.map(
    (id) => `
        <button data-skin="${id}" data-theme-id="${id}">
          <span class="scene"><b></b></span><span data-t="themes.${id}">${t(`themes.${id}`)}</span>
        </button>`,
  ).join("");

  $("open-settings").onclick = () => {
    markCurrent();
    $("settings").showModal();
  };
  $("settings").onclick = (e) => {
    const id = e.target.closest("[data-theme-id]")?.dataset.themeId;
    if (!id || id === theme.get()) return;
    theme.set(id);
    markCurrent();
    saveRows("prefs", [["look", { skin: id }]]);
  };
  closeOnOutsideTap("settings");
  $("settings").addEventListener("close", () => askToDelete(false));
  $("sign-out").onclick = onSignOut;

  $("delete-account").onclick = () => askToDelete(true);
  $("delete-no").onclick = () => askToDelete(false);
  $("delete-yes").onclick = async () => {
    setDeleting(true);
    try {
      await onDeleteAccount();
    } catch {
      setDeleting(false);
      showToast(t("settings.deleteFailed"));
    }
  };

  // Follow a theme picked on another device.
  onChange(() => {
    const saved = getRows("prefs").look?.skin;
    if (!saved || saved === theme.get() || !(saved === "auto" || THEMES.includes(saved))) return;
    theme.set(saved);
    markCurrent();
  });
}

export function showAccount(user) {
  $("account-email").textContent = user.email || user.user_metadata?.name || "";
  $("account").hidden = false;
}

/** Deleting takes a second step, so a stray tap can't do it. */
function askToDelete(asking) {
  $("delete-confirm").hidden = !asking;
  $("account-details").hidden = asking;
  if (asking) $("delete-no").focus();
}

function setDeleting(deleting) {
  $("delete-no").disabled = $("delete-yes").disabled = deleting;
  $("delete-yes").textContent = t(deleting ? "settings.deleting" : "settings.deleteYes");
}

function markCurrent() {
  $("settings")
    .querySelectorAll("[data-theme-id]")
    .forEach((button) => button.setAttribute("aria-pressed", button.dataset.themeId === theme.get()));
}
