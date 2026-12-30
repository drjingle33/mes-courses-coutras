const C='courses-v1.3.6',A=['./','./index.html','./style.css','./app.js','./version.json','./manifest.json','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(async c=>{const add=u=>c.add(new Request(u,{cache:'reload'}));await Promise.all(A.slice(0,4).map(add));await Promise.allSettled(A.slice(4).map(add));})));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('courses-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const network=fetch(e.request,{cache:'no-cache'});
 e.respondWith(network.then(r=>r.clone()).catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match('./index.html'):null)||Response.error()));
 if(!e.request.url.includes('version.json'))e.waitUntil(network.then(r=>r.ok?caches.open(C).then(c=>c.put(e.request,r)):null).catch(()=>{}));
});
