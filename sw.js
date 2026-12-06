// Service worker de La Demeure : les images, polices, bibliothèques et paroles
// venues d'autres sites passent par le serveur local (/api/cache), qui en garde
// une copie sur le disque. Une fois vues en ligne, elles marchent sans Internet.
const HOSTS = /(^|\.)(dzcdn\.net|ytimg\.com|wikimedia\.org|googleapis\.com|gstatic\.com|lrclib\.net|flagcdn\.com|tmdb\.org|openlibrary\.org|jsdelivr\.net|cdnjs\.cloudflare\.com)$/;
// Pas les API qui changent à chaque appel (recherches TMDB, Wikidata…) : seulement
// les fichiers, et les paroles LRCLIB
const cacheable = (u) =>
  HOSTS.test(u.hostname) &&
  !(u.hostname === "api.themoviedb.org") &&
  (u.hostname !== "lrclib.net" || u.pathname.startsWith("/api/search") || u.pathname.startsWith("/api/get"));

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin || !cacheable(url)) return;
  e.respondWith(
    fetch(`/api/cache?u=${encodeURIComponent(req.url)}`)
      .then((r) => (r.ok ? r : fetch(req)))
      .catch(() => fetch(req)),
  );
});
