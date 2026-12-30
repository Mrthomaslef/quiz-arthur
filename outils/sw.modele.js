// Fabriqué par outils/construire.mjs à partir de outils/sw.modele.js. Ne pas modifier sw.js à la main.
const CACHE = 'quiz-arthur-__VERSION__', FICHIERS = __FICHIERS__;
// Tous les fichiers d'une version arrivent ensemble, ou pas du tout : l'ancienne reste entière en attendant.
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(FICHIERS.map(async (f) => { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) throw new Error(f); await c.put(f, r); }));
  // GitHub peut servir quelques minutes un ancien fichier : on refuse un mélange, le navigateur réessaiera.
  if ((await (await c.match('data/matieres.json')).json()).version !== '__VERSION__') { await caches.delete(CACHE); throw new Error('version incomplète'); }
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('quiz-arthur-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(CACHE); return (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request); })());
});
