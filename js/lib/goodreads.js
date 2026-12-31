/** Splits CSV text into rows of fields, allowing quotes, commas and line breaks inside quoted fields. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

// Goodreads names one series in several ways, such as "The Licanius Trilogy" and "Licanius".
const seriesKey = (name) =>
  name
    .toLowerCase()
    .replace(/^the | (trilogy|saga|series|chronicles?|diaries|mysteries|cycle|duology)$/g, "")
    .trim();

/** "Jade War (The Green Bone Saga, #2)" becomes a title, a series and a number. */
export function splitTitle(raw) {
  const match = raw.match(/^(.*?)\s*\((.*?),?\s*#([\d.]+)[^)]*\)\s*$/);
  if (!match) return { title: raw.trim(), series: "", number: null };
  return { title: match[1].trim(), series: match[2].trim(), number: Number(match[3]) };
}

/**
 * Finds the to-read books in a Goodreads library export that aren't in `existing` yet.
 * Only the earliest book of each new series is kept. Returns null if the file isn't an export.
 */
export function findNewBooks(csvText, existing) {
  const [header = [], ...rows] = parseCsv(csvText.replace(/^\uFEFF/, ""));
  if (!header.includes("Exclusive Shelf") || !header.includes("Title")) return null;
  const read = (row, column) => row[header.indexOf(column)] ?? "";

  const knownIds = new Set(existing.map((book) => book.id));
  const knownTitles = new Set(existing.map((book) => book.title.toLowerCase()));
  const knownSeries = new Set(existing.filter((book) => book.series).map((book) => seriesKey(book.series)));

  const found = [];
  const firstInSeries = new Map();
  for (const row of rows) {
    if (read(row, "Exclusive Shelf") !== "to-read") continue;
    const { title, series, number } = splitTitle(read(row, "Title"));
    const book = {
      id: "g" + read(row, "Book Id"),
      title: title.slice(0, 200),
      author: read(row, "Author").replace(/\s+/g, " ").trim(),
      series,
      number,
      pages: Number(read(row, "Number of Pages")) || null,
      status: "on",
    };
    if (knownIds.has(book.id) || knownTitles.has(book.title.toLowerCase())) continue;
    if (series) {
      const key = seriesKey(series);
      if (knownSeries.has(key)) continue;
      const earlier = firstInSeries.get(key);
      if (earlier && earlier.number <= number) continue;
      if (earlier) found.splice(found.indexOf(earlier), 1);
      firstInSeries.set(key, book);
    }
    found.push(book);
  }
  return found;
}
