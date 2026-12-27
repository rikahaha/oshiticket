import {esc} from './ui.js?v=organizer1';
import {imageSource} from './image-view.js';
import {removeMemory} from './memories.js?v=organizer1';
import {memoItems,sortMemos} from './organizer.js?v=organizer1';

export function linkedPhotos(data,memo){
  const ids=new Set(memo?.photoIds);
  return data.photos.filter(p=>ids.has(p.id)&&p.liveId===memo.liveId&&(memo.liveId||p.date===memo.date));
}
export function withPhotos(data,memo){
  if(!memo)return memo;
  return {...memo,images:[...new Set([...memo.images,...linkedPhotos(data,memo).map(p=>p.src)])]};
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
  const memos=sortMemos(memoItems(data).filter(m=>!artist||m.artist===artist));
  const known=new Set(lives.map(l=>l.id));
  const ids=new Set(photos.map(p=>p.liveId).filter(Boolean));
  for(const m of memos)if(m.date===date&&m.liveId)ids.add(m.liveId);
  const shows=lives.filter(l=>ids.has(l.id)||(l.date===date&&(!artist||l.artists.includes(artist)||memos.some(m=>m.liveId===l.id))));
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
