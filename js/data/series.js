// Finds which series a book is in. No free catalog knows them all, so this asks Wikidata first and
// then reads what Open Library noted about each edition of the book.
import { simplify } from "../lib/text.js";

const WIKIDATA_URL = "https://www.wikidata.org/w/api.php";
const TIMEOUT_MS = 8000;
const PAUSE_MS = 1000; // Open Library asks for at most one request a second

// Words in a publisher's own collections, which editions list in the same place as the series.
const COLLECTION =
  /classic|klasik|library|press|print|omnibus|edition|collection|fiction|paperback|hardcover|books?$|roman|novel|yay[ıi]n|dizi|edebiyat|fantasy|\d{4}|\//i;

// Words that show a name really is a series, even when only one edition mentions it.
const STORY_SERIES =
  /saga|trilogy|series|myster(y|ies)|chronicles?|cycle|duology|quartet|sequence|serisi|üçleme/i;

const wordsIn = (text) => (simplify(text).match(/[\p{Letter}\p{Number}]+/gu) ?? []).join(" ");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${new URL(url).host}: ${response.status}`);
  return response.json();
}

/* Wikidata */

const askWikidata = (params) =>
  getJson(`${WIKIDATA_URL}?${new URLSearchParams({ ...params, format: "json", origin: "*" })}`);

async function getItems(ids, props) {
  if (!ids.length) return {};
  const params = { action: "wbgetentities", props, languages: "en|tr|mul", ids: ids.slice(0, 50).join("|") };
  return (await askWikidata(params)).entities ?? {};
}

const AUTHOR = "P50";
const PART_OF_SERIES = "P179";
const NUMBER_IN_SERIES = "P1545";
const claims = (item, property) => item.claims?.[property] ?? [];
const itemId = (claim) => claim.mainsnak.datavalue?.value.id;
const labels = (item) => Object.values(item?.labels ?? {}).map((label) => label.value);
const nameOf = (item) => (item?.labels?.en ?? item?.labels?.mul ?? item?.labels?.tr)?.value;

async function findInWikidata({ title: ownTitle, workTitle: title = ownTitle, author }) {
  const [byText, byName] = await Promise.all([
    askWikidata({ action: "query", list: "search", srlimit: 10, srsearch: `${title} haswbstatement:P50` }),
    askWikidata({ action: "wbsearchentities", language: "en", limit: 10, search: title }),
  ]);
  const ids = [...byText.query.search.map((hit) => hit.title), ...byName.search.map((hit) => hit.id)];
  const items = Object.values(await getItems([...new Set(ids)], "claims|labels"));

  // "Mistborn: The Hero of Ages" is the same book as "The Hero of Ages".
  const wanted = wordsIn(title);
  const hasTitle = (item) =>
    labels(item).some((label) => [label, ...label.split(":")].some((part) => wordsIn(part) === wanted));
  const books = items.filter((item) => claims(item, PART_OF_SERIES).length && hasTitle(item));

  const related = books.flatMap((book) => [...claims(book, AUTHOR), ...claims(book, PART_OF_SERIES)]);
  const names = await getItems([...new Set(related.map(itemId).filter(Boolean))], "labels");
  const surname = wordsIn(author).split(" ").at(-1);
  const isByAuthor = (book) =>
    claims(book, AUTHOR).some((claim) =>
      labels(names[itemId(claim)]).some((name) => wordsIn(name).split(" ").includes(surname)),
    );

  const found = books
    .filter(isByAuthor)
    .flatMap((book) => claims(book, PART_OF_SERIES))
    .map((claim) => ({
      series: (nameOf(names[itemId(claim)]) ?? "").replace(/ (book )?series$/i, ""),
      number: toNumber(claim.qualifiers?.[NUMBER_IN_SERIES]?.[0]?.datavalue?.value),
    }))
    .filter(({ series }) => series);
  return found.find(({ number }) => number != null) ?? found[0] ?? null;
}

/* Open Library */

const NUMBER_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
function toNumber(text) {
  const word = NUMBER_WORDS.indexOf(String(text).toLowerCase()) + 1;
  const number = word || parseFloat(text);
  return number >= 0 && number < 100 ? number : null;
}

/** Reads notes such as "The Winternight Trilogy, #1" and "A Song of Ice and Fire, Book Five". */
export function readSeriesNote(note) {
  const [, name, number] = note
    .replace(/[\u200e\u200f]/g, "")
    .trim()
    .match(/^(.*?)(?:[\s,;:(-]*(?:#|\b(?:book|bk\.?|kitap)\s+)\s*([\d.]+|[a-z]+)\b.*)?$/i) ?? ["", ""];
  const series = name.replace(/[\s,;:(.-]+$/, "").replace(/ series$/i, "");
  if (!series || COLLECTION.test(series)) return null;
  return { series, number: number ? toNumber(number) : null, sure: STORY_SERIES.test(name) };
}

async function findInOpenLibrary({ work }) {
  if (!work) return null;
  const { entries = [] } = await getJson(`https://openlibrary.org${work}/editions.json?limit=100`);
  const bySeries = new Map();
  for (const { series, number, sure } of entries
    .flatMap((entry) => entry.series ?? [])
    .map(readSeriesNote)
    .filter(Boolean)) {
    const key = wordsIn(series).replace(/^(the|a) /, "");
    const known = bySeries.get(key) ?? { series, number: null, count: 0, sure: false };
    known.count++;
    known.number ??= number;
    known.sure ||= sure;
    bySeries.set(key, known);
  }
  // Otherwise, a name on a single edition is more often a publisher's collection.
  const [best] = [...bySeries.values()]
    .filter(({ number, count, sure }) => number != null || count > 1 || sure)
    .sort((a, b) => (b.number != null) - (a.number != null) || b.count - a.count);
  return best ? { series: best.series, number: best.number } : null;
}

/** Takes a book from the catalog. Returns { series, number }, where number can be null, or null. */
export async function findSeries(book) {
  if (!book.author) return null;
  const fromWikidata = await findInWikidata(book).catch(() => null);
  if (fromWikidata?.number != null) return fromWikidata;
  await pause(PAUSE_MS);
  const fromEditions = await findInOpenLibrary(book).catch(() => null);
  return fromEditions?.number != null ? fromEditions : (fromWikidata ?? fromEditions);
}
