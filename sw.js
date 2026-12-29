// Gjør at siden virker uten nett. VERSJON settes av verktoy/versjon.mjs ut fra innholdet i filene.
// Når den endres, oppdager nettleseren en ny versjon og henter alle filene på nytt.
const VERSJON = '31751e24b3';
const FORSTAVELSE = 'padelboka-';
const CACHE = FORSTAVELSE + VERSJON;
const FILER = [
  'index.html',
  'manifest.webmanifest',
  'css/stil.css',
  'js/app.js',
  'js/deling.js',
  'js/installer.js',
  'js/kamp.js',
  'js/lager.js',
  'js/navn.js',
  'js/turnering.js',
  'fonter/barlow-latin-500.woff2',
  'fonter/barlow-latin-600.woff2',
  'fonter/barlow-latin-ext-500.woff2',
  'fonter/barlow-latin-ext-600.woff2',
  'fonter/barlow-condensed-latin-600.woff2',
  'fonter/barlow-condensed-latin-700.woff2',
  'fonter/barlow-condensed-latin-ext-600.woff2',
  'fonter/barlow-condensed-latin-ext-700.woff2',
  'ikoner/ikon.svg',
  'ikoner/ikon-180.png',
  'ikoner/ikon-192.png',
  'ikoner/ikon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' går utenom nettleserens egen cache, så vi aldri lagrer gamle filer.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILER.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((navn) => Promise.all(navn.filter((n) => n.startsWith(FORSTAVELSE) && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => {
  if (e.data === 'oppdater') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const treff = await c.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true });
    return treff || fetch(request);
  }));
});
