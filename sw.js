// Guarda o app no celular para abrir e funcionar SEM INTERNET.
// Ao publicar uma versão nova, aumente o número abaixo.
const VERSAO = "relatorios-v2";
const ARQUIVOS = [
  "./", "index.html", "manifest.webmanifest",
  "css/estilo.css", "js/db.js", "js/app.js", "js/pdf.js", "js/anotar.js", "vendor/jspdf.umd.min.js",
  "fontes/inter-latin-400-normal.woff2", "fontes/inter-latin-600-normal.woff2",
  "fontes/inter-latin-700-normal.woff2", "fontes/inter-latin-800-normal.woff2",
  "fontes/inter-400.ttf", "fontes/inter-700.ttf",
  "icones/icone-192.png", "icones/icone-512.png", "icones/icone-maskable-512.png",
  "icones/apple-touch-icon.png", "icones/favicon-32.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match("index.html")))
  );
});
