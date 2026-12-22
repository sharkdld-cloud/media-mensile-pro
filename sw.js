/* Media Mensile Pro - service worker.
   Rete prima, sempre: ogni apertura con rete carica l'ultima versione
   pubblicata allo stesso link pubblico, senza restare su una copia
   vecchia in cache. La cache serve solo se la rete manca del tutto:
   così l'app installata si apre lo stesso, con l'ultima versione
   vista. All'installazione la pagina e il manifest entrano subito in
   cache, così anche la prima apertura senza rete funziona.
   I giorni inseriti non stanno qui: restano salvati nell'app sul
   telefono. Le tabelle centrali, Drive e Google rispondono sempre
   dal vivo, mai dalla cache. Serve anche a rendere l'app
   installabile da Chrome come Media Mensile Pro.
   Questo file vale sia in assets/ sia copiato accanto a index.html
   alla pubblicazione: i percorsi si ricavano da dove sta lui. */
/* nome cache legato alla versione: a ogni pubblicazione con
   cambiamenti dell'app va alzato, così le cache vecchie
   vengono cancellate all'attivazione */
var CACHE = "media-mensile-pro-v26-20261222";
var IN_ASSETS = /\/assets\/sw\.js$/.test(self.location.pathname);
var BASE = IN_ASSETS ? "../" : "./";
/* precache solo file presenti nel pacchetto pubblicato: pagina,
   manifest (icone data-URI nel manifest pubblicato, icona Apple PNG
   data-URI nella pagina) e privacy.
   Le icone PNG non stanno in quel pacchetto: precaricarle dava
   risposte 404 a ogni installazione del service worker */
var PRECACHE = [
  BASE,
  BASE + "index.html",
  BASE + "assets/manifest.json",
  BASE + "assets/privacy.html"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* pagina e manifest devono entrare in cache davvero: se
         mancano, l'installazione si ferma e resta il service
         worker di prima, invece di fingere l'apertura offline.
         La privacy è accessoria e non blocca. */
      var core = [BASE, BASE + "index.html", BASE + "assets/manifest.json"];
      var extra = PRECACHE.filter(function (url) {
        return core.indexOf(url) < 0;
      });
      return Promise.all(core.map(function (url) {
        return cache.add(new Request(url, { cache: "no-cache" }));
      })).then(function () {
        return Promise.all(extra.map(function (url) {
          return cache.add(new Request(url, { cache: "no-cache" }))
            .catch(function () {});
        }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      /* solo le cache di questa app: su un'origine condivisa le
         cache di altre app non si toccano */
      return Promise.all(keys.map(function (key) {
        return (key === CACHE ||
          key.indexOf("media-mensile-pro-") !== 0)
          ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url;
  try { url = new URL(event.request.url); } catch (e) { return; }
  /* caratteri Google: rete prima, così una versione nuova dei
     caratteri non resta nascosta per sempre da una copia in
     cache senza scadenza; senza rete vale la copia in cache e
     la pagina resta con la sua scritta, senza spostarsi */
  if (url.hostname === "fonts.googleapis.com" ||
      url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      fetch(event.request).then(function (resp) {
        if (resp && (resp.ok || resp.type === "opaque")) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) {
            return cache.put(event.request, copy);
          }).catch(function () {});
        }
        return resp;
      }).catch(function () {
        return caches.match(event.request).then(function (hit) {
          if (hit) return hit;
          throw new Error("offline");
        });
      })
    );
    return;
  }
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
        if (event.request.mode === "navigate") {
          return caches.match(new URL("index.html", self.registration.scope),
            { ignoreSearch: true }).then(function (page) {
            if (page) return page;
            throw new Error("offline");
          });
        }
        throw new Error("offline");
      });
    })
  );
});
