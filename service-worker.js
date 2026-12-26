// Keeps complete versions of the app on the device, so it opens at once and works offline.
//
// Right after a release the servers can hand out a mix of old and new files. So a new version is
// downloaded next to the current one, and used only when every file matches its fingerprint in
// version.json. The page is then told that a new version is ready.
//
// An open page keeps the version it was opened with. Which one that is is saved, not just kept in
// memory, because the browser stops this worker when it's idle and starts it again for the next request.

const STATE = "tbr-state";
const READY = "/ready-version";
const PAGE_PREFIX = "/page-version/"; // + the page's client id
const RETRY_AFTER_MS = 15000;
const MAX_TRIES = 8;
// A page that has just been requested may not be listed as open yet, so its entry isn't removed.
const NEW_PAGE_GRACE_MS = 60000;

const cacheName = (version) => `tbr-files-${version}`;
const versionOfPage = new Map(); // what has been read or saved since this worker started
let updating = null;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim().then(update)));

self.addEventListener("message", (event) => {
  if (event.data === "check") event.waitUntil(update());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(event, new URL(request.url)));
});

async function answer(event, url) {
  const isPage = event.request.mode === "navigate";
  const version = (!isPage && (await pageVersion(event.clientId))) || (await readyVersion());
  if (!version) return fetch(event.request);
  if (isPage) event.waitUntil(rememberPage(event.resultingClientId, version));

  // The address may carry a one-time sign-in code. Only the page needs it.
  const path = url.origin + url.pathname.replace(/\/$/, "/index.html");
  const cache = await caches.open(cacheName(version));
  return (await cache.match(path)) ?? fetch(event.request);
}

async function readyVersion() {
  const saved = await (await caches.open(STATE)).match(READY);
  return saved ? saved.text() : null;
}

/** The version a page was opened with, or null if it isn't known. */
async function pageVersion(clientId) {
  if (!clientId) return null;
  if (!versionOfPage.has(clientId)) {
    const saved = await (await caches.open(STATE)).match(PAGE_PREFIX + clientId);
    versionOfPage.set(clientId, saved ? await saved.text() : null);
  }
  return versionOfPage.get(clientId);
}

async function rememberPage(clientId, version) {
  if (!clientId) return;
  versionOfPage.set(clientId, version);
  const saved = new Response(version, { headers: { "x-saved-at": String(Date.now()) } });
  await (await caches.open(STATE)).put(PAGE_PREFIX + clientId, saved);
}

/** Forgets pages that have been closed. Returns the versions the open pages use. */
async function versionsInUse() {
  const state = await caches.open(STATE);
  const open = new Set((await self.clients.matchAll({ includeUncontrolled: true })).map((page) => page.id));
  const inUse = new Set();
  for (const request of await state.keys()) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith(PAGE_PREFIX)) continue;
    const clientId = pathname.slice(PAGE_PREFIX.length);
    const saved = await state.match(request);
    const isNew = Date.now() - Number(saved.headers.get("x-saved-at")) < NEW_PAGE_GRACE_MS;
    if (open.has(clientId) || isNew) inUse.add(await saved.text());
    else {
      versionOfPage.delete(clientId);
      await state.delete(request);
    }
  }
  return inUse;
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
  await versionsInUse(); // a good moment to forget closed pages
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

/** Open pages keep the version they were opened with, so every version still in use stays. */
async function makeReady(version) {
  const previous = await readyVersion();
  await (await caches.open(STATE)).put(READY, new Response(version));
  // The previous version also stays for pages opened before their versions were saved.
  const versions = [version, previous, ...(await versionsInUse())];
  const keep = new Set([STATE, ...versions.map(cacheName)]);
  for (const name of await caches.keys()) if (!keep.has(name)) await caches.delete(name);
}
