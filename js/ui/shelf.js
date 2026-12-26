import { onLanguageChange, t } from "../i18n/index.js";
import { $, escapeHtml } from "../lib/dom.js";
import { simplify } from "../lib/text.js";
import { findBook, isLoaded, onBooksChange, saveBooks, seriesLabel, shelfBooks } from "../data/books.js";
import { deleteWithUndo, undoTime } from "./book-actions.js";
import { showBook } from "./book-card.js";
import { openBookForm } from "./book-form.js";
import { renderBookList } from "./book-list.js";
import { DECORATIONS } from "./covers.js";
import { onViewChange } from "./nav.js";
import { showToast } from "./toast.js";
import { typePlaceholder } from "./typed-placeholder.js";

const LONG_PRESS_MS = 480;

let filter = "all";
let selecting = false;
const selected = new Set();

export function startShelf() {
  $("filters").onclick = (e) => e.target.dataset.filter && setFilter(e.target.dataset.filter);
  $("search").oninput = render;
  $("search").onkeydown = (e) => {
    // Braces matter: returning false from here would block the key.
    if (e.key === "Enter") e.target.blur();
  };
  $("add-book").onclick = () => (isLoaded() ? openBookForm() : showToast(t("shelf.loading")));
  $("shelf-empty").onclick = (e) => {
    if ("new" in e.target.dataset) openBookForm({ values: { title: $("search").value.trim() } });
  };

  $("shelf-list").onclick = (e) => {
    const book = findBook(e.target.closest("li")?.dataset.id);
    if (!book) return;
    if (!selecting) return showBook(book, "shelf");
    if (!selected.delete(book.id)) selected.add(book.id);
    renderSelection();
  };
  startLongPress();

  $("select-toggle").onclick = () => setSelecting(!selecting);
  $("select-all").onclick = () => {
    const ids = visibleIds();
    const all = ids.every((id) => selected.has(id));
    ids.forEach((id) => (all ? selected.delete(id) : selected.add(id)));
    renderSelection();
  };
  $("select-bar").onclick = (e) => e.target.dataset.action && applyToSelected(e.target.dataset.action);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && selecting && !document.querySelector("dialog[open]")) setSelecting(false);
  });

  onViewChange(() => {
    if (selecting) setSelecting(false);
    invite();
  });
  onBooksChange(render);
  onLanguageChange(() => {
    render();
    invite();
  });
  render();
}

/** Types the hint into the search box each time the shelf comes into view. */
function invite() {
  const isVisible = $("search").offsetParent !== null;
  if (isVisible) typePlaceholder($("search"), t("shelf.search"));
}

export function setFilter(name) {
  filter = name;
  render();
}

/** Makes sure a book that was just added is visible. */
export function showEverything() {
  $("search").value = "";
  setFilter("all");
}

/* ---------- The list ---------- */

const matchesFilter = (book, name) => name === "all" || book.status === name;

/** Puts a plant, cat or cup after every seventh book. */
function withDecorations(books) {
  return books.flatMap((book, i) => {
    if (i % 7 !== 4) return [book];
    return [book, { id: `_${i}`, decoration: ((i - 4) / 7) % DECORATIONS.length }];
  });
}

function render() {
  const query = simplify($("search").value.trim());
  const all = shelfBooks();
  const books = all.filter((book) => {
    const text = simplify(`${book.title} ${book.author} ${seriesLabel(book)}`);
    return matchesFilter(book, filter) && text.includes(query);
  });
  const plain = query || filter !== "all";
  renderBookList($("shelf-list"), plain ? books : withDecorations(books));

  $("shelf-empty").hidden = !isLoaded() || books.length > 0;
  $("shelf-empty").innerHTML = emptyMessage(all.length === 0, query);
  $("filters")
    .querySelectorAll("button")
    .forEach((button) => {
      const name = button.dataset.filter;
      const count = all.filter((book) => matchesFilter(book, name)).length;
      button.textContent = `${t(`shelf.filter.${name}`)} ${count}`;
      button.setAttribute("aria-pressed", name === filter);
    });
  $("select-toggle").hidden = all.length === 0 && !selecting;
  renderSelection();
}

function emptyMessage(shelfIsEmpty, query) {
  let text = "shelf.noneOff";
  let button = "";
  if (shelfIsEmpty) {
    text = "shelf.empty";
    button = "shelf.add";
  } else if (query) {
    text = "shelf.noMatch";
    button = "shelf.addSearched";
  } else if (filter === "on") text = "shelf.noneOn";
  return `
    <svg viewBox="0 0 68 58" aria-hidden="true"><use href="#mochi"/></svg>
    <p>${t(text)}</p>
    ${button ? `<button class="primary" data-new>${t(button)}</button>` : ""}`;
}

/* ---------- Selecting several books ---------- */

const visibleIds = () => [...$("shelf-list").children].map((item) => item.dataset.id).filter(findBook);

function setSelecting(value) {
  selecting = value;
  selected.clear();
  document.body.classList.toggle("selecting", value);
  $("select-bar").hidden = !value;
  $("select-all").hidden = !value;
  $("add-book").hidden = value;
  $("select-toggle").classList.toggle("primary", value);
  render();
}

function renderSelection() {
  for (const id of selected) if (!findBook(id)) selected.delete(id);
  for (const item of $("shelf-list").children) {
    const isSelected = selecting && selected.has(item.dataset.id);
    item.classList.toggle("sel", isSelected);
    const cover = item.querySelector(".cover");
    if (selecting) cover?.setAttribute("aria-pressed", isSelected);
    else cover?.removeAttribute("aria-pressed");
  }
  const ids = visibleIds();
  const all = ids.length > 0 && ids.every((id) => selected.has(id));
  $("shelf-title").textContent = selecting ? t("shelf.selected", { count: selected.size }) : t("shelf.title");
  $("select-toggle").textContent = t(selecting ? "shelf.done" : "shelf.select");
  $("select-all").textContent = t(all ? "shelf.selectNone" : "shelf.selectAll");
  $("select-bar")
    .querySelectorAll("button")
    .forEach((button) => (button.disabled = !selected.size));
}

/** Action is "on", "off" or "delete". */
function applyToSelected(action) {
  const books = [...selected].map(findBook).filter(Boolean);
  if (!books.length) return;
  setSelecting(false);
  if (action === "delete") return deleteWithUndo(books);

  const before = books.filter((book) => book.status !== action);
  if (!before.length) return showToast(t(action === "on" ? "shelf.alreadyOn" : "shelf.alreadyOff"));
  saveBooks(before.map((book) => ({ ...book, status: action })));
  showToast(t(action === "on" ? "shelf.movedOn" : "shelf.movedOff", { count: before.length }), {
    undo: () => saveBooks(before.filter((book) => findBook(book.id))),
    duration: undoTime(before.length),
  });
}

/** Holding a book starts selecting, with that book ticked. */
function startLongPress() {
  const list = $("shelf-list");
  let timer;
  let start;
  let held = false;
  const cancel = () => clearTimeout(timer);

  list.addEventListener("pointerdown", (e) => {
    held = false;
    cancel();
    const id = e.target.closest("li")?.dataset.id;
    if (selecting || !findBook(id)) return;
    start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      held = true;
      setSelecting(true);
      selected.add(id);
      renderSelection();
      navigator.vibrate?.(12);
    }, LONG_PRESS_MS);
  });
  list.addEventListener("pointermove", (e) => {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  });
  list.addEventListener("pointerup", cancel);
  list.addEventListener("pointercancel", cancel);
  list.addEventListener("contextmenu", (e) => {
    if (held || e.pointerType === "touch") e.preventDefault();
  });
  // The tap that ends a long press must not also untick the book.
  list.addEventListener(
    "click",
    (e) => {
      if (!held) return;
      held = false;
      e.stopImmediatePropagation();
    },
    true,
  );
}
