/* Stale-While-Revalidate Service Worker for CET-6 Vocab Trainer & Exam Platform
   Serves HTML/JS/exam/book static assets in <30ms from local Cache Storage while
   quietly refreshing in the background so GitHub Pages latency never blocks open time. */
const CACHE_NAME = "cet6-static-v11";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Only cache same-origin static HTML/JS/CSS; skip Range requests, MP3 audio, and API/Firestore calls
  if (url.origin !== self.location.origin) return;
  if (req.headers.has("range")) return;
  if (url.pathname.includes("/audio/") || url.pathname.endsWith(".mp3") || url.pathname.startsWith("/api/")) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: false });
      const networkFetch = fetch(req).then((resp) => {
        if (resp && resp.status === 200 && resp.type === "basic") {
          cache.put(req, resp.clone()).catch(() => {});
        }
        return resp;
      }).catch(() => cached);

      return cached || networkFetch;
    })
  );
});
