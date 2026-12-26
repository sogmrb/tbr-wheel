// Things you can do to a book that are used in more than one place.
import { t } from "../i18n/index.js";
import { deleteBooks, findBook, nextInSeries, saveBooks, setStatus } from "../data/books.js";
import { openBookForm } from "./book-form.js";
import { showToast } from "./toast.js";

const shorten = (text) => (text.length > 24 ? text.slice(0, 23) + "…" : text);

/** A change to many books leaves more time to undo it. */
export const undoTime = (count) => (count > 5 ? 20000 : 5000);

export function deleteWithUndo(books) {
  deleteBooks(books);
  const message =
    books.length > 1
      ? t("card.deletedMany", { count: books.length })
      : t("card.deletedOne", { title: shorten(books[0].title) });
  showToast(message, {
    undo: () => saveBooks(books),
    duration: undoTime(books.length),
  });
}

/** Takes a book off the list, then brings in the next one of its series if there is one. */
export function acceptBook(book) {
  setStatus(book.id, "read");
  const putBack = () => setStatus(book.id, "on");
  const celebrate = () => showToast(t("card.happyReading"), { undo: putBack });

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
    return showToast(t("card.nextUp", { title: next.book.title }), {
      undo: () => {
        putBack();
        if (findBook(next.book.id)) setStatus(next.book.id, "off");
      },
    });
  }
  celebrate();
}
