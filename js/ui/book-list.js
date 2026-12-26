import { DECORATIONS, smallCover } from "./covers.js";

const drawnHtml = new WeakMap();

/** Updates a bookcase in place, so scrolling and focus survive. Items are books or { id, decoration }. */
export function renderBookList(list, items) {
  const existing = new Map([...list.children].map((element) => [element.dataset.id, element]));
  items.forEach((item, i) => {
    const element = existing.get(item.id) ?? document.createElement("li");
    existing.delete(item.id);
    element.dataset.id = item.id;
    const html = item.decoration != null ? DECORATIONS[item.decoration] : smallCover(item);
    if (drawnHtml.get(element) !== html) {
      drawnHtml.set(element, html);
      element.innerHTML = html;
    }
    if (list.children[i] !== element) list.insertBefore(element, list.children[i] ?? null);
  });
  existing.forEach((element) => element.remove());
}
