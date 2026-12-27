import {organizerArtists,profiles,memoItems,validGroup} from './organizer.js?v=organizer1';
import {esc} from './ui.js?v=organizer1';
import {imageSource} from './image-view.js';

export const artistKey=name=>name.trim().normalize('NFC').toLowerCase();
export function existingName(data,name){
  const list=data.artistDirectory||[],key=artistKey(name);
  return list.find(a=>a.name===name)?.name ||
    list.find(a=>artistKey(a.name)===key)?.name ||
    list.find(a=>a.aliases.some(n=>artistKey(n)===key))?.name || name;
}

// Old backups may already contain case variants. Give each its own identity
// until the user explicitly merges them. Keep readable names for older clients.
export function linkArtists(lives,data,legacy=false){
  const byName=new Map(),folded=new Map(),ids=new Set(),used=new Set();
  function add(name,id=crypto.randomUUID(),aliases=[]){
    if(!name||typeof name!=='string'||typeof id!=='string'||!id||ids.has(id)||byName.has(name)||
      !Array.isArray(aliases)||aliases.some(n=>typeof n!=='string'))throw Error('artist directory');
    const entry={name,id,aliases};
    ids.add(id);byName.set(name,entry);
    for(const value of [name,...aliases])folded.set(artistKey(value),entry);
    return entry;
  }
  for(const a of data.artistDirectory||[])add(a.name,a.id,a.aliases);
  if(legacy)for(const n of organizerArtists(lives,data))if(!byName.has(n))add(n);
  function lookup(n){
    const a=byName.get(n)||folded.get(artistKey(n))||add(n);
    used.add(a.id);
    return a;
  }
  function tags(item){
    const rows=[...new Set(item.artists.filter(Boolean).map(lookup))];
    return {...item,artists:rows.map(a=>a.name),artistIds:rows.map(a=>a.id)};
  }
  function owned(item){
    if(!item.artist)return item;
    const a=lookup(item.artist);
    return {...item,artist:a.name,artistId:a.id};
  }
  const shows=lives.map(l=>({...tags(l),...(l.appearances?{appearances:l.appearances.map(owned)}:{})}));
  const next={...data,photos:data.photos.map(tags)};
  if(data.profiles)next.profiles=data.profiles.map(p=>{
    const a=lookup(p.name),group=p.group?lookup(p.group):null;
    return {...p,name:a.name,artistId:a.id,group:group?.name||'',groupId:group?.id||''};
  });
  if(data.memos)next.memos=data.memos.map(owned);
  if(data.oshiColors)next.oshiColors=Object.fromEntries(Object.entries(data.oshiColors).map(([n,c])=>[n?lookup(n).name:'',c]));
  next.artistDirectory=[...byName.values()].filter(a=>used.has(a.id));
  return {lives:shows,memories:next};
}

export function mergeTarget(data,old,name){
  if(name===old)return '';
  const exact=data.artistDirectory.find(a=>a.name===name&&a.name!==old);
  return exact?.name||data.artistDirectory.find(a=>a.name!==old&&artistKey(a.name)===artistKey(name))?.name||'';
}

export function editArtist(lives,data,old,profile,color,target=''){
  const name=profile.name;
  const entries=data.artistDirectory.filter(a=>a.name===old||a.name===target);
  const source=entries.find(a=>a.name===old);
  const names=new Set(entries.map(a=>a.name)),ids=new Set(entries.map(a=>a.id));
  const directory=data.artistDirectory.filter(a=>!ids.has(a.id));
  const aliases=[...new Set(entries.flatMap(a=>[a.name,...a.aliases]))].filter(n=>n!==name);
  directory.push({name,id:source?.id||crypto.randomUUID(),aliases});
  const rename=item=>ids.has(item.artistId)?{...item,artist:name}:item;
  const tags=item=>({...item,artists:item.artists.map((n,i)=>ids.has(item.artistIds[i])?name:n)});
  const shows=lives.map(l=>({...tags(l),...(l.appearances?{appearances:l.appearances.map(rename)}:{})}));
  const kept=profiles(data).filter(p=>!ids.has(p.artistId)).map(p=>ids.has(p.groupId)?{...p,group:name}:p);
  const colors=new Map(Object.entries(data.oshiColors||{}));
  for(const n of names)colors.delete(n);
  if(color)colors.set(name,color);
  const next=linkArtists(shows,{...data,artistDirectory:directory,profiles:[...kept,profile],
    memos:memoItems(data).map(rename),photos:data.photos.map(tags),oshiColors:Object.fromEntries(colors)});
  if(next.memories.profiles.some(p=>!validGroup(next.memories,p.name,p.group)))return null;
  return next;
}

export function confirmMerge(from,to,draft,other,t,loadImages){
  const dialog=document.createElement('dialog');
  dialog.className='oshi-dialog';dialog.id='merge-artist';
  const labels={avatar:'profilePhoto',since:'oshiSince',group:'profileGroup',bio:'profileBio',color:'oshi'};
  const choices=Object.keys(labels).filter(k=>draft[k]&&other[k]&&draft[k]!==other[k]);
  const display=(key,value)=>key==='avatar'?'<img class="oshi-avatar" alt="" '+imageSource(value)+'>':esc(value);
  dialog.innerHTML=`<form method="dialog"><h2>${t('mergeArtists')}</h2><p>${esc(from)} → ${esc(to)}</p>
    <p>${t('mergeHint')}</p>${choices.map(k=>`<fieldset><legend>${t(labels[k])}</legend>
    ${[draft,other].map((p,i)=>`<label class="memory-check"><input type="radio" required name="${k}" value="${i}">${display(k,p[k])}</label>`).join('')}</fieldset>`).join('')}
    <div class="actions"><button type="button" class="soft">${t('back')}</button><button class="primary" value="merge">${t('mergeArtists')}</button></div></form>`;
  document.body.append(dialog);
  dialog.querySelector('button').onclick=()=>dialog.close();
  return new Promise(resolve=>{
    dialog.onclose=()=>{
      const inputs=new FormData(dialog.querySelector('form'));
      dialog.remove();
      if(dialog.returnValue!=='merge')return resolve(null);
      const merged={...draft};
      for(const k of Object.keys(labels))if(!draft[k]||inputs.get(k)==='1')merged[k]=other[k]||draft[k];
      resolve(merged);
    };
    dialog.showModal();loadImages(dialog);
  });
}
