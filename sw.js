// Offline app shell only. No ticket images, memos, external links or personal data
// are cached here; IndexedDB is the existing local source of truth.
const CACHE='oshi-ticket-organizer-1';
const PREFIX='oshi-ticket-organizer-';
const ASSETS=[
  "./",
  "./index.html",
  "./src/style.css?v=organizer1",
  "./src/app.js?v=organizer1",
  "./src/organizer.js?v=organizer1",
  "./src/organizer-ui.js?v=organizer1",
  "./src/colors.js?v=organizer1",
  "./src/memory-ui.js?v=organizer1",
  "./src/memory-labels.js?v=ui3",
  "./src/memories.js?v=organizer1",
  "./src/domain.js?v=ink1",
  "./src/storage.js?v=organizer1",
  "./src/i18n.js?v=organizer1",
  "./src/announcement.js?v=artisttags1",
  "./src/dashboard.js?v=ui2",
  "./src/recap.js?v=organizer1",
  "./src/ui.js?v=organizer1",
  "./src/theme.js?v=organizer1",
  "./src/names.js?v=artisttags1",
  "./src/paper.js?v=ink1",
  "./src/png-export.js?v=png1"
];
const urls=new Set(ASSETS.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!urls.has(request.url))return;
  event.respondWith(fetch(request).catch(async()=>{
    const cache=await caches.open(CACHE);
    return (await cache.match(request))||Response.error();
  }));
});
