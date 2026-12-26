import { $, escapeHtml } from "../lib/dom.js";
import { findBook, seriesLabel, setStatus } from "../data/books.js";
import { acceptBook, deleteWithUndo } from "./book-actions.js";
import { openBookForm } from "./book-form.js";
import { largeCover } from "./covers.js";
import { closeOnOutsideTap } from "./dialogs.js";
import { showToast } from "./toast.js";
import { spin } from "./wheel.js";

const TITLES = { picked: "How about this?", shelf: "Book card", accepted: "You accepted this" };
const BUTTONS = {
  picked: () => `
    <button data-action="retry">Retry</button>
    <button class="primary" data-action="accept">Accept</button>`,
  shelf: (book) => `
    <button class="switch" role="switch" aria-checked="${book.status === "on"}" data-action="toggle">On the wheel<i></i></button>
    <button data-action="edit">Edit</button>
    <button class="danger" data-action="delete">Delete</button>`,
  accepted: () => `
    <button class="danger" data-action="delete">Delete</button>
    <button class="primary" data-action="put-back">Put back</button>`,
};
const PETALS = 10;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let current = { id: null, mode: null };

export function startBookCard() {
  $("book-card-actions").onclick = (e) => {
    const button = e.target.closest("[data-action]");
    if (button) runAction(button);
  };
  // After a spin, a stray tap shouldn't throw the result away.
  closeOnOutsideTap("book-card", () => current.mode !== "picked");
}

/** Mode is "picked" (after a spin), "shelf" or "accepted". */
export function showBook(book, mode) {
  current = { id: book.id, mode };
  const chips = [seriesLabel(book), book.pages && `${book.pages} pages`].filter(Boolean);
  $("book-card-title").textContent = TITLES[mode];
  $("book-card-details").innerHTML = `
    ${largeCover(book)}
    <h3>${escapeHtml(book.title)}</h3>
    ${book.author ? `<p>${escapeHtml(book.author)}</p>` : ""}
    ${chips.length ? `<div class="chips">${chips.map((chip) => `<span>${escapeHtml(chip)}</span>`).join("")}</div>` : ""}`;
  $("book-card-actions").innerHTML = BUTTONS[mode](book);

  const card = $("book-card");
  card.querySelectorAll(".petal").forEach((petal) => petal.remove());
  if (mode === "picked" && !reducedMotion.matches) dropPetals(card);
  if (!card.open) card.showModal();
}

function dropPetals(card) {
  for (let i = 0; i < PETALS; i++) {
    const petal = document.createElement("i");
    petal.className = "petal";
    petal.style.cssText = `left:${i * 10}%;animation-delay:${(i * 0.37) % 1.3}s`;
    card.append(petal);
  }
}

function runAction(button) {
  const { action } = button.dataset;
  const book = findBook(current.id);
  if (action === "toggle") {
    if (!book) return;
    const status = book.status === "on" ? "off" : "on";
    setStatus(book.id, status);
    return button.setAttribute("aria-checked", status === "on");
  }

  $("book-card").close();
  if (action === "retry") return spin();
  if (!book) return;
  if (action === "accept") acceptBook(book);
  else if (action === "edit") openBookForm({ book });
  else if (action === "delete") deleteWithUndo([book]);
  else if (action === "put-back") {
    setStatus(book.id, "on");
    showToast("Back on your shelf and the wheel");
  }
}
