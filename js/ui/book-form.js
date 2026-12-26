import { $ } from "../lib/dom.js";
import { findBook, newBookId, saveBooks, seriesLabel, shelfBooks } from "../data/books.js";
import { showToast } from "./toast.js";

const FIELDS = ["title", "author", "series", "number", "pages"];

const touchScreen = matchMedia("(pointer: coarse)");

let editingId = null;
let onSkip = null;
let handleAdded = () => {};

const field = (name) => $(`field-${name}`);

export function startBookForm({ onAdded, onImport }) {
  handleAdded = onAdded;
  $("book-fields").onsubmit = submit;
  $("book-fields").oninput = () => ($("book-form-error").textContent = "");
  $("book-form-cancel").onclick = () => $("book-form").close();
  $("open-import").onclick = () => {
    $("book-form").close();
    onImport();
  };
  $("book-form").addEventListener("close", () => {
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
  onSkip = skip;

  $("book-form-title").textContent = book ? "Edit book" : after ? "Add the next one?" : "New book";
  $("book-form-hint").hidden = !after;
  if (after) {
    $("book-form-hint").textContent =
      `“${after.title}” is off your list. If there is a ${seriesLabel(values)}, type its title.`;
  }
  for (const name of FIELDS) field(name).value = values[name] ?? "";
  $("book-form-save").textContent = book ? "Save" : "Add book";
  $("book-form-cancel").textContent = after ? "Skip" : "Cancel";
  $("book-form-error").textContent = "";
  $("open-import").hidden = Boolean(book || after);
  $("book-form").showModal();
  // On a phone, focusing opens the keyboard over the form, so do it only when just the title is missing.
  if (after || !touchScreen.matches) field("title").focus();
  else $("book-form-title").focus();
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
    return showError("series", "Add the series name, or clear the number.");
  }
  const editing = editingId && findBook(editingId);
  const sameTitle = (book) => book.title.toLowerCase() === values.title.toLowerCase();
  const duplicate = shelfBooks().find((book) => book.id !== editing?.id && sameTitle(book));
  if (duplicate) return showError("title", `“${duplicate.title}” is already on your shelf.`);

  onSkip = null;
  $("book-form").close();
  if (!editing) handleAdded();
  saveBooks([{ ...(editing || { id: newBookId(), status: "on", order: Date.now() }), ...values }]);
  showToast(editing ? "Saved" : `Added “${values.title}”`);
}
