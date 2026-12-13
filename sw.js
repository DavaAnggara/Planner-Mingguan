/* sw.js — service worker Planner Mingguan.
   JIKA KAMU SUDAH PUNYA sw.js: jangan timpa. Salin saja dua blok bertanda
   "BLOK NOTIFIKASI" di bawah ke sw.js milikmu. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

/* ===== BLOK NOTIFIKASI 1: terima push dari server ===== */
self.addEventListener('push',e=>{
  let d={};
  try{d=e.data?e.data.json():{}}catch(_){d={judul:'Pengingat',teks:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.judul||'Pengingat',{
    body:d.teks||'',tag:d.tag||'planner',renotify:true,vibrate:[200,100,200],data:{url:d.url||'./'}
  }));
});

/* ===== BLOK NOTIFIKASI 2: ketuk notifikasi membuka aplikasi ===== */
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const c of list){if('focus'in c)return c.focus()}
    return self.clients.openWindow((e.notification.data&&e.notification.data.url)||'./');
  }));
});

const CACHE="planner-mingguan-id-v5";
const ASSETS=["./","./index.html","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./apple-touch-icon.png"];

self.addEventListener("install",e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));
});

self.addEventListener("activate",e=>{
  e.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

// Network-first: selalu coba ambil versi terbaru, pakai cache hanya saat offline.
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(
    fetch(e.request,{cache:'no-store'})
      .then(res=>{
        const copy=res.clone();
        caches.open(CACHE).then(c=>c.put(e.request,copy));
        return res;
      })
      .catch(()=>caches.match(e.request))
  );
});
