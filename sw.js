const V='crpe27-v3';
const FILES=['./','index.html','app.js','content.js','config.js','fonts.css','vendor/firebase-app-compat.js','vendor/firebase-auth-compat.js','vendor/firebase-firestore-compat.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png',
'fonts/Fraunces-600-latin.woff2','fonts/Fraunces-600-latin-ext.woff2','fonts/AtkinsonHyperlegible-400-latin.woff2','fonts/AtkinsonHyperlegible-400-latin-ext.woff2','fonts/AtkinsonHyperlegible-700-latin.woff2','fonts/AtkinsonHyperlegible-700-latin-ext.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>{const net=fetch(e.request).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(e.request,cp))}return res}).catch(()=>r);return r||net}))});
