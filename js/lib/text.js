/** Makes text easy to match: "ince" finds "İnce", and "agri dagi" finds "Ağrı Dağı". */
export const simplify = (text) =>
  text
    .toLowerCase()
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "");

/** The length of the longest word, which decides how large a title can be without breaking a word. */
export const longestWord = (text) => Math.max(...text.split(/\s+/).map((word) => word.length));

const pen = document.createElement("canvas").getContext("2d");

/**
 * How wide the widest word is in the bold text font, as a multiple of the font size.
 * Lines can also break after a hyphen, so "Slaughterhouse-Five" counts as two words.
 */
export function widestWord(text) {
  pen.font = `700 100px ${getComputedStyle(document.body).fontFamily}`;
  const words = text.match(/[^\s-]+-?|-/g) ?? [];
  return Math.max(1, ...words.map((word) => pen.measureText(word).width / 100));
}
