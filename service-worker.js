// Keeps complete versions of the app on the device, so it opens at once and works offline.
//
// Right after a release the servers can hand out a mix of old and new files. So a new version is
// downloaded next to the current one, and used only when every file matches its fingerprint in
// version.json. The page is then told that a new version is ready.

const STATE = "tbr-state";
const READY = "/ready-version";
const RETRY_AFTER_MS = 15000;
const MAX_TRIES = 8;

const cacheName = (version) => `tbr-files-${version}`;
const versionOfClient = new Map(); // a page keeps the version it was opened with
let updating = null;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim().then(update)));

self.addEventListener("message", (event) => {
  if (event.data === "check") event.waitUntil(update());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(event, url));
});

async function answer(event, url) {
  const isPage = event.request.mode === "navigate";
  const version = (!isPage && versionOfClient.get(event.clientId)) || (await readyVersion());
  if (!version) return fetch(event.request);
  if (isPage) versionOfClient.set(event.resultingClientId, version);

  // The address may carry a one-time sign-in code. Only the page needs it.
  const path = url.origin + url.pathname.replace(/\/$/, "/index.html");
  const cache = await caches.open(cacheName(version));
  return (await cache.match(path)) ?? fetch(event.request);
}

async function readyVersion() {
  const saved = await (await caches.open(STATE)).match(READY);
  return saved ? saved.text() : null;
}

/** Downloads the newest version if there is one, then tells every open page which version is ready. */
function update() {
  updating ??= downloadNewest()
    .catch(() => {}) // offline: the next check tries again
    .then(announce)
    .finally(() => (updating = null));
  return updating;
}

async function announce() {
  const ready = await readyVersion();
  const pages = await self.clients.matchAll({ includeUncontrolled: true });
  if (ready) pages.forEach((page) => page.postMessage({ ready }));
}

async function downloadNewest() {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const response = await fetch("version.json", { cache: "no-store" });
    if (!response.ok) return; // running locally
    const { version, files } = await response.clone().json();
    if (version === (await readyVersion())) return;
    if (await downloadAll(version, files, response)) return makeReady(version);
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
  }
}

/** Returns false if any file didn't match, which means the servers haven't caught up yet. */
async function downloadAll(version, files, versionFile) {
  const cache = await caches.open(cacheName(version));
  const results = await Promise.all(
    Object.entries(files).map(async ([path, fingerprint]) => {
      if (await cache.match(path)) return true; // from an earlier try
      const response = await fetch(path, { cache: "no-cache" });
      if (!response.ok || (await sha256(response.clone())) !== fingerprint) return false;
      await cache.put(path, response);
      return true;
    }),
  );
  if (!results.every(Boolean)) return false;
  await cache.put("version.json", versionFile);
  return true;
}

async function sha256(response) {
  const digest = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Pages that are still open keep using the previous version, so that one stays too. */
async function makeReady(version) {
  const previous = await readyVersion();
  await (await caches.open(STATE)).put(READY, new Response(version));
  const keep = [STATE, cacheName(version), cacheName(previous)];
  for (const name of await caches.keys()) if (!keep.includes(name)) await caches.delete(name);
}
