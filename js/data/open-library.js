// Looks books up in Open Library, a free catalog that allows apps to use it. Goodreads doesn't allow
// apps to read its pages, so a Goodreads link is only used for the number and title written in it.
import { splitTitle } from "../lib/goodreads.js";
import { simplify } from "../lib/text.js";

const SEARCH_URL = "https://openlibrary.org/search.json";
const FIELDS = "title,author_name,number_of_pages_median,edition_count,editions,editions.title";
const TIMEOUT_MS = 10000;
const PAUSE_MS = 1000; // Open Library asks for at most one request a second

// Words in parentheses after a title that aren't the name of a series.
const NOT_A_SERIES =
  /edition|volume|vol\.|novel|hardcover|paperback|illustrat|comic|classic|movie|box|set\b|\d{4}/i;

async function search(params) {
  const query = new URLSearchParams({ ...params, fields: FIELDS, limit: 10 });
  const response = await fetch(`${SEARCH_URL}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Open Library: ${response.status}`);
  return (await response.json()).docs ?? [];
}

/** Links drop punctuation and letters such as ü, so titles are compared with and without those. */
const lettersOnly = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
function hasTitle(result, words) {
  const wanted = lettersOnly(words);
  const [mainTitle] = result.title.split(":");
  return [result.title, mainTitle].some(
    (title) => lettersOnly(title) === wanted || lettersOnly(simplify(title)) === wanted,
  );
}

async function searchByTitle(words) {
  const longWords = words.split(" ").filter((word) => word.length > 2);
  const results = await search({ title: (longWords.length ? longWords : [words]).join(" ") });
  const [best] = results
    .filter((result) => hasTitle(result, words))
    .sort((a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0));
  return best;
}

/** Some editions name their series: "Scythe (Arc of a Scythe)" or "Jade War (Green Bone, #2)". */
function findSeries(result) {
  for (const title of [result.title, result.editions?.docs?.[0]?.title ?? ""]) {
    const numbered = splitTitle(title);
    if (numbered.series) return { series: numbered.series, number: numbered.number };
    const name = title.match(/\(([^()]+)\)\s*$/)?.[1];
    if (name && !NOT_A_SERIES.test(name)) return { series: name.trim(), number: null };
  }
  return { series: "", number: null };
}

function toBook(result) {
  return {
    title: result.title.replace(/\s*\([^()]*\)\s*$/, "") || result.title,
    author: result.author_name?.[0] ?? "",
    pages: result.number_of_pages_median ?? null,
    ...findSeries(result),
  };
}

const capitalize = (words) => words.replace(/(^| )\p{Letter}/gu, (letter) => letter.toUpperCase());

/**
 * Takes what readReference() returned. Returns { book, match }, where match says how sure it is:
 * "exact" (by number), "title" (another book could share it), "link" (only the title in the link)
 * or "none", with no book. Throws if Open Library can't be reached.
 */
export async function lookUp({ isbn, goodreadsId, words }) {
  const [exact] = await search({ q: isbn ? `isbn:${isbn}` : `id_goodreads:${goodreadsId}` });
  if (exact) return { book: toBook(exact), match: "exact" };
  if (!words) return { book: null, match: "none" };

  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  const similar = await searchByTitle(words);
  if (similar) return { book: toBook(similar), match: "title" };
  return { book: { title: capitalize(words) }, match: "link" };
}
