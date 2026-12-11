// TC Consulta: guarda SOLO los archivos de la app (abre rápido y sin red). Nunca guarda respuestas de Supabase.
const VERSION = 'tc-consulta-v12';
const ARCHIVOS = ['./', './index.html', './app.js', './logica.js', './config.js', './manifest.json', './icono-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;   // Supabase y CDN: directo a la red
  // Red primero (siempre la versión nueva si hay conexión); sin red, la copia guardada.
  e.respondWith(fetch(url.href, { cache: 'no-cache' }).then(r => {
    const copia = r.clone();
    caches.open(VERSION).then(c => c.put(e.request, copia));
    return r;
  }).catch(() => caches.match(e.request)));
});
