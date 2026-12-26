import { SIGN_IN_PROVIDERS } from "../config.js";
import { $ } from "../lib/dom.js";
import { signInWith } from "../data/session.js";

const LABELS = { google: "Continue with Google", apple: "Continue with Apple" };
export const MESSAGES = {
  welcome: "Sign in to open your bookshelf. New here? This makes your account too.",
  canceled: "Sign-in was canceled. Try again when you’re ready.",
  failed: "Something went wrong while signing you in. Please try again.",
  offline: "Couldn’t reach your books. Check your connection and try again.",
};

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
  $("sign-in-buttons").innerHTML = SIGN_IN_PROVIDERS.map(
    (id, i) => `<button class="${i ? "" : "primary"}" data-provider="${id}">${LABELS[id]}</button>`,
  ).join("");
  $("sign-in-buttons").onclick = async (e) => {
    const { provider } = e.target.dataset;
    if (!provider) return;
    setDisabled(true);
    $("sign-in-message").textContent = "Opening the door…";
    try {
      await signInWith(provider);
    } catch {
      askToSignIn(MESSAGES.failed);
    }
  };
  // The Back button can restore the page with its buttons still switched off.
  addEventListener("pageshow", (e) => e.persisted && !$("sign-in").hidden && askToSignIn(MESSAGES.welcome));
}

export function askToSignIn(message) {
  $("sign-in-message").textContent = message;
  $("sign-in-buttons").hidden = false;
  setDisabled(false);
}

export const openTheDoor = () => setLocked(false);
