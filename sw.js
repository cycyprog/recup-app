/* Service worker de « Récup » : garde la coquille de l'appli (page, manifest, icônes, police) et rien d'autre.
   Les réponses de api.github.com (données de santé et jeton) ne passent jamais par ici : la page garde sa propre copie
   dans localStorage. La page gardée s'ouvre tout de suite, puis la version en ligne la remplace en arrière-plan ;
   le script « updatejs » de la page recharge l'appli quand un nouveau numéro de version est publié.
   Changer VERSION si la liste SHELL change ; les anciens caches sont supprimés à l'activation. */
const VERSION = "recup-shell-v4";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "hanken.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;   // GitHub et le reste : jamais touchés
  if (/\/version\.json$/.test(url.pathname)) return;                          // toujours en ligne : c'est lui qui annonce les mises à jour
  const key = req.mode === "navigate" || /\/index\.html$/.test(url.pathname) ? "index.html" : req;
  if (req.cache === "reload") return;                                         // demande explicite de la version en ligne
  const net = fetch(req, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(VERSION).then(c => c.put(key, copy))); }
    return res;
  });
  net.catch(() => {});
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.open(VERSION).then(c => c.match(key, { ignoreSearch: true })).then(r => r || net).catch(() => caches.match("index.html")));
});
