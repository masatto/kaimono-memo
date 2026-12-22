// すぐ開けるように保存済みの画面を先に出し、裏で最新版を取りに行く
const C='kaimono-v2',F=['./','index.html','manifest.webmanifest','icon-180.png','icon-512.png'];
for(const p of['idle','nap','jump','cheer'])for(const h of['','-flower','-bandana','-chef','-straw','-glasses','-beret','-scarf','-berry','-bunny','-wizard','-hanbok','-king'])F.push(`bori/${p}${h}.webp`);
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kaimono-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  const net=fetch(e.request).then(async r=>{if(r.ok)await(await caches.open(C)).put(e.request,r.clone());return r});
  e.waitUntil(net.catch(()=>{}));
  e.respondWith(caches.match(e.request).then(r=>r||net));
});
