// Looks books up in Open Library, a free catalog that allows apps to use it.
import { splitTitle } from "../lib/goodreads.js";
import { simplify } from "../lib/text.js";

const SEARCH_URL = "https://openlibrary.org/search.json";
const FIELDS = "key,title,author_name,number_of_pages_median,edition_count,editions,editions.title";
const TIMEOUT_MS = 10000;

// Words in parentheses after a title that aren't the name of a series.
const NOT_A_SERIES =
  /edition|volume|vol\.|novel|hardcover|paperback|illustrat|comic|classic|movie|box|set\b|\/|\d{4}/i;

async function search(params, limit = 10) {
  const query = new URLSearchParams({ ...params, fields: FIELDS, limit });
  const response = await fetch(`${SEARCH_URL}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Open Library: ${response.status}`);
  return (await response.json()).docs ?? [];
}

const wordsIn = (text) => simplify(text).match(/[\p{Letter}\p{Number}]+/gu) ?? [];

/**
 * Searches for a title, with or without the author. Returns up to five different books, best match
 * first. The catalog lists some books several times, so those are joined into one.
 */
export async function searchBooks(text) {
  const wanted = wordsIn(text);
  if (!wanted.length) return [];
  const books = new Map();
  for (const result of await search({ q: wanted.join(" ") }, 30)) {
    const book = toBook(result);
    const words = wordsIn(`${result.title} ${(result.author_name ?? []).join(" ")}`);
    // The catalog also finds books that only mention these words somewhere.
    if (!wanted.every((word) => words.some((other) => other.startsWith(word)))) continue;

    const key = wordsIn(`${book.title} ${book.author}`).join(" ");
    const known = books.get(key);
    if (!known) books.set(key, book);
    else {
      known.pages ??= book.pages;
      if (!known.series) Object.assign(known, { series: book.series, number: book.number });
    }
  }
  // Exact titles first; the rest stay in the catalog's order.
  const isExact = (book) => wordsIn(book.title).join(" ") === wanted.join(" ");
  return [...books.values()].sort((a, b) => isExact(b) - isExact(a)).slice(0, 5);
}

/** Some editions name their series: "Scythe (Arc of a Scythe)" or "Jade War (Green Bone, #2)". */
function seriesInTitle(result) {
  for (const title of [result.title, result.editions?.docs?.[0]?.title ?? ""]) {
    const numbered = splitTitle(title);
    if (numbered.series) return { series: numbered.series, number: numbered.number };
    const name = title.match(/\(([^()]+)\)\s*$/)?.[1];
    const book = name?.match(/^(.+?)(?: series)?,? book ([\d.]+)$/i);
    if (book) return { series: book[1], number: Number(book[2]) };
    if (name && !NOT_A_SERIES.test(name)) return { series: name.trim(), number: null };
  }
  return { series: "", number: null };
}

const withoutNotes = (title) => title.replace(/\s*\([^()]*\)\s*$/, "") || title;

function toBook(result) {
  return {
    title: withoutNotes(result.title),
    author: result.author_name?.[0] ?? "",
    work: result.key,
    pages: result.number_of_pages_median ?? null,
    ...seriesInTitle(result),
  };
}

/**
 * Returns a list with the book, or an empty one if the catalog doesn't have that ISBN. A translation
 * gets its own title, and `workTitle` is the one its series is listed under.
 */
export async function findByIsbn(isbn) {
  return (await search({ q: `isbn:${isbn}` }, 1)).map((result) => {
    const book = toBook(result);
    const editionTitle = result.editions?.docs?.[0]?.title;
    return editionTitle ? { ...book, title: withoutNotes(editionTitle), workTitle: book.title } : book;
  });
}
