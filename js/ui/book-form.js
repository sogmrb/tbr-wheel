import { t } from "../i18n/index.js";
import { $ } from "../lib/dom.js";
import { findBook, newBookId, saveBooks, seriesLabel, shelfBooks } from "../data/books.js";
import { resetLookup, startLookup } from "./book-lookup.js";
import { showToast } from "./toast.js";

const FIELDS = ["title", "author", "series", "number", "pages"];

const touchScreen = matchMedia("(pointer: coarse)");

let editingId = null;
let goodreadsId = null; // known when the details came from a Goodreads link
let onSkip = null;
let handleAdded = () => {};

const field = (name) => $(`field-${name}`);

export function startBookForm({ onAdded, onImport }) {
  handleAdded = onAdded;
  $("book-fields").onsubmit = submit;
  $("book-fields").oninput = () => ($("book-form-error").textContent = "");
  $("book-form-cancel").onclick = () => $("book-form").close();
  startLookup({ onFound: fillIn });
  $("open-import").onclick = () => {
    $("book-form").close();
    onImport();
  };
  $("book-form").addEventListener("close", () => {
    resetLookup({ visible: false });
    const skipped = onSkip;
    onSkip = null;
    skipped?.();
  });
}

/**
 * Pass `book` to edit it, or `values` to fill in a new one. `after` is the book just accepted, when
 * this asks for the next in its series; `onSkip` runs if the form closes without adding it.
 */
export function openBookForm({ book = null, values = book ?? {}, after = null, onSkip: skip = null } = {}) {
  editingId = book?.id ?? null;
  goodreadsId = null;
  onSkip = skip;

  $("book-form-title").textContent = t(book ? "form.edit" : after ? "form.next" : "form.new");
  $("book-form-hint").hidden = !after;
  if (after) {
    $("book-form-hint").textContent = t("form.nextHint", { title: after.title, next: seriesLabel(values) });
  }
  for (const name of FIELDS) field(name).value = values[name] ?? "";
  $("book-form-save").textContent = t(book ? "form.save" : "form.add");
  $("book-form-cancel").textContent = t(after ? "form.skip" : "form.cancel");
  $("book-form-error").textContent = "";
  $("open-import").hidden = Boolean(book || after);
  resetLookup({ visible: !book && !after });
  $("book-form").showModal();
  // On a phone, focusing opens the keyboard over the form, so do it only when just the title is missing.
  if (after || !touchScreen.matches) field("title").focus();
  else $("book-form-title").focus();
}

/** Fills in what a lookup found, ready to be checked. */
function fillIn(found, id) {
  goodreadsId = id ?? null;
  for (const name of FIELDS) field(name).value = found[name] ?? "";
  $("book-form-error").textContent = "";
}

/** Goodreads books keep their Goodreads number, so importing a library later won't add them twice. */
function idForNewBook() {
  const id = goodreadsId && `g${goodreadsId}`;
  return id && !findBook(id) ? id : newBookId();
}

function showError(name, message) {
  $("book-form-error").textContent = message;
  field(name).focus();
}

function submit(e) {
  e.preventDefault();
  const text = (name) => field(name).value.trim();
  const numberOrNull = (name) => (text(name) === "" ? null : Number(text(name)));
  const values = {
    title: text("title"),
    author: text("author"),
    series: text("series"),
    number: numberOrNull("number"),
    pages: numberOrNull("pages"),
  };

  if (!values.title) return field("title").focus();
  if (values.number != null && !values.series) {
    return showError("series", t("form.needsSeries"));
  }
  const editing = editingId && findBook(editingId);
  const sameTitle = (book) => book.title.toLowerCase() === values.title.toLowerCase();
  const duplicate = shelfBooks().find((book) => book.id !== editing?.id && sameTitle(book));
  if (duplicate) return showError("title", t("form.duplicate", { title: duplicate.title }));

  onSkip = null;
  $("book-form").close();
  if (!editing) handleAdded();
  saveBooks([{ ...(editing || { id: idForNewBook(), status: "on", order: Date.now() }), ...values }]);
  showToast(editing ? t("form.saved") : t("form.added", { title: values.title }));
}
