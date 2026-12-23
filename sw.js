// Üretilen dosya: web-araclar/hazirla.py
const V='tibbiye-25505c5197d5',FILES=["./", "app.css", "app.js", "data/1EN.txt", "data/1TR.txt", "data/2EN.txt", "data/2TR.txt", "data/3EN.txt", "data/3TR.txt", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "logic.js", "manifest.webmanifest"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
// 1.0 sayfası "Yeni sürüm hazır" yazısı gösterir; o sürümden gelen açık sayfa beklemeden yenilenir. Sonraki sürümler kendisi sessizce geçer.
self.addEventListener('activate',e=>e.waitUntil((async()=>{const k=await caches.keys(),ilk=k.includes('tibbiye-a5e1c4836df7');
await Promise.all(k.filter(x=>x.startsWith('tibbiye-')&&x!==V).map(x=>caches.delete(x)));await self.clients.claim();
if(ilk)for(const c of await self.clients.matchAll({type:'window'}))c.navigate(c.url).catch(()=>{});})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.ics'))return;
e.respondWith(caches.open(V).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));});
