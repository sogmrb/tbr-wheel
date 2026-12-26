import { $, escapeHtml, plural } from "../lib/dom.js";
import { findNewBooks } from "../lib/goodreads.js";
import { allBooks, saveBooks, seriesLabel } from "../data/books.js";
import { showToast } from "./toast.js";

let found = [];

const ticks = () => [...$("import-list").querySelectorAll("input")];

export function startImport() {
  $("import-file").onchange = (e) => e.target.files[0] && readFile(e.target.files[0]);
  $("import-list").onchange = updateButtons;
  $("import-tick-all").onclick = () => {
    const tickAll = !ticks().every((tick) => tick.checked);
    ticks().forEach((tick) => (tick.checked = tickAll));
    updateButtons();
  };
  $("import-add").onclick = addTicked;
}

export function openImport() {
  $("import-file").value = "";
  showResults([]);
  $("import").showModal();
}

async function readFile(file) {
  const books = findNewBooks(await file.text(), allBooks());
  if (!books) return showToast("That isn’t a Goodreads library export");
  showResults(books);
  if (!books.length) showToast("Nothing new in that export");
}

function showResults(books) {
  found = books;
  $("import-help").hidden = books.length > 0;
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
  $("import-add").textContent = count ? `Add ${plural(count, "book")}` : "Add";
  $("import-tick-all").textContent = count && count === ticks().length ? "Tick none" : "Tick all";
}

function addTicked() {
  const now = Date.now();
  const books = ticks()
    .filter((tick) => tick.checked)
    .map((tick, i) => ({ ...found[tick.value], order: now + i }));
  if (!books.length) return;
  saveBooks(books);
  $("import").close();
  showToast(`Added ${plural(books.length, "book")}`);
}
