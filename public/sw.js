// build:2026122401
// Render bepul tarifida server uxlaydi: uyg'onish paytida Render 502/503 qaytarishi mumkin.
// Shuning uchun: xato javoblar keshga yozilmaydi va foydalanuvchiga ko'rsatilmaydi — o'rniga keshdagi ilova ochiladi,
// ilovaning o'zi esa "Server uyg'onmoqda…" ekranini ko'rsatib, server tayyor bo'lguncha qayta urinadi.
const V='itlive-v38',SHELL=['/','/index.html','/manifest.webmanifest','/icon-192.png?v=4'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const good=n=>n&&n.ok&&n.type!=='opaqueredirect';
const put=(r,n)=>{if(good(n)){const c=n.clone();caches.open(V).then(x=>x.put(r,c))}return n};
const isApp=r=>{const p=new URL(r.url).pathname;return p==='/'||p==='/index.html'};
const cached=r=>caches.match(r,{ignoreSearch:r.mode==='navigate'}).then(h=>h||(isApp(r)?caches.match('/index.html').then(i=>i||caches.match('/')):undefined));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.pathname.startsWith('/api/'))return;
 const cdn=['cdnjs.cloudflare.com','cdn.jsdelivr.net','unpkg.com'].includes(u.hostname);
 if(cdn){e.respondWith(caches.match(r).then(h=>h||fetch(r).then(n=>put(r,n))));return}
 if(u.origin!==location.origin)return;
 const nav=r.mode==='navigate';
 e.respondWith(new Promise(res=>{let done=0;const fin=x=>{if(!done&&x){done=1;res(x)}};
  // sahifa: server 4 soniyada javob bermasa (uxlab yotgan bo'lsa) — keshdagi ilova darhol ochiladi
  const t=nav?setTimeout(()=>cached(r).then(fin),4000):0;
  fetch(r).then(n=>{put(r,n);if(good(n)||n.status<500){clearTimeout(t);fin(n)}else return cached(r).then(h=>fin(h||n))})
   .catch(()=>cached(r).then(h=>{clearTimeout(t);fin(h||Response.error())}));
 }))});
