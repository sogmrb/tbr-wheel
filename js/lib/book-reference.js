// Works out which book someone means from a pasted Goodreads link or an ISBN.

/** The last digit of an ISBN is worked out from the others, which catches typing mistakes. */
function isValidIsbn(isbn) {
  const digits = [...isbn].map((char) => (char === "X" ? 10 : Number(char)));
  if (isbn.length === 10) return digits.reduce((sum, digit, i) => sum + digit * (10 - i), 0) % 11 === 0;
  return digits.reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

function findIsbn(text) {
  const isbn = text
    .toUpperCase()
    .replace(/^ISBN(-1[03])?\s*:?/, "")
    .replace(/[\s\p{Dash}]/gu, "");
  return /^(97[89]\d{10}|\d{9}[\dX])$/.test(isbn) && isValidIsbn(isbn) ? isbn : null;
}

/**
 * Returns { goodreadsId, words } for a link, { isbn } for an ISBN, or null for anything else.
 * `words` is the title as it appears in the link, without its punctuation, and can be empty.
 * The link may have other text around it, as shared messages often do.
 */
export function readReference(text) {
  const link = text.match(/goodreads\.com\/(?:[a-z]{2}\/)?book\/show\/(\d+)(?:[-.]([^\s/?#]+))?/i);
  if (link) {
    const words = (link[2] ?? "").replace(/[-_.]+/g, " ").trim();
    return { goodreadsId: link[1], words };
  }
  const isbn = findIsbn(text.trim());
  return isbn ? { isbn } : null;
}
