import { t } from "../i18n/index.js";
import { escapeHtml } from "../lib/dom.js";
import { widestWord } from "../lib/text.js";

const COLORS = [0, 1, 2, 3, 4, 5, 6].map((i) => `var(--slice-${i})`);
const PATTERNS = [
  "none",
  "radial-gradient(#fff8 3px,#0000 3.5px) 4px 4px/18px 18px",
  "repeating-linear-gradient(45deg,#fff5 0 7px,#0000 7px 16px)",
  "linear-gradient(#fff5 50%,#0000 0) 0 0/20px 20px,linear-gradient(90deg,#fff5 50%,#0000 0) 0 0/20px 20px",
];

const COVER_ART = [
  '<path d="M25 6l6 12 13 2-9.500 9 2.500 13-12-6.500L13 42l2.500-13L6 20l13-2z" fill="#fff"/>',
  '<path d="M31 7a18 18 0 1 0 12 28A16 16 0 0 1 31 7z" fill="#fff6da"/><path d="M39 12l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="#fff"/>',
  '<path d="M25 42C3 27 8 10 17 10c5 0 8 4 8 7 0-3 3-7 8-7 9 0 14 17-8 32z" fill="#ff93a8"/>',
  '<g fill="#fff"><circle cx="25" cy="13" r="7.500"/><circle cx="37" cy="22" r="7.500"/><circle cx="32.500" cy="36" r="7.500"/><circle cx="17.500" cy="36" r="7.500"/><circle cx="13" cy="22" r="7.500"/></g><circle cx="25" cy="26" r="6.500" fill="#ffe19c"/>',
  '<path d="M36 22h4a5.500 5.500 0 0 1 0 12h-4" fill="none"/><path d="M9 18h28v14c0 6-5 10-10 10h-8c-5 0-10-4-10-10z" fill="#fff"/><path d="M18 12q-3-3 0-7M27 12q-3-3 0-7" fill="none"/>',
  '<path d="M25 26c8 0 13 7 11 12-2 4-7 2-11 2s-9 2-11-2c-2-5 3-12 11-12z" fill="#ffc6ce"/><g fill="#ffc6ce"><circle cx="10" cy="23" r="4.500"/><circle cx="19" cy="14" r="4.500"/><circle cx="31" cy="14" r="4.500"/><circle cx="40" cy="23" r="4.500"/></g>',
];
const INK = 'stroke="#6b4a42" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';

// Little things that sit between the books.
export const DECORATIONS = [
  `<svg width="92" viewBox="0 0 104 76" ${INK}><g class="tail"><path d="M80 66c18 4 24-10 14-17" fill="none" stroke-width="13"/><path d="M80 66c18 4 24-10 14-17" fill="none" stroke="#b4bccb" stroke-width="7"/></g><path d="M34 74C30 44 46 28 62 28c20 0 30 24 25 46z" fill="#b4bccb"/><path d="M8 48C6 30 9 20 13 20c4 0 9 7 13 9q8-2 15 0c4-2 9-9 13-9 4 0 7 10 5 28 3 18-9 26-25 26S5 66 8 48z" fill="#c3cad8"/><path d="M19 50q4 4 8 0M40 50q4 4 8 0M30 57q3.500 3 7 0" fill="none"/><g fill="#ffb3c0" stroke="none"><ellipse cx="17" cy="58" rx="5" ry="3"/><ellipse cx="50" cy="58" rx="5" ry="3"/></g></svg>`,
  `<svg width="60" viewBox="0 0 66 84" ${INK}><g class="leaves"><path d="M33 56C14 52 8 36 13 26c13 3 20 14 20 30zM33 56c0-18 8-28 21-28 4 13-4 26-21 28zM33 56C27 40 27 24 33 14c8 12 7 28 0 42z" fill="#a9d8b5"/></g><path d="M14 58h38l-5 24H19z" fill="#d5c8f0"/><path d="M11 53h44v9H11z" fill="#d5c8f0"/></svg>`,
  `<svg width="80" viewBox="2 0 64 58"><use href="#mochi"/></svg>`,
  `<svg width="70" viewBox="0 0 76 84" ${INK}><path d="M56 40h6a8 8 0 0 1 0 17h-6" fill="none"/><path d="M12 34h44v18c0 9-7 14-14 14H26c-7 0-14-5-14-14z" fill="#fffaf5"/><g class="steam"><path d="M27 22q-4-5 0-10M41 22q-4-5 0-10" fill="none"/></g><path d="M34 57c-9-6-6-12-3-12 2 0 3 1.500 3 2.500 0-1 1-2.500 3-2.500 3 0 6 6-3 12z" fill="#ff93a8" stroke-width="2"/><rect x="5" y="67" width="60" height="15" rx="4" fill="#ffe19c"/></svg>`,
];
// A book always gets the same look, worked out from its id.
const hash = (book) => [...book.id].reduce((h, char) => (h * 31 + char.charCodeAt(0)) >>> 0, 7);
const look = (book) => {
  const h = hash(book);
  return {
    style: `--cover:${COLORS[h % COLORS.length]};--cover-pattern:${PATTERNS[(h >>> 4) % PATTERNS.length]}`,
    art: COVER_ART[(h >>> 7) % COVER_ART.length],
    height: 128 + (h % 4) * 4,
  };
};

// The title shrinks when its widest word would not fit across the label (see covers.css).
const title = (book, size) =>
  `<b style="--size:${size}px;--widest-word:${widestWord(book.title).toFixed(2)}">${escapeHtml(book.title)}</b>`;

// Widths measured before the font arrived are off, so measure again.
document.fonts?.addEventListener("loadingdone", () => {
  document.querySelectorAll(".plate b").forEach((element) => {
    element.style.setProperty("--widest-word", widestWord(element.textContent).toFixed(2));
  });
});

/** The small cover on the shelf. */
export function smallCover(book) {
  const { style, art, height } = look(book);
  const size = book.title.length > 26 ? 11.5 : 13;
  const label = book.status === "read" ? book.title : t(`cover.${book.status}`, { title: book.title });
  const number = book.series && book.number != null ? `<small>#${escapeHtml(book.number)}</small>` : "";
  return `
    <button class="cover${book.status === "off" ? " off" : ""}" style="${style};height:${height}px"
      aria-label="${escapeHtml(label)}">
      <span class="front">
        <span class="plate">${title(book, size)}</span>
        <span class="art"><svg viewBox="0 0 50 50" ${INK}>${art}</svg>${number}</span>
      </span>
      ${book.status === "on" ? "<i></i>" : ""}
    </button>`;
}

/** The large cover on the book card. */
export function largeCover(book) {
  const { style, art } = look(book);
  const { length } = book.title;
  const size = length > 34 ? 13 : length > 20 ? 15 : 17.5;
  return `
    <div class="book" style="${style}" aria-hidden="true">
      <div class="ribbon"></div>
      <div class="front">
        <div class="plate">${title(book, size)}</div>
        <svg viewBox="0 0 50 50" stroke="#6b4a42" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${art}</svg>
      </div>
    </div>`;
}
