// Works out which book someone means from a pasted Goodreads link, an ISBN or a title.

/** The last digit of an ISBN is worked out from the others, which catches typing mistakes. */
function isValidIsbn(isbn) {
  const digits = [...isbn].map((char) => (char === "X" ? 10 : Number(char)));
  if (isbn.length === 10) return digits.reduce((sum, digit, i) => sum + digit * (10 - i), 0) % 11 === 0;
  return digits.reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

const cleanIsbn = (text) =>
  text
    .toUpperCase()
    .replace(/^ISBN(-1[03])?\s*:?/, "")
    .replace(/[\s\p{Dash}]/gu, "");

/**
 * Returns one of:
 * - { goodreadsId, words } for a link. `words` is the title as written in the link, without its
 *   punctuation. Links shared from the iPhone app have none, so it can be empty.
 * - { isbn }
 * - { title } for anything else that could be a title
 * - { problem } with "empty", "link" or "isbn", when it can't be used
 *
 * A link may have other text around it, as shared messages often do.
 */
export function readReference(input) {
  const text = input.trim();
  if (!text) return { problem: "empty" };

  const link = text.match(/goodreads\.com\/(?:[a-z]{2}\/)?book\/show\/(\d+)(?:[-.]([^\s/?#]+))?/i);
  if (link) return { goodreadsId: link[1], words: (link[2] ?? "").replace(/[-_.]+/g, " ").trim() };
  if (/https?:\/\/|goodreads\.com/i.test(text)) return { problem: "link" };

  const isbn = cleanIsbn(text);
  if (/^(97[89]\d{10}|\d{9}[\dX])$/.test(isbn)) return isValidIsbn(isbn) ? { isbn } : { problem: "isbn" };
  if (/^\d{9,}$/.test(isbn)) return { problem: "isbn" };
  return { title: text };
}
