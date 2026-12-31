// The box in the "New book" form that fills in the rest from a title, an ISBN or a Goodreads link.
import { t } from "../i18n/index.js";
import { lookUp, searchBooks } from "../data/open-library.js";
import { readReference } from "../lib/book-reference.js";
import { $, escapeHtml } from "../lib/dom.js";

let current = 0; // tells an answer that comes after the form was closed or reused to be ignored
let goodreadsId = null; // from a link the catalog didn't know, kept for the title typed after it
let choices = [];
let handleFound = () => {};

const showStatus = (key) => ($("lookup-status").textContent = key ? t(`lookup.${key}`) : "");

/** onFound gets the book's details and its Goodreads number, if known. */
export function startLookup({ onFound }) {
  handleFound = onFound;
  const box = $("lookup-text");
  $("lookup-go").onclick = run;
  box.onkeydown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter would add the book
    run();
  };
  // A pasted link or ISBN is looked up at once. The box holds the text only after this event.
  box.onpaste = () => {
    setTimeout(() => {
      const { isbn, goodreadsId: id } = readReference(box.value);
      if (isbn || id) run();
    });
  };
  $("lookup-results").onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    use(choices[button.value], "exact");
    showChoices([]);
  };
}

export function resetLookup({ visible }) {
  current++;
  goodreadsId = null;
  $("lookup").hidden = !visible;
  $("lookup-text").value = "";
  $("lookup-go").disabled = false;
  showStatus("");
  showChoices([]);
}

async function run() {
  if ($("lookup-go").disabled) return;
  showChoices([]);
  const reference = readReference($("lookup-text").value);
  if (reference.problem) return showStatus(`problem.${reference.problem}`);

  const mine = ++current;
  $("lookup-go").disabled = true;
  showStatus("searching");
  let show;
  try {
    show = reference.title ? await findByTitle(reference.title) : await findExact(reference);
  } catch {
    show = () => showStatus("failed");
  }
  if (mine !== current) return;
  $("lookup-go").disabled = false;
  show();
}

/* Both of these search, then return what to do with the answer. */

async function findByTitle(title) {
  const books = await searchBooks(title);
  if (books.length < 2) return () => (books[0] ? use(books[0], "title") : showStatus("noTitle"));
  return () => {
    showStatus("pick");
    showChoices(books);
  };
}

async function findExact(reference) {
  const { book, match } = await lookUp(reference);
  return () => {
    goodreadsId = reference.goodreadsId ?? null;
    if (book) return use(book, match);
    if (!goodreadsId) return showStatus("none");
    showStatus("numberOnly");
    $("lookup-text").value = "";
    $("lookup-text").focus();
  };
}

function showChoices(books) {
  choices = books;
  $("lookup-results").innerHTML = books
    .map(({ title, author, pages }, i) => {
      const details = [author, pages && t("card.pages", { count: pages })].filter(Boolean).join(", ");
      return `
        <li><button type="button" value="${i}">
          ${escapeHtml(title)}<small>${escapeHtml(details)}</small></button></li>`;
    })
    .join("");
}

function use(book, message) {
  showStatus(message);
  // The catalog often leaves this out, and the app needs it to offer the next book.
  if (book.author && !book.series) $("lookup-status").append(` ${t("lookup.noSeries")}`);
  handleFound(book, goodreadsId);
}
