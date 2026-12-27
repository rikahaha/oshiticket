import {esc} from './ui.js?v=organizer1';
import {imageSource} from './image-view.js';
import {chooseCover,removeMemory} from './memories.js?v=organizer1';
import {artistScope,memoItems,sortMemos} from './organizer.js?v=organizer1';

export function linkedPhotos(data,memo){
  const ids=new Set(memo?.photoIds);
  return data.photos.filter(p=>ids.has(p.id)&&p.liveId===memo.liveId&&(memo.liveId||p.date===memo.date));
}
export function withPhotos(data,memo){
  if(!memo)return memo;
  return {...memo,images:galleryEntries(data,memo).map(e=>e.src)};
}
export function selectPhotos(data,liveId,ids,date){
  return linkedPhotos(data,{liveId,photoIds:ids,date}).map(p=>p.id);
}
export function photoPicker(data,t,liveId,ids=[],date){
  const photos=data.photos.filter(p=>p.liveId===liveId&&(liveId||p.date===date));
  if(!liveId&&!photos.length)return '';
  if(!photos.length)return '<small>'+t('noLivePhotos')+'</small>';
  const selected=new Set(ids);
  const on=photos.some(p=>selected.has(p.id));
  return `<label class="memory-check"><input type="checkbox" name="usePhotos" ${on?'checked':''}>${t(liveId?'usePhotos':'useDayPhotos')}</label>
    <div class="memo-photo-grid" ${on?'':'hidden'}>${photos.map((p,i)=>`<label><img ${imageSource(p.src)} alt="${esc(t(p.category))} ${i+1}" loading="lazy"><input type="checkbox" name="photoIds" value="${esc(p.id)}" ${selected.has(p.id)?'checked':''}></label>`).join('')}</div>`;
}
export function dayMemos(data,lives,date,t,photos,artist='',renderPhotos=null){
  const scope=artistScope(data,artist);
  const memos=sortMemos(memoItems(data).filter(m=>scope.owns(m.artist)));
  const known=new Set(lives.map(l=>l.id));
  const ids=new Set(photos.map(p=>p.liveId).filter(Boolean));
  for(const m of memos)if(m.date===date&&m.liveId)ids.add(m.liveId);
  const shows=lives.filter(l=>ids.has(l.id)||(l.date===date&&(scope.show(l)||memos.some(m=>m.liveId===l.id))));
  const section=(liveId,title,subtitle='')=>{
    const items=memos.filter(m=>liveId?m.liveId===liveId:!known.has(m.liveId)&&m.date===date);
    const group=photos.filter(p=>liveId?p.liveId===liveId:!known.has(p.liveId));
    const add=`<button type="button" class="soft" data-act="day-memo" data-value="${esc(liveId)}" data-date="${esc(date)}">＋ ${t('newMemo')}</button>`;
    return `<section class="day-memos">${title?`<div class="day-show"><h3>${esc(title)}</h3>${esc(subtitle)}</div>`:''}
      <div class="actions">${renderPhotos?`<button type="button" class="primary" data-memory="add" data-value="${esc(liveId)}">＋ ${t('addMemories')}</button>`:''}${add}</div>
      ${renderPhotos&&group.length?renderPhotos(group):''}${items.map(m=>`<button type="button" class="text" data-act="memo-open" data-value="${esc(m.id)}">${esc(m.title)} · ${esc(m.artist)} ›</button>`).join('')}
      </section>`;
  };
  return shows.map(l=>section(l.id,l.name,[l.time,l.venue].filter(Boolean).join(' · '))).join('')+(renderPhotos||!shows.length||memos.some(m=>!known.has(m.liveId)&&m.date===date)?section('',shows.length?t('noRelatedLive'):''):'');
}
export function affected(data,ids,except){
  const removed=new Set(ids);
  return memoItems(data).filter(m=>m.id!==except&&m.photoIds?.some(id=>removed.has(id)));
}
export function warning(items,t){
  return items.length?'\n'+t('affectedMemos')+'\n'+items.map(m=>m.title+' · '+m.artist).join('\n'):'';
}
export function deleteMemo(data,m,both){
  const next=both?linkedPhotos(data,m).reduce((d,p)=>removeMemory(d,p.id),data):data;
  return {...next,memos:memoItems(next).filter(item=>item.id!==m.id)};
}
export function askDelete(root,data,m,t,done){
  const photos=linkedPhotos(data,m);
  if(!photos.length){if(confirm(t('memoDeleteConfirm')))done(false);return;}
  const others=affected(data,photos.map(p=>p.id),m.id);
  const dialog=document.createElement('dialog');
  dialog.id='delete-memo';dialog.className='oshi-dialog';
  dialog.setAttribute('aria-labelledby','delete-memo-title');
  dialog.innerHTML=`<form method="dialog"><h2 id="delete-memo-title">${t('memoDeleteConfirm')}</h2>
    <strong>${esc(m.title)}</strong><p>${esc(t('deletePhotoNotice').replace('{n}',photos.length)+warning(others,t))}</p>
    <button type="button" data-cancel class="soft wide" autofocus>${t('cancelPhotoDelete')}</button>
    <button value="memo" class="soft wide">${t('onlyMemo')}</button>
    <button value="both" class="danger wide">${t('bothMemo')}</button></form>`;
  root.append(dialog);
  dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    dialog.remove();
    if(['both','memo'].includes(dialog.returnValue))done(dialog.returnValue==='both');
  };
  dialog.showModal();
}

// Each gallery entry has exactly one owner: the memo or the photo calendar.
export function galleryEntries(data,m){
  const items=m.images.map((src,index)=>({src,index,memoId:m.id}));
  const linked=linkedPhotos(data,m);
  const slots=Array.isArray(m.photoSlots)?m.photoSlots:[];
  const position=p=>slots.includes(p.id)?slots.indexOf(p.id):Infinity;
  for(const p of linked.sort((a,b)=>position(a)-position(b))){
    if(!items.some(i=>i.src===p.src))items.splice(position(p),0,{src:p.src,photo:p});
  }
  return items;
}
export function memoCandidates(data,date,artist='',liveId=''){
  const scope=artistScope(data,artist);
  return memoItems(data).filter(m=>m.date===date&&scope.owns(m.artist)&&(!liveId||liveId===m.liveId))
    .flatMap(m=>m.images.map((src,index)=>({src,index,memoId:m.id,title:m.title,artist:m.artist})));
}
export function addToCalendar(data,entries,asCover){
  const photos=[...data.photos],added=new Map();
  const ids=entries.map(entry=>{
    if(entry.photo)return entry.photo.id;
    const m=memoItems(data).find(m=>m.id===entry.memoId);
    if(!m||m.images[entry.index]!==entry.src)throw Error('stale');
    if(!added.has(m.id))added.set(m.id,new Map());
    const map=added.get(m.id);
    if(!map.has(entry.index)){
      const id=crypto.randomUUID();
      map.set(entry.index,id);
      photos.push({id,src:entry.src,date:m.date,artists:[m.artist],liveId:m.liveId,
        recapExcluded:m.recapFlags?.[entry.index]===true,category:'concertPhoto',received:'',note:'',credit:'',cover:false});
    }
    return map.get(entry.index);
  });
  const memos=memoItems(data).map(m=>{
    const map=added.get(m.id);
    if(!map)return m;
    const photoSlots=galleryEntries(data,m).map(e=>e.photo?.id||map.get(e.index)||null);
    return {...m,photoSlots,recapFlags:m.images.map((_,i)=>m.recapFlags?.[i]===true).filter((_,i)=>!map.has(i)),images:m.images.filter((_,i)=>!map.has(i)),photoIds:[...(m.photoIds||[]),...map.values()]};
  });
  const cover=asCover&&ids[0];
  return {next:{...data,memos,photos:cover?chooseCover(photos,cover):photos},cover};
}

// Only a view over existing images. Calendar rows and memo attachments stay separate.
export function calendarPhotos(data,month,artist=''){
  const photos=data.photos.filter(p=>p.date.startsWith(month));
  const scope=artistScope(data,artist);
  const attached=new Set();
  const fromArtist=new Set();
  for(const m of memoItems(data)){
    for(const id of m.photoIds||[])if(scope.owns(m.artist))fromArtist.add(id);
    for(const id of Array.isArray(m.photoSlots)?m.photoSlots:[])if(id)attached.add(id);
  }
  const regular=[],linked=[];
  for(const p of photos){
    if(!scope.photo(p)&&!fromArtist.has(p.id))continue;
    (attached.has(p.id)?linked:regular).push(p);
  }
  const ids=new Set(photos.map(p=>p.id));
  const result=regular.concat(linked);
  for(const m of memoItems(data)){
    if(!m.date.startsWith(month)||!scope.owns(m.artist))continue;
    m.images.forEach((src,index)=>{
      let id=JSON.stringify(['memo',m.id,index]);
      while(ids.has(id))id='_'+id;
      ids.add(id);
      result.push({id,src,date:m.date,liveId:m.liveId,artists:[m.artist],category:'memoSource',
        memoEntry:{memoId:m.id,index,src},recapExcluded:m.recapFlags?.[index]===true});
    });
  }
  return result;
}
export function setRecapExcluded(data,photo,hidden){
  if(!photo.memoEntry)return {...data,photos:data.photos.map(p=>p.id===photo.id?{...p,recapExcluded:hidden}:p)};
  const {memoId,index}=photo.memoEntry;
  return {...data,memos:memoItems(data).map(m=>m.id!==memoId?m:{...m,
    recapFlags:m.images.map((_,i)=>i===index?hidden:m.recapFlags?.[i]===true)})};
}
