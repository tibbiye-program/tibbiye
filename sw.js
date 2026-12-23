// Üretilen dosya: web-araclar/hazirla.py
const V='tibbiye-25505c5197d5',FILES=["./", "app.css", "app.js", "data/1EN.txt", "data/1TR.txt", "data/2EN.txt", "data/2TR.txt", "data/3EN.txt", "data/3TR.txt", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "logic.js", "manifest.webmanifest"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tibbiye-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.ics'))return;
e.respondWith(caches.open(V).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));});
