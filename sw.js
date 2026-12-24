/* Empower Job Builder service worker (only touches its own 'empower-' caches; other apps on this address keep theirs): opens the app with bad or no signal.
   The page itself is network-first, so updates show up on the next open. Server data (Supabase) is never cached here. */
const CACHE='empower-v3';
const SHELL=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./icon-180.png'];
const CDN=/^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('empower-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    if(/\/(view|lead|storms|jobs-map)\.html$/.test(u.pathname))return; /* customer pages always go to the network and are never stored as the app */
    if(r.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('/index.html')){
      e.respondWith(fetch(r).then(res=>{const cp=res.clone();if(res.ok)caches.open(CACHE).then(c=>c.put('./index.html',cp));return res}).catch(()=>caches.match('./index.html')));
      return;
    }
    e.respondWith(caches.match(r).then(hit=>hit||fetch(r)));return;
  }
  if(CDN.test(r.url)){
    e.respondWith(caches.open(CACHE).then(c=>c.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>hit);return hit||net})));
  }
});

/* Phone alerts: show the alert, and open the app (to the lead) when it is tapped */
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{}}catch(x){d={title:'Empower',body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'Empower',{body:d.body||'',icon:'icon-192.png',tag:d.tag||undefined,renotify:!!d.tag,data:{url:d.url||'./'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs.find(x=>x.url.startsWith(self.registration.scope));
    if(c){c.postMessage({empowerOpen:url});return c.focus()}
    return clients.openWindow(url);
  }));
});
