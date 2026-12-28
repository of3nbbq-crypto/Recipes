const C='fitness-3',F=['./','index.html','manifest.webmanifest','cover.jpg','icon-180.png','icon-192.png','icon-512.png'];
const FONT=/^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('fitness-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url),b=new URL('./',self.location);
 const mine=u.origin===b.origin&&u.pathname.startsWith(b.pathname),font=FONT.test(u.href);
 if(!mine&&!font)return;
 e.respondWith(fetch(mine?u.origin+u.pathname:e.request,{cache:'no-cache'}).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(C).then(x=>x.put(mine?u.origin+u.pathname:e.request,c))}return r})
  .catch(()=>caches.match(mine?u.origin+u.pathname:e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):Response.error()))));
});
