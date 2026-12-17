/* Media Mensile Pro - service worker minimo.
   Rete prima, sempre: ogni apertura con rete carica l'ultima versione
   pubblicata allo stesso link pubblico, senza restare su una copia
   vecchia in cache. La cache serve solo se la rete manca del tutto:
   così l'app installata si apre lo stesso, con l'ultima versione
   vista. I giorni inseriti non stanno qui: restano salvati
   nell'app sul telefono. Serve anche a rendere l'app installabile
   da Chrome come Media Mensile Pro. */
var CACHE = "media-mensile-pro-v2";

self.addEventListener("install", function (event) {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url;
  try { url = new URL(event.request.url); } catch (e) { return; }
  /* solo i file dell'app stessa: tabelle centrali, Drive e Google
     devono sempre rispondere dal vivo, mai dalla cache */
  if (url.origin !== self.location.origin) return;
  if (/tabelle\.json$/.test(url.pathname)) return;
  event.respondWith(
    /* no-cache: la rete risponde sempre con l'ultima versione
       pubblicata, la cache del browser non deve tenere una copia
       vecchia dell'app; la nostra cache serve solo offline */
    fetch(event.request, { cache: "no-cache" }).then(function (resp) {
      if (resp && resp.ok) {
        var copy = resp.clone();
        caches.open(CACHE).then(function (cache) {
          return cache.put(event.request, copy);
        }).catch(function () {});
      }
      return resp;
    }).catch(function () {
      return caches.match(event.request, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        throw new Error("offline");
      });
    })
  );
});
