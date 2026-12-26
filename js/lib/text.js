/** Makes text easy to match: "ince" finds "İnce", and "agri dagi" finds "Ağrı Dağı". */
export const simplify = (text) =>
  text
    .toLowerCase()
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "");

/** The length of the longest word, which decides how large a title can be without breaking a word. */
export const longestWord = (text) => Math.max(...text.split(/\s+/).map((word) => word.length));
