// The box in the "New book" form that fills in the rest from an ISBN or a title.
import { t } from "../i18n/index.js";
import { findByIsbn, searchBooks } from "../data/open-library.js";
import { findSeries } from "../data/series.js";
import { readReference } from "../lib/book-reference.js";
import { $, escapeHtml } from "../lib/dom.js";

let current = 0; // tells an answer that comes after the form was closed or reused to be ignored
let choices = [];
let handleFound = () => {};
let handleSeries = () => {};

const showStatus = (...keys) =>
  ($("lookup-status").textContent = keys.map((key) => t(`lookup.${key}`)).join(" "));

/** onFound gets the book's details. onSeries may follow with { series, number }, which take longer. */
export function startLookup({ onFound, onSeries }) {
  handleFound = onFound;
  handleSeries = onSeries;
  const box = $("lookup-text");
  $("lookup-go").onclick = run;
  box.onkeydown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // Enter would add the book
    run();
  };
  // A pasted ISBN is looked up at once. The box holds the text only after this event.
  box.onpaste = () => {
    setTimeout(() => {
      if (readReference(box.value).isbn) run();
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
  $("lookup").hidden = !visible;
  $("lookup-text").value = "";
  $("lookup-go").disabled = false;
  showStatus();
  showChoices([]);
}

async function run() {
  if ($("lookup-go").disabled) return;
  showChoices([]);
  const mine = ++current;
  const { isbn, title, problem } = readReference($("lookup-text").value);
  if (problem) return showStatus(`problem.${problem}`);

  $("lookup-go").disabled = true;
  showStatus("searching");
  let books = null;
  try {
    books = isbn ? await findByIsbn(isbn) : await searchBooks(title);
  } catch {
    // Reported below, unless the form was closed in the meantime.
  }
  if (mine !== current) return;
  $("lookup-go").disabled = false;

  if (!books) showStatus("failed");
  else if (!books.length) showStatus(isbn ? "noIsbn" : "noTitle");
  else if (books.length === 1) use(books[0], isbn ? "exact" : "title");
  else {
    showStatus("pick");
    showChoices(books);
  }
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

/** Fills in the book right away, then its series if one turns up. */
async function use(book, message) {
  const mine = ++current;
  handleFound(book);
  if (book.series && book.number != null) return showStatus(message);

  showStatus(message, "seriesSearching");
  const found = await findSeries(book);
  if (mine !== current) return;
  if (found && (found.number != null || !book.series)) handleSeries(found);
  const { series, number } = found ?? book;
  showStatus(message, ...(!series ? ["noSeries"] : number == null ? ["noNumber"] : []));
}
