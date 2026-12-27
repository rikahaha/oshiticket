import {gallery} from './gallery.js';
import {photoPicker,galleryEntries} from './memo-photos.js';
import {imageSource} from './image-view.js';
import {esc,button,inputField,selectField,emptyState,meta} from './ui.js?v=organizer1';
import {platformSuggestions,ticketAccess,webUrl,profiles,artistScope,artistType,validGroup,memoItems,memoCategories,sortMemos} from './organizer.js?v=organizer1';

const act=(label,action,value='',cls='soft',attrs='')=>button(label,cls,`data-act="${esc(action)}" data-value="${esc(value)}" ${attrs}`);
const submit=t=>`<button type="submit" class="primary wide">${esc(t('saveChanges'))}</button>`;
const title=name=>`<h1>${esc(name)}</h1>`;
const field=(t,name,value='',options={})=>inputField({name,label:t(name),value,...options});
const tags=values=>values.length?`<div class="tag-row">${values.map(v=>`<span class="badge">${esc(v)}</span>`).join('')}</div>`:'';
const photo=(src,cls='')=>`<img class="${cls}" ${imageSource(src)} alt="" loading="lazy" decoding="async">`;
const external=(url,label,cls='soft')=>webUrl(url)?`<a class="button ${cls}" href="${esc(webUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:'';
const upload=(t,name,multiple=false)=>`<label>${esc(t(name))}<input type="file" name="${name}" accept="image/jpeg,image/png,image/gif,image/webp,image/avif,image/bmp,image/heic,image/heif" ${multiple?'multiple':''}></label>`;
export function ticketEditor(l,t,knownPlatforms) {
 const a=ticketAccess(l);
 return title(t('editAccess'))+meta(l.name)+`<form id="access-form">
 ${field(t,'platformTags',a.platforms.join(', '))}
 <div class="chips platform-options">${[...new Set([...platformSuggestions,...knownPlatforms])].map(p=>act(p,'platform-tag',p,'soft')).join('')}</div>
 ${field(t,'ticketLink',a.url,{type:'url'})}${field(t,'appName',a.app)}
 ${field(t,'appLink',a.appUrl,{type:'url'})}<small>${esc(t('appLinkHelp'))}</small>
 ${field(t,'entryNumber',a.number)}${field(t,'entryNotes',a.instructions,{multiline:true,attrs:'rows="3"'})}
 ${upload(t,'ticketImages',true)}${l.images.some(i=>i.kind==='ticket')?`<small>${esc(t('keepTicketImages'))}</small>`:''}
 ${submit(t)}</form>`;
}
export function accessActions(l,t,showButton) {
 const a=ticketAccess(l);
 return (l.images.some(i=>i.kind==='ticket')?showButton:'')+external(a.url,t('openTicketLink'),'primary')+
  external(a.appUrl,a.app||t('openApp'),'soft')+(!a.appUrl&&a.app?`<span class="access-app">${esc(t('useApp'))}: <strong>${esc(a.app)}</strong></span>`:'');
}
export function walletCard(l,t,{dateLabel,status,showButton,editButton,detailButton}) {
 const a=ticketAccess(l);
 return `<article class="wallet-card"><div class="wallet-top">${tags(a.platforms)}${status}</div>
 <div class="wallet-title">${detailButton}${meta(dateLabel(l.date,{month:'short',day:'numeric',weekday:'short'}),l.time,l.venue)}</div>
 ${a.number?`<div class="entry-number"><small>${esc(t('entryNumber'))}</small><strong>${esc(a.number)}</strong></div>`:''}
 ${a.instructions?`<p class="notes">${esc(a.instructions)}</p>`:''}
 <div class="actions wallet-actions">${accessActions(l,t,showButton)}${editButton}</div></article>`;
}
export function profileCard(name,data,lives,t,open) {
 const p=profiles(data).find(p=>p.name===name);
 const scope=artistScope(data,name),type=artistType(data,name);
 const avatar=p?.avatar||data.photos.find(p=>p.artists.includes(name))?.src;
 return `<article class="oshi-card"><button type="button" class="oshi-profile-link" data-act="oshi-open" data-value="${esc(name)}">${avatar?photo(avatar,'oshi-avatar'):`<span class="oshi-avatar avatar-fallback">${esc([...name][0]||'♡')}</span>`}
 <span><strong>${esc(name)}</strong>${meta(type?t(type==='member'?'typeMember':'typeGroup'):'',p?.group,lives.filter(scope.show).length+' '+t('liveTab'),memoItems(data).filter(m=>m.artist===name).length+' '+t('memoTab'))}</span><span aria-hidden="true">›</span></button></article>`;
}
export function profileEditor(name,data,t,names=[]) {
 const p=profiles(data).find(p=>p.name===name);
 const type=artistType(data,name);
 return title(t(name?'editProfile':'newProfile'))+`<form id="profile-form">
 ${field(t,'profileName',name,{required:true})}
 ${selectField({name:'profileType',label:t('profileType'),keys:['','group','member'],value:type,localize:k=>t(k==='group'?'typeGroup':k==='member'?'typeMember':'typeNone')})}
 <div data-group-field ${type==='member'?'':'hidden'}>${field(t,'profileGroup',p?.group||'',{attrs:'list="profile-groups" autocomplete="off" placeholder="'+esc(t('groupHint'))+'"'})}
 <datalist id="profile-groups">${names.filter(n=>validGroup(data,name,n)).map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist></div>
 <div><input type="hidden" name="profileColor"></div>
 ${field(t,'oshiSince',p?.since||'',{type:'date'})}${field(t,'profileBio',p?.bio||'',{multiline:true,attrs:'rows="3"'})}
 ${p?.avatar?photo(p.avatar,'oshi-avatar'):''}${upload(t,'profilePhoto')}
 ${p?.avatar?`<label class="memory-check"><input type="checkbox" name="removeAvatar"> ${esc(t('remove'))}</label>`:''}
 ${submit(t)}</form>`;
}
export function memoCard(m,t,{showArtist=false,data}={}) {
 const thumb=data&&m.photoIds?.length?galleryEntries(data,m)[0]?.src:m.images[0];
 return `<article class="memo-card">${pinButton(m,t)}<button type="button" class="memo-summary" data-act="memo-open" data-value="${esc(m.id)}">
 ${thumb?photo(thumb,'memo-thumb'):''}<span class="memo-copy">${meta(m.date,showArtist?m.artist:'',m.customCategory||t(m.category))}
 <strong>${esc(m.title)}</strong>${m.body?`<span class="memo-excerpt">${esc(m.body)}</span>`:''}</span><span aria-hidden="true">›</span></button>
 ${tags(m.tags)}${m.category==='talk'?act(t(m.done?'reopenTalk':'completeTalk'),'memo-toggle',m.id,'soft','aria-pressed="'+m.done+'"'):''}</article>`;
}
export function memoTimeline(data,t,filter=()=>true) {
 const items=sortMemos(memoItems(data).filter(filter));
 return items.length?items.map(m=>memoCard(m,t,{showArtist:true,data})).join(''):emptyState(t('noMemos'));
}
export function memoEditor(m,artist,lives,t,today,liveId='',allMemos=[],data={photos:[]}) {
 return title(t(m?'editMemo':'newMemo'))+meta(artist)+`<form id="memo-form">
 ${field(t,'memoTitle',m?.title||'',{required:true})}${field(t,'memoDate',m?.date||today,{type:'date',required:true})}
 ${selectField({name:'category',label:t('memoCategory'),keys:memoCategories,value:m?.category||'conversation',localize:t})}
 ${field(t,'customCategory',m?.customCategory||'',{attrs:'list="memo-categories"'})}<datalist id="memo-categories">${[...new Set(allMemos.filter(item=>item.artist===artist).map(m=>(m.customCategory||'').trim()).filter(Boolean))].map(cat=>`<option value="${esc(cat)}"></option>`).join('')}</datalist>
 ${field(t,'memoBody',m?.body||'',{multiline:true,attrs:'rows="6"'})}
 ${field(t,'memoTags',m?.tags.join(', ')||'')}${field(t,'memoLink',m?.url||'',{type:'url'})}
 ${selectField({name:'liveId',label:t('relatedLive'),keys:['',...lives.map(l=>l.id)],value:m?.liveId??liveId,localize:id=>id?lives.find(l=>l.id===id)?.name||id:t('noRelatedLive')})}
 <div id="photo-links" data-date="${esc(m?.date||today)}" data-live="${esc(m?.liveId??liveId)}">${photoPicker(data,t,m?.liveId??liveId,m?.photoIds,m?.date||today)}</div>
 ${m?.images.length?`<div class="memo-images">${m.images.map((src,i)=>`<label>${photo(src)}<input type="checkbox" name="removeImage" value="${i}"> ${esc(t('remove'))}</label>`).join('')}</div>`:''}
 ${upload(t,'memoImages',true)}<label class="memory-check"><input type="checkbox" name="pinned" ${m?.pinned?'checked':''}> ${esc(t('pinMemo'))}</label>
 ${submit(t)}</form>`;
}
export function memoDetail(m,t,lives) {
 if(!m) return emptyState(t('noMemos'));
 const l=lives.find(l=>l.id===m.liveId);
 return pinButton(m,t)+title(m.title)+meta(m.artist,m.date,m.customCategory||t(m.category))+tags(m.tags)+
 `<p class="notes memo-body">${esc(m.body)}</p>${gallery(m.images,t)}
 ${m.images.length?act('☆ '+t('cover'),'memo-cover',m.id,'soft wide memo-cover','aria-pressed="false"'):''}
 <div class="actions">${external(m.url,t('memoLink'))}${l?meta(t('relatedLive'),l.name):''}</div>
 <div class="actions">${act(t('editMemo'),'memo-edit',m.id)}${m.category==='talk'?act(t(m.done?'reopenTalk':'completeTalk'),'memo-toggle',m.id):''}${act(t('remove'),'memo-delete',m.id,'danger')}</div>`;
}

const filters=new Map();
export function memoFilter(artist){
 if(!filters.has(artist)) filters.set(artist,{kind:'',groups:[],query:'',expanded:false});
 return filters.get(artist);
}
const folded=s=>String(s||'').normalize('NFKC').toLowerCase().trim();
const pinButton=(m,t)=>act('','memo-pin',m.id,'memo-pin',`aria-label="${esc(t(m.pinned?'memoUnpin':'pinMemo'))}" aria-pressed="${!!m.pinned}"`);
export function memoResults(items,state,lives,t,data){
 const q=folded(state.query);
 const names=new Map(lives.map(l=>[l.id,l.name]));
 const matches=sortMemos(items.filter(m=>
  (!state.kind||(state.kind==='pinned'?m.pinned:m.category===state.kind)) &&
  (!state.groups.length||state.groups.includes((m.customCategory||'').trim())) &&
  (!q||[m.title,m.body,...m.tags,m.customCategory,names.get(m.liveId)].some(v=>folded(v).includes(q)))));
 if(!matches.length) return emptyState(t(items.length?'memoNone':'noMemos'));
 const count=matches.filter(m=>m.pinned).length;
 return matches.map((m,i)=>(count&&i===0?'<h3>'+t('memoPinned')+'</h3>':count&&i===count?'<h3>'+t('memoRest')+'</h3>':'')+memoCard(m,t,{data})).join('');
}
export function memoBrowser(items,artist,lives,t,data){
 const state=memoFilter(artist);
 const groups=new Map();
 for(const m of items){
  const name=(m.customCategory||'').trim();
  if(name) groups.set(name,(groups.get(name)||0)+1);
 }
 state.groups=state.groups.filter(name=>groups.has(name));
 const choices=['','pinned',...memoCategories].map(k=>{
  const count=items.filter(m=>!k||(k==='pinned'?m.pinned:m.category===k)).length;
  return `<option value="${k}" ${state.kind===k?'selected':''}>${esc(t(k==='pinned'?'memoPinned':k||'memoAll'))} (${count})</option>`;
 }).join('');
 return `<div class="memo-tools"><h2>${t('memoTab')}</h2>
 <select id="memo-kind" aria-label="${t('memoCategory')}">${choices}</select>
 ${act(t('memoFind'),'memo-find','','text','aria-expanded="'+state.expanded+'"')}</div>
 <input id="memo-search" type="search" aria-label="${t('memoFind')}" placeholder="${t('memoFind')}" value="${esc(state.query)}" ${state.expanded?'':'hidden'}>
 ${groups.size?act((state.groups.length?state.groups.join(' · '):t('customCategory'))+' ⌄','memo-groups','','soft memo-groups'):''}
 <dialog id="memo-sheet" aria-label="${t('customCategory')}"><h2>${t('customCategory')}</h2>
 <input type="search" id="memo-group-search" aria-label="${t('memoGroupFind')}" placeholder="${t('memoGroupFind')}">
 <div class="group-options">${[...groups].map(([name,count])=>`<label><input type="checkbox" value="${esc(name)}" ${state.groups.includes(name)?'checked':''}>${esc(name)} (${count})</label>`).join('')}</div>
 <div class="actions">${act(t('back'),'memo-cancel')}${act(t('memoClear'),'memo-clear')}${act(t('memoApply'),'memo-apply','','primary')}</div></dialog>
 <div id="memo-results">${memoResults(items,state,lives,t,data)}</div>`;
}
