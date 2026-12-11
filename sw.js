/* Media Mensile Pro - service worker minimo.
   Nessuna cache dell'app: ogni apertura carica sempre l'ultima versione
   pubblicata allo stesso link pubblico. Serve solo a rendere l'app
   installabile da Chrome come Media Mensile Pro. */
self.addEventListener("install", function (event) {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});
