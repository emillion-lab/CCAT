// CCAT 3 service worker. Обхват: само папката V3. Кешът е с префикс ccat3-, за да не пипа кешовете
// на други приложения в emillion-lab.github.io (всички Pages проекти делят един произход).
const CACHE='ccat3-v3.5';
const ASSETS=['./','./index.html','./styles.css','./data1.js','./data2.js','./data3-1.js','./data3-2.js','./data3-3.js','./data3-4.js','./data3-5.js','./handbook.js','./app.js','./manifest.json','./icon.svg',
  './assets/1123559057.png','./assets/1123828423.png','./assets/1123828425.png','./assets/1123828427.png','./assets/1123828429.png','./assets/1123828434.png','./assets/1123828547.png','./assets/1123828549.png','./assets/1123828551.png','./assets/126264836.png','./assets/126264837.png','./assets/126264838.png','./assets/126264839.png','./assets/126265214.png','./assets/126265215.png','./assets/126265216.png','./assets/126265217.png','./assets/126265543.png','./assets/126265544.png','./assets/126265545.png','./assets/126265546.png','./assets/126266424.png','./assets/126266425.png','./assets/126266426.png','./assets/126266427.png','./assets/126266855.png','./assets/126266856.png','./assets/126266857.png','./assets/126266858.png','./assets/126266969.png','./assets/126266970.png','./assets/126266971.png','./assets/126266972.png','./assets/126267282.png','./assets/126267283.png','./assets/126267284.png','./assets/126267285.png','./assets/966664.png','./assets/966712.png','./assets/966916.png','./assets/966969.png','./assets/967025.png','./assets/968557.png','./assets/968603.png','./assets/968647.png','./assets/968739.png','./assets/968829.png'];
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
