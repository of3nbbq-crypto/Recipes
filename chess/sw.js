const C='chess-v1',
 ASSETS=['./','index.html','boot.js','app.js','chess.js','engine.js','data.enc.json','engine/sf.js','engine/sf-wasm.json','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'],
 FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(C).then(c=>Promise.all(ASSETS.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('chess-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Network first, so a new version shows at once; the saved copy is for offline use.
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url),own=u.origin===location.origin&&u.href.startsWith(self.registration.scope),font=FONT_HOSTS.includes(u.hostname);
 if(!own&&!font)return;
 e.respondWith((own?fetch(r.url,{cache:'no-cache'}):fetch(r)).then(res=>{
   if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp)).catch(()=>{})}
   return res})
  .catch(()=>caches.open(C).then(c=>c.match(r,{ignoreSearch:own})).then(m=>m||(r.mode==='navigate'?caches.open(C).then(c=>c.match('index.html')):undefined)).then(m=>m||Response.error())))});
