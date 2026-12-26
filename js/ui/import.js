import { t } from "../i18n/index.js";
import { $, escapeHtml } from "../lib/dom.js";
import { findNewBooks } from "../lib/goodreads.js";
import { allBooks, saveBooks, seriesLabel } from "../data/books.js";
import { showToast } from "./toast.js";

let found = [];

const ticks = () => [...$("import-list").querySelectorAll("input")];

export function startImport() {
  // Our own button, because the browser's file button only speaks the device's language.
  $("import-choose").onclick = () => $("import-file").click();
  $("import-file").onchange = (e) => {
    const [file] = e.target.files;
    e.target.value = ""; // so the same file can be chosen again
    if (file) readFile(file);
  };
  $("import-list").onchange = updateButtons;
  $("import-tick-all").onclick = () => {
    const tickAll = !ticks().every((tick) => tick.checked);
    ticks().forEach((tick) => (tick.checked = tickAll));
    updateButtons();
  };
  $("import-add").onclick = addTicked;
}

export function openImport() {
  showResults([]);
  $("import").showModal();
}

async function readFile(file) {
  const books = findNewBooks(await file.text(), allBooks());
  if (!books) return showToast(t("import.wrongFile"));
  showResults(books);
  if (!books.length) showToast(t("import.nothingNew"));
}

function showResults(books) {
  found = books;
  $("import-help").hidden = $("import-choose").hidden = books.length > 0;
  $("import-list").hidden = $("import-actions").hidden = !books.length;
  $("import-list").innerHTML = books
    .map((book, i) => {
      const details = [book.author, seriesLabel(book)].filter(Boolean).join(", ");
      return `
        <li><label><input type="checkbox" value="${i}">
          <span>${escapeHtml(book.title)}<small>${escapeHtml(details)}</small></span></label></li>`;
    })
    .join("");
  updateButtons();
}

function updateButtons() {
  const count = ticks().filter((tick) => tick.checked).length;
  $("import-add").disabled = !count;
  $("import-add").textContent = t("import.add", { count });
  $("import-tick-all").textContent = t(
    count && count === ticks().length ? "import.tickNone" : "import.tickAll",
  );
}

function addTicked() {
  const now = Date.now();
  const books = ticks()
    .filter((tick) => tick.checked)
    .map((tick, i) => ({ ...found[tick.value], order: now + i }));
  if (!books.length) return;
  saveBooks(books);
  $("import").close();
  showToast(t("import.added", { count: books.length }));
}
