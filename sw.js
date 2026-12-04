// CPL Cockpit Service Worker v48
// Netzwerk zuerst (immer die neueste Version), bei Offline aus dem Cache.
const CACHE='cpl-cockpit-v214';
const FILES=['./','./index.html','./cards.js','./cardgen.js','./bank.js','./theory.js','./manifest.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin) return;   // GitHub-API usw. nie cachen
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{ if(r.ok){ const c=r.clone(); caches.open(CACHE).then(ca=>ca.put(e.request,c)); } return r; })
    .catch(()=>caches.match(e.request).then(r=>r||caches.match('./index.html'))));
});
