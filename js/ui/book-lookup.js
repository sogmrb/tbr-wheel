// The box in the "New book" form that fills in the rest from a Goodreads link or an ISBN.
import { t } from "../i18n/index.js";
import { lookUp } from "../data/open-library.js";
import { readReference } from "../lib/book-reference.js";
import { $ } from "../lib/dom.js";

let current = 0; // tells an answer that comes after the form was closed or reused to be ignored
let handleFound = () => {};

const showStatus = (key) => ($("lookup-status").textContent = key ? t(key) : "");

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
      if (readReference(box.value)) run();
    });
  };
}

export function resetLookup({ visible }) {
  current++;
  $("lookup").hidden = !visible;
  $("lookup-text").value = "";
  $("lookup-go").disabled = false;
  showStatus("");
}

async function run() {
  if ($("lookup-go").disabled) return;
  const reference = readReference($("lookup-text").value);
  if (!reference) return showStatus("lookup.unclear");

  const mine = ++current;
  $("lookup-go").disabled = true;
  showStatus("lookup.searching");
  let result;
  try {
    result = await lookUp(reference);
  } catch {
    result = { book: null, match: "failed" };
  }
  if (mine !== current) return;

  $("lookup-go").disabled = false;
  showStatus(`lookup.${result.match}`);
  // The catalog often leaves this out, and the app needs it to offer the next book.
  if (result.book?.author && !result.book.series) $("lookup-status").append(` ${t("lookup.noSeries")}`);
  if (result.book) handleFound(result.book, reference.goodreadsId);
}
