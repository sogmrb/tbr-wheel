// Shows a message when service-worker.js has a newer version ready.
import { whenSaved } from "../data/cloud.js";
import { $ } from "../lib/dom.js";

const CHECK_EVERY_MS = 30 * 60 * 1000;

/** The version this page was opened with. The service worker answers this from the page's own version. */
async function runningVersion() {
  try {
    const response = await fetch("version.json");
    return response.ok ? (await response.json()).version : null;
  } catch {
    return null;
  }
}

export async function startUpdates() {
  const { serviceWorker } = navigator;
  if (!serviceWorker) return;

  $("update-refresh").onclick = async () => {
    $("update-refresh").disabled = true;
    await whenSaved();
    location.reload();
  };
  $("update-later").onclick = () => ($("update-notice").hidden = true);

  const running = await runningVersion();
  let lastAnnounced = running;
  serviceWorker.addEventListener("message", ({ data }) => {
    if (!running || !data.ready || data.ready === lastAnnounced) return;
    lastAnnounced = data.ready; // each version is announced once
    $("update-notice").hidden = false;
  });
  serviceWorker.startMessages();

  const check = () => !document.hidden && serviceWorker.controller?.postMessage("check");
  document.addEventListener("visibilitychange", check);
  setInterval(check, CHECK_EVERY_MS);
  serviceWorker.register("service-worker.js").then(check, () => {});
}
