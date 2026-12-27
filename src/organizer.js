// Organizer data is additive to existing Live and Memories records. No duplicate
// ticket status, image, or diary record is stored in a separate wallet.
export const platformSuggestions=['TicketDive','LivePocket','e+','ローチケ','チケットぴあ','TIGET','楽天チケット','ZAIKO'];
export const memoCategories=['conversation','blog','favorite','gift','talk','otherMemo'];
export const parseTags=value=>[...new Set(String(value||'').split(/[,、\n]/).map(v=>v.trim()).filter(Boolean))];
export function webUrl(value) {
  try { const u=new URL(value); return ['http:','https:'].includes(u.protocol)?u.href:''; } catch { return ''; }
}
export const ticketAccess=live=>({
  platforms:live.ticketAccess?.platforms??[...new Set((live.rounds||[]).map(r=>r.platform).filter(Boolean))],
  url:live.ticketAccess?.url??live.official??'', app:live.ticketAccess?.app??'', appUrl:live.ticketAccess?.appUrl??'',
  instructions:live.ticketAccess?.instructions??'', number:live.ticketAccess?.number??''
});
export const hasTicketAccess=l=>l.images.some(i=>i.kind==='ticket')||!!(webUrl(ticketAccess(l).url)||ticketAccess(l).app||webUrl(ticketAccess(l).appUrl));
export const walletEligible=l=>hasTicketAccess(l)||!!(ticketAccess(l).number||ticketAccess(l).instructions)||l.pickedUp||l.rounds.some(r=>['bought','paid','door','won','applied'].includes(r.status));
export const memoItems=data=>data.memos||[];
export const profiles=data=>data.profiles||[];
export function organizerArtists(lives,data) {
  return [...new Set([...lives.flatMap(l=>l.artists),...data.photos.flatMap(p=>p.artists),...Object.keys(data.oshiColors||{}),...profiles(data).flatMap(p=>[p.name,p.group]),...memoItems(data).map(m=>m.artist)].filter(Boolean))];
}
export const sortMemos=items=>[...items].sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const stringFields=(value,keys)=>keys.every(k=>typeof value[k]==='string');
const image=src=>typeof src==='string'&&/^data:image\/(?:jpeg|png|gif|webp|avif|bmp|heic|heif);base64,[a-z\d+/]+={0,2}$/i.test(src);
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function validateTicketAccess(a) {
  if(a===undefined) return;
  if(!a||!Array.isArray(a.platforms)||a.platforms.some(p=>typeof p!=='string')||!stringFields(a,['url','app','appUrl','instructions','number'])||
    [a.url,a.appUrl].some(u=>u&&!webUrl(u))) throw Error('ticketAccess');
}
export function validateOrganizer(data, stored = () => false) {
  if(data.profiles!==undefined) {
    if(!Array.isArray(data.profiles)) throw Error('profiles');
    const names=new Set();
    for(const p of data.profiles) {
      if(!p||!stringFields(p,['name','since','bio','avatar'])||!p.name.trim()||names.has(p.name)||(p.since&&!date(p.since))||(p.avatar&&!stored(p.avatar)&&!image(p.avatar))) throw Error('profile');
      if(p.type&&(!['group','member'].includes(p.type)||p.type==='group'&&p.group||p.type==='member'&&profiles(data).some(m=>m.group===p.name)))throw Error('profile type');
      if(p.group!==undefined&&!validGroup(data,p.name,p.group))throw Error('group');
      names.add(p.name);
    }
  }
  if(data.memos!==undefined) {
    if(!Array.isArray(data.memos)) throw Error('memos');
    const ids=new Set();
    for(const m of data.memos) {
      if(!m||!stringFields(m,['id','artist','title','body','category','date','url','liveId','customCategory'])||!m.id||ids.has(m.id)||!m.artist.trim()||!m.title.trim()||!date(m.date)||
        !memoCategories.includes(m.category)||(m.url&&!webUrl(m.url))||typeof m.pinned!=='boolean'||typeof m.done!=='boolean'||
        !Array.isArray(m.tags)||m.tags.some(t=>typeof t!=='string')||!Array.isArray(m.images)||m.images.some(src=>!stored(src)&&!image(src))) throw Error('memo');
      if(m.photoIds!==undefined&&(!Array.isArray(m.photoIds)||new Set(m.photoIds).size!==m.photoIds.length||
        m.photoIds.some(id=>typeof id!=='string'||!data.photos?.some(p=>p.id===id&&p.liveId===m.liveId&&(m.liveId||p.date===m.date)))))throw Error('memo photos');
      ids.add(m.id);
    }
  }
}

// Remove structured artist records without deleting shared shows or calendar photos.
export function deleteArtists(lives,data,names){
 const removed=new Set(names.filter(Boolean));
 const keep=name=>!removed.has(name);
 const untag=item=>({...item,artists:item.artists.filter(keep)});
 return {
  lives:lives.map(l=>({...untag(l),...(l.appearances?{appearances:l.appearances.filter(a=>keep(a.artist))}:{})})),
  memories:{...data,photos:data.photos.map(untag),profiles:profiles(data).filter(p=>keep(p.name)).map(p=>keep(p.group)?p:{...p,group:''}),
   memos:memoItems(data).filter(m=>keep(m.artist)),
   oshiColors:Object.fromEntries(Object.entries(data.oshiColors||{}).filter(([name])=>keep(name)))}
 };
}

export function artistType(data,name){
  if(!name)return '';
  const p=profiles(data).find(p=>p.name===name);
  if(p?.group)return 'member';
  if(profiles(data).some(m=>m.group===name))return 'group';
  return p?.type||'';
}
export function validGroup(data,name,group){
  return typeof group==='string'&&group.trim()===group&&(!group||
    (group!==name&&!profiles(data).some(p=>p.group===name||(p.name===group&&(p.group||p.type==='member')))));
}
export function artistScope(data,name){
  const group=profiles(data).find(p=>p.name===name)?.group;
  const members=new Set([name,...profiles(data).filter(p=>name&&p.group===name).map(p=>p.name)]);
  const owns=artist=>!name||members.has(artist);
  const photo=p=>!name||p.artists.some(owns);
  return {owns,photo,show:l=>photo(l)||!!group&&l.artists.includes(group)};
}
