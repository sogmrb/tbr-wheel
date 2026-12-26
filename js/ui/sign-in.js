import { SIGN_IN_PROVIDERS } from "../config.js";
import { onLanguageChange, t } from "../i18n/index.js";
import { $ } from "../lib/dom.js";
import { signInWith } from "../data/session.js";

let message = "checking";
function showMessage(name) {
  message = name;
  $("sign-in-message").textContent = t(`signIn.${name}`);
}

const buttons = () => $("sign-in-buttons").querySelectorAll("button");
const setDisabled = (value) => buttons().forEach((button) => (button.disabled = value));

/** While the sign-in page is up, nothing behind it can be used. */
function setLocked(locked) {
  $("sign-in").hidden = !locked;
  $("app").inert = locked;
  document.querySelector("nav").inert = locked;
}

export function startSignIn() {
  setLocked(true);
  showMessage("checking");
  onLanguageChange(() => showMessage(message));
  $("sign-in-buttons").innerHTML = SIGN_IN_PROVIDERS.map(
    (id, i) => `<button class="${i ? "" : "primary"}" data-provider="${id}" data-t="signIn.${id}"></button>`,
  ).join("");
  $("sign-in-buttons").onclick = async (e) => {
    const { provider } = e.target.dataset;
    if (!provider) return;
    setDisabled(true);
    showMessage("opening");
    try {
      await signInWith(provider);
    } catch {
      askToSignIn("failed");
    }
  };
  // The Back button can restore the page with its buttons still switched off.
  addEventListener("pageshow", (e) => e.persisted && !$("sign-in").hidden && askToSignIn("welcome"));
}

/** Message is "welcome", "canceled", "failed" or "offline". */
export function askToSignIn(name) {
  showMessage(name);
  $("sign-in-buttons").hidden = false;
  setDisabled(false);
}

export const openTheDoor = () => setLocked(false);
