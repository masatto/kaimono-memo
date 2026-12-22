// アプリ本体は版ごとにまとめて保存し、保存済みからすぐ起動する。新しい版は裏で揃え、「更新」を押すまで待つ。
// 衣装の定義と画像は別に扱うので、衣装だけの追加でアプリの更新は起きない。
const VERSION='32a06b29ea',APP='kaimono-app-'+VERSION,IMG='kaimono-img';
const CORE=['./','index.html','data.js','store.js','lines.js','voice.js','catalog.js','giftcode.js','app.js','bori.js','gift.js','album.js','wardrobe.json','manifest.webmanifest','icon-bori-180.png','icon-bori-512.png','opening/box-base.webp','opening/box-lid.webp','opening/confetti.webp','opening/bori-letter.webp'];
const url=f=>new URL(f,self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(APP);await c.addAll(CORE.map(f=>new Request(url(f),{cache:'reload'})));
  const {base}=await(await c.match(url('wardrobe.json'))).json(),i=await caches.open(IMG);
  for(const f of Object.values(base))if(!await i.match(url(f)))await i.add(url(f));
})()));
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
// 消すのはこのアプリの古い保存分だけ
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(/^kaimono-(app-|v\d)/.test(k)&&k!==APP)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||!r.url.startsWith(self.registration.scope)||u.searchParams.has('fresh'))return;
  e.respondWith((async()=>{
    const hit=r.mode==='navigate'?await(await caches.open(APP)).match(url('index.html')):await(await caches.open(APP)).match(r)||await(await caches.open(IMG)).match(r);
    if(hit)return hit;
    const res=await fetch(r);
    if(res.ok&&u.pathname.includes('/bori/'))await(await caches.open(IMG)).put(r,res.clone()).catch(()=>{});
    return res;
  })());
});
