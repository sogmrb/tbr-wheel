// A plain script, not a module, so the theme is applied before the page is drawn.
{
  const STORAGE_KEY = "tbr-skin";
  const root = document.documentElement;
  const prefersDark = matchMedia("(prefers-color-scheme: dark)");

  let choice = "auto";
  try {
    choice = localStorage.getItem(STORAGE_KEY) || "auto";
  } catch {}

  const apply = () => {
    root.dataset.skin = choice === "auto" ? (prefersDark.matches ? "starry" : "strawberry") : choice;
  };

  window.theme = {
    get: () => choice,
    set(name) {
      choice = name;
      try {
        localStorage.setItem(STORAGE_KEY, name);
      } catch {}
      apply();
    },
  };

  prefersDark.addEventListener("change", apply);
  apply();
}
