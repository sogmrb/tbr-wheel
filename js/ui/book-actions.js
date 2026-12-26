// Things you can do to a book that are used in more than one place.
import { deleteBooks, findBook, nextInSeries, saveBooks, setStatus } from "../data/books.js";
import { openBookForm } from "./book-form.js";
import { showToast } from "./toast.js";

const shorten = (text) => (text.length > 24 ? text.slice(0, 23) + "…" : text);

export function deleteWithUndo(books) {
  deleteBooks(books);
  showToast(books.length > 1 ? `Deleted ${books.length} books` : `Deleted “${shorten(books[0].title)}”`, {
    undo: () => saveBooks(books),
    duration: books.length > 5 ? 20000 : 5000,
  });
}

/** Takes a book off the list, then brings in the next one of its series if there is one. */
export function acceptBook(book) {
  setStatus(book.id, "read");
  const putBack = () => setStatus(book.id, "on");
  const celebrate = () => showToast("Happy reading! It’s off your list.", { undo: putBack });

  const next = nextInSeries(book);
  if (next && !next.book) {
    const { author, series } = book;
    return openBookForm({
      values: { author, series, number: next.number },
      after: book,
      onSkip: celebrate,
    });
  }
  if (next?.book.status === "off") {
    setStatus(next.book.id, "on");
    return showToast(`Next up: “${next.book.title}”`, {
      undo: () => {
        putBack();
        if (findBook(next.book.id)) setStatus(next.book.id, "off");
      },
    });
  }
  celebrate();
}
