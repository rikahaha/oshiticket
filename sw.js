// Offline app shell only. No ticket images, memos, external links or personal data
// are cached here; IndexedDB is the existing local source of truth.
const PREFIX='oshi-ticket-organizer-';
const CACHE=PREFIX+'1870597c5bc096e8';
const ASSETS=[
  "./",
  "./index.html",
  "./src/style.css?v=4",
  "./src/diary.css",
  "./src/components.css",
  "./src/organizer.css",
  "./src/app.js?v=4",
  "./src/identity.js",
  "./src/organizer.js?v=organizer1",
  "./src/ui.js?v=organizer1",
  "./src/image-view.js",
  "./src/database.js?v=storage4",
  "./src/domain.js?v=ink1",
  "./src/memories.js?v=organizer1",
  "./src/paper.js?v=ink1",
  "./src/colors.js?v=organizer1",
  "./src/wallpaper.js",
  "./src/errors.js",
  "./src/theme.js?v=organizer1",
  "./src/memo-photos.js",
  "./src/live-entry.js",
  "./src/gallery.js",
  "./src/import-review.js",
  "./src/controls.js",
  "./src/completeness.js",
  "./src/calendar-colors.js",
  "./src/guide.js",
  "./src/navigation.js",
  "./src/state.js",
  "./src/storage.js?v=storage4",
  "./src/calendar.js",
  "./src/recap.js?v=organizer1",
  "./src/home.js",
  "./src/dashboard.js?v=ui2",
  "./src/anniversary.js",
  "./src/organizer-pages.js",
  "./src/organizer-ui.js?v=organizer1",
  "./src/viewers.js",
  "./src/scheduler.js",
  "./src/domain.js",
  "./src/memory-ui.js?v=storage4",
  "./src/recap-design.js",
  "./src/png-export.js?v=png1",
  "./src/memory-labels.js?v=ui3",
  "./src/i18n.js?v=storage4",
  "./src/announcement.js?v=artisttags1",
  "./src/names.js?v=artisttags1"
];
const urls=new Set(ASSETS.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!urls.has(request.url))return;
  event.respondWith(fetch(request,{cache:'no-cache'}).catch(async()=>{
    const cache=await caches.open(CACHE);
    return (await cache.match(request))||Response.error();
  }));
});
