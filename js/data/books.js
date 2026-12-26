// The reading list. A book's status is "on" (on the wheel), "off" (on the shelf only) or "read" (accepted).
import { getRows, onChange, saveRows } from "./cloud.js";

let books = [];
let loaded = false;
const listeners = new Set();

// Rows use short names to stay small.
const fromRow = (id, row) => ({
  id,
  title: row.t,
  author: row.a ?? "",
  series: row.s ?? "",
  number: row.n ?? null,
  pages: row.p ?? null,
  status: row.st,
  order: row.o ?? 0,
  acceptedAt: row.at,
});
const toRow = (book) => ({
  t: book.title,
  a: book.author,
  s: book.series,
  n: book.number,
  p: book.pages,
  st: book.status,
  o: book.order,
  ...(book.acceptedAt && { at: book.acceptedAt }),
});

onChange(() => {
  books = Object.entries(getRows("books"))
    .map(([id, row]) => fromRow(id, row))
    .filter((book) => book.title)
    .sort((a, b) => a.order - b.order);
  loaded = true;
  listeners.forEach((listener) => listener());
});

export const onBooksChange = (listener) => listeners.add(listener);
export const isLoaded = () => loaded;

export const allBooks = () => books;
export const findBook = (id) => books.find((book) => book.id === id);
export const shelfBooks = () => books.filter((book) => book.status !== "read");
export const wheelBooks = () => books.filter((book) => book.status === "on");
export const acceptedBooks = () =>
  books.filter((book) => book.status === "read").sort((a, b) => b.acceptedAt - a.acceptedAt);

export const seriesLabel = ({ series, number }) =>
  series ? series + (number != null ? ` #${number}` : "") : "";

export const newBookId = () => "b" + crypto.randomUUID().slice(0, 12);

export const saveBooks = (list) =>
  saveRows(
    "books",
    list.map((book) => [book.id, toRow(book)]),
  );
export const deleteBooks = (list) =>
  saveRows(
    "books",
    list.map((book) => [book.id, null]),
  );

export function setStatus(id, status) {
  const book = findBook(id);
  if (!book) return;
  saveBooks([{ ...book, status, acceptedAt: status === "read" ? Date.now() : book.acceptedAt }]);
}

export function nextInSeries({ series, number }) {
  if (!series || number == null) return null;
  const next = Math.floor(number) + 1;
  const book = books.find((b) => b.series.toLowerCase() === series.toLowerCase() && b.number === next);
  return { number: next, book };
}
