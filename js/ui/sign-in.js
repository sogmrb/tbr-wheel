import { SIGN_IN_PROVIDERS } from "../config.js";
import { onLanguageChange, t } from "../i18n/index.js";
import { $ } from "../lib/dom.js";
import { signInWith } from "../data/session.js";
import { finishLoading } from "./loading.js";

let message = "welcome";
function showMessage(name) {
  message = name;
  $("sign-in-message").textContent = t(`signIn.${name}`);
}

const buttons = () => $("sign-in-buttons").querySelectorAll("button");
const setDisabled = (value) => buttons().forEach((button) => (button.disabled = value));

/** Until someone is signed in, nothing in the app can be used. */
function setLocked(locked) {
  $("app").inert = locked;
  document.querySelector("nav").inert = locked;
}

export function startSignIn() {
  setLocked(true);
  $("sign-in").hidden = true;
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

/** Message is "welcome", "canceled", "failed", "offline" or "deleted". */
export function askToSignIn(name) {
  finishLoading();
  setLocked(true);
  showMessage(name);
  $("sign-in").hidden = false;
  setDisabled(false);
}

export function openTheDoor() {
  finishLoading();
  setLocked(false);
  $("sign-in").hidden = true;
}
