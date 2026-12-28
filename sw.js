const nameCache='vertice-dashboard-v7';
self.addEventListener('install',event=>event.waitUntil(caches.open(nameCache).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./icon.png','./small.png'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.delete("vertice-dashboard-v6"),caches.delete("vertice-dashboard-v5"),caches.delete('vertice-dashboard-v4'),caches.delete('vertice-dashboard-v3'),caches.delete('vertice-dashboard-v1'),caches.delete('vertice-dashboard-v2'),self.clients.claim()])));
self.addEventListener('fetch',event=>{const r=event.request;if(r.method==='GET'&&new URL(r.url).origin===location.origin)event.respondWith(fetch(r).catch(()=>caches.match(r)))});
