import { onLanguageChange, t } from "../i18n/index.js";
import { $, escapeHtml } from "../lib/dom.js";
import { randomInt, shuffle } from "../lib/random.js";
import { longestWord } from "../lib/text.js";
import { findBook, isLoaded, onBooksChange, shelfBooks, wheelBooks } from "../data/books.js";
import { onViewChange } from "./nav.js";

const MAX_SLICES = 12;
const MIN_SLICES = 8;
const SPIN_MS = 4600;
const FULL_TURNS = 4;
const INK = "#6b4a42";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const modulo = (a, n) => ((a % n) + n) % n;

let slices = []; // the books on the wheel now, clockwise from the top
let rotation = 0;
let spinning = false;
let skipRequested = false;
let startedAt = 0;
let lastDrawn = "";
let handleResult = () => {};
let handleEmpty = () => {};

/** onResult gets the chosen book; onEmpty runs when there is nothing to spin. */
export function startWheel({ onResult, onEmpty }) {
  handleResult = onResult;
  handleEmpty = onEmpty;

  $("spin").onclick = () => {
    if (!spinning) spin();
    else if (performance.now() - startedAt > 500) skipRequested = true;
  };
  startSwipe();

  new ResizeObserver(() => draw()).observe($("wheel-stage"));
  document.fonts?.ready.then(() => draw({ force: true }));
  onViewChange(() => draw());
  onBooksChange(update);
  onLanguageChange(update);
  update();
}

/* ---------- Choosing the slices ---------- */

/** Draws 12 books from a long list. A short list is repeated evenly, so every book has the same chance. */
function dealSlices() {
  const books = wheelBooks();
  const count = books.length;
  if (count >= MAX_SLICES) slices = shuffle(books).slice(0, MAX_SLICES);
  else {
    const length = count ? Math.ceil(MIN_SLICES / count) * count : 0;
    slices = Array.from({ length }, (_, i) => books[i % count]);
  }
}

function slicesAreStale() {
  const books = wheelBooks();
  const ids = new Set(books.map((book) => book.id));
  if (slices.some((book) => !ids.has(book.id))) return true;
  if (books.length >= MAX_SLICES) return slices.length !== MAX_SLICES;
  return new Set(slices.map((book) => book.id)).size !== books.length;
}

/* ---------- Drawing ---------- */

const place = (element, box) => {
  element.style.cssText = Object.entries(box)
    .map(([side, px]) => `${side}:${px}px`)
    .join(";");
};

const pointAt = (radius, degrees) => {
  const angle = (degrees * Math.PI) / 180;
  return [(radius * Math.sin(angle)).toFixed(2), (-radius * Math.cos(angle)).toFixed(2)];
};

const turnTo = (degrees) => {
  rotation = degrees;
  $("wheel").style.transform = `rotate(${degrees}deg)`;
};

function draw({ force = false } = {}) {
  if (spinning && !force) return;
  // While spinning, the slices stay as dealt, so the wheel still stops on the winner.
  if (!spinning && slicesAreStale()) dealSlices();
  slices = slices.map((book) => findBook(book.id) ?? book);

  const { clientWidth: width, clientHeight: height } = $("wheel-stage");
  if (!width || !height) return;
  const signature = [width, height, ...slices.map((book) => book.id + book.title)].join();
  if (signature === lastDrawn && !force) return;
  lastDrawn = signature;

  const size = Math.max(180, Math.min(width - 28, (height - 4) / 1.1, 520));
  const top = Math.max(size * 0.1, (height - size) / 2 + 4);
  const catWidth = size * 0.25;
  place($("wheel"), { width: size, height: size, left: (width - size) / 2, top });
  place($("wheel-cat"), {
    width: catWidth,
    left: width / 2 - catWidth / 2,
    top: top + size / 2 - catWidth * 0.44,
  });
  place($("wheel-pin"), { width: size * 0.12, left: width / 2 - size * 0.06, top: top - size * 0.098 });

  $("wheel").innerHTML = wheelSvg(size);
  turnTo(rotation);
}

/** The drawing is 200 units wide whatever its size on screen. */
function wheelSvg(size) {
  const count = slices.length || MAX_SLICES;
  const slicesSvg = Array.from({ length: count }, (_, i) => sliceSvg(slices[i], i, count, size)).join("");
  const lights = Array.from({ length: 24 }, (_, i) => {
    const [x, y] = pointAt(94, i * 15);
    const color = i % 2 ? "#fff6da" : "var(--spin)";
    return `<circle cx="${x}" cy="${y}" r="2.1" fill="${color}" stroke="${INK}" stroke-width=".7"/>`;
  }).join("");
  return `
    <svg width="${size}" height="${size}" viewBox="-100 -100 200 200" aria-hidden="true">
      <circle r="99" fill="var(--wheel-rim)" stroke="${INK}" stroke-width="1.5"/>
      ${slicesSvg}
      <circle r="89" fill="none" stroke="${INK}" stroke-width="1.5"/>
      ${lights}
      <circle r="29" fill="#fffaf0" stroke="${INK}" stroke-width="1.5"/>
    </svg>`;
}

function sliceSvg(book, index, count, size) {
  const angle = 360 / count;
  const radius = 89;
  const start = pointAt(radius, -angle / 2).join(" ");
  const end = pointAt(radius, angle / 2).join(" ");
  // Stops the last slice matching the first one beside it.
  const color = count % 7 === 1 && index === count - 1 ? 3 : index % 7;
  return `
    <g transform="rotate(${index * angle})">
      <path d="M0 0L${start}A${radius} ${radius} 0 0 1 ${end}Z" fill="var(--slice-${color})" stroke="${INK}"/>
      ${book ? sliceLabel(book, angle, size) : ""}
    </g>`;
}

/** Titles are laid out in screen pixels, then scaled into the drawing. */
function sliceLabel(book, angle, size) {
  const unit = 200 / size;
  const height = Math.min(2 * 46 * Math.tan((angle * Math.PI) / 360), 34) / unit;
  const width = 53 / unit;
  const largest = Math.max(11, Math.min(15, size * 0.036));
  const fontSize = Math.min(largest, width / (longestWord(book.title) * 0.58));
  return `
    <g transform="translate(0 -84) rotate(90) scale(${unit})">
      <foreignObject x="0" y="${-height / 2}" width="${width}" height="${height}">
        <div style="font-size:${fontSize}px"><span>${escapeHtml(book.title)}</span></div>
      </foreignObject>
    </g>`;
}

/** Refreshes the wheel, button and message after the list changes. */
function update() {
  if (spinning) return;
  draw();
  const onWheel = wheelBooks().length;
  const onShelf = shelfBooks().length;
  const button = $("spin");
  const label = onWheel || !isLoaded() ? "wheel.spin" : onShelf ? "wheel.pickBooks" : "wheel.addBook";
  button.disabled = !isLoaded();
  button.textContent = t(label);
  button.classList.toggle("long-label", label !== "wheel.spin");
  $("wheel-status").textContent = statusText(onWheel, onShelf);
}

function statusText(onWheel, onShelf) {
  if (!isLoaded()) return t("wheel.loading");
  if (!onWheel) return t(onShelf ? "wheel.noneOnWheel" : "wheel.shelfEmpty");
  if (onWheel > MAX_SLICES) return t("wheel.draws", { count: onWheel, slices: MAX_SLICES });
  return t("wheel.count", { count: onWheel });
}

/* ---------- Spinning ---------- */

function setSpinning(value) {
  spinning = value;
  document.body.classList.toggle("spinning", value);
  const others = [$("shelf-view"), $("accepted-view"), $("open-settings"), document.querySelector("nav")];
  others.forEach((element) => (element.inert = value));
}

/** Direction is 1 for clockwise and -1 for counterclockwise. */
export function spin(direction = 1) {
  if (spinning) return;
  if (!wheelBooks().length) return isLoaded() && handleEmpty();

  setSpinning(true);
  skipRequested = false;
  startedAt = performance.now();
  $("spin").textContent = t("wheel.skip");
  $("wheel-status").textContent = t("wheel.spinning");
  dealSlices();
  draw({ force: true });

  // The winner is chosen first; the wheel then turns to it, stopping a little off center.
  const index = randomInt(slices.length);
  const winner = slices[index];
  const angle = 360 / slices.length;
  const from = rotation;
  const target = -index * angle + (Math.random() - 0.5) * angle * 0.64;
  const distance = direction * (modulo(direction * (target - from), 360) + FULL_TURNS * 360);
  const duration = reducedMotion.matches ? 0 : SPIN_MS;

  let lastSlice = null;
  let pinKick = 0;
  const step = (now) => {
    const progress = duration && !skipRequested ? Math.min(1, (now - startedAt) / duration) : 1;
    turnTo(from + distance * (1 - (1 - progress) ** 4));

    // The pin flicks each time an edge passes it.
    const slice = Math.floor(rotation / angle + 0.5);
    if (lastSlice !== null && slice !== lastSlice) pinKick = 1;
    lastSlice = slice;
    pinKick *= 0.86;
    $("wheel-pin").style.transform = `rotate(${-direction * pinKick * 18}deg)`;

    if (progress < 1) return requestAnimationFrame(step);
    $("wheel-pin").style.transform = "";
    turnTo(modulo(rotation, 360));
    setTimeout(() => finish(winner), duration && !skipRequested ? 350 : 120);
  };
  requestAnimationFrame(step);
}

function finish(winner) {
  setSpinning(false);
  update();
  handleResult(findBook(winner.id) ?? winner);
}

function startSwipe() {
  const stage = $("wheel-stage");
  let start = null;
  stage.onpointerdown = (e) => (start = { x: e.clientX, y: e.clientY, time: e.timeStamp });
  stage.onpointerup = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const quick = e.timeStamp - start.time < 700;
    if (quick && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      const box = $("wheel").getBoundingClientRect();
      const topHalf = start.y < box.top + box.height / 2;
      spin(Math.sign(dx) * (topHalf ? 1 : -1));
    }
    start = null;
  };
}
