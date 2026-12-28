import {recapDesign} from './recap-design.js';
import {anniversaryCount,countLabel,orderedDates,anniversaryActions} from './anniversary.js';
import {imageSource} from './image-view.js';
import {isReference, resolveImage} from './database.js?v=storage4';
import {exportPng} from './png-export.js?v=png1';
import {colorsFor,marks,palette} from './colors.js?v=organizer1';
import {organizerArtists,artistScope,memoItems} from './organizer.js?v=organizer1';
import {calendarPhotos,setRecapExcluded,memoCandidates,addToCalendar,dayMemos,affected,warning} from './memo-photos.js';
import {unlinkPhoto,categories, reminderOptions, validMemoryDate, shiftMonth, groupMemories, summaryDays, chooseCover, removeMemory, validateMemories,anniversaryOccurs,nextAnniversary} from './memories.js?v=organizer1';
import {jstDate} from './domain.js?v=ink1';
import {paperThemes,paperFor} from './paper.js?v=ink1';
import {monthGrid,recapLayout,paintRecap} from './recap.js?v=organizer1';
import {dataURL} from './storage.js?v=storage4';
import {button,inputField,selectField,emptyState,weekdays as weekLabels,weekRow} from './ui.js?v=organizer1';
export function memoryUI({root,t,esc,dateLabel,language,get,getLives,save,drawScreen,run,onExit,visibleArtists=names=>names}) {
  let month=jstDate().slice(0,7), day=jstDate(), artist='', screen='', seed, editing;
  let excluded=new Set(), overrides=new Map(), showNotes=false, showCredit=false;
  const defaultRecapTheme=()=>document.documentElement.dataset?.appTheme==='dark'?'ink':'#FFFFFF';
  let activePhoto='',coverPicking=false,recapDate='',recapTitle='',recapTheme,recapRatio='portrait';
  let selectedAnniversary='', shareStyle=null, cardReturn='anniversaries';
  let homeList=false, previewRequest=0, embedded=false, embeddedRoot='', photoReturn='', anniversaryReturn='anniversaries';
  let groupCache=null, dayReturn='';
  const btn=(key,action,value='',cls='soft',attrs='')=>button(t(key),cls,`data-memory="${esc(action)}" data-value="${esc(value)}" ${attrs}`);
  const accents=photo=>colorsFor(get().oshiColors,photo.artists,artist);
  const groups=()=>{
    const data=get();
    if(!groupCache||groupCache.data!==data||groupCache.month!==month||groupCache.artist!==artist)
      groupCache={data,month,artist,groups:groupMemories(calendarPhotos(data,month,artist),month)};
    return groupCache.groups;
  };
  const photoBy=id=>get().photos.find(p=>p.id===id);
  const dateText=date=>dateLabel(date,{dateStyle:'long'});
  const monthText=()=>dateLabel(month+'-01',{year:'numeric',month:'long'});
  const select=(name,keys,value,label,localize=t)=>selectField({name,keys,value,label:t(label),localize});
  const field=(name,label,value='',type='text',attrs='')=>inputField({name,label:t(label),value,type,attrs});
  const picture=(p,cls='',lazy=false)=>`<img class="${cls}" ${imageSource(p.src)} alt="${esc(p.category?t(p.category):p.title)}" decoding="async" ${lazy?'loading="lazy"':''} draggable="false">`;
  const hasBack=()=>!!screen;
  const navigationKey=()=>JSON.stringify([screen,
    ['day','photo','form'].includes(screen)?day:'',
    screen==='photo'?activePhoto:'',
    screen.startsWith('anniversary-')?selectedAnniversary:'']);
  const canOpenSettings=()=>!['form','anniversary'].includes(screen);
  const translate=(key,values)=>Object.entries(values).reduce((text,[k,value])=>text.replace('{'+k+'}',()=>value),t(key));
  const deltaText=days=>countLabel(days,t,language());
  const anniversaryBy=id=>get().anniversaries.find(a=>a.id===id);
  const anniversariesOn=date=>get().anniversaries.filter(a=>date===a.date||anniversaryOccurs(a,date));
  const liveBy=id=>getLives().find(l=>l.id===id);
  const liveText=l=>[l.name,dateText(l.date),l.time,...l.artists].filter(Boolean).join(' · ');
  const repaint=(transition='')=>{drawScreen(!transition,transition);};
  const design=recapDesign({root,t,select,btn,repaint,draw:drawRecap,getTheme:()=>recapTheme,setTheme:key=>{recapTheme=key||defaultRecapTheme();}});
  function start(live) {
    design.clear();
    month=(live?.date||jstDate()).slice(0,7);
    day=live?.date||jstDate();
    artist='';
    screen=live?'form':'';
    seed=live||null;
    homeList=false; embedded=!!live; embeddedRoot=live?'form':''; photoReturn=''; anniversaryReturn='anniversaries';
    editing=null;
    coverPicking=false;dayReturn='';
    decodedRecapImages.clear();
  }
  function openDay(date,returnTo='') {
    month=date.slice(0,7);
    day=date;
    screen='day';
    coverPicking=false;dayReturn=returnTo;
  }
  function startAnniversaryList(){
    start();homeList=true;screen='anniversaries';embedded=true;embeddedRoot=screen;
  }
  function openAnniversary(id) {
    if(anniversaryBy(id)) {screen='anniversaries';openDetails(id);}
    else screen='anniversaries';
  }
  const weekdays=()=>weekLabels(dateLabel);
  let listMode=false;
  let scopeData,scopeName,scope;
  function selectedScope(){
    if(scopeData!==get()||scopeName!==artist){scopeData=get();scopeName=artist;scope=artistScope(scopeData,scopeName);}
    return scope;
  }
  const matchesArtist=m=>selectedScope().owns(m.artist);
  function calendar() {
    const names=visibleArtists(organizerArtists(getLives(),get())).sort((a,b)=>a.localeCompare(b,language()));
    if(artist&&!names.includes(artist))artist='';
    const {days}=monthGrid(month),map=new Map(groups().map(g=>[g.date,g]));
    const shows=getLives().filter(l=>l.date?.startsWith(month)&&selectedScope().show(l)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    const memoDays=new Set(memoItems(get()).filter(matchesArtist).map(m=>m.date));
    return `<div class="mem-calendar">
      <div class="mem-header">
        <div class="month-head"><h1>${t('memories')}</h1>${button(t('oshi'),'soft','data-act="oshi"')}</div>
        <div class="seg live-switch">${['calendar','list'].map((key,i)=>btn(key,'memory-mode',key,listMode===!!i?'chosen':'',`aria-pressed="${listMode===!!i}"`)).join('')}</div>
        ${select('memory-artist',['',...names],artist,'artists',x=>x||t('all'))}
      </div>
      <div class="month-head"><h2>${monthText()}</h2><div>${button('‹','soft',`data-memory="month" data-value="-1" aria-label="${esc(t('prev'))}"`)} ${button('›','soft',`data-memory="month" data-value="1" aria-label="${esc(t('following'))}"`)}</div></div>
      ${listMode?`<div class="day-memos">${shows.map(l=>button([dateText(l.date),l.time,l.name].filter(Boolean).join(' · '),'soft',`data-memory="day" data-value="${esc(l.date)}" data-show="${esc(l.id)}"`)).join('')||emptyState(t('noMonthShows'))}</div>`:`${weekRow(dateLabel)}
      <div class="grid memory-grid">${'<span></span>'.repeat(days[0].cell)}${days.map(({date,number})=>{
        const artists=shows.filter(l=>l.date===date),group=map.get(date),anniversary=anniversariesOn(date).length>0;
        return `<button type="button" data-memory="day" data-value="${date}" aria-label="${esc(dateText(date)+(artists.length?' · '+t('showDays'):'')+(memoDays.has(date)?' · '+t('memoTab'):'')+(group?' · '+translate(group.photos.length===1?'photoCountOne':'photoCount',{n:new Intl.NumberFormat(language()).format(group.photos.length)}):'')+(anniversary?' · '+t('celebrateDay'):''))}">
          ${group?picture(group.cover,'',true)+marks(group.photos.flatMap(accents)):''}${!group&&artists.length?marks(colorsFor(get().oshiColors,artists.flatMap(l=>l.artists),artist))||'<i class="show-dot"></i>':''}${memoDays.has(date)?'<i class="memo-dot"></i>':''}<span class="memory-day-number">${number}</span>${group?.photos.length>1?`<b aria-label="${t('morePhotos')}">+${group.photos.length-1}</b>`:''}${anniversary?'<i class="anniversary-marker" aria-hidden="true"></i>':''}</button>`;
      }).join('')}</div>`}
      <div class="mem-calendar-actions">${btn('addMemories','add','','primary')}${btn('summary','summary')}${btn('anniversaries','anniversaries')}</div>
      ${map.size||listMode?'':emptyState(t('noMonth'))}</div>`;
  }
  function photoPicker(photos,action,selected='') {
    return `<div class="mem-thumbs">${photos.map((p,i)=>`<button type="button" ${p.memoEntry&&action==='open-photo'?`data-act="memo-open" data-attachment="${p.memoEntry.index}" data-value="${esc(p.memoEntry.memoId)}"`:`data-memory="${action}" data-value="${esc(p.id)}"`}
      aria-label="${esc(t(p.category)+' '+(i+1)+(selected===p.id?' · '+t('savedCover'):''))}" data-cover="${selected===p.id}" ${action==='open-photo'?'':`aria-pressed="${selected===p.id}"`}>
      ${picture(p,'',true)}<span>${esc(t(p.category))}</span>${selected===p.id?`<b>${t('savedCover')}</b>`:''}</button>`).join('')}</div>`;
  }
  function photoDay() {
    const group=groups().find(g=>g.date===day), photos=group?.photos||[];
    return `<div class="mem-day-head"><h1>${dateText(day)}</h1>
      ${photos.length>1?btn(coverPicking?'doneCover':'chooseDayCover','cover-mode'):''}</div>
      ${anniversariesOn(day).map(a=>btn('anniversaryCard','anniversary-details',a.id)+' <strong>'+esc(a.name)+'</strong>').join('')}
      ${dayMemos(get(),getLives(),day,t,photos,artist,items=>photoPicker(items,coverPicking?'cover':'open-photo',group.cover.id))}`;
  }
  function photoDetail() {
    const p=photoBy(activePhoto);
    if(!p) return photoDay();
    return `<h1>${dateText(p.date)}</h1><article class="memory-photo" data-photo-id="${esc(p.id)}">
      ${picture(p,'memory-photo-image')}<div>
      <small>${marks(accents(p))}${esc([t(p.category),...p.artists].join(' · '))}${p.received?' · '+t('received')+' '+dateText(p.received):''}</small>
      ${p.note?`<p class="notes">${esc(p.note)}</p>`:''}${p.credit?`<small>${t('credit')} · ${esc(p.credit)}</small>`:''}
      <div class="actions">${btn('cover','cover',p.id)}${btn('editMemory','edit',p.id)}${btn('addAnniversary','new-anniversary',p.id)}${btn('remove','remove',p.id,'danger')}</div>
      </div></article>`;
  }
  function editorFields(p,index) {
    const suffix='-'+index;
    return `<fieldset>
      ${picture(p,'memory-thumb')}
      ${field('date'+suffix,'memoryDate',p.date,'date','required')}
      ${select('liveId'+suffix,['',...getLives().map(l=>l.id)],p.liveId,'relatedLive',id=>id?liveText(liveBy(id)):t('noRelatedLive'))}
      ${field('received'+suffix,'received',p.received,'date')}
      ${field('artists'+suffix,'memoryArtists',p.artists.join(', '))}
      <div class="chips">${Object.keys(get().oshiColors||{}).filter(Boolean).map(name=>`<button type="button" class="soft" data-tag="${esc(name)}" data-index="${index}">${marks([get().oshiColors[name]])}${esc(name)}</button>`).join('')}</div>
      ${select('category'+suffix,categories,p.category,'memoryCategory')}
      ${inputField({name:'note'+suffix,label:t('notes'),value:p.note,multiline:true,attrs:'rows="2"'})}
      ${field('credit'+suffix,'credit',p.credit)}
    </fieldset>`;
  }
  function useCover(id){
    const photo=photoBy(id);
    if(!photo)return;
    overrides.set(photo.date,id);
    excluded.delete(photo.date);
  }
  function memoSource(){
    const entries=memoCandidates(get(),day,artist,seed?.id);
    const names=[...new Set(entries.map(e=>e.artist))];
    return `<details class="memo-source"><summary>${t('fromMemo')} · ${entries.length}</summary>
      ${entries.length?`<form data-memory-form="memo-source">
        ${names.length>1?select('source-artist',['',...names],'','artists',x=>x||t('all')):''}
        <div class="memo-photo-grid">${entries.map((e,i)=>`<label data-owner="${esc(e.artist)}">${picture(e,'',true)}<input type="checkbox" name="selected" value="${i}"><small>${esc(e.title)}</small></label>`).join('')}</div>
        <label class="memory-check"><input type="checkbox" name="firstCover">${t('firstCover')}</label>
        <button class="primary wide" type="submit" disabled>${t('calendarAdded')}</button></form>`:emptyState(t('noMemoImages'))}</details>`;
  }
  function photoForm() {
    return `<output id="memory-error" role="status"></output><h1>${t(editing?'editMemory':'addMemories')}</h1>
      ${editing?'':photoReturn==='anniversary-details'?dateText(anniversaryBy(selectedAnniversary).date):memoSource()}<form data-memory-form="photos">${editing?'':`<label>${t('pickPhotos')}<input required type="file" accept="image/*" multiple id="memory-files"></label>`}
      <p id="memory-loading" role="status" hidden>${t('loadingPhotos')}</p><div id="memory-drafts">${editing?editorFields(editing,0):''}</div>
      <button type="submit" class="primary wide" ${editing?'':'disabled'}>${t('memorySave')}</button></form>`;
  }
  function anniversaryList() {
    const today=jstDate(),items=orderedDates(get().anniversaries,today);
    return `<div class="mem-day-head anniversary-head"><h1>${t('anniversaries')}</h1>${btn('addAnniversary','new-anniversary','','primary')}</div>
      ${items.length?'':emptyState(t('noAnniversaries'))}
      ${items.map(a=>`<article class="card anniversary-row">
        <button type="button" class="record" data-memory="anniversary-details" data-value="${esc(a.id)}">
          <strong>${esc(a.name)}</strong><small>${dateText(anniversaryCount(a,today).target)}</small>
          <b class="anniversary-count">${deltaText(anniversaryCount(a,today).days)}</b>
        </button>${anniversaryActions(a,t)}</article>`).join('')}`;
  }
  function anniversaryForm() {
    const a=editing;
    return `<output id="memory-error" role="status"></output><h1>${t(a.id?'editAnniversary':'addAnniversary')}</h1>
      <form data-memory-form="anniversary">
      ${field('live-search','searchLiveDate','','search')}
      ${select('liveId',['',...getLives().map(l=>l.id)],a.liveId||'','selectLiveDate',id=>id?liveText(liveBy(id)):t('manualDate'))}
      <div id="anniversary-artists">${artistPicker(a.liveId)}</div>
      ${field('artist-name','artistName')}
      ${btn('titlePreset','anniversary-preset')}
      ${field('name','anniversaryName',a.name,'text','required maxlength="100"')}
      ${field('date','memoryDate',a.date,'date','required')}
      <output id="anniversary-count" role="status">${deltaText(anniversaryCount(a,jstDate()).days)}</output>
      <label class="memory-check"><input type="checkbox" name="yearly" ${a.yearly?'checked':''}> ${t('yearly')}</label>
      <label class="memory-check"><input type="checkbox" name="homePinned" ${a.homePinned?'checked':''}> ${t('pinAnniversary')}</label>
      ${select('reminder',reminderOptions,a.reminder,'reminder',x=>t(x==='none'?'noneReminder':x))}
      ${a.photoId?`<small>${t('originalPhoto')}</small>`:''}
      <button type="submit" class="primary wide">${t('memorySaveAnniversary')}</button></form>`;
  }
  function artistPicker(id) {
    const artists=liveBy(id)?.artists||[];
    return artists.length?select('preset-artist',['',...artists],'','artists',a=>a||t('artistName')):'';
  }
  function openDetails(id) {
    selectedAnniversary=id;
    const a=anniversaryBy(id);
    shareStyle={theme:'lilac',background:'',showDate:true,mode:'elapsed',...a.share};
    if(!nextAnniversary(a,jstDate()))shareStyle.mode='elapsed';
    cardReturn=screen==='day'?'day':'anniversaries';
    screen='anniversary-details';
  }
  function colorPanel(key,label,ink=false) {
    const attr=ink?'data-ink':'data-theme';
    const choices=ink?['#000000','#FFFFFF',...palette.filter(c=>c!=='#FFFFFF')]:palette;
    const saved=Object.entries(get().oshiColors||{});
    const chip=(value,name)=>`<button type="button" ${attr}="${value}" style="--chip:${paperThemes[value]?.paper||value}"
      aria-label="${esc(name)}" aria-pressed="${key===value}" title="${esc(name)}">${name!==value && !paperThemes[value]?esc(name):''}</button>`;
    const current=paperThemes[key]?.paper||key||'#000000';
    const custom=key&&!paperThemes[key]&&!choices.includes(key)&&!saved.some(([,color])=>color===key);
    return `<div class="paper-colors ${ink?'ink-panel':''}" role="group" aria-label="${t(label)}">
      <div class="paper-head"><strong>${t(label)}</strong>
        ${ink?`<button type="button" class="soft ink-auto" data-ink="" aria-pressed="${!key}">${t('autoInk')}</button>`:''}
        <label>${t('customColor')}<input type="color" name="${ink?'ink-color':'paper-color'}" class="${custom?'custom':''}" value="${current}"></label>
      </div>
      <div class="paper-swatches">${ink?'':Object.keys(paperThemes).map(k=>chip(k,t(k))).join('')}${choices.map(k=>chip(k,k)).join('')}</div>
      ${saved.length?`<div class="paper-artists" aria-label="${t('savedOshi')}">${saved.map(([name,color])=>chip(color,name||t('defaultColor'))).join('')}</div>`:''}
    </div>`;
  }
  function setInk(key) {
    if(screen==='recap')design.options.ink=key;
    else if(key) shareStyle.textColor=key;
    else delete shareStyle.textColor;
    const panel=root.querySelector('.ink-panel');
    panel.querySelectorAll('[data-ink]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ink===key)));
    panel.querySelector('input').classList.toggle('custom',!panel.querySelector('[aria-pressed=true]'));
    if(screen==='recap')drawRecap();else drawAnniversary();
  }
  function setPaper(key) {
    const panel=root.querySelector('.paper-colors');
    panel.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===key)));
    const picker=panel.querySelector('input');
    const value=paperThemes[key]?.paper||key;
    if(picker.value!==value.toLowerCase()) picker.value=value;
    picker.classList.toggle('custom',!panel.querySelector('[aria-pressed=true]'));
    if(screen==='recap') {recapTheme=key;drawRecap();}
    else {shareStyle.theme=key;drawAnniversary();}
  }
  function shareCard() {
    const photos=get().photos;
    const a=anniversaryBy(selectedAnniversary),live=liveBy(a.liveId);
    const canToggle=!!nextAnniversary(a,jstDate())&&a.date<jstDate();
    const preview='<img id="anniversary-card-image" hidden alt="" width="800" height="1000">';
    return `<output id="memory-error" role="status"></output>
      <div class="mem-day-head anniversary-head"><h1>${t('anniversaries')}</h1>${anniversaryActions(a,t,true)}</div>
      ${canToggle?`<button type="button" class="anniversary-toggle" data-memory="toggle-count">${preview}<small>${t('switchAnniversary')}</small></button>`:preview}
      <canvas id="anniversary-canvas" hidden width="800" height="1000"></canvas>
      <div class="mem-day-head">${btn('addMemories','anniversary-add','','soft')}<small>${dateText(a.date)}</small></div>
      <details class="anniversary-design"><summary>${t('designAnniversary')}</summary>
      ${colorPanel(shareStyle.theme,'cardColor')}
      <small id="tint-hint" ${shareStyle.background?'':'hidden'}>${t('photoTint')}</small>
      ${colorPanel(shareStyle.textColor,'cardInk',true)}
      ${canToggle?select('card-mode',['elapsed','countdown'],shareStyle.mode,'cardMode',t):''}
      ${select('card-background',['',...photos.map(p=>p.id)],shareStyle.background,'cardBackground',id=>{
        if(!id) return t('plainCard');
        const p=photoBy(id);
        return [dateText(p.date),t(p.category),...p.artists,'#'+(photos.indexOf(p)+1)].join(' · ');
      })}
      <label class="memory-check"><input type="checkbox" name="card-date" ${shareStyle.showDate?'checked':''}> ${t('cardShowDate')}</label>
      ${btn('saveCardStyle','save-card-style','','primary wide')}</details>
      ${live?`<small>${t('sourceLive')} · ${esc(liveText(live))}</small>`:''}
      ${a.photoId?btn('originalPhoto','linked',a.photoId):''}`;
  }
  function recap() {
    const g=groups().find(g=>g.date===recapDate);
    const picked=g&&summaryDays([g],excluded,overrides)[0]?.photo;
    const layout=recapLayout(month,recapRatio,design.options.gap), dates=new Set(groups().map(g=>g.date));
    const taps=layout.days.map(d=>`<button type="button"
      data-memory="${dates.has(d.date)?'recap-day':'recap-add'}" data-value="${d.date}" aria-label="${esc(dateText(d.date)+' · '+t(!dates.has(d.date)?'addMemories':excluded.has(d.date)?'showDay':'recapDay'))}"
      class="${excluded.has(d.date)?'recap-hidden':''}" ${recapDate===d.date?'aria-current="true"':''}
      style="left:${d.x/layout.width*100}%;top:${d.y/layout.height*100}%;width:${d.w/layout.width*100}%;height:${d.h/layout.height*100}%"></button>`).join('');
    return `<div class="recap-head"><h1>${t('summary')}</h1></div>
      <output id="memory-error" role="status"></output>
      <div class="recap-sheet" data-crop="${design.options.adjust}"><canvas id="memory-canvas" width="${layout.width}" height="${layout.height}" aria-label="${t('summary')}"></canvas><div class="recap-taps" ${design.options.adjust?'hidden':''}>${taps}</div></div>
      <small class="recap-hint">${t(design.options.adjust?'wallpaperDrag':'recapHint')}</small>
      ${g?`<section id="recap-day-editor" class="recap-editor"><div class="mem-day-head"><h2>${dateText(g.date)}</h2>
        ${g.photos.length?btn(excluded.has(g.date)?'showDay':'hideDay','recap-toggle',g.date):''}</div>
        <small>${t('recapChoose')}</small>
        <div class="recap-choices">${g.photos.map((p,i)=>`<div class="recap-choice">
          <button type="button" data-memory="recap-cover" data-value="${esc(p.id)}" aria-pressed="${p.id===picked?.id}" aria-label="${esc(t('cover')+' '+(i+1))}" ${p.recapExcluded?'disabled':''}>
            ${picture(p,'',true)}${p.id===picked?.id?'<b>★</b>':''}</button>
          ${btn(p.recapExcluded?'restorePhoto':'omitPhoto','recap-exclude',p.id,'text')}
        </div>`).join('')}</div>
        <div class="actions">${btn('addMemories','recap-add',g.date)}${btn('doneCover','recap-done')}</div>${dayMemos(get(),getLives(),g.date,t,g.photos,artist)}</section>`:''}
      <section class="recap-controls">
      ${design.controls(`
      ${field('recap-title','recapTitle',recapTitle,'text','maxlength="42"')}
      ${select('recap-ratio',['portrait','square'],recapRatio,'recapRatio')}
      <div class="recap-switches"><label class="memory-check"><input type="checkbox" name="memory-notes" ${showNotes?'checked':''}> ${t('showNotes')}</label>
      <label class="memory-check"><input type="checkbox" name="memory-credit" ${showCredit?'checked':''}> ${t('showCredit')}</label></div>
      `,colorPanel(recapTheme,'recapBackground'),colorPanel(design.options.ink,'cardInk',true))}
      <p id="memory-summary-empty" hidden>${t('summaryEmpty')}</p>
      <button type="button" data-memory="png" class="primary" disabled>${t('savePng')}</button>
       <div id="recap-save-preview" hidden><small>${t('pngHold')}</small><img alt="${esc(t('summary'))}" class="png-save-preview"></div></section>`;
  }
  function render() {
    return `<div class="memory-panel">${({day:photoDay,photo:photoDetail,form:photoForm,anniversaries:anniversaryList,anniversary:anniversaryForm,'anniversary-details':shareCard,recap}[screen]||calendar)()}</div>`;
  }
  async function imageFrom(src) {
    src=await resolveImage(src);
    const image=new Image();
    // onload works even where Image.decode is missing or rejects a usable image.
    await new Promise((resolve,reject)=>{
      image.onload=()=>image.naturalWidth&&image.naturalHeight?resolve():reject(Error('image'));
      image.onerror=()=>reject(Error('image'));
      image.src=src;
    });
    return image;
  }
  const decodedRecapImages=new Map();
  async function saveRecapChange(next) {
    const png=root.querySelector('[data-memory=png]');
    if(png){
      ++previewRequest;
      png.disabled=true;
      root.querySelector('#recap-save-preview').hidden=true;
    }
    try {await save(next);}
    catch(error){
      if(png?.isConnected)await drawRecap();
      throw error;
    }
  }
  async function drawRecap() {
    const canvas=root.querySelector('#memory-canvas');
    if(!canvas) return;
    const request=++previewRequest,items=summaryDays(groups(),excluded,overrides);
    const background=design.background(),hasContent=!!(items.length||background);
    design.attach(canvas);
    const currentSources=new Set(items.map(item=>item.photo.src));
    for(const source of decodedRecapImages.keys()) if(!currentSources.has(source)) decodedRecapImages.delete(source);
    const exportButton=root.querySelector('[data-memory=png]');
    exportButton.disabled=true;
    root.querySelector('#recap-save-preview').hidden=true;
    root.querySelector('#memory-summary-empty').hidden=hasContent;
    try {
      const entries=new Map(await Promise.all(items.map(async item=>{
        const src=item.photo.src;
        if(!decodedRecapImages.has(src)) {
          const pending=imageFrom(src).catch(err=>{if(decodedRecapImages.get(src)===pending) decodedRecapImages.delete(src);throw err;});
          decodedRecapImages.set(src,pending);
        }
        return [item.date,{...item,image:await decodedRecapImages.get(src)}];
      })));
      if(request!==previewRequest||!canvas.isConnected) return;
      paintRecap(canvas,recapLayout(month,recapRatio,design.options.gap),{entries,background,...design.options,title:recapTitle.trim(),theme:recapTheme,
        subtitle:[month.replace('-','.'),artist].filter(Boolean).join('  /  '),weekdays:weekdays(),showNotes,showCredit});
      exportButton.disabled=!hasContent;
      root.querySelector('#memory-error').textContent='';
    } catch {
      if(request===previewRequest&&canvas.isConnected) root.querySelector('#memory-error').textContent=t('memoryImageError');
    }
  }
  let cardRequest=0;
  function downloadCanvas(canvas,filename) {
    const error=root.querySelector('#memory-error');
    if(error) error.textContent='';
    exportPng(canvas,filename,{
      onPreview:data=>{
        const fallback=root.querySelector('#recap-save-preview');
        if(fallback) {
          fallback.querySelector('img').src=data;
          fallback.hidden=false;
        }
      },
      onError:()=>{if(error?.isConnected) error.textContent=t('pngSaveError');}
    });
  }
  async function drawAnniversary() {
    const canvas=root.querySelector('#anniversary-canvas');
    if(!canvas) return;
    const a=anniversaryBy(selectedAnniversary), preview=root.querySelector('#anniversary-card-image');
    const request=++cardRequest;
    const {countdown,target,days}=anniversaryCount(a,jstDate(),shareStyle.mode);
    const date=shareStyle.showDate&&target?dateText(target):'';
    const number=countdown&&days<0?translate(days===-1?'nextDaysOne':'nextDays',{n:new Intl.NumberFormat(language()).format(-days)}):deltaText(days);
    const background=photoBy(shareStyle.background);
    preview.setAttribute('aria-busy','true');
    const c=canvas.getContext('2d');
    let image;
    try { if(background) image=await imageFrom(background.src); } catch {}
    if(request!==cardRequest||!canvas.isConnected) return;
    const {width,height}=canvas;
    const theme=shareStyle.theme, paper=paperFor(theme);
    const tint=paper.frame||paper.paper;
    c.fillStyle=theme==='lilac'?'#e8ddf7':tint;c.fillRect(0,0,width,height);
    const ink=shareStyle.textColor||(image?'#FFFFFF':theme==='lilac'?'#29143f':paper.contrast||paper.ink);
    const picker=root.querySelector('[name=ink-color]');
    if(picker && picker.value!==ink.toLowerCase()) picker.value=ink;
    if(image) {
      const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      c.drawImage(image,(width-w)/2,(height-h)/2,w,h);
      const darkText=paperFor(ink).contrast==='#fff';
      if(theme==='lilac'&&!darkText) c.fillStyle='rgba(30,18,42,.70)';
      else {
        c.fillStyle=tint+'88';c.fillRect(0,0,width,height);
        c.fillStyle=darkText?'rgba(255,255,255,.65)':'rgba(0,0,0,.55)';
      }
      c.fillRect(0,0,width,height);
    }
    c.fillStyle=ink;
    c.textAlign='center';
    c.textBaseline='middle';
    c.font='600 44px system-ui';
    const lines=[''];
    for(const char of a.name) {
      const i=lines.length-1;
      if(c.measureText(lines[i]+char).width>680) lines.push(char);
      else lines[i]+=char;
    }
    lines.forEach((line,i)=>c.fillText(line,width/2,(countdown?260:320)+(i-(lines.length-1)/2)*Math.min(55,300/lines.length)));
    c.font='700 88px system-ui';
    if(countdown&&days<0){
      c.font='600 34px system-ui';
      c.fillText(t('nextAnniversary'),width/2,436,680);
      c.font='700 88px system-ui';
    }
    c.fillText(deltaText(days),width/2,535,680);
    c.font='34px system-ui';
    if(date) c.fillText(date,width/2,665,680);
    preview.src=canvas.toDataURL('image/png');
    preview.alt=[a.name,number,date].filter(Boolean).join(' · ');
    preview.hidden=false;
    preview.setAttribute('aria-busy','false');
  }
  let modeSaving;
  function setCountMode(mode){
    if(modeSaving)return;
    const id=selectedAnniversary, picker=root.querySelector('[name=card-mode]');
    const preview=root.querySelector('#anniversary-card-image');
    preview.setAttribute('aria-busy','true');
    picker.disabled=true;
    modeSaving=run(async()=>{
      const data=get();
      await save({...data,anniversaries:data.anniversaries.map(a=>a.id===id?
        {...a,share:{showDate:true,background:'',...a.share,mode}}:a)});
      if(selectedAnniversary===id)shareStyle.mode=mode;
    }).finally(()=>{
      modeSaving=null;
      picker.disabled=false;
      picker.value=shareStyle.mode;
      if(preview.isConnected)drawAnniversary();
    });
  }
  let drafts=[];
  function readPhotoFields(form,draft,i) {
    const values=new FormData(form);
    return {...draft,...Object.fromEntries(['date','received','category','note','credit','liveId'].map(k=>[k,String(values.get(k+'-'+i)||'').trim()])),
      artists:[...new Set(String(values.get('artists-'+i)||'').split(/[,、，]/).map(a=>a.trim()).filter(Boolean))]};
  }
  root.addEventListener('change',async e=>{
    const input=e.target;
    if(input.name==='liveId' && input.form?.dataset.memoryForm==='anniversary') {
      const live=liveBy(input.value);
      if(live) input.form.elements.date.value=live.date;
      root.querySelector('#anniversary-artists').innerHTML=artistPicker(input.value);
      updateCount(input.form);
    }
    if(input.name==='card-mode'){setCountMode(input.value);return;}
    if(input.name==='card-background'||input.name==='card-date') {
      if(input.name==='card-background') {
        shareStyle.background=input.value;
        root.querySelector('#tint-hint').hidden=!input.value;
      }
      if(input.name==='card-date') shareStyle.showDate=input.checked;
      drawAnniversary();
    }
    if(input.form?.dataset.memoryForm==='photos'&&input.name.startsWith('liveId-')){
      const field=input.form.elements.namedItem(input.name.replace('liveId-','artists-'));
      if(!field.value.trim())field.value=(liveBy(input.value)?.artists||[]).join(', ');
    }
    if(input.form?.dataset.memoryForm==='memo-source'){
      if(input.name==='source-artist')for(const label of input.form.querySelectorAll('[data-owner]')){
        label.hidden=!!input.value&&label.dataset.owner!==input.value;
        if(label.hidden)label.querySelector('input').checked=false;
      }
      input.form.querySelector('[type=submit]').disabled=!input.form.querySelector('[name=selected]:checked');
    }
    if(input.name==='memory-artist') {artist=input.value; repaint();}
    if(input.id==='rd-file'||input.name?.startsWith('rd-')){await design.change(input);return;}
    if(input.name==='recap-ratio') {recapRatio=input.value;repaint();}
    if(input.name==='memory-notes') {showNotes=input.checked;drawRecap();}
    if(input.name==='memory-credit') {showCredit=input.checked;drawRecap();}
    if(input.id!=='memory-files') return;
    const form=input.form, submit=form.querySelector('[type=submit]'), files=[...input.files];
    const error=root.querySelector('#memory-error'), target=form.querySelector('#memory-drafts'), loading=form.querySelector('#memory-loading');
    const prev=++previewRequest;
    const fromCard=photoReturn==='anniversary-details';
    const date=fromCard?anniversaryBy(selectedAnniversary).date:day;
    const artists=!fromCard&&artist?[artist]:(seed?.artists||[]);
    submit.disabled=true; target.replaceChildren(); error.textContent=''; drafts=[];
    loading.hidden=!files.length;
    if(!files.length) return;
    try {
      const photos=await Promise.all(files.map(async file=>{
        const src=await dataURL(file);
        const p={id:crypto.randomUUID(),src,date,received:'',category:'concertPhoto',artists,cover:false,
          note:'',credit:'',liveId:seed?.id||''};
        validateMemories({photos:[p],anniversaries:[]});
        await imageFrom(src);
        return p;
      }));
      if(prev!==previewRequest||!form.isConnected) return;
      drafts=photos;
      target.innerHTML=photos.map(editorFields).join('');
      submit.disabled=false;
    } catch {
      if(prev===previewRequest&&form.isConnected) error.textContent=t('memoryImageError');
    } finally {
      if(prev===previewRequest&&form.isConnected) loading.hidden=true;
    }
  });
  function updateCount(form) {
    const date=form.elements.date.value;
    root.querySelector('#anniversary-count').textContent=validMemoryDate(date)?deltaText(anniversaryCount({...editing,date,yearly:form.elements.yearly.checked},jstDate()).days):'';
  }
  root.addEventListener('input',e=>{
    const input=e.target;
    if(input.dataset?.rd){design.update(input);return;}
    if(input.name==='ink-color') {setInk(input.value.toUpperCase());return;}
    if(input.name==='paper-color') {setPaper(input.value.toUpperCase());return;}
    if(input.name==='recap-title') {recapTitle=input.value;drawRecap();return;}
    if(input.form?.dataset.memoryForm!=='anniversary') return;
    if(input.name==='date'||input.name==='yearly') updateCount(input.form);
    if(input.name==='live-search') {
      const query=input.value.trim().toLocaleLowerCase();
      const choice=input.form.elements.liveId;
      for(const option of choice.options) {
        option.hidden=!!(option.value&&!option.selected&&!liveText(liveBy(option.value)).toLocaleLowerCase().includes(query) &&
          !liveBy(option.value).date.includes(query));
      }
    }
  });
  root.addEventListener('submit',e=>{
    const form=e.target, kind=form.dataset.memoryForm;
    if(!kind) return;
    e.preventDefault();
    run(async()=>{
      const data=get();
      if(kind==='memo-source'){
        const fields=new FormData(form),entries=memoCandidates(data,day,artist,seed?.id);
        const chosen=fields.getAll('selected').map(i=>entries[Number(i)]);
        if(!chosen.length)return;
        const {next,cover}=addToCalendar(data,chosen,fields.has('firstCover'));
        await save(validateMemories(next,isReference));
        if(cover)useCover(cover);
        seed=null;drafts=[];
        if(photoReturn==='recap'){screen='recap';recapDate=day;}
        else {openDay(day,dayReturn);if(embedded&&embeddedRoot==='form')embeddedRoot='day';}
        repaint('back');return;
      }
      if(kind==='anniversary') {
        const fields=new FormData(form), name=String(fields.get('name')).trim();
        if(!name) {form.elements.name.value='';form.elements.name.reportValidity();return;}
        const a={...editing,id:editing.id||crypto.randomUUID(),name,date:String(fields.get('date')),liveId:String(fields.get('liveId')||''),yearly:fields.has('yearly'),homePinned:fields.has('homePinned'),reminder:String(fields.get('reminder'))};
        const next={...data,anniversaries:[...data.anniversaries.filter(x=>x.id!==a.id).map(x=>a.homePinned&&x.homePinned?{...x,homePinned:false}:x),a]};
        await save(validateMemories(next,isReference));
        screen=anniversaryReturn==='anniversary-details'?'anniversary-details':'anniversaries';
        if(embedded&&embeddedRoot==='anniversary') embeddedRoot=screen;
      } else {
        const photos=(editing?[editing]:drafts).map((p,i)=>readPhotoFields(form,p,i));
        if(!photos.length||photos.some(p=>!validMemoryDate(p.date))) return;
        let nextPhotos=[...data.photos.filter(p=>!photos.some(x=>x.id===p.id)),...photos];
        if(editing?.cover&&editing.date!==photos[0].date) nextPhotos=chooseCover(nextPhotos,editing.id);
        const moved=editing&&(editing.liveId!==photos[0].liveId||(!editing.liveId&&editing.date!==photos[0].date));
        const linked=moved?affected(data,[editing.id]):[];
        if(linked.length&&!confirm(t('moveLive')+warning(linked,t)))return;
        await save(validateMemories({...linked.length?unlinkPhoto(data,editing.id):data,photos:nextPhotos},isReference));
        if(photoReturn==='anniversary-details'){
          screen=photoReturn;drafts=[];seed=null;
          repaint('back');return;
        }
        if(photoReturn==='recap'){
          screen='recap';drafts=[];seed=null;
          if(groups().some(g=>g.date===day)) recapDate=day;
          repaint('back');return;
        }
        if(artist && !selectedScope().photo(photos[0])) artist='';
        openDay(photos[0].date,['day','photo'].includes(photoReturn)?dayReturn:'');
        if(embedded&&embeddedRoot==='form') embeddedRoot='day';
        seed=null;
      }
      repaint();
    });
  });
  root.addEventListener('click',async e=>{
    if(modeSaving){await modeSaving;if(!e.target.isConnected)return;}
    const ink=e.target.closest('[data-ink]');
    if(ink) {setInk(ink.dataset.ink);return;}
    const swatch=e.target.closest('[data-theme]');
    if(swatch) {setPaper(swatch.dataset.theme);return;}
    const tag=e.target.closest('[data-tag]');
    if(tag) {
      tag.form.elements['artists-'+tag.dataset.index].value=tag.dataset.tag;
      return;
    }
    const b=e.target.closest('[data-memory]');
    if(!b) return;
    const {memory,value}=b.dataset;
    if(memory.startsWith('rd-')){design.action(memory,value);return;}
    switch(memory) {
      case 'back':
        if(screen==='recap'){decodedRecapImages.clear();design.clear();}
        if(embedded&&screen===embeddedRoot) {embedded=false;embeddedRoot='';seed=null;onExit(screen==='anniversaries'&&homeList);return;}
        screen=({form:photoReturn,anniversary:anniversaryReturn,'anniversary-details':cardReturn,day:dayReturn,photo:'day',recap:'',anniversaries:''})[screen]||'';
        seed=null;
        if(embedded&&!screen) {embedded=false;embeddedRoot='';onExit();return;}
        repaint('back');return;
      case 'memory-mode': listMode=value==='list';break;
      case 'add': photoReturn=screen;if(screen!=='day'&&screen!=='photo') day=month===jstDate().slice(0,7)?jstDate():month+'-01'; seed=liveBy(value)||null;editing=null;screen='form';break;
      case 'day': openDay(value);repaint('forward');if(b.dataset.show) [...root.querySelectorAll('[data-act=day-memo]')].find(el=>el.dataset.value===b.dataset.show)?.closest('section')?.scrollIntoView({block:'center'});return;
      case 'open-photo': activePhoto=value;screen='photo';break;
      case 'cover-mode': coverPicking=!coverPicking;break;
      case 'month': month=shiftMonth(month,Number(value));break;
      case 'edit': photoReturn=screen;editing=photoBy(value);seed=null;screen='form';break;
      case 'remove': if(confirm(t('confirmImage')+warning(affected(get(),[value]),t))) run(async()=>{await save(removeMemory(get(),value));screen='day';repaint();});return;
      case 'anniversaries': screen='anniversaries';break;
      case 'linked': { const p=photoBy(value); if(p){artist='';openDay(p.date,cardReturn==='day'?'':'anniversaries');} break; }
      case 'anniversary-details': openDetails(value);break;
      case 'anniversary-preset': {
        const form=b.form || root.querySelector('[data-memory-form=anniversary]');
        const name=form.elements['artist-name'].value.trim()||form.elements['preset-artist']?.value||liveBy(form.elements.liveId.value)?.artists[0];
        form.elements.name.value=(name?translate('metTitle',{artist:name}):t('genericMetTitle')).slice(0,100);
        form.elements.name.focus();
        return;
      }
      case 'toggle-count': setCountMode(shareStyle.mode==='elapsed'?'countdown':'elapsed');return;
      case 'anniversary-add':
        photoReturn=screen;
        seed=liveBy(anniversaryBy(selectedAnniversary).liveId)||null;
        editing=null;screen='form';break;
      case 'save-card-style': run(async()=>{
        await save({...get(),anniversaries:get().anniversaries.map(a=>a.id===selectedAnniversary?{...a,share:{...shareStyle}}:a)});
        root.querySelector('.anniversary-design').open=false;
      });return;
      case 'new-anniversary': anniversaryReturn=screen||'anniversaries';editing={photoId:value,name:'',date:photoBy(value)?.date||jstDate(),yearly:true,reminder:'none'};screen='anniversary';break;
      case 'edit-anniversary': anniversaryReturn=screen||'anniversaries';editing=get().anniversaries.find(a=>a.id===value);screen='anniversary';break;
      case 'remove-anniversary': if(confirm(t('removeAnniversary'))) run(async()=>{await save({...get(),anniversaries:get().anniversaries.filter(a=>a.id!==value)});repaint();});return;
      case 'summary': excluded=new Set();overrides=new Map();decodedRecapImages.clear();showNotes=showCredit=false;
        recapDate='';recapTitle='';recapTheme=defaultRecapTheme();recapRatio='portrait';await design.load();if(!b.isConnected)return;screen='recap';break;
      case 'recap-add':
        photoReturn='recap';day=value;editing=null;seed=null;drafts=[];
        screen='form';repaint('forward');return;
      case 'recap-day': {
        recapDate=value;repaint();
        const editor=root.querySelector('#recap-day-editor');
        editor?.scrollIntoView({block:'nearest'});
        editor?.querySelector('button')?.focus({preventScroll:true});
        return;
      }
      case 'recap-toggle': excluded.has(value)?excluded.delete(value):excluded.add(value);break;
      case 'recap-exclude': run(async()=>{
        const photo=groups().find(g=>g.date===recapDate)?.photos.find(p=>p.id===value);
        if(!photo)return;
        await saveRecapChange(setRecapExcluded(get(),photo,!photo.recapExcluded));repaint();
      });return;
      case 'recap-cover':
      case 'cover': run(async()=>{
        const photo=groups().flatMap(g=>g.photos).find(p=>p.id===value)||photoBy(value);
        if(!photo)return;
        const entry=photo.memoEntry||{photo};
        const {next,cover}=addToCalendar(get(),[entry],true);
        await saveRecapChange(validateMemories(next,isReference));
        useCover(cover);coverPicking=false;
        if(screen==='photo')screen='day';
        repaint();
      });return;
      case 'recap-done': recapDate='';break;
      case 'png': {
        const canvas=root.querySelector('#memory-canvas');
        const filename='oshi-ticket-'+month+'.png';
        downloadCanvas(canvas,filename);
        return;
      }
      default:return;
    }
    repaint();
  });
  function startForArtist(name,id) {
    start();artist=name;
    if(id){openAnniversary(id);embedded=true;embeddedRoot=screen;}
  }
  function startAnniversary(live) {
    start();
    editing={photoId:'',liveId:live.id,name:'',date:live.date,yearly:true,reminder:'none'};
    screen='anniversary';embedded=true;embeddedRoot='anniversary';
  }
  function refreshDate() {
    const form=root.querySelector('[data-memory-form=anniversary]');
    if(form) updateCount(form);
    else if(screen==='anniversaries') repaint();
    else if(screen.startsWith('anniversary-')) drawAnniversary();
  }
  return {useCover,matchesArtist,selectedArtist:()=>artist,render,start,startAnniversaryList,startForArtist,startAnniversary,drawAnniversary,drawRecap,openAnniversary,refreshDate,hasBack,navigationKey,canOpenSettings};
}
