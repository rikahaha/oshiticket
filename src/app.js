import {statuses,methods,nodes,pickupNodes,roundFields,roundTemplate,ticketDates,purchased,pending,jstDate,archived,matches,byShow,reminders,instant} from './domain.js';
import {read,write,encode,decode,dataURL,imageData} from './storage.js';
import {locales,translator} from './i18n.js';
const root = document.querySelector('#app');
let lives = [], lang = localStorage.getItem('oshi-lang') || locales[0], page = 'today', view = '', current = '';
let selected = jstDate(), month = selected.slice(0,7), mode = 'showDays', history = false;
let currentRound = '';
let filter = {calendar:'',list:''}, search = '', expanded = false, imageIndex = 0, backView = '', draftArtists = [], notice = '', busy = false;
const t = key => translator(lang)(key);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (label, action, cls = '', attrs = '') => `<button type="button" class="${cls}" data-act="${esc(action)}" ${attrs}>${esc(label)}</button>`;
const link = (url,label,cls = 'soft') => {
  try {
    const u = new URL(url);
    if (['http:','https:'].includes(u.protocol)) return `<a class="button ${cls}" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  } catch {}
  return '';
};
const dateLabel = (date, options) => new Intl.DateTimeFormat(lang,{...options,timeZone:'UTC'}).format(new Date(date+'T00:00Z'));
const dateShort = date => dateLabel(date,{month:'numeric',day:'numeric'});
const artistNames = () => [...new Set(lives.flatMap(l => l.artists))].sort((a,b) => a.localeCompare(b,lang));
const artistFilter = () => `<select id="artist-filter" aria-label="${t('artists')}"><option value="">${t('all')}</option>${artistNames().map(a=>`<option ${a===filter[page]?'selected':''}>${esc(a)}</option>`).join('')}</select>`;
const activeLive = () => lives.find(l => l.id === current);
const roundName = r => r.name || t('defaultRound');
const primaryStatus = l => ['paid','bought','won','applied'].find(k=>l.rounds.some(r=>r.status===k))
  || (l.rounds.length===1?l.rounds[0].status:'waiting');
const idAttr = l => `data-id="${esc(l.id)}"`;
const meta = (...strings) => `<small>${strings.filter(Boolean).map(esc).join(' · ')}</small>`;
const empty = key => `<p class="empty">${t(key)}</p>`;
const canShow = l => l.images.some(i=>i.kind==='ticket') || link(l.official,t('official'));
const showButton = l => canShow(l) ? button(t('showTicket'),'ticket','mint',idAttr(l)) : '';
const card = (l, where) => `<article class="card"><button class="record" data-act="detail" ${idAttr(l)}><strong>${esc(l.name)}</strong>${meta(where==='list'?dateShort(l.date):'', l.time, l.venue, where==='list'?l.artists.join(' / '):'')}</button>${where==='today'?showButton(l):where==='list'?`<span class="badge ${purchased(l)?'mint':''}">${t(l.notGoing?'notGoing':primaryStatus(l))}</span>`:''}</article>`;
const heading = (name, sub='') => `<h1>${esc(name)}</h1>${sub?meta(sub):''}`;
const listCards = (items,where) => items.length ? items.map(l=>card(l,where)).join('') : empty('none');
const actionMap = {lotteryStart:[['markApplied','applied']],sale:[['markBought','bought']],deadline:[['markApplied','applied']],payment:[['markPaid','paid']],result:[['markWon','won'],['markLost','lost']]};
function task(r,top=false) {
  const {live,round,key,label}=r;
  const url = !round ? live.pickupUrl || live.official
    : key==='payment' ? round.paymentUrl || round.saleUrl : round.saleUrl || live.announcement;
  const linkLabel = !round?'goPickup':key==='payment'?'goPay':'open';
  const attrs = idAttr(live)+(round?' data-round="'+esc(round.id)+'"':'');
  const actions = round ? actionMap[key].filter(()=>!(key==='lotteryStart' && label==='openingSoon') &&
    !(key==='deadline' && round.lotteryStart && label==='deadline' && instant(round.lotteryStart)>Date.now()))
    .map(([name,status])=>button(t(name),'status','soft',attrs+' data-status="'+status+'"')).join('')
    : button(t('markPicked'),'pickup','soft',attrs);
  return `<article class="${top?'urgent':'task card'}">${top?`<div class="eyebrow">${t('urgent')}</div>`:''}
    <h3>${r.group===0?t('overdue')+' · ':''}${t(label)}</h3>
    ${meta(dateShort(r.at.slice(0,10)),r.at.slice(11),'JST')}
    ${button(live.name,'detail','task-name',idAttr(live))}
    ${round?meta(roundName(round),round.platform):''}
    <div class="actions">${link(url,t(linkLabel),'primary')}${actions}</div></article>`;
}
function today(now) {
  const date=jstDate(now), tasks=reminders(lives,now);
  const shows=lives.filter(l=>l.date===date&&!archived(l,now)).sort(byShow);
  const extra = tasks.slice(1);
  return heading(t('today'),dateLabel(date,{month:'long',day:'numeric',weekday:'long'})+' · JST') +
    `<section>${tasks.length?task(tasks[0],true):empty('noTask')}
    ${extra.length?button((expanded?t('fewer'):t('more'))+' · '+extra.length,'expand','text'):''}</section>
    <section><h2>${t('next')}</h2>${(expanded?extra:extra.filter(r=>r.group===2)).map(r=>task(r)).join('') || empty('noTask')}</section>
    <section><h2>${t('todayShows')}</h2>${listCards(shows,'today')}</section>`;
}
function calendar() {
  const first=new Date(month+'-01T00:00Z'), offset=(first.getUTCDay()+6)%7;
  const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const items=lives.filter(l=>matches(l,filter.calendar)).sort(byShow);
  const entries = mode==='showDays'? items.map(l=>({l,date:l.date})) :
    items.flatMap(l=>ticketDates(l).map(({key:k,at,round})=>({l,k,round,date:at.slice(0,10),time:at.slice(11)}))).sort((a,b)=>a.time.localeCompare(b.time));
  const days=Array.from({length:count},(_,i)=>{
    const date=month+'-'+String(i+1).padStart(2,'0');
    const marked=entries.some(e=>e.date===date);
    return button(i+1,'day',(date===selected?'selected ':'')+(marked?'marked':''),`data-date="${date}" aria-label="${dateLabel(date,{dateStyle:'full'})}" aria-pressed="${date===selected}"`);
  }).join('');
  // A known Monday and its six following days.
  const weekdayRow=Array.from({length:7},(_,i)=>`<span>${dateLabel('2026-12-'+(14+i),{weekday:'short'})}</span>`).join('');
  const dayEntries=entries.filter(e=>e.date===selected);
  return `<div class="month-head">${heading(dateLabel(month+'-01',{year:'numeric',month:'long'}))}
  <div class="arrows">${button('‹','prev','soft',`aria-label="${t('prev')}"`)}${button('›','following','soft',`aria-label="${t('following')}"`)}</div></div>
  <div class="seg">${['showDays','ticketDays'].map(k=>button(t(k),'mode',mode===k?'chosen':'',`data-key="${k}" aria-pressed="${mode===k}"`)).join('')}</div>
  ${artistFilter()}<div class="week">${weekdayRow}</div>
  <div class="grid">${'<span></span>'.repeat(offset)}${days}</div>
  <section><h2 class="accent">${dateShort(selected)} · ${t('selected')}</h2>
  ${dayEntries.length?dayEntries.map(({l,k,time,round})=>k?`<article class="card"><button class="record" data-act="detail" ${idAttr(l)}><strong>${esc(l.name)}</strong>${meta(time,t(k),round?roundName(round):'')}</button></article>`:card(l,'calendar')).join(''):empty('none')}</section>`;
}
function myList(now) {
  return heading(t('list'))+`<input id="search" type="search" placeholder="${t('search')}" aria-label="${t('search')}" value="${esc(search)}">
  <div class="seg">${button(t('active'),'active',!history?'chosen':'',`aria-pressed="${!history}"`)}${button(t('history'),'history',history?'chosen':'',`aria-pressed="${history}"`)}</div>
  ${artistFilter()}<section id="results">${results(now)}</section>`;
}
const results = now => listCards(lives.filter(l=>archived(l,now)===history&&matches(l,filter.list,search)).sort(history?(a,b)=>byShow(b,a):byShow),'list');
const fields = ['name','date','announcement','time','end','venue','official',...pickupNodes,'pickupUrl','notes'];
function field(k, val='', required=false, label=k) {
  const type=k==='date'?'date':k==='time'?'time':[...nodes,...pickupNodes,'end'].includes(k)?'datetime-local':['announcement','saleUrl','paymentUrl','official','pickupUrl'].includes(k)?'url':'text';
  return `<label>${t(label)}${required?' *':''}${k==='notes'?`<textarea name="notes" rows="4">${esc(val)}</textarea>`:`<input name="${k}" type="${type}" value="${esc(val)}" ${required?'required':''}>`}</label>`;
}
const methodSelect = method => `<label>${t('method')}<select name="method">${methods.map(k=>`<option value="${k}" ${k===method?'selected':''}>${t(k)}</option>`).join('')}</select></label>`;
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
  draftArtists=[...live.artists];
  document.querySelector('#artist-input').value='';
  document.querySelector('#chips').innerHTML=chips();
  if(live.venue) form.querySelector('details').open=true;
  document.querySelector('#copy-result').textContent=t('copiedLive');
}
function form(l) {
  draftArtists=[...(l?.artists || [])];
  const f=k=>field(k,l?.[k]??(k==='date'?(page==='calendar'?selected:jstDate()):''),['name','date'].includes(k));
  const available = artistNames();
  return heading(t(l?'edit':'add'),t('optional'))+`<form id="live-form">
  ${l?'':copyPicker()}
  ${f('name')}${f('date')}
  <label for="artist-input">${t('artists')}</label><div id="chips">${chips()}</div>
  <div class="inline"><input id="artist-input" placeholder="${t('artistHint')}" list="known-artists"><datalist id="known-artists">${available.map(a=>`<option value="${esc(a)}"></option>`).join('')}</datalist>${button(t('addArtist'),'artist-add','soft')}</div>
  ${l?f('announcement'):''}
  <details ${l?'open':''}><summary>${t('details')} · JST</summary>${fields.slice(3).map(f).join('')}
  <fieldset><legend>${esc(roundName(l?.rounds[0]||{}))}</legend>${roundInputs(l?.rounds[0])}</fieldset></details>
  <button class="primary wide" type="submit">${t('save')}</button></form>`;
}
const chips = () => draftArtists.map((a,i)=>button(a+' ×','artist-remove','soft',`data-index="${i}" aria-label="${esc(t('remove')+' '+a)}"`)).join('');
const statusSelect = (status,id='') => `<label>${t('status')}<select name="status" ${id?'id="detail-status"':''}>${statuses.map(k=>`<option value="${k}" ${k===status?'selected':''}>${t(k)}</option>`).join('')}</select></label>`;
function roundForm(l) {
  const r=l.rounds.find(r=>r.id===currentRound);
  return heading(t(r?'editRound':'addRound'),l.name)+`<form id="round-form">${roundInputs(r)}
    <button class="primary wide" type="submit">${t('saveRound')}</button></form>`;
}
function detail(l) {
  if (!l) return '';
  return heading(l.name)+meta(dateShort(l.date),l.time,l.venue)+
  `<div class="chips">${l.artists.map(a=>`<span class="badge">${esc(a)}</span>`).join('')}</div>
  <div class="actions">${showButton(l)}${link(l.official,t('official'))}${button(t('edit'),'edit','soft')}</div>
  <section><div class="actions">${link(l.announcement,t('announcement'))}${link(l.pickupUrl,t('goPickup'))}
    ${purchased(l)||l.pickedUp?button(t(l.pickedUp?'undoPickup':'markPicked'),'pickup','soft',idAttr(l)):''}</div>
    ${l.pickedUp?meta(t('picked')):''}</section>
  <section><h2>${t('saleRounds')}</h2>
    ${l.rounds.map((r,i)=>`<div class="round-card"><h3>${esc(roundName(r))}</h3>
    ${meta(t(r.method),r.platform,r.paused?t('paused'):'')}
    ${i===0?statusSelect(r.status,true):`<span class="badge">${t(r.status)}</span>`}
    <div class="actions">${link(r.saleUrl,t('saleUrl'))}${link(r.paymentUrl,t('paymentUrl'))}
    ${button(t('editRound'),'edit-round','soft','data-round="'+esc(r.id)+'"')}
    ${r.paused?button(t('resumeRound'),'resume-round','soft','data-round="'+esc(r.id)+'"'):''}</div></div>`).join('')}
    <div class="actions">${button(t('addRound'),'add-round','soft')}
    ${purchased(l)&&l.rounds.some(r=>pending(r.status)&&!r.paused)?button(t('stopOther'),'stop-other','soft'):''}</div></section>
  <section><h2>${t('notes')}</h2><p class="notes">${esc(l.notes||'—')}</p></section>
  <section><h2>${t('attachments')}</h2><div class="chips">${l.images.map((i,index)=>button(t(i.kind)+' '+(1+l.images.slice(0,index).filter(a=>a.kind===i.kind).length),'image','soft',`data-index="${index}" title="${esc(i.name)}"`)).join('')}</div>
  <div class="upload"><label>${t('upload')}<select id="image-kind"><option value="ticket">${t('ticket')}</option><option value="photo">${t('photo')}</option></select></label><input type="file" id="images" accept="image/*" multiple aria-label="${t('upload')}"></div></section>
  <section class="actions">${button(t(l.notGoing?'resume':'notGoing'),'attendance','soft')}
  ${button(t('deleteLive'),'delete','danger')}</section>`;
}
function viewer(l,onlyTickets) {
  if (!l) return '';
  const imgs = onlyTickets?l.images.filter(i=>i.kind==='ticket'):l.images;
  const img = imgs[imageIndex];
  return heading(l.name)+meta(dateShort(l.date),l.time,l.venue)+
  (img?`<figure><img src="${esc(img.src)}" alt="${esc(img.name)}"></figure>`:'')+
  (onlyTickets?`<div class="chips">${imgs.length>1?imgs.map((_,i)=>button(t('ticket')+' '+(i+1),'ticket-index',i===imageIndex?'chosen':'soft',`data-index="${i}" aria-pressed="${i===imageIndex}"`)).join(''):''}</div>
  <p class="notes">${esc(l.notes)}</p>${link(l.official,t('official'),'primary')}<p class="muted">${t('dynamic')}</p>`:`<div class="actions">${img?button(t('remove'),'remove-image','danger'):''}</div>`);
}
function settings() {
  return heading(t('settings'),t('local'))+`<section><label>${t('language')}<select id="language">${locales.map((k,i)=>`<option value="${k}" ${lang===k?'selected':''}>${['简体中文','日本語','English'][i]}</option>`).join('')}</select></label></section>
  <section>${button(t('backup'),'export','primary')}<label>${t('restore')}<input id="import" type="file" accept=".json,application/json"></label></section>`;
}
function render() {
  const now=Date.now(), l=activeLive();
  const screens={today,calendar,list:myList,settings,form:()=>form(l),detail:()=>detail(l),round:()=>roundForm(l),ticket:()=>viewer(l,true),image:()=>viewer(l,false)};
  document.documentElement.lang=lang;
  root.innerHTML=`<div class="shell ${['ticket','image'].includes(view)?'viewer':''}">
  <header>${view?button('‹ '+t('back'),'back','text'):'<span class="wordmark">OSHI TICKET <i>推しチケ</i></span>'}
  <div class="header-end"><span class="jst">JST</span>${!view?button('⚙','settings','icon',`aria-label="${t('settings')}" title="${t('settings')}"`):''}</div></header>
  <main>${notice?`<p role="status" class="notice">${esc(notice)}</p>`:''}${screens[view||page](now)}</main>
  ${view?'':`<footer><div class="add-row">${button('＋ '+t('add'),'add','primary')}</div><nav>${['today','calendar','list'].map(k=>button(t(k),'nav',k===page?'chosen':'',`data-key="${k}" ${k===page?'aria-current="page"':''}`)).join('')}</nav></footer>`}</div>`;
}
function navigate(next) { view=next; notice=''; render(); window.scrollTo(0,0); }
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
}
root.addEventListener('click',event=>{
  const b=event.target.closest('[data-act]');
  if (!b||busy) return;
  const {act,id,key,index,date,status,round}=b.dataset;
  switch(act) {
    case 'nav': page=key; current=''; navigate(''); break;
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
      await update(l.id,{images:l.images.filter((_,i)=>i!==imageIndex)}); navigate('detail');
    }); break;
    case 'back':
      if (view==='ticket') navigate(backView);
      else if (view==='image'||view==='round'||(view==='form'&&current)) navigate('detail');
      else navigate('');
      break;
    case 'detail': current=id; navigate('detail'); break;
    case 'ticket': backView=view; current=id; imageIndex=0; navigate('ticket'); break;
    case 'image': imageIndex=Number(index); navigate('image'); break;
    case 'ticket-index': imageIndex=Number(index); render(); break;
    case 'copy-live': copyIntoForm(); break;
    case 'artist-add': addArtist(); break;
    case 'artist-remove': draftArtists.splice(Number(index),1); document.querySelector('#chips').innerHTML=chips(); break;
    case 'prev': case 'following': {
      const d=new Date(month+'-01T00:00Z'); d.setUTCMonth(d.getUTCMonth()+(act==='prev'?-1:1));
      selected=d.toISOString().slice(0,10); month=selected.slice(0,7); render(); break;
    }
    case 'day': selected=date; render(); break;
    case 'mode': mode=key; render(); break;
    case 'active': case 'history': history=act==='history'; render(); break;
    case 'expand': expanded=!expanded; render(); break;
    case 'status': run(async()=>{await changeRound(lives.find(l=>l.id===id),round,{status}); render();}); break;
    case 'export': {
      const url=URL.createObjectURL(new Blob([encode(lives)],{type:'application/json'}));
      const a=document.createElement('a'); a.href=url; a.download='oshi-ticket-'+jstDate()+'.json'; a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000); break;
    }
  }
});
root.addEventListener('keydown',e=>{if(e.target.id==='artist-input'&&e.key==='Enter'){e.preventDefault();addArtist();}});
root.addEventListener('input',e=>{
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
root.addEventListener('submit',e=>{
  const form=e.target, addingLive=form.id==='live-form';
  if(!addingLive&&form.id!=='round-form') return;
  e.preventDefault();
  const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()])), existing=activeLive();
  if(!validPair(form,data,data.lotteryStart,'deadline')) return;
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
  if(!data.name) { const input=form.elements.name; input.setCustomValidity(t('name')); input.reportValidity(); return; }
  if(!validPair(form,data,data.date+'T'+(data.time||'00:00'),'end','endError')||
    !validPair(form,data,data.pickupStart,'pickupEnd')) return;
  if(document.querySelector('#artist-input').value.trim()) addArtist();
  run(async()=>{
    const l={pickedUp:false,notGoing:false,images:[],...existing,
      ...Object.fromEntries(fields.map(k=>[k,data[k]??''])),
      id:existing?.id||crypto.randomUUID(),artists:[...draftArtists],rounds:[r,...(existing?.rounds.slice(1)||[])]};
    if(existing) await update(existing.id,l); else await commit([...lives,l]);
    current=l.id; navigate('detail');
  });
});
root.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='copy-source'){root.querySelector('[data-act="copy-live"]').disabled=!el.value;root.querySelector('#copy-result').textContent='';}
  if(el.id==='artist-filter'){filter[page]=el.value;render();}
  if(el.id==='language'){lang=el.value;localStorage.setItem('oshi-lang',lang);render();}
  if(el.id==='detail-status') run(async()=>{await changeRound(activeLive(),activeLive().rounds[0].id,{status:el.value});render();});
  if(el.id==='images'&&el.files.length) run(async()=>{
    const l=activeLive(), kind=document.querySelector('#image-kind').value;
    const images=await Promise.all([...el.files].map(async file=>{
      const src=await dataURL(file); if(!imageData.test(src)) throw Error('image');
      return {name:file.name,kind,src};
    }));
    await update(l.id,{images:[...l.images,...images]}); render();
  });
  if(el.id==='import'&&el.files.length) run(async()=>{
    try {
      const next=decode(await el.files[0].text());
      if(lives.length&&!confirm(t('replace'))) return;
      await commit(next); filter={calendar:'',list:''}; notice=t('imported'); render();
    } finally { el.value=''; }
  });
});
try { lives=await read(); } catch { notice=t('error'); }
render();
let last=Date.now();
function tick() {
  const now=Date.now();
  if (!view&&!busy && (jstDate(last)!==jstDate(now) ||
    reminders(lives,last).map(r=>r.at+r.group+r.label).join()!==reminders(lives,now).map(r=>r.at+r.group+r.label).join() ||
    lives.some(l=>archived(l,last)!==archived(l,now)))) {
    const input=document.activeElement?.id==='search'?document.activeElement:null;
    if(input&&page==='list') document.querySelector('#results').innerHTML=results(now); else render();
  }
  last=now;
}
setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();});
