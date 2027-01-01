import {parseLiveImport,asReviewRow,looksLikeImport,classifyImport,fillMissingLive,newImportRound,validPublicLink} from './live-import.js';
import {smartImportPanel,copyImportPrompt,readImportFile} from './smart-import.js';
import {receiveShare} from './import-inbox.js';
import {existingName,mergeTarget,editArtist,confirmMerge} from './identity.js';
import {galleryEntries,addToCalendar,photoPicker,withPhotos,selectPhotos,askDelete,deleteMemo} from './memo-photos.js';
import {visible,preferences,savePrefs,applyFields,reveal,draftList,storeDraft,readDraft,removeDraft,fillDraft} from './live-entry.js';
import {bindGallery} from './gallery.js';
import {snapshotReview,restoreReview,review,dirtySource,stale,undoImport} from './import-review.js';
import {colorSettings,defaultTicket,performerMarks,dot} from './calendar-colors.js';
import {missingFields,shadeFields,filterRows} from './completeness.js';
import {createGuide} from './guide.js';
import {connectBack,returnFocus} from './navigation.js';
import {button,heading,idAttr} from './controls.js';
import {imageSource,imageLoader} from './image-view.js';
import {lives,memories,loadState,commit,update,changeRound,saveOrganizer,saveMemories,replaceAll,backup} from './state.js';
import {calendar} from './calendar.js';
import {home} from './home.js';
import {organizerPages} from './organizer-pages.js';
import {viewer,timetableView} from './viewers.js';
import {storageMessage,report} from './errors.js';
import {createScheduler} from './scheduler.js';
import {ticketAccess,hasTicketAccess,parseTags,webUrl,profiles,memoItems,organizerArtists,artistType,deleteArtists,validateTicketAccess} from './organizer.js?v=organizer1';
import {ticketEditor,profileEditor,memoTimeline,memoFilter,memoResults,memoEditor,memoDetail} from './organizer-ui.js?v=organizer1';
import {colorsFor,marks,editColors,profileColor} from './colors.js?v=organizer1';
import {memoryUI} from './memory-ui.js?v=storage4';
import {memoryLabel} from './memory-labels.js?v=ui3';
import {roundPhase,statuses,methods,nodes,pickupNodes,roundFields,roundTemplate,purchased,pending,jstDate,archived,matches,byShow,artistSlots,instant} from './domain.js?v=ink1';
import {importBackup,dataURL,imageData} from './storage.js?v=storage4';
import {locales,translator,resolveLocale} from './i18n.js?v=storage4';
import {parseAnnouncements,validDate} from './announcement.js?v=artisttags1';
import {statusTone} from './dashboard.js?v=ui2';
import {esc,inputField,selectField,emptyState,meta,captureFocus,restoreFocus,lineIcon,editIcon,navigationHeader,createScrollMemory,primaryNavigation} from './ui.js?v=organizer1';
import {createThemeController,themeModes} from './theme.js?v=organizer1';
import {loadWallpaper,wallpaperButton,wallpaperLayer,refreshWallpaper,editWallpaper} from './wallpaper.js';
const root = document.querySelector('#app');
const theme=createThemeController({storage:localStorage,media:window.matchMedia?.('(prefers-color-scheme: dark)'),root:document.documentElement,meta:document.querySelector('meta[name=theme-color]')});
let lang = resolveLocale(localStorage.getItem('oshi-lang'),navigator.languages), page = 'today', view = '', current = '';
let selected = jstDate(), month = selected.slice(0,7), mode = 'allDays', history = false;
let currentRound = '';
let artistScroll=0;
let filter = {calendar:[],list:'',sameDay:false}, search = '', expanded = false, imageIndex = 0, backView = '', timetableBack = '', draftArtists = [], notice = '', busy = false;
let walletMode='upcoming',liveTab='calendar',oshiName='',memoId='',memoReturn='',memoSeed='',memoArtistReturn='',memoFormBack='',accessReturn='',ticketSearch='';
let parsedDraftArtists=[],memoDateSeed='',memoOriginArtist='';
const t = key => memoryLabel(key,lang) ?? translator(lang)(key);
const guide=createGuide(t);
const link = (url,label,cls = 'soft') => {
  try {
    const u = new URL(url);
    if (['http:','https:'].includes(u.protocol)) return `<a class="button ${cls}" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  } catch {}
  return '';
};
const dateLabel = (date, options) => !date ? "—" : new Intl.DateTimeFormat(lang,{...options,timeZone:'UTC'}).format(new Date(date+'T00:00Z'));
const dateShort = date => dateLabel(date,{month:'numeric',day:'numeric'});
const dots = (artists,focus='')=>marks(colorsFor(memories.oshiColors,artists,focus));
function visibleArtists(names){
  const hidden=hiddenArtists();
  return names.filter(name=>!hidden.has(name));
}
const artistNames = () => visibleArtists([...new Set(lives.flatMap(l => l.artists))]).sort((a,b) => a.localeCompare(b,lang));
const savedArtistNames = () => organizerArtists(lives,memories);
const artistFilter = () => `<select class="artist-filter" id="artist-filter" aria-label="${t('artists')}"><option value="">${t('all')}</option>${artistNames().map(a=>`<option ${a===filter[page]?'selected':''}>${esc(a)}</option>`).join('')}</select>`;
const activeLive = () => lives.find(l => l.id === current);
const roundName = r => r.name || t('defaultRound');
const primaryStatus = l => {
  const phases=l.rounds.map(r=>roundPhase(r));
  return ['won','paid','bought','applied','door','onSale','canApply','waiting','untracked','ended','lost','paused'].find(k=>phases.includes(k))||'untracked';
};
const empty = key => emptyState(t(key));
const canShow = l => hasTicketAccess(l);
const showButton = l => canShow(l) ? button(t('showTicket'),'ticket','mint',idAttr(l)) : '';
const cardTime = (l,where) => {
  const slots=artistSlots(l,filter[where]||'');
  return slots.length?slots.map(a=>a.artist+' '+a.appearanceTime).join(' / '):l.time?t('time')+' '+l.time:l.doors?t('doors')+' '+l.doors:'';
};
// Shared record surface for a show and its calendar ticket milestones.
function recordCard(l, {metadata=[], status='', actions='', incomplete=false, marker=''} = {}) {
  const cover=l.images.find(i=>i.kind==='photo');
  const artistMarks=page==='calendar'
    ? performerMarks(l.artists,memories.oshiColors,filter.calendar).map(dot).join('')
    : dots(l.artists,filter[page]);
  return `<article class="card live-card${incomplete?' incomplete':''}">${marker}<button class="record" data-act="detail" ${idAttr(l)}>${cover?`<img class="record-thumb" ${imageSource(cover.src)} alt="" loading="lazy">`: `<span class="record-date" aria-hidden="true"><small>${esc(dateLabel(l.date,{month:"short"}))}</small><b>${l.date?Number(l.date.slice(8)):''}</b></span>`}<span class="record-content"><strong>${artistMarks}${esc(l.name)}</strong>${meta(...metadata)}</span></button>${status?statusBadge(status):''}${actions?`<div class="card-actions">${actions}</div>`:''}</article>`;
}
const card = (l, where, marker='') => recordCard(l, {marker,
  incomplete:where==='list'&&missingFields(l).length,metadata:[where==='list'?dateShort(l.date):'',cardTime(l,where),l.venue,where==='list'?l.artists.join(' / '):''],
  status:where==='list'?(l.notGoing?'notGoing':primaryStatus(l)):'',
  actions:where==='today'?showButton(l)+(l.images.some(i=>i.kind==='timetable')?button(t('timetable'),'timetable','soft',idAttr(l)):''):''
});
const listCards = (items,where) => items.length ? items.map(l=>card(l,where)).join('') : empty('none');
const memory = memoryUI({
  root,t,esc,dateLabel,language:()=>lang,get:()=>memories,getLives:()=>lives,drawScreen:render,run,onExit:fromHome=>navigate(fromHome?'':page==='oshi'&&!current?'oshi-detail':'detail',true),
  save:saveMemories,visibleArtists
});
const liveSwitch=()=>`<div class="seg live-switch">${['calendar','list'].map(k=>button(t(k),'live-switch',page===k?'chosen':'',`data-key="${k}" aria-pressed="${page===k}"`)).join('')}</div>`;
function myList(now) {
  return liveSwitch()+heading(t('list'))+`<div class="list-filters"><input id="search" type="search" placeholder="${t('search')}" aria-label="${t('search')}" value="${esc(search)}">
  <div class="seg">${button(t('active'),'active',!history?'chosen':'',`aria-pressed="${!history}"`)}${button(t('history'),'history',history?'chosen':'',`aria-pressed="${history}"`)}</div>
  ${artistFilter()}</div><section id="results">${results(now)}</section>`;
}
function results(now) {
  const items=lives.filter(l=>archived(l,now)===history&&matches(l,filter.list,search)).sort((a,b)=>history?byShow(b,a,filter.list):byShow(a,b,filter.list));
  return !items.length&&(filter.list||search.trim())?empty('noMatches'):listCards(items,'list');
}
const fields = ['name','date','announcement','time','doors','end','venue','price','admissionPerk','saleLinkText','salePeriodText','official',...pickupNodes,'pickupUrl','notes'];
function field(k, val='', required=false, label=k) {
  const base=k.replace(/-\d+$/,'');
  const type=base==='date'?'date':['time','doors'].includes(base)?'time':[...nodes,...pickupNodes,'end'].includes(base)?'datetime-local':['announcement','saleUrl','paymentUrl','official','pickupUrl'].includes(base)?'url':'text';
  return inputField({name:k,label:t(label),value:val,type,required,multiline:k==='notes'||k==='price',attrs:k==='notes'?'rows="4"':k==='price'?'rows="3"':''});
}
const methodSelect = method => selectField({name:'method',label:t('method'),keys:methods,value:method,localize:t});
const roundInputs = (r,live=false) => field('roundName',r?.name||'',false,'roundName')+methodSelect(r?.method||'unspecified')+
  roundFields.filter(k=>!live||k!=='saleUrl').map(k=>field(k,r?.[k]||'')).join('')+statusSelect(r?.status||'waiting');
function copyPicker() {
  if (!lives.length) return '';
  const choices=[...lives].sort((a,b)=>byShow(b,a));
  return `${button(t("copyLive"),"toggle-copy","text copy-toggle","aria-expanded=false aria-controls=copy-body")}<div id="copy-body" class="copy-picker" hidden><label>${t('copyLive')}
    <select id="copy-source" aria-describedby="copy-help"><option value="">${t('chooseLive')}</option>
      ${choices.map(l=>`<option value="${esc(l.id)}">${esc([l.name,l.date,l.time,l.venue].filter(Boolean).join(' · '))}</option>`).join('')}
    </select></label><small id="copy-help">${t('copyHelp')}</small>
    ${button(t('useLive'),'copy-live','soft','disabled')}<span id="copy-result" role="status"></span></div>`;
}
function copyIntoForm() {
  const source=document.querySelector('#copy-source');
  const live=lives.find(l=>l.id===source.value);
  if(!live) return;
  const form=source.form;
  for(const key of ['name','venue']) {
    form.elements[key].value=live[key];form.elements[key].dataset.manual='1';
    form.elements[key].setCustomValidity('');
  }
  draftArtists=[...live.artists]; parsedDraftArtists=[];
  document.querySelector('#artist-input').value='';
  document.querySelector('#chips').innerHTML=chips();
  if(live.venue) form.querySelector('.advanced-form').open=true;
  shadeFields(form);
  document.querySelector('#copy-result').textContent=t('copiedLive');
}
const announcementPanel = () => `<section class="announcement">${button(t('pasteAnnouncement'),'toggle-announcement','entry-toggle','aria-expanded="true" aria-controls="announcement-panel"')}
  <div id="announcement-panel">
  <label><span class="muted">${t('pasteIntro')}</span><textarea id="announcement-text" rows="3" placeholder="${esc(t('pasteExample'))}"></textarea></label>
  ${button(t('previewShows'),'parse-announcement','primary wide')}<label>${esc(t('smartFile'))}<input id="smart-file" type="file" accept="application/json,.json"></label></div>
  <p id="announcement-status" role="status"></p><div id="announcement-preview"></div></section>`;
function expandSource(open){
 root.querySelector('#announcement-panel').hidden=!open;
 root.querySelector('[data-act=toggle-announcement]').setAttribute('aria-expanded',String(open));
}
const appearanceFields = (parts,offset=0) => parts.map((a,j)=>{const i=j+offset;return `<div class="appearance-fields">${['artist','stage','appearanceTime','meetTime'].map(k=>field(k+'-'+i,a[k]||'',false,k)).join('')}</div>`;}).join('');
const parsedTags = l => [...new Set(l.appearances.map(a=>a.artist))];
const schedules = l => l.appearances.filter(a=>a.stage||a.appearanceTime||a.meetTime);
const readTags = row => (row.querySelector('[name=artistTags]')?.value||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const readAppearances = container => [...container.querySelectorAll('.appearance-fields')].map((group,i)=>
  Object.fromEntries(['artist','stage','appearanceTime','meetTime'].map(k=>[k,group.querySelector('[name="'+k+'-'+i+'"]').value.trim()]))
).filter(a=>a.artist);
const pastedRoundFields = (rounds,smart=false) => rounds.map((r,i)=>{
  const keys=smart?['platform','saleUrl',...nodes]:r.method==='lottery'?['lotteryStart','deadline','result','payment']:['sale','saleEnd'];
  return `<fieldset class="pasted-round" data-method="${esc(r.method||'firstCome')}"><legend>${esc(r.name||t('saleRounds'))}</legend>${['roundName',...keys].map(k=>field(k+'-'+i,r[k==='roundName'?'name':k]||'',false,k)).join('')}</fieldset>`;
}).join('');
const readPastedRounds = container => [...container.querySelectorAll('.pasted-round')].map((group,i)=>{
  const get=k=>group.querySelector('[name="'+k+'-'+i+'"]')?.value.trim()||'';
  return {name:get('roundName'),method:group.dataset.method,...Object.fromEntries(nodes.map(k=>[k,get(k)])),...(group.querySelector('[name=saleUrl-'+i+']')?{saleUrl:get('saleUrl'),platform:get('platform')}:{})};
});
const validatePastedRounds = container => [...container.querySelectorAll('.pasted-round')].every((group,i)=>{
  for(const [start,end] of [['sale','saleEnd'],['lotteryStart','deadline']]){
    const a=group.querySelector('[name="'+start+'-'+i+'"]'),b=group.querySelector('[name="'+end+'-'+i+'"]');
    if(a?.value&&b?.value&&a.value>b.value){b.setCustomValidity(t('orderError')); revealError(b); return false;}
  }
  const url=group.querySelector('[name=saleUrl-'+i+']');
  if(url&&!validPublicLink(url.value)){url.setCustomValidity(t('checkWebLink'));revealError(url);return false;}
  return true;
});
const parsingHints = l => [l.inferredDate?'inferredDate':'',l.suggestion?'checkArtist':'',l.inferredYear?'inferredYear':'',l.saleLinkText?'checkPartialLink':'',l.salePeriodText?'checkPeriod':'']
  .filter(Boolean).map(k=>`<small class="parse-note">${t(k)}</small>`).join('');
const importKeys = ['name','date','venue','doors','time','price','admissionPerk','announcement','saleUrl',...nodes,...pickupNodes,'saleLinkText','salePeriodText'];
const sameShow = (a,b) => ['name','date','time','venue'].every(k=>a[k]===b[k]);
async function previewAnnouncements() {
  const raw=root.querySelector('#announcement-text').value;
  let rows,warnings=[];
  const structured=looksLikeImport(raw);
  if(structured){
    try{const parsed=parseLiveImport(raw,name=>existingName(memories,name));rows=parsed.events.map(asReviewRow);warnings=parsed.warnings;}
    catch(error){const [key,index]=error.message.split(':');root.querySelector('#announcement-status').textContent=t(key)+(index?' · #'+index:'');return;}
  }else rows=parseAnnouncements(raw,jstDate(),[...savedArtistNames(),...memories.artistDirectory.flatMap(a=>a.aliases),...draftArtists.filter(a=>!parsedDraftArtists.includes(a))]).map(l=>{
    for(const slot of l.appearances)slot.artist=existingName(memories,slot.artist);
    const [main,...extra]=l.saleRounds;
    return main?{...l,...Object.fromEntries(nodes.map(k=>[k,main[k]||''])),method:main.method||'firstCome',roundName:main.name,extraRounds:extra}:
      {...l,method:l.lotteryStart?'lottery':l.sale?'firstCome':'unspecified',roundName:'',extraRounds:[]};
  });
  const sharedLink=root.querySelector('#live-form [name=announcement]');
  if(sharedLink?.dataset.manual&&validPublicLink(sharedLink.value))for(const row of rows)row.announcement ||= sharedLink.value;
  await review(root.querySelector('main'),t,raw,rows,[[...draftArtists],[...parsedDraftArtists]],(forceBatch,keep)=>{
    if(!keep){draftArtists=draftArtists.filter(a=>!parsedDraftArtists.includes(a));parsedDraftArtists=[];}
    displayRows(rows,structured||forceBatch);
  });
  updateSelection();
  const main=root.querySelector('main');
  if(!main?.querySelector('#live-form'))return;
  if(snapshotReview(main)?.raw===raw&&!main.querySelector('#announcement-form'))expandSource(false);
  applyFields(main,t);
  if(warnings.length)root.querySelector('#announcement-status').textContent+=' · '+warnings.map(t).join(' · ');
  persist();
}
function displayRows(rows,forceBatch,restoring=false){
  const status=root.querySelector('#announcement-status');
  if(!rows.some(row=>row.smart)&&!forceBatch&&rows.length===1&&(restoring||!lives.some(l=>sameShow(l,rows[0])))) {
    const l=rows[0],form=root.querySelector('#live-form');
    const slot=form.querySelector('#parsed-info');
    slot.innerHTML=`<div class="parsed-hints">${parsingHints(l)}</div>`;
    if(!form.querySelector('#appearances [data-manual]')) {
      form.querySelector('#appearances').innerHTML=appearanceFields(schedules(l));
    }
    form.querySelector('#pasted-rounds').innerHTML=pastedRoundFields(l.extraRounds);
    for(const key of [...importKeys,'roundName','method',...(l.notes&&!form.elements.notes?.value?['notes']:[])]) {
      const el=form.elements[key];
      if(el && !el.dataset.manual) {el.value=l[key]||'';el.setCustomValidity('');}
    }
    draftArtists=draftArtists.filter(a=>!parsedDraftArtists.includes(a));
    parsedDraftArtists=parsedTags(l).filter(a=>!draftArtists.includes(a));
    draftArtists=[...new Set([...draftArtists,...parsedDraftArtists,...readAppearances(form).map(a=>a.artist)])];
    root.querySelector('#chips').innerHTML=chips();
    root.querySelector('#announcement-preview').replaceChildren();
    form.querySelector('.advanced-form').open=true;
    status.textContent=t('announcementFilled')+' '+(parsedTags(l).length?t('detectedTags')+' '+parsedTags(l).join(' · '):t('noDetectedTags'));
    return;
  }
  status.textContent=rows.length?t('showsFound').replace('{n}',rows.length):t('noShowsFound');
  root.querySelector('#announcement-preview').innerHTML=rows.length?`<form id="announcement-form" novalidate>
    <label class="only-missing"><input type="checkbox" id="only-missing">${t('onlyMissing')}</label>
    ${rows.some(r=>r.smart)?button(t('smartSelectNew'),'smart-select-new','soft'):''}
    ${rows.map((l,i)=>{
      const classification=l.smart?classifyImport(l,[...lives,...rows.slice(0,i)]):null;
      const duplicate=classification?classification.kind!=='new':lives.some(existing=>sameShow(existing,l))||rows.slice(0,i).some(existing=>sameShow(existing,l));
      return `<fieldset class="announcement-result" ${l.smart?'data-smart="1" data-kind="'+classification.kind+'"':''}>
      <label class="announcement-select"><input name="include" type="checkbox" ${duplicate||l.smart&&!l.date?'':'checked'} aria-label="${esc(t('includeShow')+' '+l.name)}">
      <span class="preview-name">${esc(l.name)}</span></label>
      ${duplicate?`<small>${t(classification?.kind==='possible'?'smartPossible':'duplicateShow')}</small>`:''}
      ${l.smart&&!l.date?`<small>${t('smartPendingDate')}</small>`:''}
      <small class="preview-meta">${esc([l.date,l.time,l.venue].filter(Boolean).join(' · '))}</small>
      <details class="preview-fields" ${!l.name?'open':''}>
      <summary>${t('reviewShow')}${l.extraRounds.length?' · '+t('saleRounds')+' × '+(1+l.extraRounds.length):''}</summary>
      <div class="preview-body">
      ${parsingHints(l)}
      ${[...importKeys,...(l.smart?['official','platform']:[])].map(k=>field(k,l[k])).join('')}
      ${l.notes?field('notes',l.notes):''}
      <label>${t('artistTagsEdit')}<textarea name="artistTags" rows="${Math.min(5,Math.max(2,parsedTags(l).length))}">${esc(parsedTags(l).join('\n'))}</textarea></label>
      <small>${t('tagScheduleHint')}</small>
      ${schedules(l).length?'<h3>'+t('artistSchedule')+'</h3>':''}
      ${appearanceFields(schedules(l))}
      ${methodSelect(l.method)}${field('roundName',l.roundName)}${pastedRoundFields(l.extraRounds,l.smart)}
      ${l.smart?`<label>${esc(t('reviewShow'))}<select name="importAction"><option value="new">${esc(t('smartAddNew'))}</option><option value="separate">${esc(t('smartSeparate'))}</option><option value="fill">${esc(t('smartFill'))}</option></select></label>`:''}
      </div></details></fieldset>`;
    }).join('')}
    <div class="batch-bar">
      <span role="status" id="batch-count"></span>
      <button class="primary wide" type="submit" aria-describedby="batch-count">${t('saveSelectedShows')}</button>
    </div></form>`:'';
  if(rows.length) {
    updateSelection();
    root.querySelector('#announcement-status').scrollIntoView({block:'start'});
  }
}
function updateSelection() {
  const form=root.querySelector('#announcement-form');
  if(!form)return;
  const total=form.querySelectorAll('[name=include]').length;
  const count=form.querySelectorAll('[name=include]:checked').length;
  form.querySelector('#batch-count').textContent=count?t('batchCount').replace('{n}',count).replace('{total}',total):t('noSelectedShows');
  form.querySelector('[type=submit]').disabled=count===0||stale(root.querySelector('main'));
}
function revealError(input) {
  const row=input.closest('.announcement-result');
  if(row?.hidden){input.form.querySelector('#only-missing').checked=false;filterRows(input.form);}
  reveal(root,input.name);const details=input.closest('details');
  if(details) details.open=true;
  input.scrollIntoView({block:'center'});
  input.reportValidity();
}
function saveAnnouncements(form) {
  const chosen=[...form.querySelectorAll('.announcement-result')]
    .filter(row=>row.querySelector('[name="include"]').checked);
  if(!chosen.length) {updateSelection();return;}
  const additions=[],smartRows=[];
  for(const row of chosen) {
    const data=Object.fromEntries([...row.querySelectorAll('input:not([type="checkbox"]),textarea[name=price],textarea[name=notes]')].map(el=>[el.name,el.value.trim()]));
    const invalid=([...row.querySelectorAll('input')].find(el=>el.validity.badInput)?.name)||(!data.name?'name':data.date&&!validDate(data.date)?'date':
      data.doors&&data.time&&data.doors>data.time?'time':
      data.sale&&data.saleEnd&&data.sale>data.saleEnd?'saleEnd':
      data.lotteryStart&&data.deadline&&data.lotteryStart>data.deadline?'deadline':
      data.pickupStart&&data.pickupEnd&&data.pickupStart>data.pickupEnd?'pickupEnd':
      ['announcement','saleUrl','official'].find(k=>data[k]&&!validPublicLink(data[k])));
    if(invalid) {
      const el=row.querySelector('[name="'+invalid+'"]');
      el.setCustomValidity(t(invalid==='time'?'doorsBeforeShow':invalid==='date'?'checkDate':invalid==='name'?'name':['saleEnd','deadline','pickupEnd'].includes(invalid)?'orderError':'checkWebLink'));
      revealError(el); return;
    }
    if(!validatePastedRounds(row)) return;
    const extra=readPastedRounds(row);
    const show=Object.fromEntries(fields.map(key=>[key,data[key]||'']));
    const appearances=readAppearances(row);
    const smart=row.dataset.smart==='1';
    const candidate={...show,id:crypto.randomUUID(),appearances,
      artists:[...new Set([...readTags(row),...appearances.map(a=>a.artist)])],images:[],pickedUp:false,notGoing:false,
      rounds:smart?[newImportRound({...data,name:data.roundName,method:row.querySelector('[name=method]').value}),...extra.map(newImportRound)]:
        [{...roundTemplate(),name:data.roundName||'',method:row.querySelector('[name=method]').value,saleUrl:data.saleUrl,...Object.fromEntries(nodes.map(k=>[k,data[k]||'']))},
          ...extra.map(r=>({...roundTemplate(),...r,saleUrl:data.saleUrl}))]};
    if(smart)smartRows.push({candidate,action:row.querySelector('[name=importAction]').value});
    else additions.push(candidate);
  }
  run(async()=>{
    let filled=0,skipped=0;
    // Re-read the current store before classifying edited candidates and committing.
    if(smartRows.length)await loadState();
    const next=[...lives,...additions];
    for(const {candidate,action} of smartRows){
      const match=classifyImport(candidate,next);
      if(action==='fill'){
        if(!match.match){form.querySelector('#batch-count').textContent=t('smartConflict');return;}
        const merged=fillMissingLive(match.match,candidate);
        if(JSON.stringify(merged)!==JSON.stringify(match.match)){next[next.indexOf(match.match)]=merged;filled++;}
        else skipped++;
      }else if(match.kind==='duplicate'){skipped++;}
      else if(match.kind==='possible'&&action!=='separate'){form.querySelector('#batch-count').textContent=t('smartConflict');return;}
      else {next.push(candidate);additions.push(candidate);}
    }
    if(!filled&&!additions.length){form.querySelector('#batch-count').textContent=t('smartNoChanges');return;}
    await commit(next);finishDraft();
    if(additions.length===1&&!filled) { current=additions[0].id; afterCreate(); }
    else if(fromWallet){current='';navigate('wallet-add');}
    else { page='list'; liveTab='list'; current=''; history=additions.every(l=>archived(l,Date.now())); filter.list=''; search=''; navigate(''); }
    notice=smartRows.length?t('smartResults').replace('{new}',additions.length).replace('{fill}',filled).replace('{skip}',skipped):t('showsSaved').replace('{n}',additions.length);
    render();
  });
}
function form(l) {
  draftArtists=[...(l?.artists || [])]; parsedDraftArtists=[];
  const f=k=>field(k,l?.[k]??(k==='date'?(page==='calendar'?selected:jstDate()):''),k==='name');
  const available = savedArtistNames();
  return heading(t(l?'edit':'add'))+(l?'':'<output id=entry-status role=status></output>'+draftList(t,draftId)+smartImportPanel(t,visibleArtists(available))+announcementPanel())+`<form id="live-form">
  ${l?'':copyPicker()}
  ${f('name')}${f('date')}
  <div data-optional="artists"><label for="artist-input">${t('artists')}</label><div id="chips">${chips()}</div>
  <div class="inline"><input id="artist-input" placeholder="${t('artistHint')}" list="known-artists"><datalist id="known-artists">${available.map(a=>`<option value="${esc(a)}"></option>`).join('')}</datalist>${button(t('addArtist'),'artist-add','soft')}</div>
  </div>${f('venue')}<div class="form-pair">${f('doors')}${f('time')}</div>${f('announcement')}${field('saleUrl',l?.rounds[0]?.saleUrl||'')}<div id="parsed-info"></div>
  <details class="advanced-form" ${l?'open':''}><summary>${t('details')} · JST</summary>
  <fieldset><legend>${t('liveInfo')}</legend>${['end','price','admissionPerk'].map(f).join('')}</fieldset>
  <fieldset><legend>${t('ticketInfo')}</legend>${['saleLinkText','salePeriodText','official',...pickupNodes,'pickupUrl'].map(f).join('')}</fieldset>
  <section data-optional="artistSchedule"><h2>${t('artistSchedule')}</h2><div id="appearances">${appearanceFields(l?.appearances||[])}</div>
  ${button(t('addAppearance'),'add-appearance','soft')}</section>
  <fieldset><legend>${esc(roundName(l?.rounds[0]||{}))}</legend>${roundInputs(l?.rounds[0],true)}</fieldset><div id="pasted-rounds"></div></details>${f('notes')}<div class="entry-more" hidden>${button(t('moreFields'),'toggle-more','text','aria-expanded=false')}</div>
  <button class="primary wide" type="submit">${t('save')}</button></form>`;
}
const chips = () => draftArtists.map((a,i)=>button(a+' ×','artist-remove','soft',`data-index="${i}" aria-label="${esc(t('remove')+' '+a)}"`)).join('');
const statusSelect = (status,id='') => selectField({name:'status',label:t('status'),keys:statuses,value:status,localize:key=>t(key==='waiting'?'unconfirmed':key),attrs:id?'id="detail-status"':''});
const statusBadge = status => `<span class="badge status-badge ${statusTone(status)}">${esc(t(status))}</span>`;
const liveSummary = (l,editable=false) => (editable?`<div class="live-title">${heading(l.name)}${editIcon('edit',t('edit'))}</div>`:heading(l.name))+meta(dateShort(l.date),l.time?t('time')+' '+l.time:'',l.venue)+(l.doors?meta(t('doors')+' '+l.doors):'');
const milestoneSummary = (record,keys) => keys.map(k=>record[k]?meta(t(k),dateShort(record[k].slice(0,10)),record[k].slice(11),'JST'):'').join('');

function roundForm(l) {
  const r=l.rounds.find(r=>r.id===currentRound);
  return heading(t(r?'editRound':'addRound'),l.name)+`<form id="round-form">${roundInputs(r)}
    <button class="primary wide" type="submit">${t('saveRound')}</button></form>`;
}
function detail(l) {
  if (!l) return '';
  const missing=missingFields(l);
  l={...l};for(const k of fields)if(!visible(k))l[k]='';if(!visible('artistSchedule'))l.appearances=[];if(!visible('artists'))l.artists=[];
  const hints=missing.length?'<div class="missing-values">'+missing.map(k=>'<span class="missing-field">'+esc(t(k))+'　—</span>').join('')+'</div>':'';
  const ready=canShow(l);
  const shortcut=(action,icon,label,description)=>`<button type="button" data-act="${action}" ${idAttr(l)} aria-label="${esc(t(description))}">${lineIcon(icon)}<span>${esc(t(label))}</span></button>`;
  return liveSummary(l,true)+hints+
  `<div class="chips">${l.artists.map(a=>`<span class="badge">${dots([a])}${esc(a)}</span>`).join('')}</div>
  <div class="detail-toolbar">
    ${shortcut(ready?'ticket':'access-edit','wallet','ticketShort',ready?'showTicket':'editAccess')}
    ${shortcut('timetable','clock','timetableShort','timetable')}
  </div>
  <section class="detail-section"><div class="ticket-heading"><h2>${t('ticketInfo')}</h2>${ready?editIcon('access-edit',t('editAccess'),idAttr(l)):''}</div>
    ${statusBadge(l.notGoing?'notGoing':primaryStatus(l))}
    ${milestoneSummary(l,pickupNodes)}${l.pickedUp?meta(t('picked')):''}
    <div class="actions">${link(l.official,t('official'))}${link(l.announcement,t('announcement'))}${link(l.pickupUrl,t('goPickup'))}
    ${purchased(l)||l.pickedUp?button(t(l.pickedUp?'undoPickup':'markPicked'),'pickup','soft',idAttr(l)):''}</div></section>
  ${l.admissionPerk?`<section><h2>${t('admissionPerk')}</h2><p>${esc(l.admissionPerk)}</p></section>`:''}
  ${l.price?`<section><h2>${t('price')}</h2><p>${esc(l.price)}</p></section>`:''}
  ${l.appearances?.length?`<section><h2>${t('artistSchedule')}</h2>${l.appearances.map(a=>`<div class="round-card"><strong>${esc(a.artist)}</strong>
    ${a.stage?meta(a.stage):''}
    ${a.appearanceTime?meta(t('appearanceTime')+' '+a.appearanceTime):''}
    ${a.meetTime?meta(t('meetTime')+' '+a.meetTime):''}</div>`).join('')}</section>`:''}
  <section><h2>${t('saleRounds')}</h2>
    
    
    ${l.rounds.map((r,i)=>`<div class="round-card"><h3>${esc(roundName(r))}</h3>
    ${meta(t(r.method),visible('platform')?r.platform:'',i===0&&pending(r.status)&&!r.paused?t(roundPhase(r)):'',r.paused?t('paused'):'')}
    ${milestoneSummary(r,nodes.filter(visible))}
    ${i===0?statusSelect(r.status,true):statusBadge(roundPhase(r))}
    <div class="actions">${link(visible('saleUrl')?r.saleUrl:'',t('saleUrl'))}${link(visible('paymentUrl')?r.paymentUrl:'',t('paymentUrl'))}
    ${button(t('editRound'),'edit-round','soft','data-round="'+esc(r.id)+'"')}
    ${r.paused?button(t('resumeRound'),'resume-round','soft','data-round="'+esc(r.id)+'"'):''}</div></div>`).join('')}
    <div class="actions">${button(t('addRound'),'add-round','soft')}
    ${purchased(l)&&l.rounds.some(r=>pending(r.status)&&!r.paused)?button(t('stopOther'),'stop-other','soft'):''}</div></section>
  <section ${visible("notes")?"":"hidden"}><h2>${t('notes')}</h2><p class="notes">${esc(l.notes||'—')}</p></section>
  <section ${visible("attachments")?"":"hidden"}><h2>${t('attachments')}</h2><div class="chips">${l.images.map((i,index)=>i.kind==='timetable'?'':button(t(i.kind)+' '+(1+l.images.slice(0,index).filter(a=>a.kind===i.kind).length),'image','soft',`data-index="${index}" title="${esc(i.name)}"`)).join('')}</div>
  <div class="upload" ${visible("attachments")?"":"hidden"}><label>${t('upload')}<select id="image-kind"><option value="ticket">${t('ticket')}</option><option value="timetable">${t('timetable')}</option><option value="photo">${t('photo')}</option></select></label><input type="file" id="images" accept="image/*" multiple aria-label="${t('upload')}"></div></section>
  <section class="detail-section"><h2>${t('memoryActionsGroup')}</h2><div class="actions">${button(t('recordDay'),'record-day','soft')}${button(t('addAnniversary'),'live-anniversary','soft')}${button(t('memoForLive'),'live-memo','soft')} ${button(t('oshi'),'oshi','soft')}</div>${preferences(t)}${draftList(t)}</section>
  ${memoItems(memories).some(m=>m.liveId===l.id)?`<section><h2>${t('memoTab')}</h2>${memoTimeline(memories,t,m=>m.liveId===l.id)}</section>`:''}
  <section class="detail-section"><h2>${t('tracking')}</h2><div class="actions">${button(t(l.notGoing?'resume':'notGoing'),'attendance','soft')}
  ${button(t('deleteLive'),'delete','danger')}</div></section>`;
}
function oshiSettings(){
  const colors=[...new Set([memories.oshiColors?.[''],...Object.values(memories.oshiColors||{})].filter(Boolean))];
  return `<button type="button" class="oshi-settings" data-act="oshi">
   <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 22a10 10 0 1 1 10-10c0 6-10 1-8 6 1 2 0 4-2 4Z"/><circle cx="7" cy="10" r="1"/><circle cx="12" cy="6.5" r="1"/><circle cx="17" cy="10" r="1"/></svg>
   <span>${esc(t('oshi'))}</span><span class="swatches" aria-hidden="true">${colors.length?marks(colors):'<i></i>'}</span><span aria-hidden="true">›</span></button>`;
}
function settings() {
  const themes={system:'themeSystem',light:'themeLight',dark:'themeDark'};
  return heading(t('settings'),t('local'))+guide.settings()+colorSettings(t,memories.calendarColors)+
    `<section class="settings-section"><h2>${t('appearance')}</h2>
    ${selectField({name:'theme',label:t('themeMode'),keys:themeModes,value:theme.mode,localize:k=>t(themes[k]),attrs:'id="theme-mode"'})}
    ${selectField({name:'language',label:t('language'),keys:locales,value:lang,localize:k=>['简体中文','日本語','English'][locales.indexOf(k)],attrs:'id="language"'})}
    ${oshiSettings()}${wallpaperButton(t)}${preferences(t)}${draftList(t)}</section>
    <section class="settings-section"><h2>${t('dataManagement')}</h2>${button(t('backup'),'export','primary')}<label>${t('restore')}<input id="import" type="file" accept=".json,application/json"></label></section>`;
}
const scrollMemory=createScrollMemory();
const origin=returnFocus(root);
const closeGallery=bindGallery(root,t);
const syncBack=connectBack(root,()=>{
  const wallpaper=document.querySelector('.wallpaper-editor[open]');
  if(wallpaper){if(wallpaper.getAttribute('aria-busy')!=='true')wallpaper.close();return true;}
  const dialog=root.querySelector('#delete-memo[open]');
  if(dialog){dialog.close();return true;}
  return closeGallery()||busy;
});
let dirty=false,draftId='',saveTimer;
const isEditor=()=>['form','round','memo-form','profile-form','access-edit'].includes(view);
const isNew=()=>view==='form'&&!current;
function persist(){
  window.clearTimeout(saveTimer);
  if(!dirty||!isNew())return true;
  const main=root.querySelector('main'),out=main.querySelector('#entry-status');
  if(!out)return false;
  try{
    draftId=draftId||crypto.randomUUID();
    storeDraft(main,draftId,draftArtists,parsedDraftArtists,snapshotReview(main));
    out.textContent=t('draftSaved');return true;
  }catch{out.textContent=t('draftError');return false;}
}
function scheduleDraft(){
  if(!dirty||!isNew())return;
  window.clearTimeout(saveTimer);
  root.querySelector('#entry-status').textContent=t('draftSaving');
  saveTimer=window.setTimeout(persist,350);
}
function markDirty(){if(isEditor()){dirty=true;scheduleDraft();}}
function finishDraft(){
  window.clearTimeout(saveTimer);
  try{removeDraft(draftId);}catch{report(root,t('draftError'));}
  draftId='';dirty=false;
}
window.addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();});
root.addEventListener('toggle',scheduleDraft,true);
root.addEventListener('click',e=>{if(e.target.closest?.('[data-act=toggle-announcement],[data-act=show-field],[data-act=undo-import]'))scheduleDraft();});
window.addEventListener('beforeunload',e=>{
  if(dirty&&(!isNew()||!persist())){e.preventDefault();e.returnValue='';}
});
function resumeDraft(id){
  if(dirty&&!persist())return;
  try{
    const d=readDraft(id);
    if(!d)return;
    if(view==='settings')fromWallet=false;
    current='';draftId=id;navigate('form');
    const main=root.querySelector('main');
    if(d.review)displayRows(d.review.rows,d.batch,true);
    const parts=main.querySelector('#appearances');
    parts.innerHTML=appearanceFields(Array.from({length:d.count},()=>({})));
    draftArtists=d.artists;parsedDraftArtists=d.parsed;
    main.querySelector('#chips').innerHTML=chips();
    applyFields(main,t);fillDraft(main,d);restoreReview(main,d.review);
    expandSource(d.expanded);
    for(const row of main.querySelectorAll('.announcement-result')){
      row.querySelector('.preview-name').textContent=row.querySelector('[name=name]').value;
      row.querySelector('.preview-meta').textContent=['date','time','venue'].map(k=>row.querySelector('[name='+k+']').value).filter(Boolean).join(' · ');
      shadeFields(row);
    }
    if(d.batch)filterRows(main.querySelector('#announcement-form'));
    shadeFields(main.querySelector('#live-form'));updateSelection();
    if(stale(main))dirtySource(main,t);
    main.querySelector('#entry-status').textContent=t('draftRestored');
    dirty=true;window.scrollTo(0,d.scroll);
  }catch{draftId='';navigate('form');report(root,t('draftError'));}
}
function leaveEditor(){
  if(!dirty)return true;
  if(!isNew())return confirm(t('discardChanges'));
  if(root.querySelector('#leave-draft'))return false;
  persist();
  const dialog=document.createElement('dialog');dialog.className='oshi-dialog';dialog.id='leave-draft';
  dialog.innerHTML=`<h2>${t('draftQuestion')}</h2><form method="dialog"><button value="keep" class="primary wide">${t('keepDraft')}</button><button class="soft wide" value="cancel">${t('continueDraft')}</button><button class="danger wide" value="discard">${t('clearDraft')}</button></form>`;
  root.append(dialog);
  dialog.onclose=()=>{
    dialog.remove();
    if(dialog.returnValue==='keep'){if(!persist())return;draftId='';dirty=false;}
    else if(dialog.returnValue==='discard')finishDraft();
    else return;
    root.querySelector('.navigation-back').click();
  };
  dialog.showModal();return false;
}
let fromWallet=false;
function afterCreate(){
  if(fromWallet){accessReturn='';walletMode='all';ticketSearch='';navigate('access-edit');}
  else navigate('detail');
}
function addLive(wallet=false){
  fromWallet=wallet;
  current='';draftId='';navigate('form');
}
let renderedRoute='';

const hiddenKey='oshi-hidden-artists-v1';
function hiddenArtists(){
  try{return new Set(JSON.parse(localStorage.getItem(hiddenKey)||'[]'));}catch{return new Set();}
}
function manageArtists(){
  const hidden=hiddenArtists();
  const names=savedArtistNames().sort((a,b)=>a.localeCompare(b,lang));
  const group=removed=>{
    const rows=names.filter(n=>hidden.has(n)===removed);
    if(!rows.length)return '';
    return '<section class="entry-prefs"><h2>'+t(removed?'removedArtists':'oshiTab')+'</h2>'+rows.map(n=>`<label><input type="checkbox" value="${esc(n)}"><span>${esc(n)}</span></label>`).join('')+
      button(t(removed?'restoreArtists':'removeArtists'),removed?'artist-restore':'artist-hide','soft','disabled')+' '+button(t('deleteArtists'),'artist-delete','danger','disabled')+'</section>';
  };
  return heading(t('manageArtists'),t('artistVisibility'))+'<div id="artist-manager">'+group(false)+group(true)+'</div>';
}
root.addEventListener('change',e=>{
  const section=e.target.closest?.('#artist-manager section');
  if(section)for(const action of section.querySelectorAll('button'))action.disabled=!section.querySelector('input:checked');
});
const organizer=()=>organizerPages({t,lang,listCards,empty,dateLabel,dateShort,statusBadge,primaryStatus,showButton,savedArtistNames,hidden:hiddenArtists(),oshiName,walletMode,ticketSearch});
const loadImages=imageLoader(error=>report(root,storageMessage(error,t)));
const schedule=createScheduler(refreshDue);
function refreshDue(){
  if(busy){setTimeout(refreshDue,200);return;}
  if((page==='memories'&&!view)||view==='memory-live'){
    memory.refreshDate();
    schedule([],Date.now());
  } else if(!view||view==='detail') render();
}
function render(preserveFocus=true,transition='') {
  if(page==='list'&&filter.list&&!artistNames().includes(filter.list))filter.list='';
  if(page==='calendar'&&filter.calendar.length){
    const available=new Set(artistNames());
    filter.calendar=filter.calendar.filter(name=>available.has(name));
    if(filter.calendar.length<2)filter.sameDay=false;
  }
  const strip=root.querySelector('.calendar-artists');
  if(strip) artistScroll=strip.scrollLeft;
  if(!document.querySelector('.oshi-dialog')) theme.setBase(memories.oshiColors?.['']);
  const focused=preserveFocus?captureFocus(root,document.activeElement):null;
  const now=Date.now(), l=activeLive();
  const {wallet,walletAdd,oshiList,oshiDetail,oshiHistory,memoArtistPicker}=organizer();
  const screens={today:()=>home({t,link,dots,dateShort,dateLabel,roundName,empty,listCards,expanded},now),
    calendar:()=>calendar({month,filter,mode,selected,dateLabel,dateShort,t,roundName,card,recordCard,liveSwitch,artistNames,empty}),list:myList,memories:()=>memory.render()+(!memory.hasBack()?'<section class="memory-memos"><div class="mem-day-head"><h2>'+t('allMemos')+'</h2>'+button(t('newMemo'),'memory-memo','primary')+'</div>'+memoTimeline(memories,t,memory.matchesArtist)+'</section>':''),wallet,oshi:oshiList,'oshi-manage':manageArtists,'oshi-detail':oshiDetail,'oshi-history':oshiHistory,'wallet-add':walletAdd,'access-edit':()=>ticketEditor(l,t,lives.flatMap(x=>ticketAccess(x).platforms)),'profile-form':()=>profileEditor(oshiName,memories,t,visibleArtists(savedArtistNames())),'memo-artist':()=>memoArtistPicker()+`<form id="new-memo-artist" class="inline"><input name="name" required aria-label="${t('artists')}" placeholder="${t('artistHint')}"><button class="primary" type="submit">${t('addArtist')}</button></form>`,'memo-form':()=>memoEditor(memoItems(memories).find(m=>m.id===memoId),oshiName,lives,t,memoDateSeed||jstDate(),memoSeed,memoItems(memories),memories),'memo-detail':()=>memoDetail(withPhotos(memories,memoItems(memories).find(m=>m.id===memoId)),t,lives),'memory-live':memory.render,settings,form:()=>form(l),detail:()=>detail(l),round:()=>roundForm(l),ticket:()=>viewer(l,true,{t,imageIndex,liveSummary}),timetable:()=>timetableView(l,{t,imageIndex,empty}),image:()=>viewer(l,false,{t,imageIndex,liveSummary})};
  const memoryPage=(!view&&page==='memories')||view==='memory-live';
  const nestedMemory=memoryPage&&memory.hasBack();
  const route=memoryPage?JSON.stringify([page,view,view==='memory-live'?current:'',memory.navigationKey()]):JSON.stringify([page,view,view?current:'',view==='round'?currentRound:'',view.startsWith('oshi')||view==='profile-form'?oshiName:'',view.startsWith('memo')?memoId||oshiName:'']);
  const changed=route!==renderedRoute,hadRoute=!!renderedRoute;
  if(changed) scrollMemory.remember(renderedRoute,window.scrollY);
  renderedRoute=route;
  const navMode=view==='ticket'?'focus':view||nestedMemory?'detail':'root';
  document.documentElement.lang=lang;
  root.innerHTML=`<div class="shell ${['ticket','image','timetable'].includes(view)?'viewer':''}">
  ${navMode==="root"?wallpaperLayer():""}
  ${navigationHeader({mode:navMode,backLabel:t('back'),backTarget:nestedMemory?'memory':'app',settingsLabel:t('settings'),showSettings:!view&&(!memoryPage||memory.canOpenSettings())})}
  <main>${!view&&page==='today'?guide.home():''}${notice?`<p role="status" class="notice">${esc(notice)}</p>`:''}${screens[view||page](now)}</main>
  ${view||nestedMemory?'':`<footer>${['today','calendar','list'].includes(page)?`<div class="add-row">${button('＋ '+t('add'),'add','primary')}</div>`:''}${primaryNavigation([{key:'today',text:t('homeTab'),icon:'today'},{key:liveTab,text:t('liveTab'),icon:'live'},{key:'wallet',text:t('walletTab'),icon:'wallet'},{key:'oshi',text:t('oshiTab'),icon:'oshi'},{key:'memories',text:t('memoryTab'),icon:'memories'}],page,t('mainNav'))}</footer>`}</div>`;
  refreshWallpaper();
  const nextStrip=root.querySelector('.calendar-artists');
  if(nextStrip)nextStrip.scrollLeft=artistScroll;
  if(view==='profile-form')profileColor(root.querySelector('[name=profileColor]'),memories.oshiColors,oshiName,t,esc);
  const editor=root.querySelector('#live-form');
  if(editor){
    applyFields(root.querySelector('main'),t);
    root.querySelector('.header-end').insertAdjacentHTML('beforeend',button(t('quickSave'),'quick-save','text quick-save'));
    shadeFields(editor,l?.rounds.slice(1));
  }
  if(view==='memo-detail')updateCover();
  loadImages(root);
  schedule((view&&view!=='detail')||memoryPage?[]:lives,now);
  memory.drawRecap();
  memory.drawAnniversary();
  syncBack();
  if((changed&&hadRoute)||transition){
    window.scrollTo(0,transition==='back'?scrollMemory.restore(route):0);
    if(transition!=='back'||!origin.restore(route)) focusHeading();
  }
  else if(focused&&!restoreFocus(root,focused)) focusHeading();
}
function focusHeading() {
  const title=root.querySelector('main h1');
  if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
  else root.querySelector('.navigation-back')?.focus({preventScroll:true});
}
function navigate(next,returning=false) { dirty=false; view=next; notice=''; render(false,returning?'back':'forward'); }
async function run(work) {
  if (busy) return;
  busy=true;
  try { await work(); } catch (error) {
    notice=storageMessage(error,t);
    const batch=root.querySelector('#batch-count');
    if(batch) batch.textContent=notice;
    else report(root,notice);
  } finally { busy=false; }
}
function addArtist() {
  const input=document.querySelector('#artist-input'), name=existingName(memories,input.value.trim());
  if (name&&!draftArtists.includes(name)) draftArtists.push(name);
  input.value='';
  document.querySelector('#chips').innerHTML=chips();
  input.focus();
}
function leaveMemo(target){
  if(target==='memory-live')oshiName=memoOriginArtist;
  navigate(target,true);
}
function currentEntry(){
  const m=memoItems(memories).find(item=>item.id===memoId);
  const deck=root.querySelector('main .photo-deck');
  return m&&deck?galleryEntries(memories,m)[Number(deck.dataset.index)]:null;
}
function updateCover(){
  const control=root.querySelector('[data-act=memo-cover]');
  if(!control)return;
  const active=!!currentEntry()?.photo?.cover;
  control.textContent=(active?'★ ':'☆ ')+t(active?'coverChosen':'cover');
  control.setAttribute('aria-pressed',String(active));
}
root.addEventListener('gallerychange',updateCover);
function refreshMemoList(){
  const list=root.querySelector('#memo-results');
  if(!list) return;
  list.innerHTML=memoResults(memoItems(memories).filter(m=>m.artist===oshiName),memoFilter(oshiName),lives,t,memories);
  loadImages(root);
}
root.addEventListener('input',event=>{
  const input=event.target;
  if(input.id==='memo-search'){memoFilter(oshiName).query=input.value;refreshMemoList();}
  if(input.id==='memo-group-search'){
    const q=input.value.normalize('NFKC').trim().toLowerCase();
    for(const option of root.querySelectorAll('#memo-sheet label'))
      option.hidden=!option.querySelector('input').value.normalize('NFKC').toLowerCase().includes(q);
  }
});
root.addEventListener('change',event=>{
  const input=event.target;
  if(input.name==='profileType'){
    input.form.querySelector('[data-group-field]').hidden=input.value!=='member';
    input.form.elements.profileGroup.setCustomValidity('');
    input.setCustomValidity('');
  }
  if(input.form?.id==='memo-form'){
    const links=input.form.querySelector('#photo-links');
    if(input.name==='liveId'||(input.name==='memoDate'&&!links.dataset.live)){
      const fields=input.form.elements;
      if(links.querySelector('[name=usePhotos]:checked')&&links.querySelector('[name=photoIds]:checked')&&!confirm(t('moveLive'))){
        input.value=input.name==='liveId'?links.dataset.live:links.dataset.date;return;
      }
      links.dataset.live=fields.liveId.value;links.dataset.date=fields.memoDate.value;
      links.innerHTML=photoPicker(memories,t,links.dataset.live,[],links.dataset.date);loadImages(root);
    }
    if(input.name==='usePhotos')links.querySelector('.memo-photo-grid').hidden=!input.checked;
  }
  if(input.id==='smart-mode'){
    const today=jstDate(),later=jstDate(Date.now()+90*86400000),earlier=jstDate(Date.now()-365*86400000);
    root.querySelector('#smart-from').value=input.value==='upcoming'?today:earlier;root.querySelector('#smart-to').value=input.value==='history'?today:later;
  }
  if(event.target.id==='memo-kind'){memoFilter(oshiName).kind=event.target.value;refreshMemoList();}
});
root.addEventListener('click',event=>{
  const b=event.target.closest('[data-act]');
  if (!b||busy) return;
  const {act,id,key,index,date,status,round,value}=b.dataset;
  if(['anniversary-today','detail','ticket','timetable','access-edit','oshi-open','oshi-history','memo-open','edit','edit-round','settings','add'].includes(act)) origin.remember(renderedRoute,b);
  if(['copy-live','artist-add','artist-remove','parse-announcement','add-appearance','platform-tag'].includes(act)) markDirty();
  switch(act) {
    case 'nav': page=key; if(['calendar','list'].includes(key))liveTab=key; current=''; if(key==='memories') memory.start(); navigate(''); break;
    case 'live-anniversary': memory.startAnniversary(activeLive()); navigate('memory-live'); break;
    case 'record-day': memory.start(activeLive()); navigate('memory-live'); break;
    case 'anniversary-today': memory.startAnniversaryList(); navigate('memory-live'); break;
    case 'live-switch': page=key;liveTab=key;navigate('');break;
    case 'wallet-filter': walletMode=key;render();break;
    case 'wallet-new': case 'wallet-paste': {
      guide.finish(); addLive(true);
      if(act==='wallet-paste'){
        if(root.querySelector('#announcement-panel').hidden)root.querySelector('[data-act=toggle-announcement]').click();
        root.querySelector('#announcement-text').focus();
      }
      break;
    }
    case 'wallet-add': navigate('wallet-add');break;
    case 'access-edit': accessReturn=view;current=id;navigate('access-edit');break;
    case 'platform-tag': {const el=root.querySelector('[name=platformTags]');el.value=[...new Set([...parseTags(el.value),value])].join(', ');el.focus();break;}
    case 'oshi-manage': navigate('oshi-manage');break;
    case 'artist-delete': {
      const names=[...b.closest('section').querySelectorAll('input:checked')].map(el=>el.value);
      if(!names.length||!confirm(t('deleteArtists')+'?\n'+names.join('、')+'\n'+t('deleteArtistsHint')))break;
      run(async()=>{
        const next=deleteArtists(lives,memories,names);
        await replaceAll(next.lives,next.memories);
        const hidden=hiddenArtists();
        for(const name of names)hidden.delete(name);
        try{localStorage.setItem(hiddenKey,JSON.stringify([...hidden]));}catch{notice=t('error');}
        if(names.includes(oshiName))oshiName='';
        navigate('',true);
      });
      break;
    }
    case 'artist-hide': case 'artist-restore': {
      const selected=[...b.closest('section').querySelectorAll('input:checked')].map(el=>el.value);
      const hide=act==='artist-hide';
      if(!selected.length||(hide&&!confirm(t('removeArtists')+'?\n'+selected.join('、')+'\n'+t('artistVisibility'))))break;
      const hidden=hiddenArtists();
      for(const n of selected)if(hide)hidden.add(n);else hidden.delete(n);
      try{localStorage.setItem(hiddenKey,JSON.stringify([...hidden]));navigate('',true);}
      catch{report(root,t('error'));}
      break;
    }
    case 'oshi-open': oshiName=value;navigate('oshi-detail');break;
    case 'oshi-history': navigate('oshi-history');break;
    case 'oshi-memory': memory.startForArtist(oshiName);navigate('memory-live');break;
    case 'oshi-anniversary': memory.startForArtist(oshiName,id);navigate('memory-live');break;
    case 'profile-new': oshiName='';navigate('profile-form');break;
    case 'profile-edit': navigate('profile-form');break;
    case 'memo-new': memoDateSeed='';memoId='';memoReturn='oshi-detail';memoFormBack='oshi-detail';memoSeed='';navigate('memo-form');break;
    case 'day-memo': case 'live-memo': case 'memory-memo': {
      memoOriginArtist=oshiName;memoDateSeed=act==='day-memo'?date:'';
      memoId='';memoReturn=view;memoArtistReturn=view;memoFormBack=view;memoSeed=act==='live-memo'?current:act==='day-memo'?value:'';
      const picked=act!=='live-memo'&&memory.selectedArtist();
      const acts=lives.find(l=>l.id===memoSeed)?.artists||[];
      const names=picked?[picked]:visibleArtists([...new Set([...acts,...profiles(memories).filter(p=>p.group&&acts.includes(p.group)).map(p=>p.name)])]);
      if(names.length===1){oshiName=names[0];navigate('memo-form');}else navigate('memo-artist');
      break;
    }
    case 'memo-artist': oshiName=value;memoFormBack='memo-artist';navigate('memo-form');break;
    case 'memo-open': memoOriginArtist=oshiName;memoDateSeed=memoSeed='';memoReturn=view;memoId=value;oshiName=memoItems(memories).find(m=>m.id===value)?.artist||oshiName;navigate('memo-detail');
      if(b.dataset.attachment!==undefined){
        const item=memoItems(memories).find(m=>m.id===value);
        const slot=galleryEntries(memories,item).findIndex(e=>e.index===Number(b.dataset.attachment));
        root.querySelector('main [data-pick="'+slot+'"]')?.click();
      }
      break;
    case 'memo-pin': run(async()=>{
      await saveOrganizer({...memories,memos:memoItems(memories).map(m=>m.id===value?{...m,pinned:!m.pinned}:m)});
      render();
    });break;
    case 'memo-find': {
      const state=memoFilter(oshiName),input=root.querySelector('#memo-search');
      state.expanded=!state.expanded;
      input.hidden=!state.expanded;b.setAttribute('aria-expanded',String(state.expanded));
      if(state.expanded) input.focus();
      else {state.query=input.value='';refreshMemoList();}
      break;
    }
    case 'memo-groups': {
      const sheet=root.querySelector('#memo-sheet');
      sheet.querySelector('input[type=search]').value='';
      for(const box of sheet.querySelectorAll('[type=checkbox]')){
        box.checked=memoFilter(oshiName).groups.includes(box.value);box.parentElement.hidden=false;
      }
      sheet.showModal();break;
    }
    case 'memo-cancel': root.querySelector('#memo-sheet').close();break;
    case 'memo-clear':
      for(const box of root.querySelectorAll('#memo-sheet [type=checkbox]')) box.checked=false;
      break;
    case 'memo-apply':
      memoFilter(oshiName).groups=[...root.querySelectorAll('#memo-sheet input:checked')].map(box=>box.value);
      root.querySelector('#memo-sheet').close();render();break;
    case 'memo-cover': run(async()=>{
      const entry=currentEntry();
      if(!entry||entry.photo?.cover)return;
      const {next,cover}=addToCalendar(memories,[entry],true);
      await saveOrganizer(next);
      memory.useCover(cover);
      const memo=memoItems(memories).find(m=>m.id===value);
      const index=galleryEntries(memories,memo).findIndex(e=>e.photo?.id===cover);
      const y=window.scrollY;
      render(false);
      root.querySelector('main [data-pick="'+index+'"]')?.click();
      window.scrollTo(0,y);
    });break;
    case 'memo-edit': memoId=value;navigate('memo-form');break;
    case 'memo-toggle': run(async()=>{await saveOrganizer({...memories,memos:memoItems(memories).map(m=>m.id===value?{...m,done:!m.done}:m)});render();});break;
    case 'memo-delete': {
      const m=memoItems(memories).find(m=>m.id===value);
      if(m)askDelete(root,memories,m,t,both=>run(async()=>{
        await saveOrganizer(deleteMemo(memories,m,both));memoId='';leaveMemo(memoReturn);
      }));
      break;
    }
    case 'wallpaper': editWallpaper(t);break;
    case 'calendar-oshi':
    case 'oshi':
      editColors({wallpaper:()=>editWallpaper(t),resolveName:n=>existingName(memories,n),names:visibleArtists(savedArtistNames()),colors:memories.oshiColors,t,esc,
        preview:(...args)=>theme.setBase(args.length?args[0]:memories.oshiColors?.['']),
        save:async oshiColors=>{
          const next={...memories,oshiColors};
          await saveMemories(next);
          render();
        }});
      break;
    case 'reset-marker': b.form.elements.ticket.value=defaultTicket;break;
    case 'settings': navigate('settings'); break;
    case 'guide-open': case 'guide-close': case 'guide-next': case 'guide-prev': guide.action(act,root);break;
    case 'add': guide.finish();addLive(); break;
    case 'toggle-copy': {
      const body=root.querySelector('#copy-body');body.hidden=!body.hidden;
      b.setAttribute('aria-expanded',String(!body.hidden));break;
    }
    case 'quick-save': (root.querySelector('#announcement-form')||root.querySelector('#live-form')).requestSubmit();break;
    case 'toggle-more': b.setAttribute('aria-expanded',String(b.parentElement.classList.toggle('expanded')));break;
    case 'show-field': {
      reveal(root,b.dataset.showField);
      const field=[...root.querySelectorAll('[data-concealed]')].find(el=>el.dataset.concealed===b.dataset.showField);
      const details=field?.closest('details');if(details)details.open=true;
      field?.querySelector('input,textarea,select')?.focus();break;
    }
    case 'reset-fields': savePrefs(b,true);break;
    case 'resume-draft': resumeDraft(id);break;
    case 'delete-draft': if(confirm(t('discardChanges'))){
      removeDraft(id);const card=b.closest('.draft-banner');card.outerHTML=draftList(t,draftId);
    }break;
    case 'edit': navigate('form'); break;
    case 'edit-round': currentRound=round; navigate('round'); break;
    case 'add-round': currentRound=''; navigate('round'); break;
    case 'resume-round': run(async()=>{await changeRound(activeLive(),round,{paused:false}); render();}); break;
    case 'stop-other': run(async()=>{
      const l=activeLive();
      await update(l.id,{rounds:l.rounds.map(r=>pending(r.status)?{...r,paused:true}:r)}); render();
    }); break;
    case 'pickup': run(async()=>{
      const l=lives.find(l=>l.id===id);
      await update(id,{pickedUp:!l.pickedUp}); render();
    }); break;
    case 'attendance': run(async()=>{
      const l=activeLive(); await update(l.id,{notGoing:!l.notGoing}); render();
    }); break;
    case 'delete': if(confirm(t('confirmDelete'))) run(async()=>{
      await commit(lives.filter(l=>l.id!==current)); current=''; navigate('');
    }); break;
    case 'remove-image': if(confirm(t('confirmImage'))) run(async()=>{
      const l=activeLive();
      const removeAt=index===undefined?imageIndex:Number(index);
      await update(l.id,{images:l.images.filter((_,i)=>i!==removeAt)}); navigate(view==='timetable'?'timetable':'detail');
    }); break;
    case 'back':
      if(!leaveEditor()) break;
      if(view==='form'&&!current&&fromWallet) navigate('wallet-add',true);
      else if (view==='access-edit') navigate(accessReturn,true);
      else if(view==='profile-form') navigate(oshiName?'oshi-detail':'',true);
      else if(view==='memo-form') leaveMemo(memoId?'memo-detail':memoFormBack);
      else if(view==='memo-detail') leaveMemo(memoReturn);
      else if(view==='memo-artist') leaveMemo(memoArtistReturn);
      else if (view==='ticket') navigate(backView,true);
      else if (view==='timetable') navigate(timetableBack,true);
      else if(view==='detail'&&page==='oshi'){current='';navigate('oshi-history',true);}
      else if(view==='oshi-history'||(view==='memory-live'&&page==='oshi'&&!current))navigate('oshi-detail',true);
      else if (view==='memory-live'||view==='image'||view==='round'||(view==='form'&&current)) navigate('detail',true);
      else navigate('',true);
      break;
    case 'detail': current=id; navigate('detail'); break;
    case 'ticket': backView=view; current=id; imageIndex=0; navigate('ticket'); break;
    case 'timetable': timetableBack=view; current=id; imageIndex=-1; navigate('timetable'); break;
    case 'timetable-index': imageIndex=Number(index); render(); break;
    case 'image': imageIndex=Number(index); navigate('image'); break;
    case 'ticket-index': imageIndex=Number(index); render(); break;
    case 'add-appearance': {
      const list=root.querySelector('#appearances');
      list.insertAdjacentHTML('beforeend',appearanceFields([{artist:'',stage:'',appearanceTime:'',meetTime:''}],list.children.length));
      list.lastElementChild.querySelector('input').focus();
      break;
    }
    case 'copy-live': copyIntoForm(); break;
    case 'toggle-announcement': {
      const panel=root.querySelector('#announcement-panel');
      panel.hidden=!panel.hidden;
      b.setAttribute('aria-expanded',String(!panel.hidden));
      break;
    }
    case 'undo-import': {
      const restored=undoImport(root.querySelector('main'));
      if(restored)[draftArtists,parsedDraftArtists]=restored;
      break;
    }
    case 'smart-copy': copyImportPrompt(root,t,lang);break;
    case 'smart-select-new': {
      const seen=[...lives];
      for(const row of root.querySelectorAll('.announcement-result[data-smart]')){
        const read=k=>row.querySelector('[name='+k+']').value;
        const candidate=Object.fromEntries(['name','date','time','venue'].map(k=>[k,read(k)]));
        const kind=classifyImport(candidate,seen).kind;
        const box=row.querySelector('[name=include]');box.checked=kind==='new'&&!!candidate.date;if(box.checked)seen.push(candidate);box.dataset.manual='1';
      }
      markDirty();updateSelection();break;
    }
    case 'parse-announcement': previewAnnouncements(); break;
    case 'artist-add': addArtist(); break;
    case 'artist-remove': {
      const name=draftArtists[Number(index)];
      const form=root.querySelector('#live-form');
      if(readAppearances(form).some(a=>a.artist===name&& (a.stage||a.appearanceTime||a.meetTime))) {
        alert(t('tagScheduleHint'));break;
      }
      draftArtists.splice(Number(index),1);
      parsedDraftArtists=parsedDraftArtists.filter(a=>a!==name);
      for(const el of form.querySelectorAll('#appearances .appearance-fields input[name^="artist-"]'))
        if(el.value.trim()===name) el.value='';
      document.querySelector('#chips').innerHTML=chips(); document.querySelector('#artist-input').focus(); break;
    }
    case 'prev': case 'following': {
      const d=new Date(month+'-01T00:00Z'); d.setUTCMonth(d.getUTCMonth()+(act==='prev'?-1:1));
      selected=d.toISOString().slice(0,10); month=selected.slice(0,7); render(); break;
    }
    case 'calendar-artist': {
      const names=filter.calendar;
      filter.calendar=!key?[]:names.includes(key)?names.filter(n=>n!==key):[...names,key];
      if(filter.calendar.length<2) filter.sameDay=false;
      render();
      break;
    }
    case 'day': selected=date; render(); break;
    case 'mode': mode=key; render(); break;
    case 'active': case 'history': history=act==='history'; render(); break;
    case 'expand': expanded=!expanded; render(); root.querySelector('[data-act="expand"]')?.focus({preventScroll:true}); break;
    case 'status': run(async()=>{await changeRound(lives.find(l=>l.id===id),round,{status}); render();}); break;
    case 'export': run(async()=>{
      const url=URL.createObjectURL(new Blob([await backup()],{type:'application/json'}));
      const a=document.createElement('a'); a.href=url; a.download='oshi-ticket-'+jstDate()+'.json'; document.body.appendChild(a);
      try {a.click();} finally {a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
    }); break;
  }
});
let ticketTouch=null;
root.addEventListener('touchstart',e=>{ticketTouch=view==='ticket'&&e.target.closest?.('.ticket-preview')?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
root.addEventListener('touchend',e=>{
  if(!ticketTouch||view!=='ticket')return;
  const dx=e.changedTouches[0].clientX-ticketTouch.x,dy=e.changedTouches[0].clientY-ticketTouch.y;ticketTouch=null;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){
    const limit=activeLive().images.filter(i=>i.kind==='ticket').length-1;
    imageIndex=Math.max(0,Math.min(limit,imageIndex+(dx<0?1:-1)));render();
  }
},{passive:true});
root.addEventListener('keydown',e=>{if(e.target.id==='artist-input'&&e.key==='Enter'){e.preventDefault();addArtist();}});
root.addEventListener('input',e=>{
  if(e.target.id?.startsWith('smart-'))return;
  markDirty();
  if(e.target.name==='profileName')e.target.form.elements.profileGroup.setCustomValidity('');
  if(['access-form','profile-form','memo-form'].includes(e.target.form?.id))e.target.setCustomValidity?.('');
  if(e.target.form?.id==='live-form' && e.target.name) {
    e.target.dataset.manual='1';
    shadeFields(e.target.form,activeLive()?.rounds.slice(1));
  }
  if(e.target.id==='announcement-text') {
    dirtySource(root.querySelector('main'),t);
  }
  if(e.target.form?.id==='announcement-form' && e.target.id!=='only-missing') {
    const row=e.target.closest?.('.announcement-result');
    shadeFields(row);
    if(e.target.name)e.target.dataset.manual='1';
    for(const el of row.elements) el.setCustomValidity?.('');
    if(e.target.name==='include') updateSelection();
    if(['date','time','venue','name'].includes(e.target.name)){
      const value=k=>row.querySelector('[name="'+k+'"]').value;
      const name=value('name')||t('name');
      row.querySelector('.preview-name').textContent=name;
      row.querySelector('[name=include]').setAttribute('aria-label',t('includeShow')+' '+name);
      row.querySelector('.preview-meta').textContent=[value('date'),value('time'),value('venue')].filter(Boolean).join(' · ');
    }
  }
  if(e.target.id==='wallet-search'){ticketSearch=e.target.value;root.querySelector('#wallet-results').innerHTML=organizer().walletResults(Date.now());}
  if(e.target.id==='search'){search=e.target.value;document.querySelector('#results').innerHTML=results(Date.now());loadImages(root);}
  if(e.target.form && ['live-form','round-form'].includes(e.target.form.id)) {
    for(const el of e.target.form.elements) el.setCustomValidity?.('');
  }
});
function validPair(form,data,start,end,message='orderError') {
  if(!start||!data[end]||instant(start)<=instant(data[end])) return true;
  const el=form.elements[end];
  reveal(root,el.name);const details=el.closest('details');
  if(details) details.open=true;
  el.setCustomValidity(t(message)); el.reportValidity(); return false;
}
root.addEventListener('invalid',e=>{if(e.target.form?.id==='live-form') {reveal(root,e.target.name);const d=e.target.closest?.('details');if(d)d.open=true;}},true);
root.addEventListener('submit',e=>{
  const form=e.target, addingLive=form.id==='live-form';
  if(form.id==='new-memo-artist'){
    e.preventDefault();
    const name=existingName(memories,form.elements.namedItem('name').value.trim());
    if(name){oshiName=name;memoFormBack='memo-artist';navigate('memo-form');}
    return;
  }
  if(form.id==='calendar-prefs'){
    e.preventDefault();
    const calendarColors={ticket:form.elements.ticket.value};
    run(async()=>{await saveMemories({...memories,calendarColors});notice=t('colorsSaved');render();const prefs=root.querySelector('.calendar-prefs');prefs.open=true;prefs.querySelector('summary').focus();});
    return;
  }
  if(['access-form','profile-form','memo-form'].includes(form.id)) {
    e.preventDefault(); if(busy)return;
    const f=new FormData(form),get=k=>String(f.get(k)||'').trim();
    const images=async k=>Promise.all([...form.elements[k].files].map(async file=>{const src=await dataURL(file);if(!imageData.test(src))throw Error('image');return {name:file.name,src};}));
    const checkLink=keys=>{const invalid=keys.find(k=>get(k)&&!webUrl(get(k)));if(invalid){form.elements[invalid].setCustomValidity(t('appLinkHelp'));form.elements[invalid].reportValidity();return false;}return true;};
    if(form.id==='access-form') {
      if(!checkLink(['ticketLink']))return;
      run(async()=>{const a={...ticketAccess(activeLive()),platforms:parseTags(get('platformTags')),url:get('ticketLink'),number:get('entryNumber')};validateTicketAccess(a);
        const l=activeLive(),add=(await images('ticketImages')).map(i=>({...i,kind:'ticket'}));await update(l.id,{ticketAccess:a,images:[...l.images,...add]});navigate(accessReturn==='wallet-add'?'':accessReturn,true);});
    } else if(form.id==='profile-form') {
      const name=get('profileName'),old=oshiName;
      const invalid=(key,message)=>{const el=form.elements[key];el.setCustomValidity(t(message));el.reportValidity();};
      const target=mergeTarget(memories,old,name);
      if(!name||(!old&&(target||existingName(memories,name)!==name)))return invalid('profileName','profileExists');
      const type=get('profileType');
      if(type==='member'&&profiles(memories).some(p=>p.group&&(p.group===old||p.group===target)))return invalid('profileType','typeConflict');
      const group=type==='member'?existingName(memories,get('profileGroup')):'';
      if(group&&[old,name,target].filter(Boolean).some(n=>n.toLowerCase()===group.toLowerCase()))return invalid('profileGroup','invalidGroup');
      run(async()=>{
        const find=n=>profiles(memories).find(p=>p.name===n);
        const original=find(old),uploaded=await images('profilePhoto');
        let draft={...original,name,type,group,since:get('oshiSince'),bio:get('profileBio'),color:get('profileColor'),
          avatar:uploaded[0]?.src||(f.has('removeAvatar')?'':original?.avatar||'')};
        if(target){
          const otherType=artistType(memories,target);
          if(type&&otherType&&type!==otherType)return invalid('profileType','typeConflict');
          draft.type=type||otherType;
          draft=await confirmMerge(old,target,draft,{...find(target),color:memories.oshiColors?.[target]},t,loadImages);
          if(!draft)return;
        }
        const {color,...profile}=draft;
        const next=editArtist(lives,memories,old,profile,color,target);
        if(!next)return invalid(type==='member'?'profileGroup':'profileName','invalidGroup');
        await replaceAll(next.lives,next.memories);
        if(old&&old!==name){
          const hidden=hiddenArtists();
          if(hidden.has(old)||hidden.has(target)){
            hidden.delete(old);hidden.delete(target);
            try{localStorage.setItem(hiddenKey,JSON.stringify([...hidden]));}catch{report(root,t('error'));}
          }
          const renamed=n=>n&&(n===old||n===target)?name:n;
          filter.list=renamed(filter.list);
          filter.calendar=[...new Set(filter.calendar.map(renamed))];
          if(filter.calendar.length<2)filter.sameDay=false;
        }
        oshiName=name;navigate('oshi-detail');
      });
    } else {
      if(!checkLink(['memoLink']))return;
      run(async()=>{const old=memoItems(memories).find(m=>m.id===memoId),remove=f.getAll('removeImage').map(Number),uploaded=await images('memoImages');
        const m={recapFlags:(old?.images||[]).map((_,i)=>old.recapFlags?.[i]===true).filter((_,i)=>!remove.includes(i)),photoSlots:old?.photoSlots,id:old?.id||crypto.randomUUID(),artist:oshiName,title:get('memoTitle'),date:get('memoDate'),category:get('category'),customCategory:get('customCategory'),body:get('memoBody'),tags:parseTags(get('memoTags')),url:get('memoLink'),liveId:get('liveId'),photoIds:selectPhotos(memories,get('liveId'),f.has('usePhotos')?f.getAll('photoIds'):[],get('memoDate')),images:[...(old?.images||[]).filter((_,i)=>!remove.includes(i)),...uploaded.map(i=>i.src)],pinned:f.has('pinned'),done:old?.done||false};
        await saveOrganizer({...memories,memos:[...memoItems(memories).filter(item=>item.id!==m.id),m]});memoId=m.id;navigate('memo-detail',!!old);});
    }
    return;
  }
  if((addingLive||form.id==='announcement-form')&&stale(root.querySelector('main'))){
    e.preventDefault();dirtySource(root.querySelector('main'),t);root.querySelector('[data-act=parse-announcement]').focus();return;
  }
  if(form.id==='announcement-form') { e.preventDefault(); if(!busy) saveAnnouncements(form); return; }
  if(!addingLive&&form.id!=='round-form') return;
  e.preventDefault();
  const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()])), existing=activeLive();
  if(!validPair(form,data,data.lotteryStart,'deadline')||!validPair(form,data,data.sale,'saleEnd')) return;
  const oldRound=addingLive?existing?.rounds[0]:existing.rounds.find(r=>r.id===currentRound);
  const r={...(oldRound||roundTemplate()),name:data.roundName,method:data.method,status:data.status,
    ...Object.fromEntries(roundFields.map(k=>[k,data[k]]))};
  if(!addingLive) {
    run(async()=>{
      if(oldRound) await changeRound(existing,r.id,r);
      else await update(existing.id,{rounds:[...existing.rounds,r]});
      navigate('detail');
    });
    return;
  }
  if(!validatePastedRounds(form)) return;
  if(!data.name) { const input=form.elements.name; input.setCustomValidity(t('name')); input.reportValidity(); return; }
  if(data.doors&&data.time&&data.doors>data.time) {
    const el=form.elements.doors; reveal(root,'doors');
    el.setCustomValidity(t('doorsBeforeShow')); el.reportValidity(); return;
  }
  if((data.date&&!validPair(form,data,data.date+'T'+(data.time||'00:00'),'end','endError'))||
    !validPair(form,data,data.pickupStart,'pickupEnd')) return;
  if(document.querySelector('#artist-input').value.trim()) addArtist();
  run(async()=>{
    const appearances=readAppearances(form);
    const originalNames=new Set((existing?.appearances||[]).map(a=>a.artist));
    const currentNames=new Set(appearances.map(a=>a.artist));
    const artists=[...new Set([...draftArtists.filter(a=>!originalNames.has(a)||currentNames.has(a)),...currentNames])];
    const l={pickedUp:false,notGoing:false,images:[],...existing,
      ...Object.fromEntries(fields.map(k=>[k,data[k]??''])),
      id:existing?.id||crypto.randomUUID(),artists,appearances,rounds:[r,...(existing?.rounds.slice(1)||[]),
        ...readPastedRounds(form).map(x=>({...roundTemplate(),...x,saleUrl:r.saleUrl}))]};
    if(existing) await update(existing.id,l); else {await commit([...lives,l]);finishDraft();}
    current=l.id; if(existing)navigate('detail'); else afterCreate();
  });
});
root.addEventListener('change',e=>{
  markDirty();
  const el=e.target;
  if(el.dataset?.pref){try{savePrefs(el);}catch{report(root,t('draftError'));}return;}
  if(el.id==='only-missing')filterRows(el.form);
  if(el.id==='copy-source'){root.querySelector('[data-act="copy-live"]').disabled=!el.value;root.querySelector('#copy-result').textContent='';}
  if(el.id==='same-day'){filter.sameDay=el.checked;render();}
  if(el.id==='artist-filter'){filter[page]=el.value;render();root.querySelector('#artist-filter')?.focus({preventScroll:true});}
  if(el.id==='theme-mode'){theme.set(el.value);}
  if(el.id==='language'){lang=resolveLocale(el.value,[]);localStorage.setItem('oshi-lang',lang);render();root.querySelector('#language')?.focus({preventScroll:true});}
  if(el.id==='detail-status') run(async()=>{await changeRound(activeLive(),activeLive().rounds[0].id,{status:el.value});render();});
  if(['images','timetable-images'].includes(el.id)&&el.files.length) run(async()=>{
    const l=activeLive(), kind=el.id==='timetable-images'?'timetable':document.querySelector('#image-kind').value;
    const images=await Promise.all([...el.files].map(async file=>{
      const src=await dataURL(file); if(!imageData.test(src)) throw Error('image');
      return {name:file.name,kind,src};
    }));
    await update(l.id,{images:[...l.images,...images]});
    if(view==='timetable') imageIndex=l.images.length;
    render();
  });
  if(el.id==='smart-file'&&el.files.length)run(async()=>{
    try{
      const raw=await readImportFile(el.files[0]);
      const source=root.querySelector('#announcement-text');if(!source)return;
      source.value=raw;source.dispatchEvent(new Event('input',{bubbles:true}));
      await previewAnnouncements();
    }catch(error){root.querySelector('#announcement-status').textContent=t(error.message==='smartTooLarge'?'smartTooLarge':'smartInvalid');}
    finally{el.value='';}
  });
  if(el.id==='import'&&el.files.length) run(async()=>{
    try {
      const next=await importBackup(await el.files[0].text());
      if((lives.length||memories.photos.length||memories.anniversaries.length||Object.keys(memories.oshiColors||{}).length||memoItems(memories).length||profiles(memories).length)&&!confirm(t('replace'))) return;
      const nextMemories=next.includesMemories?{oshiColors:memories.oshiColors,...next.memories}:memories;
      await replaceAll(next.lives,nextMemories); draftId=''; guide.finish(); filter={calendar:[],list:'',sameDay:false}; notice=t('imported'); render();
    } finally { el.value=''; }
  });
});
window.addEventListener('oshi-blocked', () => { root.textContent = t('upgradeBlocked'); });
try {
  await loadState();
  await loadWallpaper();
  guide.start(!lives.length&&!memories.photos.length&&!memories.anniversaries.length&&!profiles(memories).length&&!memoItems(memories).length&&!Object.keys(memories.oshiColors||{}).length);
} catch (error) {
  // Never let the user write an empty fallback over an unreadable database.
  root.textContent = storageMessage(error,t) + ' ' + t('loadFailed');
  throw error;
}
render();

// Cache only the app shell on supported secure origins; personal data remains in IndexedDB.
if(navigator.serviceWorker) navigator.serviceWorker.register('./sw.js').catch(()=>{});
async function importShared(){
  if(!window.location?.hash)return;
  if(location.hash==='#share-error'){report(root,t('smartShareError'));window.history.replaceState(null,'',location.pathname+location.search);return;}
  if(!location.hash.startsWith('#share='))return;
  try{
    const shared=await receiveShare();
    if(!shared)return;
    if(isEditor()&&dirty)return;
    addLive();
    const source=root.querySelector('#announcement-text'),url=root.querySelector('#live-form [name=announcement]');
    source.value=shared.text||'';
    if(shared.url&&validPublicLink(shared.url)){url.value=shared.url;url.dataset.manual='1';}
    root.querySelector('#announcement-status').textContent=t(source.value?'smartShareText':'smartShareUrl');
    markDirty();
    if(persist())await shared.consume();
  }catch{report(root,t('smartShareError'));}
}
await importShared();
window.addEventListener('hashchange',importShared);
