// Service worker: funciona offline (cache primeiro para ficheiros da app)
const V = 'tc-v9';
const FICHEIROS = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/logo.svg', 'icons/logo-192.png', 'icons/logo-512.png',
  'js/app.js', 'js/db.js', 'js/fmt.js', 'js/ui.js', 'js/icons.js', 'js/comum.js', 'js/docs.js', 'js/charts.js', 'js/caixa.js',
  ...['inicio', 'pedidos', 'lancamentos', 'financas', 'caixa', 'agenda', 'pessoas', 'stock', 'servicos', 'utilizadores', 'ajuda', 'definicoes', 'login'].map((p) => `js/pages/${p}.js`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(FICHEIROS))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // rede primeiro (para receber atualizações), cache se estiver offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const cp = r.clone(); caches.open(V).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
