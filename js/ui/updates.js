// Tells people who leave the app open that a newer version is online.
import { whenSaved } from "../data/cloud.js";
import { $ } from "../lib/dom.js";

const CHECK_EVERY_MS = 30 * 60 * 1000;

let knownVersion = null;

/** GitHub Pages gives every file a new date with each release, so index.html's date works as the version. */
async function latestVersion() {
  try {
    const response = await fetch("index.html", { method: "HEAD", cache: "no-store" });
    return response.ok ? response.headers.get("last-modified") : null;
  } catch {
    return null; // offline: try again next time
  }
}

async function check() {
  if (document.hidden) return;
  const latest = await latestVersion();
  if (!latest || latest === knownVersion) return;
  const isUpdate = knownVersion !== null;
  knownVersion = latest;
  if (isUpdate) $("update-notice").hidden = false;
}

export function startUpdates() {
  $("update-refresh").onclick = async () => {
    $("update-refresh").disabled = true;
    await whenSaved();
    location.reload();
  };
  // Stays away until there is another new version.
  $("update-later").onclick = () => ($("update-notice").hidden = true);

  check();
  document.addEventListener("visibilitychange", check);
  setInterval(check, CHECK_EVERY_MS);
}
