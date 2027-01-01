// Offline app shell. Explicit shared input is staged in a separate local inbox;
// ticket images, memos and saved records remain in IndexedDB.
const PREFIX='oshi-ticket-organizer-';
const CACHE=PREFIX+'de0cd0fea302950d';
const ASSETS=[
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/app-icon-192.png",
  "./assets/app-icon-512.png",
  "./src/style.css?v=4",
  "./src/diary.css",
  "./src/components.css",
  "./src/organizer.css",
  "./src/app.js?v=4",
  "./src/live-import.js",
  "./src/announcement.js",
  "./src/names.js?v=artisttags1",
  "./src/domain.js?v=ink1",
  "./src/domain.js",
  "./src/smart-import.js",
  "./src/ui.js",
  "./src/controls.js",
  "./src/ui.js?v=organizer1",
  "./src/import-prompt.js",
  "./src/import-inbox.js",
  "./src/identity.js",
  "./src/organizer.js?v=organizer1",
  "./src/image-view.js",
  "./src/database.js?v=storage4",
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
  "./src/memory-ui.js?v=storage4",
  "./src/recap-design.js",
  "./src/png-export.js?v=png1",
  "./src/memory-labels.js?v=ui3",
  "./src/i18n.js?v=storage4",
  "./src/announcement.js?v=artisttags1"
];
const urls=new Set(ASSETS.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
const SHARE_CACHE='oshi-ticket-share-inbox-v1';
const SHARE_LIMIT=512*1024;
async function acceptShare(request){
  const root=new URL('./',self.registration.scope);
  try{
    const size=Number(request.headers.get('content-length')||0);
    if(size>SHARE_LIMIT*2)throw Error('size');
    const form=await request.formData();
    const get=key=>typeof form.get(key)==='string'?form.get(key).trim():'';
    let text=get('text'),url=get('url');
    const file=form.get('file');
    if(file&&typeof file!=='string'){
      if(file.size>SHARE_LIMIT)throw Error('size');
      text=await file.text();
    }
    if(!url&&/^https?:\/\/\S+$/.test(text)){url=text;text='';}
    if(text===url)text='';
    text ||= url?'':get('title');
    if(!text&&!url)throw Error('empty');
    if(new TextEncoder().encode(text+url).length>SHARE_LIMIT)throw Error('size');
    if(url){const link=new URL(url);if(!['http:','https:'].includes(link.protocol)||link.username||link.password)throw Error('url');}
    const id=crypto.randomUUID(),cache=await caches.open(SHARE_CACHE);
    await cache.put(new URL('./share-inbox/'+id,root),new Response(JSON.stringify({text,url}),{headers:{'Content-Type':'application/json'}}));
    return Response.redirect(new URL('#share='+id,root),303);
  }catch{return Response.redirect(new URL('#share-error',root),303);}
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method==='POST'&&request.url===new URL('./share-import',self.registration.scope).href){event.respondWith(acceptShare(request));return;}
  if(request.method!=='GET'||!urls.has(request.url))return;
  event.respondWith(fetch(request,{cache:'no-cache'}).catch(async()=>{
    const cache=await caches.open(CACHE);
    return (await cache.match(request))||Response.error();
  }));
});
