export const $ = (id) => document.getElementById(id);

export const escapeHtml = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const plural = (count, word) => `${count} ${count === 1 ? word : word + "s"}`;

/** Replaces every element that has data-include with the HTML file it names. */
export async function loadIncludes() {
  const placeholders = [...document.querySelectorAll("[data-include]")];
  const files = await Promise.all(
    placeholders.map(async ({ dataset }) => {
      const response = await fetch(dataset.include);
      if (!response.ok) throw new Error(`${dataset.include}: ${response.status}`);
      return response.text();
    }),
  );
  placeholders.forEach((placeholder, i) => (placeholder.outerHTML = files[i].trim()));
}

/** Focus rings show only while someone is using the keyboard. */
export function trackKeyboardUse() {
  const root = document.documentElement;
  const isNavigationKey = /^(Tab|Arrow|Enter| |Escape)/;
  addEventListener("keydown", (e) => isNavigationKey.test(e.key) && root.classList.add("keyboard"), true);
  addEventListener("pointerdown", () => root.classList.remove("keyboard"), true);
}
