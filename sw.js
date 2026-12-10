const VERSION = 'v29';
const CACHE = 'stocky-' + VERSION;
const here = self.registration.scope;
const INDEX = new URL('index.html',here).href;
const FILES = ['manifest.json','icon-180.png','icon-192.png','icon-512.png'].map(p=>new URL(p,here).href);
const CDN = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js',
  'https://cdn.jsdelivr.net/npm/alpinejs@3.14.1/dist/module.esm.min.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js'
];
self.addEventListener('install', e=>{
  e.waitUntil((async()=>{
    const u=new URL(INDEX);
    u.searchParams.set('stocky_build',VERSION);
    const page=await fetch(u.href,{cache:'reload'});
    if(!page.ok || !(await page.clone().text()).includes('<meta name="stocky-build" content="'+VERSION+'">')){
      throw Error('Stocky '+VERSION+' shell not ready');
    }
    const c=await caches.open(CACHE);
    await c.addAll(FILES);
    await Promise.all([c.put(here,page.clone()),c.put(INDEX,page)]);
    await Promise.allSettled(CDN.map(async url=>{
      const asset=await fetch(url);
      if(asset.ok) await c.put(url,asset);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('stocky-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET') return;
  if(r.mode==='navigate' && r.url.startsWith(here)){
    e.respondWith(caches.open(CACHE).then(async c=>await c.match(INDEX) || fetch(r)));
  }else if(FILES.includes(r.url) || CDN.includes(r.url)){
    e.respondWith(caches.open(CACHE).then(async c=>{
      const hit=await c.match(r);
      if(hit) return hit;
      const res=await fetch(r);
      if(res.ok || res.type==='opaque') await c.put(r,res.clone());
      return res;
    }));
  }
});
