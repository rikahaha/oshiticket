import {ticketAccess,hasTicketAccess,walletEligible,parseTags,webUrl,profiles,memoItems,sortMemos,organizerArtists,validateTicketAccess,validateOrganizer} from './organizer.js?v=organizer1';
import {ticketEditor,walletCard,accessActions,profileCard,profileEditor,memoCard,memoTimeline,memoEditor,memoDetail} from './organizer-ui.js?v=organizer1';
import {colorsFor,marks,editColors} from './colors.js?v=organizer1';
import {memoryUI} from './memory-ui.js?v=organizer1';
import {memoryLabel} from './memory-labels.js?v=ui3';
import {emptyMemories,dueAnniversaries} from './memories.js?v=organizer1';
import {statuses,methods,nodes,pickupNodes,roundFields,roundTemplate,ticketDates,purchased,pending,jstDate,archived,matches,byShow,artistSlots,reminders,instant} from './domain.js?v=ink1';
import {read,write,encode,decodeBackup,dataURL,imageData,readMemories,writeMemories,restore} from './storage.js?v=organizer1';
import {locales,translator,resolveLocale} from './i18n.js?v=organizer1';
import {parseAnnouncements,validDate} from './announcement.js?v=artisttags1';
import {dashboardReminders,statusTone} from './dashboard.js?v=ui2';
import {monthGrid} from './recap.js?v=organizer1';
import {esc,button as control,inputField,selectField,emptyState,meta,weekRow,captureFocus,restoreFocus,navigationHeader,createScrollMemory,primaryNavigation} from './ui.js?v=organizer1';
import {createThemeController,themeModes} from './theme.js?v=organizer1';
const root = document.querySelector('#app');
const theme=createThemeController({storage:localStorage,media:window.matchMedia?.('(prefers-color-scheme: dark)'),root:document.documentElement,meta:document.querySelector('meta[name=theme-color]')});
let lives = [], lang = resolveLocale(localStorage.getItem('oshi-lang'),navigator.languages), page = 'today', view = '', current = '';
let selected = jstDate(), month = selected.slice(0,7), mode = 'allDays', history = false;
let currentRound = '';
let filter = {calendar:'',list:''}, search = '', expanded = false, imageIndex = 0, backView = '', timetableBack = '', draftArtists = [], notice = '', busy = false;
let memories=emptyMemories();
let walletMode='upcoming',liveTab='calendar',oshiName='',memoId='',memoReturn='',memoSeed='',memoArtistReturn='',memoFormBack='',accessReturn='',ticketSearch='';
let parsedDraftArtists=[];
const t = key => memoryLabel(key,lang) ?? translator(lang)(key);
const button = (label, action, cls = '', attrs = '') => control(label,cls,`data-act="${esc(action)}" ${attrs}`);
const link = (url,label,cls = 'soft') => {
  try {
    const u = new URL(url);
    if (['http:','https:'].includes(u.protocol)) return `<a class="button ${cls}" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  } catch {}
  return '';
};
const dateLabel = (date, options) => new Intl.DateTimeFormat(lang,{...options,timeZone:'UTC'}).format(new Date(date+'T00:00Z'));
const dateShort = date => dateLabel(date,{month:'numeric',day:'numeric'});
const dots = (artists,focus='')=>marks(colorsFor(memories.oshiColors,artists,focus));
const artistNames = () => [...new Set(lives.flatMap(l => l.artists))].sort((a,b) => a.localeCompare(b,lang));
const savedArtistNames = () => organizerArtists(lives,memories);
const artistFilter = () => `<select class="artist-filter" id="artist-filter" aria-label="${t('artists')}"><option value="">${t('all')}</option>${artistNames().map(a=>`<option ${a===filter[page]?'selected':''}>${esc(a)}</option>`).join('')}</select>`;
const activeLive = () => lives.find(l => l.id === current);
const roundName = r => r.name || t('defaultRound');
const primaryStatus = l => ['paid','bought','won','applied'].find(k=>l.rounds.some(r=>r.status===k))
  || (l.rounds.length===1?l.rounds[0].status:'waiting');
const idAttr = l => `data-id="${esc(l.id)}"`;
const empty = key => emptyState(t(key));
const canShow = l => hasTicketAccess(l);
const showButton = l => canShow(l) ? button(t('showTicket'),'ticket','mint',idAttr(l)) : '';
const cardTime = (l,where) => {
  const slots=artistSlots(l,filter[where]||'');
  return slots.length?slots.map(a=>a.artist+' '+a.appearanceTime).join(' / '):l.time?t('time')+' '+l.time:l.doors?t('doors')+' '+l.doors:'';
};
// Shared record surface for a show and its calendar ticket milestones.
function recordCard(l, {metadata=[], status='', actions=''} = {}) {
  const cover=l.images.find(i=>i.kind==='photo');
  return `<article class="card live-card"><button class="record" data-act="detail" ${idAttr(l)}>${cover?`<img class="record-thumb" src="${esc(cover.src)}" alt="" loading="lazy">`: `<span class="record-date" aria-hidden="true"><small>${esc(dateLabel(l.date,{month:"short"}))}</small><b>${Number(l.date.slice(8))}</b></span>`}<span class="record-content"><strong>${dots(l.artists,filter[page])}${esc(l.name)}</strong>${meta(...metadata)}</span></button>${status?statusBadge(status):''}${actions?`<div class="card-actions">${actions}</div>`:''}</article>`;
}
const card = (l, where) => recordCard(l, {
  metadata:[where==='list'?dateShort(l.date):'',cardTime(l,where),l.venue,where==='list'?l.artists.join(' / '):''],
  status:where==='list'?(l.notGoing?'notGoing':primaryStatus(l)):'',
  actions:where==='today'?showButton(l)+(l.images.some(i=>i.kind==='timetable')?button(t('timetable'),'timetable','soft',idAttr(l)):''):''
});
const heading = (name, sub='') => `<h1>${esc(name)}</h1>${sub?meta(sub):''}`;
const listCards = (items,where) => items.length ? items.map(l=>card(l,where)).join('') : empty('none');
const actionMap = {lotteryStart:[['markApplied','applied']],sale:[['markBought','bought']],saleEnd:[['markBought','bought']],deadline:[['markApplied','applied']],payment:[['markPaid','paid']],result:[['markWon','won'],['markLost','lost']]};
function task(r,top=false) {
  const {live,round,key,label}=r;
  const url = !round ? live.pickupUrl || live.official
    : key==='payment' ? round.paymentUrl || round.saleUrl : round.saleUrl || live.announcement;
  const linkLabel = !round?'goPickup':key==='payment'?'goPay':'open';
  const attrs = idAttr(live)+(round?' data-round="'+esc(round.id)+'"':'');
  const actions = round ? (actionMap[key]||[]).filter(()=>!(key==='lotteryStart' && label==='openingSoon') &&
    !(key==='deadline' && round.lotteryStart && label==='deadline' && instant(round.lotteryStart)>Date.now()))
    .map(([name,status])=>button(t(name),'status','soft',attrs+' data-status="'+status+'"')).join('')
    : button(t('markPicked'),'pickup','soft',attrs);
  return `<article class="task card ${top?'priority-task':''} ${r.group===0?'overdue-task':''}">${top?`<div class="eyebrow">${t('urgent')}</div>`:''}
    <h3>${r.group===0?t('overdue')+' · ':''}${t(label)}</h3>
    ${meta(dateShort(r.at.slice(0,10)),r.at.slice(11),'JST')}
    ${dots(live.artists)}${button(live.name,'detail','task-name',idAttr(live))}
    ${round?meta(roundName(round),round.platform):''}
    <div class="actions">${link(url,t(linkLabel),'primary')}${actions}</div></article>`;
}
const memory = memoryUI({
  root,t,esc,dateLabel,language:()=>lang,get:()=>memories,getLives:()=>lives,drawScreen:render,run,onExit:()=>navigate(page==='oshi'?'oshi-detail':'detail',true),
  save:async next=>{await writeMemories(next);memories=next;}
});
function anniversaryReminders(date) {
  const due=dueAnniversaries(memories.anniversaries,date);
  if(!due.length) return '';
  return `<section><h2>${t('anniversaries')}</h2><div class="actions">${due.map(a=>button(a.name,'anniversary-today','soft',`data-id="${esc(a.id)}"`)).join('')}</div></section>`;
}
function today(now) {
  const date=jstDate(now), tasks=dashboardReminders(reminders(lives,now),expanded);
  const shows=lives.filter(l=>l.date===date&&!archived(l,now)).sort(byShow);
  return heading(t('today'),dateLabel(date,{month:'long',day:'numeric',weekday:'long'})+' · JST')+
    `<section aria-labelledby="due-heading"><h2 id="due-heading">${t('dueToday')}</h2>
    ${tasks.priority?task(tasks.priority,true)+tasks.due.map(r=>task(r)).join(''):empty('noTask')}</section>
    <section><h2>${t('todayShows')}</h2>${listCards(shows,'today')}</section>${nextLive(now)}
    <section aria-labelledby="upcoming-heading"><h2 id="upcoming-heading">${t('next')}</h2>
    <div id="upcoming-reminders">${tasks.upcoming.map(r=>task(r)).join('')||empty('noUpcoming')}</div>
    ${tasks.hiddenUpcoming?button((expanded?t('fewer'):t('more'))+' · '+tasks.hiddenUpcoming,'expand','text',`aria-expanded="${expanded}" aria-controls="upcoming-reminders"`):''}</section>`+
    anniversaryReminders(date);
}
function nextLive(now) {
  const next=lives.filter(l=>!archived(l,now)&&l.date>jstDate(now)).sort(byShow)[0];
  if(!next)return '';
  const days=Math.round((Date.parse(next.date)-Date.parse(jstDate(now)))/86400000);
  const cover=next.images.find(i=>i.kind==='photo');
  return `<section class="next-live"><h2>${t('nextLive')}</h2><div class="next-live-body">${cover?`<img src="${esc(cover.src)}" alt="" loading="lazy">`:''}<div><span class="countdown-label">${esc(t('daysLeft').replace('{n}',days))}</span>${button(next.name,'detail','next-title',idAttr(next))}${meta(dateShort(next.date),next.time,next.venue)}</div></div></section>`;
}
const liveSwitch=()=>`<div class="seg live-switch">${['calendar','list'].map(k=>button(t(k),'live-switch',page===k?'chosen':'',`data-key="${k}" aria-pressed="${page===k}"`)).join('')}</div>`;
function wallet(now) {
  const eligible=lives.filter(walletEligible);
  const q=ticketSearch.trim().toLowerCase();
  const rows=eligible.filter(l=>walletMode==='all'||(walletMode==='past')===archived(l,now)).filter(l=>!q||[l.name,l.venue,...l.artists,...ticketAccess(l).platforms].some(x=>String(x).toLowerCase().includes(q))).sort((a,b)=>walletMode==='past'?byShow(b,a):Number(archived(a,now))-Number(archived(b,now))||byShow(a,b));
  const card=l=>walletCard(l,t,{dateLabel,status:statusBadge(l.notGoing?'notGoing':primaryStatus(l)),showButton:showButton(l),editButton:button(t('editAccess'),'access-edit','soft',idAttr(l)),detailButton:button(l.name,'detail','wallet-title-button',idAttr(l))});
  return heading(t('walletTab'))+`<div class="actions">${button(t('addTicket'),'wallet-add','primary')}</div><div class="seg wallet-switch">${['upcoming','all','past'].map(k=>button(t('wallet'+k[0].toUpperCase()+k.slice(1)),'wallet-filter',walletMode===k?'chosen':'',`data-key="${k}" aria-pressed="${walletMode===k}"`)).join('')}</div>
  <input id="wallet-search" type="search" value="${esc(ticketSearch)}" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}"><section id="wallet-results">${rows.length?rows.map((l,i)=>(l.date===jstDate(now)&&(i===0||rows[i-1].date!==l.date)?'<h2>'+t('ticketToday')+'</h2>':'')+card(l)).join(''):empty('noWallet')}</section>`;
}
function walletAdd() {
  return heading(t('chooseTicketLive'))+(lives.length?lives.slice().sort(byShow).map(l=>`<article class="card"><div><strong>${esc(l.name)}</strong>${meta(dateShort(l.date),l.venue)}</div>${button(t('addTicket'),'access-edit','soft',idAttr(l))}</article>`).join(''):empty('noTicketLive'));
}
function oshiList() {
 return heading(t('oshiTab'))+`<div class="actions">${button(t('newProfile'),'profile-new','primary')}${button(t('oshi'),'oshi','soft')}</div><section>${savedArtistNames().sort((a,b)=>a.localeCompare(b,lang)).map(name=>profileCard(name,memories,lives,t)).join('')||empty('noOshi')}</section>`;
}
function oshiDetail() {
 const p=profiles(memories).find(p=>p.name===oshiName),items=memoItems(memories).filter(m=>m.artist===oshiName);
 const photos=memories.photos.filter(p=>p.artists.includes(oshiName)),avatar=p?.avatar||photos[0]?.src;
 const anniversaries=memories.anniversaries.filter(a=>lives.some(l=>l.id===a.liveId&&l.artists.includes(oshiName))||photos.some(p=>p.id===a.photoId));
 return `<div class="profile-hero">${avatar?`<img class="oshi-avatar" src="${esc(avatar)}" alt="">`:`<span class="oshi-avatar avatar-fallback">${esc([...oshiName][0]||'♡')}</span>`}<div>${heading(oshiName)}${p?.since?meta(t('fanDays').replace('{n}',Math.max(0,Math.round((Date.parse(jstDate())-Date.parse(p.since))/86400000)))):''}</div></div>
 <p class="notes">${esc(p?.bio||'')}</p><div class="profile-stats"><div><strong>${lives.filter(l=>l.artists.includes(oshiName)&&archived(l,Date.now())&&!l.notGoing).length}</strong><small>${t('liveTab')}</small></div><div><strong>${memories.photos.filter(p=>p.artists.includes(oshiName)).length}</strong><small>${t('memoryPhotos')}</small></div><div><strong>${items.length}</strong><small>${t('memoTab')}</small></div></div>
 <div class="actions">${button(t('newMemo'),'memo-new','primary')}${button(t('editProfile'),'profile-edit','soft')}${button(t('oshi'),'oshi','soft')}</div>${photos.length?`<section><h2>${t('memories')}</h2><button type="button" class="oshi-gallery" data-act="oshi-memory" aria-label="${esc(t('memories'))}">${photos.slice(-3).map(p=>`<img src="${esc(p.src)}" alt="" loading="lazy">`).join('')}</button></section>`:''}${anniversaries.length?`<section><h2>${t('anniversaries')}</h2>${anniversaries.map(a=>button(a.name,'oshi-anniversary','soft wide',`data-id="${esc(a.id)}"`)).join('')}</section>`:''}<section><h2>${t('memoTab')}</h2>${sortMemos(items).map(m=>memoCard(m,t)).join('')||empty('noMemos')}</section>`;
}
function memoArtistPicker() {
 return heading(t('memoArtist'))+savedArtistNames().map(a=>button(a,'memo-artist','soft wide',`data-value="${esc(a)}"`)).join('')+(!savedArtistNames().length?empty('noOshi'):'');
}
function calendar() {
  const {days:monthDays}=monthGrid(month), offset=monthDays[0].cell;
  const items=lives.filter(l=>matches(l,filter.calendar)).sort((a,b)=>byShow(a,b,filter.calendar));
  const shows=mode==='ticketDays'?[]:items.map(l=>({l,date:l.date}));
  const tickets=mode==='showDays'?[]:
    items.flatMap(l=>ticketDates(l).map(({key:k,at,round})=>({l,k,round,date:at.slice(0,10),time:at.slice(11)}))).sort((a,b)=>a.time.localeCompare(b.time));
  const days=monthDays.map(({date,number})=>{
    const types=[];
    if(shows.some(e=>e.date===date)) types.push('showDays');
    if(tickets.some(e=>e.date===date)) types.push('ticketDays');
    const label=[dateLabel(date,{dateStyle:'full'}),...types.map(k=>t(k))].join(' · ');
    const dots=types.map(k=>`<i class="${k}"></i>`).join('');
    const cover=shows.find(e=>e.date===date&&e.l.images.some(i=>i.kind==='photo'))?.l.images.find(i=>i.kind==='photo');
    return `<button type="button" data-act="day" class="${date===selected?'selected ':''}${types.length?'marked':''}" data-date="${date}" aria-label="${esc(label)}" aria-pressed="${date===selected}">${cover?`<img class="calendar-thumbnail" src="${esc(cover.src)}" alt="" loading="lazy">`:''}<span class="calendar-day-number">${number}</span><span class="day-types" aria-hidden="true">${dots}</span></button>`;
  }).join('');
  function group(type,entries) {
    const rows=entries.filter(e=>e.date===selected);
    if(!rows.length) return '';
    return `<h3 class="day-label ${type}">${t(type)} · ${rows.length}</h3>`+
      rows.map(({l,k,time,round})=>k?recordCard(l,{metadata:[time,t(k),round?roundName(round):'']}):card(l,'calendar')).join('');
  }
  const detail=group('showDays',shows)+group('ticketDays',tickets);
  return liveSwitch()+`<div class="month-head">${heading(dateLabel(month+'-01',{year:'numeric',month:'long'}))}
  <div class="arrows">${button('‹','prev','soft',`aria-label="${t('prev')}"`)}${button('›','following','soft',`aria-label="${t('following')}"`)}</div></div>
  <div class="seg">${['allDays','showDays','ticketDays'].map(k=>button(t(k),'mode',mode===k?'chosen':'',`data-key="${k}" aria-pressed="${mode===k}"`)).join('')}</div>
  ${artistFilter()}${weekRow(dateLabel)}
  <div class="grid">${'<span></span>'.repeat(offset)}${days}</div>
  <section><h2 class="accent">${dateShort(selected)} · ${t('selected')}</h2>
  ${detail||empty('none')}</section>`;
}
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
  const type=base==='date'?'date':['time','doors'].includes(base)?'time':[...nodes,...pickupNodes,'end'].includes(base)?'datetime-local':['announcement','saleUrl','paymentUrl','official','pickupUrl'].includes(k)?'url':'text';
  return inputField({name:k,label:t(label),value:val,type,required,multiline:k==='notes',attrs:k==='notes'?'rows="4"':''});
}
const methodSelect = method => selectField({name:'method',label:t('method'),keys:methods,value:method,localize:t});
const roundInputs = r => field('roundName',r?.name||'',false,'roundName')+methodSelect(r?.method||'unspecified')+
  roundFields.map(k=>field(k,r?.[k]||'')).join('')+statusSelect(r?.status||'waiting');
function copyPicker() {
  if (!lives.length) return '';
  const choices=[...lives].sort((a,b)=>byShow(b,a));
  return `<div class="copy-picker"><label>${t('copyLive')}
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
    form.elements[key].value=live[key];
    form.elements[key].setCustomValidity('');
  }
  draftArtists=[...live.artists]; parsedDraftArtists=[];
  document.querySelector('#artist-input').value='';
  document.querySelector('#chips').innerHTML=chips();
  if(live.venue) form.querySelector('details').open=true;
  document.querySelector('#copy-result').textContent=t('copiedLive');
}
const announcementPanel = () => `<section class="announcement">${button(t('pasteAnnouncement'),'toggle-announcement','soft','aria-expanded="false" aria-controls="announcement-panel"')}
  <p class="muted">${t('pasteIntro')}</p><div id="announcement-panel" hidden><p class="muted">${t('pasteHint')}</p>
  <label>${t('announcementText')}<textarea id="announcement-text" rows="6" placeholder="${esc(t('pasteExample'))}"></textarea></label>
  ${button(t('previewShows'),'parse-announcement','soft')}
  <p id="announcement-status" role="status"></p><div id="announcement-preview"></div></div></section>`;
const appearanceFields = (parts,offset=0) => parts.map((a,j)=>{const i=j+offset;return `<div class="appearance-fields">${['artist','stage','appearanceTime','meetTime'].map(k=>field(k+'-'+i,a[k]||'',false,k)).join('')}</div>`;}).join('');
const parsedTags = l => [...new Set(l.appearances.map(a=>a.artist))];
const schedules = l => l.appearances.filter(a=>a.stage||a.appearanceTime||a.meetTime);
const readTags = row => (row.querySelector('[name=artistTags]')?.value||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const readAppearances = container => [...container.querySelectorAll('.appearance-fields')].map((group,i)=>
  Object.fromEntries(['artist','stage','appearanceTime','meetTime'].map(k=>[k,group.querySelector('[name="'+k+'-'+i+'"]').value.trim()]))
).filter(a=>a.artist);
const pastedRoundFields = rounds => rounds.map((r,i)=>`<div class="pasted-round">${['roundName','sale','saleEnd'].map(k=>field(''+k+'-'+i,r[k==='roundName'?'name':k]||'',false,k)).join('')}</div>`).join('');
const readPastedRounds = root => [...root.querySelectorAll('.pasted-round')].map((group,i)=>{
  const get=k=>group.querySelector('[name="'+k+'-'+i+'"]').value.trim();
  return {name:get('roundName'),sale:get('sale'),saleEnd:get('saleEnd')};
});
const validatePastedRounds = root => [...root.querySelectorAll('.pasted-round')].every((group,i)=>{
  const a=group.querySelector('[name="sale-'+i+'"]'),b=group.querySelector('[name="saleEnd-'+i+'"]');
  if(!a.value||!b.value||a.value<=b.value) return true;
  b.setCustomValidity(t('orderError')); b.reportValidity(); return false;
});
const parsingHints = l => [!l.date?'checkDate':'',l.inferredDate?'inferredDate':'',l.suggestion?'checkArtist':'',l.inferredYear?'inferredYear':'',l.saleLinkText?'checkPartialLink':'',l.salePeriodText?'checkPeriod':'']
  .filter(Boolean).map(k=>`<small class="parse-note">${t(k)}</small>`).join('');
const importKeys = ['name','date','venue','doors','time','price','admissionPerk','announcement','saleUrl',...nodes,...pickupNodes,'saleLinkText','salePeriodText'];
const sameShow = (a,b) => ['name','date','time','venue'].every(k=>a[k]===b[k]);
function previewAnnouncements() {
  const rows=parseAnnouncements(root.querySelector('#announcement-text').value,jstDate(),[...savedArtistNames(),...draftArtists.filter(a=>!parsedDraftArtists.includes(a))]).map(l=>{
    const [main,...extra]=l.saleRounds;
    return main?{...l,sale:main.sale,saleEnd:main.saleEnd,roundName:main.name,extraRounds:extra}:
      {...l,roundName:'',extraRounds:[]};
  });
  const status=root.querySelector('#announcement-status');
  if(rows.length===1&&!lives.some(l=>sameShow(l,rows[0]))) {
    const l=rows[0],form=root.querySelector('#live-form');
    const slot=form.querySelector('#parsed-info');
    slot.innerHTML=`<div class="parsed-hints">${parsingHints(l)}</div>`;
    if(!form.querySelector('#appearances [data-manual]')) {
      form.querySelector('#appearances').innerHTML=appearanceFields(schedules(l));
    }
    form.querySelector('#pasted-rounds').innerHTML=pastedRoundFields(l.extraRounds);
    for(const key of [...importKeys,'roundName']) {
      const el=form.elements[key];
      if(el && !el.dataset.manual) {el.value=l[key]||'';el.setCustomValidity('');}
    }
    draftArtists=draftArtists.filter(a=>!parsedDraftArtists.includes(a));
    parsedDraftArtists=parsedTags(l).filter(a=>!draftArtists.includes(a));
    draftArtists=[...new Set([...draftArtists,...parsedDraftArtists,...readAppearances(form).map(a=>a.artist)])];
    root.querySelector('#chips').innerHTML=chips();
    root.querySelector('#announcement-preview').replaceChildren();
    form.querySelector('details').open=true;
    status.textContent=t('announcementFilled')+' '+(parsedTags(l).length?t('detectedTags')+' '+parsedTags(l).join(' · '):t('noDetectedTags'));
    return;
  }
  status.textContent=rows.length?t('showsFound').replace('{n}',rows.length):t('noShowsFound');
  root.querySelector('#announcement-preview').innerHTML=rows.length?`<form id="announcement-form" novalidate>
    ${rows.map((l,i)=>{
      const duplicate=lives.some(existing=>sameShow(existing,l))||rows.slice(0,i).some(existing=>sameShow(existing,l));
      return `<fieldset class="announcement-result"><legend>${i+1}. ${esc(l.name)}</legend>
      <label class="announcement-select"><input name="include" type="checkbox" ${duplicate?'':'checked'}> ${t('includeShow')}</label>
      ${duplicate?`<small>${t('duplicateShow')}</small>`:''}
      ${parsingHints(l)}
      ${importKeys.map(k=>field(k,l[k])).join('')}
      <label>${t('artistTagsEdit')}<textarea name="artistTags" rows="${Math.min(5,Math.max(2,parsedTags(l).length))}">${esc(parsedTags(l).join('\n'))}</textarea></label>
      <small>${t('tagScheduleHint')}</small>
      ${schedules(l).length?'<h3>'+t('artistSchedule')+'</h3>':''}
      ${appearanceFields(schedules(l))}
      ${l.roundName?field('roundName',l.roundName):''}${pastedRoundFields(l.extraRounds)}
      </fieldset>`;
    }).join('')}
    <button class="primary wide" type="submit">${t('saveSelectedShows')}</button></form>`:'';
}
function saveAnnouncements(form) {
  const chosen=[...form.querySelectorAll('.announcement-result')]
    .filter(row=>row.querySelector('[name="include"]').checked);
  const status=root.querySelector('#announcement-status');
  if(!chosen.length) { status.textContent=t('noSelectedShows'); return; }
  const additions=[];
  for(const row of chosen) {
    const data=Object.fromEntries([...row.querySelectorAll('input:not([type="checkbox"])')].map(el=>[el.name,el.value.trim()]));
    const invalid=([...row.querySelectorAll('input')].find(el=>el.validity.badInput)?.name)||(!data.name?'name':!validDate(data.date)?'date':
      data.doors&&data.time&&data.doors>data.time?'time':
      data.sale&&data.saleEnd&&data.sale>data.saleEnd?'saleEnd':
      data.lotteryStart&&data.deadline&&data.lotteryStart>data.deadline?'deadline':
      data.pickupStart&&data.pickupEnd&&data.pickupStart>data.pickupEnd?'pickupEnd':
      ['announcement','saleUrl'].find(k=>data[k]&&!link(data[k],'')));
    if(invalid) {
      const el=row.querySelector('[name="'+invalid+'"]');
      el.setCustomValidity(t(invalid==='time'?'doorsBeforeShow':invalid==='date'?'checkDate':invalid==='name'?'name':['saleEnd','deadline','pickupEnd'].includes(invalid)?'orderError':'checkWebLink'));
      el.reportValidity(); return;
    }
    if(!validatePastedRounds(row)) return;
    const extra=readPastedRounds(row);
    const show=Object.fromEntries(fields.map(key=>[key,data[key]||'']));
    const appearances=readAppearances(row);
    additions.push({...show,id:crypto.randomUUID(),appearances,
      artists:[...new Set([...readTags(row),...appearances.map(a=>a.artist)])],images:[],pickedUp:false,notGoing:false,
      rounds:[{...roundTemplate(),name:data.roundName||'',saleUrl:data.saleUrl,...Object.fromEntries(nodes.map(k=>[k,data[k]||'']))},
        ...extra.map(r=>({...roundTemplate(),...r,saleUrl:data.saleUrl}))]});
  }
  run(async()=>{
    await commit([...lives,...additions]);
    if(additions.length===1) { current=additions[0].id; navigate('detail'); }
    else { page='list'; liveTab='list'; current=''; history=additions.every(l=>archived(l,Date.now())); filter.list=''; search=''; navigate(''); }
    notice=t('showsSaved').replace('{n}',additions.length);
    render();
  });
}
function form(l) {
  draftArtists=[...(l?.artists || [])]; parsedDraftArtists=[];
  const f=k=>field(k,l?.[k]??(k==='date'?(page==='calendar'?selected:jstDate()):''),['name','date'].includes(k));
  const available = savedArtistNames();
  return heading(t(l?'edit':'add'),t('optional'))+(l?'':announcementPanel())+`<form id="live-form">
  ${l?'':copyPicker()}
  ${f('name')}${f('date')}
  <label for="artist-input">${t('artists')}</label><div id="chips">${chips()}</div>
  <div class="inline"><input id="artist-input" placeholder="${t('artistHint')}" list="known-artists"><datalist id="known-artists">${available.map(a=>`<option value="${esc(a)}"></option>`).join('')}</datalist>${button(t('addArtist'),'artist-add','soft')}</div>
  ${f('announcement')}<div id="parsed-info"></div>
  <details class="advanced-form" ${l?'open':''}><summary>${t('details')} · JST</summary>
  <fieldset><legend>${t('liveInfo')}</legend><div class="form-pair">${f('time')}${f('doors')}</div>${['end','venue','price','admissionPerk'].map(f).join('')}</fieldset>
  <fieldset><legend>${t('ticketInfo')}</legend>${['saleLinkText','salePeriodText','official',...pickupNodes,'pickupUrl'].map(f).join('')}</fieldset>
  <section><h2>${t('artistSchedule')}</h2><div id="appearances">${appearanceFields(l?.appearances||[])}</div>
  ${button(t('addAppearance'),'add-appearance','soft')}</section>
  <fieldset><legend>${esc(roundName(l?.rounds[0]||{}))}</legend>${roundInputs(l?.rounds[0])}</fieldset><div id="pasted-rounds"></div>${f('notes')}</details>
  <button class="primary wide" type="submit">${t('save')}</button></form>`;
}
const chips = () => draftArtists.map((a,i)=>button(a+' ×','artist-remove','soft',`data-index="${i}" aria-label="${esc(t('remove')+' '+a)}"`)).join('');
const statusSelect = (status,id='') => selectField({name:'status',label:t('status'),keys:statuses,value:status,localize:t,attrs:id?'id="detail-status"':''});
const statusBadge = status => `<span class="badge status-badge ${statusTone(status)}">${esc(t(status))}</span>`;
const liveSummary = l => heading(l.name)+meta(dateShort(l.date),l.time?t('time')+' '+l.time:'',l.venue)+(l.doors?meta(t('doors')+' '+l.doors):'');
const milestoneSummary = (record,keys) => keys.map(k=>record[k]?meta(t(k),dateShort(record[k].slice(0,10)),record[k].slice(11),'JST'):'').join('');

function roundForm(l) {
  const r=l.rounds.find(r=>r.id===currentRound);
  return heading(t(r?'editRound':'addRound'),l.name)+`<form id="round-form">${roundInputs(r)}
    <button class="primary wide" type="submit">${t('saveRound')}</button></form>`;
}
function detail(l) {
  if (!l) return '';
  return liveSummary(l)+
  `<div class="chips">${l.artists.map(a=>`<span class="badge">${dots([a])}${esc(a)}</span>`).join('')}</div>
  <div class="detail-toolbar">${showButton(l)}${button(t('editAccess'),'access-edit','soft',idAttr(l))}${button(t('timetable'),'timetable','soft',idAttr(l))}${button(t('edit'),'edit','soft')}</div>
  <section class="detail-section"><h2>${t('ticketInfo')}</h2>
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
    ${l.saleLinkText&&!l.rounds.some(r=>r.saleUrl)?meta(t('saleLinkText')+' · '+l.saleLinkText):''}
    ${l.salePeriodText?meta(t('salePeriodText')+' · '+l.salePeriodText):''}
    ${l.rounds.map((r,i)=>`<div class="round-card"><h3>${esc(roundName(r))}</h3>
    ${meta(t(r.method),r.platform,r.paused?t('paused'):'')}
    ${milestoneSummary(r,nodes)}
    ${i===0?statusSelect(r.status,true):statusBadge(r.status)}
    <div class="actions">${link(r.saleUrl,t('saleUrl'))}${link(r.paymentUrl,t('paymentUrl'))}
    ${button(t('editRound'),'edit-round','soft','data-round="'+esc(r.id)+'"')}
    ${r.paused?button(t('resumeRound'),'resume-round','soft','data-round="'+esc(r.id)+'"'):''}</div></div>`).join('')}
    <div class="actions">${button(t('addRound'),'add-round','soft')}
    ${purchased(l)&&l.rounds.some(r=>pending(r.status)&&!r.paused)?button(t('stopOther'),'stop-other','soft'):''}</div></section>
  <section><h2>${t('notes')}</h2><p class="notes">${esc(l.notes||'—')}</p></section>
  <section><h2>${t('attachments')}</h2><div class="chips">${l.images.map((i,index)=>i.kind==='timetable'?'':button(t(i.kind)+' '+(1+l.images.slice(0,index).filter(a=>a.kind===i.kind).length),'image','soft',`data-index="${index}" title="${esc(i.name)}"`)).join('')}</div>
  <div class="upload"><label>${t('upload')}<select id="image-kind"><option value="ticket">${t('ticket')}</option><option value="timetable">${t('timetable')}</option><option value="photo">${t('photo')}</option></select></label><input type="file" id="images" accept="image/*" multiple aria-label="${t('upload')}"></div></section>
  <section class="detail-section"><h2>${t('memoryActionsGroup')}</h2><div class="actions">${button(t('recordDay'),'record-day','soft')}${button(t('addAnniversary'),'live-anniversary','soft')}${button(t('memoForLive'),'live-memo','soft')}${button(t('oshi'),'oshi','soft')}</div></section>
  ${memoItems(memories).some(m=>m.liveId===l.id)?`<section><h2>${t('memoTab')}</h2>${memoTimeline(memories,t,m=>m.liveId===l.id)}</section>`:''}
  <section class="detail-section"><h2>${t('tracking')}</h2><div class="actions">${button(t(l.notGoing?'resume':'notGoing'),'attendance','soft')}
  ${button(t('deleteLive'),'delete','danger')}</div></section>`;
}
function viewer(l,onlyTickets) {
  if (!l) return '';
  const imgs = onlyTickets?l.images.filter(i=>i.kind==='ticket'):l.images;
  const img = imgs[imageIndex];
  return liveSummary(l)+
  (img?`<figure ${onlyTickets?'class="ticket-preview"':''}><img src="${esc(img.src)}" alt="${esc(img.name)}"></figure>`:'')+
  (onlyTickets?`<div class="chips">${imgs.length>1?imgs.map((_,i)=>button(t('ticket')+' '+(i+1),'ticket-index',i===imageIndex?'chosen':'soft',`data-index="${i}" aria-pressed="${i===imageIndex}"`)).join(''):''}</div>
  <p class="notes">${esc(l.notes)}</p><div class="actions">${accessActions(l,t,'')}</div>${ticketAccess(l).instructions?'<p class="notes">'+esc(ticketAccess(l).instructions)+'</p>':''}<p class="muted">${t('ticketPhotoOnly')} ${t('dynamic')}</p>`:`<div class="actions">${img?button(t('remove'),'remove-image','danger'):''}</div>`);
}
function timetableView(l) {
  if(!l) return '';
  const images=l.images.flatMap((img,index)=>img.kind==='timetable'?[{img,index}]:[]);
  const selected=images.find(e=>e.index===imageIndex)||images[0];
  return heading(t('timetable'),l.name)+
    (selected?`<div class="chips">${images.map(({index},i)=>button(t('timetable')+' '+(i+1),'timetable-index',
      selected.index===index?'chosen':'soft',`data-index="${index}" aria-pressed="${selected.index===index}"`)).join('')}</div>
      <figure class="timetable-image"><img src="${esc(selected.img.src)}" alt="${esc(selected.img.name)}"></figure>
      ${button(t('remove'),'remove-image','danger',`data-index="${selected.index}"`)}`:empty('noTimetable'))+
    `<section class="upload"><label>${t('uploadTimetable')}<input id="timetable-images" type="file" accept="image/*" multiple></label></section>`;
}
function settings() {
  const themes={system:'themeSystem',light:'themeLight',dark:'themeDark'};
  return heading(t('settings'),t('local'))+
    `<section class="settings-section"><h2>${t('appearance')}</h2>
    ${selectField({name:'theme',label:t('themeMode'),keys:themeModes,value:theme.mode,localize:k=>t(themes[k]),attrs:'id="theme-mode"'})}
    ${selectField({name:'language',label:t('language'),keys:locales,value:lang,localize:k=>['简体中文','日本語','English'][locales.indexOf(k)],attrs:'id="language"'})}
    <div class="actions">${button(t('oshi'),'oshi','soft')}</div></section>
    <section class="settings-section"><h2>${t('dataManagement')}</h2>${button(t('backup'),'export','primary')}<label>${t('restore')}<input id="import" type="file" accept=".json,application/json"></label></section>`;
}
const scrollMemory=createScrollMemory();
let renderedRoute='';
function render(preserveFocus=true,transition='') {
  const focused=preserveFocus?captureFocus(root,document.activeElement):null;
  const now=Date.now(), l=activeLive();
  const screens={today,calendar,list:myList,memories:()=>memory.render()+(!memory.hasBack()?'<section><h2>'+t('allMemos')+'</h2><div class="actions">'+button(t('newMemo'),'memory-memo','primary')+'</div>'+memoTimeline(memories,t)+'</section>':''),wallet,oshi:oshiList,'oshi-detail':oshiDetail,'wallet-add':walletAdd,'access-edit':()=>ticketEditor(l,t,lives.flatMap(x=>ticketAccess(x).platforms)),'profile-form':()=>profileEditor(oshiName,memories,t),'memo-artist':memoArtistPicker,'memo-form':()=>memoEditor(memoItems(memories).find(m=>m.id===memoId),oshiName,lives,t,jstDate(),memoSeed,memoItems(memories)),'memo-detail':()=>memoDetail(memoItems(memories).find(m=>m.id===memoId),t,lives),'memory-live':memory.render,settings,form:()=>form(l),detail:()=>detail(l),round:()=>roundForm(l),ticket:()=>viewer(l,true),timetable:()=>timetableView(l),image:()=>viewer(l,false)};
  const memoryPage=(!view&&page==='memories')||view==='memory-live';
  const nestedMemory=memoryPage&&memory.hasBack();
  const route=memoryPage?JSON.stringify([page,view,view==='memory-live'?current:'',memory.navigationKey()]):JSON.stringify([page,view,view?current:'',view==='round'?currentRound:'',view.startsWith('oshi')||view==='profile-form'?oshiName:'',view.startsWith('memo')?memoId||oshiName:'']);
  const changed=route!==renderedRoute,hadRoute=!!renderedRoute;
  if(changed) scrollMemory.remember(renderedRoute,window.scrollY);
  renderedRoute=route;
  const navMode=(memoryPage&&memory.isFocusedPreview())||view==='ticket'?'focus':view||nestedMemory?'detail':'root';
  document.documentElement.lang=lang;
  root.innerHTML=`<div class="shell ${['ticket','image','timetable'].includes(view)?'viewer':''}">
  ${navigationHeader({mode:navMode,backLabel:t('back'),backTarget:nestedMemory?'memory':'app',settingsLabel:t('settings'),showSettings:!view&&(!memoryPage||memory.canOpenSettings())})}
  <main>${notice?`<p role="status" class="notice">${esc(notice)}</p>`:''}${screens[view||page](now)}</main>
  ${view||nestedMemory?'':`<footer>${['today','calendar','list'].includes(page)?`<div class="add-row">${button('＋ '+t('add'),'add','primary')}</div>`:''}${primaryNavigation([{key:'today',text:t('homeTab'),icon:'today'},{key:liveTab,text:t('liveTab'),icon:'live'},{key:'wallet',text:t('walletTab'),icon:'wallet'},{key:'oshi',text:t('oshiTab'),icon:'oshi'},{key:'memories',text:t('memoryTab'),icon:'memories'}],page,t('mainNav'))}</footer>`}</div>`;
  memory.drawRecap();
  memory.drawAnniversary();
  if((changed&&hadRoute)||transition){window.scrollTo(0,transition==='back'?scrollMemory.restore(route):0);focusHeading();}
  else if(focused&&!restoreFocus(root,focused)) focusHeading();
}
function focusHeading() {
  const title=root.querySelector('main h1');
  if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
  else root.querySelector('.navigation-back')?.focus({preventScroll:true});
}
function navigate(next,returning=false) { view=next; notice=''; render(false,returning?'back':'forward'); }
async function saveOrganizer(next){validateOrganizer(next);await writeMemories(next);memories=next;}
async function commit(next) { await write(next); lives=next; }
async function update(id, patch) { await commit(lives.map(l=>l.id===id?{...l,...patch}:l)); }
async function changeRound(l, id, patch) {
  await update(l.id,{rounds:l.rounds.map(r=>r.id===id?{...r,...patch}:r)});
}
async function run(work) {
  if (busy) return;
  busy=true;
  try { await work(); } catch {
    notice=t('error');
    const old=root.querySelector('.notice');
    if (old) old.textContent=notice;
    else { const p=document.createElement('p'); p.className='notice'; p.setAttribute('role','status'); p.textContent=notice; root.querySelector('main').prepend(p); }
  } finally { busy=false; }
}
function addArtist() {
  const input=document.querySelector('#artist-input'), name=input.value.trim();
  if (name&&!draftArtists.includes(name)) draftArtists.push(name);
  input.value='';
  document.querySelector('#chips').innerHTML=chips();
  input.focus();
}
root.addEventListener('click',event=>{
  const b=event.target.closest('[data-act]');
  if (!b||busy) return;
  const {act,id,key,index,date,status,round,value}=b.dataset;
  switch(act) {
    case 'nav': page=key; if(['calendar','list'].includes(key))liveTab=key; current=''; if(key==='memories') memory.start(); navigate(''); break;
    case 'live-anniversary': memory.startAnniversary(activeLive()); navigate('memory-live'); break;
    case 'record-day': memory.start(activeLive()); navigate('memory-live'); break;
    case 'anniversary-today': page='memories'; memory.start(); memory.openAnniversary(id); navigate(''); break;
    case 'live-switch': page=key;liveTab=key;navigate('');break;
    case 'wallet-filter': walletMode=key;render();break;
    case 'wallet-add': navigate('wallet-add');break;
    case 'access-edit': accessReturn=view;current=id;navigate('access-edit');break;
    case 'platform-tag': {const el=root.querySelector('[name=platformTags]');el.value=[...new Set([...parseTags(el.value),value])].join(', ');el.focus();break;}
    case 'oshi-open': oshiName=value;navigate('oshi-detail');break;
    case 'oshi-memory': memory.startForArtist(oshiName);navigate('memory-live');break;
    case 'oshi-anniversary': memory.startForArtist(oshiName,id);navigate('memory-live');break;
    case 'profile-new': oshiName='';navigate('profile-form');break;
    case 'profile-edit': navigate('profile-form');break;
    case 'memo-new': memoId='';memoReturn='oshi-detail';memoFormBack='oshi-detail';memoSeed='';navigate('memo-form');break;
    case 'live-memo': case 'memory-memo': {
      memoId='';memoReturn=view;memoArtistReturn=view;memoFormBack=view;memoSeed=act==='live-memo'?current:'';
      const names=act==='live-memo'?activeLive()?.artists||[]:[];
      if(names.length===1){oshiName=names[0];navigate('memo-form');}else navigate('memo-artist');
      break;
    }
    case 'memo-artist': oshiName=value;memoFormBack='memo-artist';navigate('memo-form');break;
    case 'memo-open': memoReturn=view;memoId=value;oshiName=memoItems(memories).find(m=>m.id===value)?.artist||oshiName;navigate('memo-detail');break;
    case 'memo-edit': memoId=value;navigate('memo-form');break;
    case 'memo-toggle': run(async()=>{await saveOrganizer({...memories,memos:memoItems(memories).map(m=>m.id===value?{...m,done:!m.done}:m)});render();});break;
    case 'memo-delete': if(confirm(t('memoDeleteConfirm')))run(async()=>{await saveOrganizer({...memories,memos:memoItems(memories).filter(m=>m.id!==value)});memoId='';navigate(memoReturn,true);});break;
    case 'oshi':
      editColors({names:savedArtistNames(),colors:memories.oshiColors,t,esc,
        save:async oshiColors=>{
          const next={...memories,oshiColors};
          await writeMemories(next);
          memories=next;
          render();
        }});
      break;
    case 'settings': navigate('settings'); break;
    case 'add': current=''; navigate('form'); break;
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
      if (view==='access-edit') navigate(accessReturn,true);
      else if(view==='profile-form') navigate(oshiName?'oshi-detail':'',true);
      else if(view==='memo-form') navigate(memoId?'memo-detail':memoFormBack,true);
      else if(view==='memo-detail') navigate(memoReturn,true);
      else if(view==='memo-artist') navigate(memoArtistReturn,true);
      else if (view==='ticket') navigate(backView,true);
      else if (view==='timetable') navigate(timetableBack,true);
      else if(view==='memory-live'&&page==='oshi')navigate('oshi-detail',true);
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
    case 'day': selected=date; render(); break;
    case 'mode': mode=key; render(); break;
    case 'active': case 'history': history=act==='history'; render(); break;
    case 'expand': expanded=!expanded; render(); root.querySelector('[data-act="expand"]')?.focus({preventScroll:true}); break;
    case 'status': run(async()=>{await changeRound(lives.find(l=>l.id===id),round,{status}); render();}); break;
    case 'export': {
      const url=URL.createObjectURL(new Blob([encode(lives,memories)],{type:'application/json'}));
      const a=document.createElement('a'); a.href=url; a.download='oshi-ticket-'+jstDate()+'.json'; document.body.appendChild(a);
      try {a.click();} finally {a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);} break;
    }
  }
});
let ticketTouch=null;
root.addEventListener('touchstart',e=>{ticketTouch=view==='ticket'&&e.target.closest('.ticket-preview')?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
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
  if(['access-form','profile-form','memo-form'].includes(e.target.form?.id))e.target.setCustomValidity?.('');
  if(e.target.form?.id==='live-form' && e.target.name) e.target.dataset.manual='1';
  if(e.target.id==='announcement-text') {
    root.querySelector('#announcement-preview').replaceChildren();
    root.querySelector('#announcement-status').textContent='';
  }
  if(e.target.form?.id==='announcement-form') {
    for(const el of e.target.closest('fieldset').elements) el.setCustomValidity?.('');
  }
  if(e.target.id==='wallet-search'){ticketSearch=e.target.value;const temp=document.createElement('div');temp.innerHTML=wallet(Date.now());root.querySelector('#wallet-results').innerHTML=temp.querySelector('#wallet-results').innerHTML;}
  if(e.target.id==='search'){search=e.target.value;document.querySelector('#results').innerHTML=results(Date.now());}
  if(e.target.form && ['live-form','round-form'].includes(e.target.form.id)) {
    for(const el of e.target.form.elements) el.setCustomValidity?.('');
  }
});
function validPair(form,data,start,end,message='orderError') {
  if(!start||!data[end]||instant(start)<=instant(data[end])) return true;
  const el=form.elements[end];
  const details=el.closest('details');
  if(details) details.open=true;
  el.setCustomValidity(t(message)); el.reportValidity(); return false;
}
root.addEventListener('invalid',e=>{if(e.target.form?.id==='live-form') {const d=e.target.closest('details');if(d)d.open=true;}},true);
root.addEventListener('submit',e=>{
  const form=e.target, addingLive=form.id==='live-form';
  if(['access-form','profile-form','memo-form'].includes(form.id)) {
    e.preventDefault(); if(busy)return;
    const f=new FormData(form),get=k=>String(f.get(k)||'').trim();
    const images=async k=>Promise.all([...form.elements[k].files].map(async file=>{const src=await dataURL(file);if(!imageData.test(src))throw Error('image');return {name:file.name,src};}));
    const checkLink=keys=>{const invalid=keys.find(k=>get(k)&&!webUrl(get(k)));if(invalid){form.elements[invalid].setCustomValidity(t('appLinkHelp'));form.elements[invalid].reportValidity();return false;}return true;};
    if(form.id==='access-form') {
      if(!checkLink(['ticketLink','appLink']))return;
      run(async()=>{const a={platforms:parseTags(get('platformTags')),url:get('ticketLink'),app:get('appName'),appUrl:get('appLink'),instructions:get('entryNotes'),number:get('entryNumber')};validateTicketAccess(a);
        const l=activeLive(),add=(await images('ticketImages')).map(i=>({...i,kind:'ticket'}));await update(l.id,{ticketAccess:a,images:[...l.images,...add]});navigate(accessReturn==='wallet-add'?'':accessReturn,true);});
    } else if(form.id==='profile-form') {
      const name=get('profileName');if(!name||(!oshiName&&savedArtistNames().includes(name))){form.elements.profileName.setCustomValidity(t('profileExists'));form.elements.profileName.reportValidity();return;}
      run(async()=>{const old=profiles(memories).find(p=>p.name===name);const uploaded=await images('profilePhoto');const p={name,since:get('oshiSince'),bio:get('profileBio'),avatar:uploaded[0]?.src||(f.has('removeAvatar')?'':old?.avatar||'')};await saveOrganizer({...memories,profiles:[...profiles(memories).filter(p=>p.name!==name),p]});oshiName=name;navigate('oshi-detail');});
    } else {
      if(!checkLink(['memoLink']))return;
      run(async()=>{const old=memoItems(memories).find(m=>m.id===memoId),remove=f.getAll('removeImage').map(Number),uploaded=await images('memoImages');
        const m={id:old?.id||crypto.randomUUID(),artist:oshiName,title:get('memoTitle'),date:get('memoDate'),category:get('category'),customCategory:get('customCategory'),body:get('memoBody'),tags:parseTags(get('memoTags')),url:get('memoLink'),liveId:get('liveId'),images:[...(old?.images||[]).filter((_,i)=>!remove.includes(i)),...uploaded.map(i=>i.src)],pinned:f.has('pinned'),done:old?.done||false};
        await saveOrganizer({...memories,memos:[...memoItems(memories).filter(item=>item.id!==m.id),m]});memoId=m.id;navigate('memo-detail');});
    }
    return;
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
    const el=form.elements.doors; el.closest('details').open=true;
    el.setCustomValidity(t('doorsBeforeShow')); el.reportValidity(); return;
  }
  if(!validPair(form,data,data.date+'T'+(data.time||'00:00'),'end','endError')||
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
    if(existing) await update(existing.id,l); else await commit([...lives,l]);
    current=l.id; navigate('detail');
  });
});
root.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='copy-source'){root.querySelector('[data-act="copy-live"]').disabled=!el.value;root.querySelector('#copy-result').textContent='';}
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
  if(el.id==='import'&&el.files.length) run(async()=>{
    try {
      const next=decodeBackup(await el.files[0].text());
      if((lives.length||memories.photos.length||memories.anniversaries.length||Object.keys(memories.oshiColors||{}).length||memoItems(memories).length||profiles(memories).length)&&!confirm(t('replace'))) return;
      const nextMemories=next.includesMemories?{oshiColors:memories.oshiColors,...next.memories}:memories;
      await restore(next.lives,nextMemories);
      lives=next.lives;
      memories=nextMemories; filter={calendar:'',list:''}; notice=t('imported'); render();
    } finally { el.value=''; }
  });
});
try { [lives,memories]=await Promise.all([read(),readMemories()]); } catch { notice=t('error'); }
render();
let last=Date.now();
function tick() {
  const now=Date.now();
  if(!busy&&jstDate(last)!==jstDate(now)&&(page==='memories'&&!view||view==='memory-live')) memory.refreshDate();
  if (!view&&page!=='memories'&&!busy && (jstDate(last)!==jstDate(now) ||
    reminders(lives,last).map(r=>r.at+r.group+r.label).join()!==reminders(lives,now).map(r=>r.at+r.group+r.label).join() ||
    lives.some(l=>archived(l,last)!==archived(l,now)))) {
    const input=document.activeElement?.id==='search'?document.activeElement:null;
    if(input&&page==='list') document.querySelector('#results').innerHTML=results(now); else render();
  }
  last=now;
}
setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});

// Cache only the app shell on supported secure origins; personal data remains in IndexedDB.
if(navigator.serviceWorker) navigator.serviceWorker.register('./sw.js').catch(()=>{});
