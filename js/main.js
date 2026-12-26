// Starts the app: load the HTML pieces, connect them, then sign in and fetch the books.
import { t, translatePage } from "./i18n/index.js";
import { loadIncludes, trackKeyboardUse } from "./lib/dom.js";
import { forgetLocalCopy, onSaveError, openCloud, openSavedCopy } from "./data/cloud.js";
import { shelfBooks } from "./data/books.js";
import { lastUser, onSignedOut, restoreSession, signOut } from "./data/session.js";
import { startAccepted } from "./ui/accepted.js";
import { showBook, startBookCard } from "./ui/book-card.js";
import { openBookForm, startBookForm } from "./ui/book-form.js";
import { startDialogs } from "./ui/dialogs.js";
import { openImport, startImport } from "./ui/import.js";
import { startKeyboard } from "./ui/keyboard.js";
import { startLanguage } from "./ui/language.js";
import { startLoading } from "./ui/loading.js";
import { showView, startNav } from "./ui/nav.js";
import { setFilter, showEverything, startShelf } from "./ui/shelf.js";
import { askToSignIn, openTheDoor, startSignIn } from "./ui/sign-in.js";
import { showAccount, startSettings } from "./ui/settings.js";
import { showToast } from "./ui/toast.js";
import { startUpdates } from "./ui/updates.js";
import { startWheel } from "./ui/wheel.js";

function startUi() {
  startLoading();
  trackKeyboardUse();
  startSignIn();
  startDialogs();
  startKeyboard();
  startNav();
  startWheel({
    onResult: (book) => showBook(book, "picked"),
    onEmpty() {
      if (!shelfBooks().length) return openBookForm();
      setFilter("off");
      showView("shelf");
    },
  });
  startShelf();
  startAccepted();
  startBookCard();
  startBookForm({ onAdded: showEverything, onImport: openImport });
  startImport();
  startSettings({ onSignOut: leave });
  onSaveError(() => showToast(t("save.failed")));
  startUpdates();
  startLanguage();
  translatePage();
  showView("wheel");
}

function openFor(user) {
  showAccount(user);
  openTheDoor();
}

async function enter() {
  // Someone who was here before sees their shelf at once. The server is asked right after.
  const returning = lastUser();
  const alreadyIn = Boolean(returning) && openSavedCopy(returning);
  if (alreadyIn) openFor(returning);

  const { user, error, unreachable } = await restoreSession();
  if (unreachable && alreadyIn) return openCloud(returning);
  if (!user) {
    if (error) console.warn("Sign-in:", error);
    if (unreachable) return askToSignIn("offline");
    return askToSignIn(!error ? "welcome" : error === "access_denied" ? "canceled" : "failed");
  }
  try {
    await openCloud(user);
  } catch {
    return askToSignIn("offline");
  }
  openFor(user);
  onSignedOut(() => location.replace(location.pathname));
}

async function leave() {
  await signOut();
  forgetLocalCopy();
  location.replace(location.pathname);
}

// Keeps the app up to date, and lets it open offline.
navigator.serviceWorker?.register("service-worker.js").catch(() => {});

try {
  await loadIncludes();
  startUi();
  await enter();
} catch (error) {
  console.error(error);
  document.body.textContent = t("app.failed");
}
