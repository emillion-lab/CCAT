const C='ccat-v2.1';
const F=['./','./index.html','./data1.js','./data2.js','./handbook.js','./app.js','./manifest.json','./icon.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
// Трие само своите стари кешове (ccat-*). Преди триеше ВСИЧКИ кешове в emillion-lab.github.io — и на другите приложения.
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('ccat-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin||u.pathname.includes('/V3/'))return; // V3 има свой service worker
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cl=r.clone();caches.open(C).then(c=>c.put(e.request,cl));}return r}).catch(()=>caches.match(e.request)));
});
