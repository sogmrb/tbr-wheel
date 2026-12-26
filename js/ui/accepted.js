import { $ } from "../lib/dom.js";
import { acceptedBooks, findBook, onBooksChange } from "../data/books.js";
import { showBook } from "./book-card.js";
import { renderBookList } from "./book-list.js";

export function startAccepted() {
  $("accepted-list").onclick = (e) => {
    const book = findBook(e.target.closest("li")?.dataset.id);
    if (book) showBook(book, "accepted");
  };
  onBooksChange(() => {
    const books = acceptedBooks();
    renderBookList($("accepted-list"), books);
    $("accepted-empty").hidden = books.length > 0;
  });
}
