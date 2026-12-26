// Asks the server for the latest version of every file, instead of trusting copies up to 10 minutes old.
// Unchanged files aren't downloaded again. Without a connection, the last saved copies are used.
const CACHE = "tbr-wheel";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  event.respondWith(latest(request, url, event));
});

async function latest(request, url, event) {
  try {
    const response = await fetch(request, { cache: "no-cache" });
    // Addresses with a query can hold a one-time sign-in code, so they are never stored.
    if (response.ok && !url.search) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(url.href, copy)));
    }
    return response;
  } catch (error) {
    const saved = await caches.match(url.origin + url.pathname);
    if (saved) return saved;
    throw error;
  }
}
