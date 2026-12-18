// CCAT 3 service worker. Обхват: само папката V3. Кешът е с префикс ccat3-, за да не пипа кешовете
// на други приложения в emillion-lab.github.io (всички Pages проекти делят един произход).
const CACHE='ccat3-v3.3';
const ASSETS=['./','./index.html','./styles.css','./data1.js','./data2.js','./handbook.js','./app.js','./manifest.json','./icon.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('ccat3-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// Първо мрежата (поправките в съдържанието идват веднага), кешът е резерва без интернет.
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
  e.respondWith(fetch(req).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
    return res;
  }).catch(()=>caches.match(req,{ignoreSearch:true}).then(hit=>hit||(req.mode==='navigate'?caches.match('./index.html'):undefined))));
});
