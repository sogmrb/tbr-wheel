// Starts the app: load the HTML pieces, connect them, then sign in and fetch the books.
import { t, translatePage } from "./i18n/index.js";
import { loadIncludes, trackKeyboardUse } from "./lib/dom.js";
import { forgetLocalCopy, onSaveError, openCloud, openSavedCopy } from "./data/cloud.js";
import { shelfBooks } from "./data/books.js";
import { deleteAccount, lastUser, onSignedOut, restoreSession, signOut } from "./data/session.js";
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
  startSettings({ onSignOut: leave, onDeleteAccount: deleteEverything });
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
    if (error) return askToSignIn(error === "access_denied" ? "canceled" : "failed");
    return askToSignIn(justDeleted() ? "deleted" : "welcome");
  }
  try {
    await openCloud(user);
  } catch {
    return askToSignIn("offline");
  }
  openFor(user);
  onSignedOut(() => location.replace(location.pathname));
}

// Remembered across the reload, so the sign-in page can say the account is gone.
const DELETED_KEY = "tbr-deleted";

async function leave() {
  await signOut();
  startOver();
}

async function deleteEverything() {
  await deleteAccount();
  try {
    sessionStorage.setItem(DELETED_KEY, "1");
  } catch {}
  startOver();
}

/** Removes this browser's copy and reloads at the sign-in page. */
function startOver() {
  forgetLocalCopy();
  location.replace(location.pathname);
}

function justDeleted() {
  try {
    const deleted = sessionStorage.getItem(DELETED_KEY);
    sessionStorage.removeItem(DELETED_KEY);
    return Boolean(deleted);
  } catch {
    return false;
  }
}

try {
  await loadIncludes();
  startUi();
  await enter();
} catch (error) {
  console.error(error);
  document.body.textContent = t("app.failed");
}
