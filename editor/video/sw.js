/* TechCircuit Studio service worker: offline cache + cross-origin isolation (multi-core FFmpeg) */
const V='tcs-2.4';
const SHELL=['./','index.html','app.css','app.js','vendor/mp4box.all.min.js','vendor/mp4-muxer.js','vendor/fflate.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('tcs-')&&k!==V&&k!=='tcs-ffmpeg'&&k!=='tcs-fonts').map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
function iso(r){if(!r||r.type==='opaque'||r.status===0)return r;const h=new Headers(r.headers);h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','require-corp');h.set('Cross-Origin-Resource-Policy','cross-origin');
 return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})}
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const u=new URL(q.url);
 if(u.origin===location.origin){const ff=u.pathname.includes('/vendor/ffmpeg/');
  e.respondWith((async()=>{const c=await caches.open(ff?'tcs-ffmpeg':V);let r=await c.match(q,{ignoreSearch:true});
   if(!r){r=await fetch(q);if(r.ok&&r.status===200&&(ff||u.pathname.includes('/vendor/')||u.pathname.endsWith('/')||/\.(html|css|js|png|webmanifest)$/.test(u.pathname)))c.put(q,r.clone())}
   return iso(r)})());return}
 if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open('tcs-fonts').then(async c=>{const hit=await c.match(q);const net=fetch(q).then(r=>{if(r.ok)c.put(q,r.clone());return r}).catch(()=>hit);return hit||net}))}
});
