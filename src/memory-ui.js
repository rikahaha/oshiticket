import {categories, reminderOptions, validMemoryDate, shiftMonth, firstOf, groupMemories, summaryDays, chooseCover, removeMemory, validateMemories,anniversaryOccurs,nextAnniversary,calendarDayDifference} from './memories.js?v=3cab2f7';
import {jstDate} from './domain.js?v=3cab2f7';
import {dataURL} from './storage.js?v=3cab2f7';

export function memoryUI({root,t,esc,dateLabel,language,get,getLives,save,drawScreen,run}) {
  let month=jstDate().slice(0,7), day=jstDate(), artist='', screen='', seed, editing, photoMenu='';
  let excluded=new Set(), overrides=new Map(), showNotes=false, showCredit=false;
  let selectedAnniversary='', shareStyle=null, cardReturn='anniversaries';
  let press, suppressClick=false, previewRequest=0;
  const btn=(key,action,value='',cls='soft')=>`<button type="button" class="${cls}" data-memory="${action}" data-value="${esc(value)}">${esc(t(key))}</button>`;
  const groups=()=>groupMemories(get().photos,month,artist);
  const photoBy=id=>get().photos.find(p=>p.id===id);
  const dateText=date=>dateLabel(date,{dateStyle:'long'});
  const monthText=()=>dateLabel(month+'-01',{year:'numeric',month:'long'});
  const select=(name,keys,value,label,localize=t)=>`<label>${t(label)}<select name="${name}">${keys.map(k=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(localize(k))}</option>`).join('')}</select></label>`;
  const field=(name,label,value='',type='text',attrs='')=>`<label>${t(label)}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const picture=(p,cls='')=>`<img class="${cls}" src="${esc(p.src)}" alt="${esc(t(p.category))}" decoding="async" draggable="false">`;
  const back=()=>btn('back','back');
  const translate=(key,values)=>Object.entries(values).reduce((text,[k,value])=>text.replace('{'+k+'}',()=>value),t(key));
  const deltaText=days=>{
    if(days===0) return t('countToday');
    const n=new Intl.NumberFormat(language()).format(Math.abs(days));
    const key=days>0?'countSince':'countUntil';
    return translate(key+(Math.abs(days)===1?'One':''),{n});
  };
  const anniversaryBy=id=>get().anniversaries.find(a=>a.id===id);
  const anniversariesOn=date=>get().anniversaries.filter(a=>date===a.date||anniversaryOccurs(a,date));
  const liveBy=id=>getLives().find(l=>l.id===id);
  const liveText=l=>[l.name,dateText(l.date),l.time,...l.artists].filter(Boolean).join(' · ');
  const repaint=()=>{drawScreen();};
  function start(live) {
    month=(live?.date||jstDate()).slice(0,7);
    day=live?.date||jstDate();
    artist='';
    screen=live?'form':'';
    seed=live||null;
    editing=null;
    photoMenu='';
  }
  function openDay(date) {
    month=date.slice(0,7);
    day=date;
    screen='day';
    photoMenu='';
  }
  function openAnniversary(id) {
    const a=get().anniversaries.find(a=>a.id===id);
    const p=a && photoBy(a.photoId);
    if(p) openDay(p.date);
    else screen='anniversaries';
  }
  function calendar() {
    const first=firstOf(month), offset=(first.getUTCDay()+6)%7;
    const days=(Date.parse(shiftMonth(month,1)+'-01')-first.getTime())/86400000;
    const map=new Map(groups().map(g=>[g.date,g]));
    const names=[...new Set(get().photos.flatMap(p=>p.artists))].sort((a,b)=>a.localeCompare(b,language()));
    return `<h1>${t('memories')}</h1>
      <div class="actions">${btn('addMemories','add')}${btn('anniversaries','anniversaries')}${btn('summary','summary')}</div>
      ${select('memory-artist',['',...names],artist,'artists',x=>x||t('all'))}
      <div class="month-head"><h2>${monthText()}</h2><div>${btn('prev','month','-1')} ${btn('following','month','1')}</div></div>
      <div class="week">${Array.from({length:7},(_,i)=>`<span>${dateLabel('2026-12-'+(14+i),{weekday:'short'})}</span>`).join('')}</div>
      <div class="grid memory-grid">${'<span></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>{
        const date=month+'-'+String(i+1).padStart(2,'0'), group=map.get(date), anniversary=anniversariesOn(date).length>0;
        return `<button type="button" data-memory="day" data-value="${date}" aria-label="${esc(dateText(date)+(group?' · '+group.photos.length:'')+(anniversary?' · '+t('celebrateDay'):''))}">
          ${group?picture(group.cover):''}<span>${i+1}</span>${group?.photos.length>1?`<b aria-label="${t('morePhotos')}">+${group.photos.length-1}</b>`:''}${anniversary?'<i class="anniversary-marker" aria-hidden="true"></i>':''}</button>`;
      }).join('')}</div>${map.size?'':`<p class="empty">${t('noMonth')}</p>`}`;
  }
  function photoDay() {
    const photos=groups().find(g=>g.date===day)?.photos||[];
    return `<div class="actions">${back()}${btn('addMemories','add')}</div><h1>${dateText(day)}</h1>
      ${anniversariesOn(day).map(a=>btn('anniversaryCard','anniversary-details',a.id)+' <strong>'+esc(a.name)+'</strong>').join('')}
      ${photos.map(p=>`<article class="memory-photo" data-photo-id="${esc(p.id)}">
        ${picture(p,'memory-photo-image')}
        <div><small>${esc([t(p.category),...p.artists].join(' · '))}${p.received?' · '+t('received')+' '+dateText(p.received):''}</small>
        ${p.cover?`<small>${t('savedCover')}</small>`:''}
        ${p.note?`<p class="notes">${esc(p.note)}</p>`:''}
        ${p.credit?`<small>${t('credit')} · ${esc(p.credit)}</small>`:''}
        <div class="actions">${btn(photoMenu===p.id?'closeActions':'memoryActions','photo-menu',p.id)}</div>
        ${photoMenu===p.id?`<div class="actions">
          ${btn('cover','cover',p.id)}${btn('editMemory','edit',p.id)}${btn('addAnniversary','new-anniversary',p.id)}${btn('remove','remove',p.id,'danger')}
        </div>`:''}</div>
      </article>`).join('')||`<p class="empty">${t('noMemories')}</p>`}`;
  }
  function editorFields(p,index) {
    const suffix='-'+index;
    return `<fieldset>
      ${picture(p,'memory-thumb')}
      ${field('date'+suffix,'memoryDate',p.date,'date','required')}
      ${field('received'+suffix,'received',p.received,'date')}
      ${field('artists'+suffix,'memoryArtists',p.artists.join(', '))}
      ${select('category'+suffix,categories,p.category,'memoryCategory')}
      <label>${t('notes')}<textarea name="note${suffix}" rows="2">${esc(p.note)}</textarea></label>
      ${field('credit'+suffix,'credit',p.credit)}
    </fieldset>`;
  }
  function photoForm() {
    return `<output id="memory-error" role="status"></output>${back()}<h1>${t(editing?'editMemory':'addMemories')}</h1>
      <form data-memory-form="photos">${editing?'':`<label>${t('pickPhotos')}<input required type="file" accept="image/*" multiple id="memory-files"></label>`}
      <div id="memory-drafts">${editing?editorFields(editing,0):''}</div>
      <button type="submit" class="primary" ${editing?'':'disabled'}>${t('memorySave')}</button></form>`;
  }
  function anniversaryList() {
    return `<div class="actions">${back()}${btn('addAnniversary','new-anniversary')}</div><h1>${t('anniversaries')}</h1>
      ${[...get().anniversaries].sort((a,b)=>a.date.localeCompare(b.date)).map(a=>`<article class="round-card">
        <strong>${esc(a.name)}</strong><small>${dateText(a.date)} · ${deltaText(calendarDayDifference(a.date,jstDate()))}</small>
        ${btn('anniversaryCard','anniversary-details',a.id)}
        <div class="actions">${a.photoId?btn('originalPhoto','linked',a.photoId):''}${btn('editAnniversary','edit-anniversary',a.id)}
        ${btn('remove','remove-anniversary',a.id,'danger')}</div></article>`).join('')}`;
  }
  function anniversaryForm() {
    const a=editing;
    return `<output id="memory-error" role="status"></output>${back()}<h1>${t(a.id?'editAnniversary':'addAnniversary')}</h1>
      <form data-memory-form="anniversary">
      ${field('live-search','searchLiveDate','','search')}
      ${select('liveId',['',...getLives().map(l=>l.id)],a.liveId||'','selectLiveDate',id=>id?liveText(liveBy(id)):t('manualDate'))}
      <div id="anniversary-artists">${artistPicker(a.liveId)}</div>
      ${field('artist-name','artistName')}
      ${btn('titlePreset','anniversary-preset')}
      ${field('name','anniversaryName',a.name,'text','required maxlength="100"')}
      ${field('date','memoryDate',a.date,'date','required')}
      <output id="anniversary-count" role="status">${deltaText(calendarDayDifference(a.date,jstDate()))}</output>
      <label class="memory-check"><input type="checkbox" name="yearly" ${a.yearly?'checked':''}> ${t('yearly')}</label>
      ${select('reminder',reminderOptions,a.reminder,'reminder',x=>t(x==='none'?'noneReminder':x))}
      ${a.photoId?`<small>${t('originalPhoto')}</small>`:''}
      <button type="submit" class="primary">${t('memorySaveAnniversary')}</button></form>`;
  }
  function artistPicker(id) {
    const artists=liveBy(id)?.artists||[];
    return artists.length?select('preset-artist',['',...artists],'','artists',a=>a||t('artistName')):'';
  }
  function openDetails(id) {
    selectedAnniversary=id;
    cardReturn=screen==='day'?'day':'anniversaries';
    screen='anniversary-details';
  }
  function anniversaryDetails() {
    const a=anniversaryBy(selectedAnniversary), today=jstDate(), next=nextAnniversary(a,today);
    const live=liveBy(a.liveId);
    return `<div class="actions">${back()}</div><h1>${esc(a.name)}</h1>
      <p class="anniversary-count">${deltaText(calendarDayDifference(a.date,today))}</p>
      <small>${dateText(a.date)}</small>
      ${next?`<p>${t('nextAnniversary')} · ${dateText(next)} · ${deltaText(calendarDayDifference(next,today))}</p>`:''}
      ${live?`<small>${t('sourceLive')} · ${esc(liveText(live))}</small>`:''}
      <div class="actions">${btn('shareAnniversary','share-anniversary')}${btn('editAnniversary','edit-anniversary',a.id)}
      ${a.photoId?btn('originalPhoto','linked',a.photoId):''}</div>`;
  }
  function shareCard() {
    const photos=get().photos;
    const screenshot=screen==='anniversary-screenshot';
    return `<output id="memory-error" role="status"></output>${screenshot?'':back()}
      ${screenshot?'':`<h1>${t('shareAnniversary')}</h1>`}
      <img id="anniversary-card-image" hidden alt="" width="800" height="1000">
      <canvas id="anniversary-canvas" hidden width="800" height="1000"></canvas>
      ${screenshot?`<div class="actions">${back()}</div>`:`
      ${select('card-mode',['elapsed','countdown'],shareStyle.mode,'cardMode',t)}
      ${select('card-background',['',...photos.map(p=>p.id)],shareStyle.background,'cardBackground',id=>{
        if(!id) return t('plainCard');
        const p=photoBy(id);
        return [dateText(p.date),t(p.category),...p.artists,'#'+(photos.indexOf(p)+1)].join(' · ');
      })}
      <label class="memory-check"><input type="checkbox" name="card-date" ${shareStyle.showDate?'checked':''}> ${t('cardShowDate')}</label>
      <div class="actions"><button type="button" class="primary" data-memory="share-png" disabled>${t('savePng')}</button>
      ${btn('saveCardStyle','save-card-style')}${btn('screenshotCard','screenshot')}</div>`}`;
  }
  function recap() {
    return `<output id="memory-error" role="status"></output>${back()}<h1>${t('summary')}</h1>
      <label class="memory-check"><input type="checkbox" name="memory-notes" ${showNotes?'checked':''}> ${t('showNotes')}</label>
      <label class="memory-check"><input type="checkbox" name="memory-credit" ${showCredit?'checked':''}> ${t('showCredit')}</label>
      <details><summary>${monthText()}</summary>${groups().map(g=>`<div class="round-card">
        <label class="memory-check"><input type="checkbox" name="memory-include" value="${g.date}" ${excluded.has(g.date)?'':'checked'}> ${t('includeDay')} · ${dateText(g.date)}</label>
        ${g.photos.length>1?`<label>${t('summaryCover')}<select name="memory-summary-cover" data-date="${g.date}">${g.photos.map((p,i)=>`<option value="${esc(p.id)}" ${(overrides.get(g.date)||g.cover.id)===p.id?'selected':''}>${i+1} · ${t(p.category)} ${esc(p.artists.join(' / '))}</option>`).join('')}</select></label>`:''}</div>`).join('')}</details>
      <canvas id="memory-canvas" hidden aria-label="${t('summary')}"></canvas>
      <p id="memory-summary-empty" hidden>${t('summaryEmpty')}</p>
      <button type="button" data-memory="png" class="primary" disabled>${t('savePng')}</button>`;
  }
  function render() {
    return `<div class="memory-panel ${screen==='anniversary-screenshot'?'memory-screenshot':''}">${({day:photoDay,form:photoForm,anniversaries:anniversaryList,anniversary:anniversaryForm,'anniversary-details':anniversaryDetails,'anniversary-share':shareCard,'anniversary-screenshot':shareCard,recap}[screen]||calendar)()}</div>`;
  }
  async function imageFrom(src) {
    const image=new Image();
    image.src=src;
    await image.decode();
    return image;
  }
  function fit(ctx,text,width) {
    if(ctx.measureText(text).width<=width) return text;
    const chars=[...text];
    while(chars.length&&ctx.measureText(chars.join('')+'…').width>width) chars.pop();
    return chars.join('')+'…';
  }
  async function drawRecap() {
    const canvas=root.querySelector('#memory-canvas');
    if(!canvas) return;
    const request=++previewRequest, items=summaryDays(groups(),excluded,overrides);
    const exportButton=root.querySelector('[data-memory=png]');
    exportButton.disabled=true;
    canvas.hidden=true;
    root.querySelector('#memory-summary-empty').hidden=!!items.length;
    if(!items.length) return;
    try {
      const images=await Promise.all(items.map(i=>imageFrom(i.photo.src)));
      if(request!==previewRequest||!canvas.isConnected) return;
      const size=260, margin=24, stride=size+margin, height=size+110, cols=Math.min(3,items.length);
      canvas.width=margin+cols*stride;
      canvas.height=125+Math.ceil(items.length/cols)*height;
      const c=canvas.getContext('2d');
      c.fillStyle='#f5effb'; c.fillRect(0,0,canvas.width,canvas.height);
      c.fillStyle='#332448'; c.font='bold 32px system-ui'; c.fillText(fit(c,t('summary'),canvas.width-48),24,48);
      c.font='20px system-ui'; c.fillText(fit(c,[monthText(),artist].filter(Boolean).join(' · '),canvas.width-48),24,78);
      for(const [i,item] of items.entries()) {
        const x=margin+(i%cols)*stride,y=100+Math.floor(i/cols)*height,image=images[i];
        const side=Math.min(image.naturalWidth,image.naturalHeight);
        c.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,x,y,size,size);
        c.font='bold 17px system-ui'; c.fillText(dateLabel(item.date,{month:'short',day:'numeric'}),x,y+size+24);
        c.font='15px system-ui';
        if(showNotes) c.fillText(fit(c,item.photo.note.replace(/\s+/g,' '),size),x,y+size+46);
        if(showCredit) c.fillText(fit(c,item.photo.credit.replace(/\s+/g,' '),size),x,y+size+67);
      }
      canvas.hidden=false;
      exportButton.disabled=false;
    } catch {
      if(request===previewRequest&&canvas.isConnected) root.querySelector('#memory-error').textContent=t('memoryImageError');
    }
  }
  let cardRequest=0;
  function downloadCanvas(canvas,filename) {
    canvas.toBlob(blob=>{
      if(!blob) return;
      const url=URL.createObjectURL(blob), anchor=document.createElement('a');
      anchor.href=url;anchor.download=filename;anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'image/png');
  }
  async function drawAnniversary() {
    const canvas=root.querySelector('#anniversary-canvas');
    if(!canvas) return;
    const a=anniversaryBy(selectedAnniversary), preview=root.querySelector('#anniversary-card-image');
    const saveButton=root.querySelector('[data-memory=share-png]');
    const request=++cardRequest;
    const today=jstDate(), next=nextAnniversary(a,today);
    const countdown=shareStyle.mode==='countdown';
    const target=countdown?next:a.date;
    const date=shareStyle.showDate&&target?dateText(target):'';
    const days=target?(countdown?calendarDayDifference(target,today):calendarDayDifference(a.date,today)):null;
    const number=days===null?t('countdownEnded'):deltaText(days);
    const background=photoBy(shareStyle.background);
    if(saveButton) saveButton.disabled=true;
    const c=canvas.getContext('2d');
    let image;
    try { if(background) image=await imageFrom(background.src); } catch {}
    if(request!==cardRequest||!canvas.isConnected) return;
    const {width,height}=canvas;
    c.fillStyle='#e8ddf7';c.fillRect(0,0,width,height);
    if(image) {
      const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      c.drawImage(image,(width-w)/2,(height-h)/2,w,h);
      c.fillStyle='rgba(30,18,42,.70)';c.fillRect(0,0,width,height);
    }
    c.fillStyle=image?'#fff':'#29143f';
    c.textAlign='center';
    c.textBaseline='middle';
    c.font='600 44px system-ui';
    const lines=[''];
    for(const char of a.name) {
      const i=lines.length-1;
      if(c.measureText(lines[i]+char).width>680) lines.push(char);
      else lines[i]+=char;
    }
    lines.forEach((line,i)=>c.fillText(line,width/2,320+(i-(lines.length-1)/2)*55));
    c.font='700 88px system-ui';
    c.fillText(number,width/2,535,680);
    c.font='34px system-ui';
    if(date) c.fillText(date,width/2,665,680);
    preview.src=canvas.toDataURL('image/png');
    preview.alt=[a.name,number,date].filter(Boolean).join(' · ');
    preview.hidden=false;
    if(saveButton) saveButton.disabled=false;
  }
  let drafts=[];
  function readPhotoFields(form,draft,i) {
    const values=new FormData(form);
    return {...draft,...Object.fromEntries(['date','received','category','note','credit'].map(k=>[k,String(values.get(k+'-'+i)||'').trim()])),
      artists:[...new Set(String(values.get('artists-'+i)||'').split(/[,、，]/).map(a=>a.trim()).filter(Boolean))]};
  }
  root.addEventListener('change',async e=>{
    const input=e.target;
    if(input.name==='liveId') {
      const live=liveBy(input.value);
      if(live) input.form.elements.date.value=live.date;
      root.querySelector('#anniversary-artists').innerHTML=artistPicker(input.value);
      updateCount(input.form);
    }
    if(input.name==='card-mode'||input.name==='card-background'||input.name==='card-date') {
      if(input.name==='card-mode') shareStyle.mode=input.value;
      if(input.name==='card-background') shareStyle.background=input.value;
      if(input.name==='card-date') shareStyle.showDate=input.checked;
      drawAnniversary();
    }
    if(input.name==='memory-artist') {artist=input.value; repaint();}
    if(input.name==='memory-include') {
      input.checked?excluded.delete(input.value):excluded.add(input.value);
      drawRecap();
    }
    if(input.name==='memory-summary-cover') {overrides.set(input.dataset.date,input.value); drawRecap();}
    if(input.name==='memory-notes') {showNotes=input.checked;drawRecap();}
    if(input.name==='memory-credit') {showCredit=input.checked;drawRecap();}
    if(input.id!=='memory-files') return;
    const form=input.form, submit=form.querySelector('[type=submit]'), files=[...input.files];
    const error=root.querySelector('#memory-error'), target=form.querySelector('#memory-drafts');
    const prev=++previewRequest;
    submit.disabled=true; target.replaceChildren(); error.textContent=''; drafts=[];
    if(!files.length) return;
    try {
      const photos=await Promise.all(files.map(async file=>{
        const src=await dataURL(file);
        const p={id:crypto.randomUUID(),src,date:day,received:'',category:'concertPhoto',artists:seed?.artists||[],cover:false,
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
    }
  });
  function updateCount(form) {
    const date=form.elements.date.value;
    root.querySelector('#anniversary-count').textContent=validMemoryDate(date)?deltaText(calendarDayDifference(date,jstDate())):'';
  }
  root.addEventListener('input',e=>{
    const input=e.target;
    if(input.form?.dataset.memoryForm!=='anniversary') return;
    if(input.name==='date') updateCount(input.form);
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
      if(kind==='anniversary') {
        const fields=new FormData(form), name=String(fields.get('name')).trim();
        if(!name) {form.elements.name.value='';form.elements.name.reportValidity();return;}
        const a={...editing,id:editing.id||crypto.randomUUID(),name,date:String(fields.get('date')),liveId:String(fields.get('liveId')||''),yearly:fields.has('yearly'),reminder:String(fields.get('reminder'))};
        const next={...data,anniversaries:[...data.anniversaries.filter(x=>x.id!==a.id),a]};
        await save(validateMemories(next));
        screen='anniversaries';
      } else {
        const photos=(editing?[editing]:drafts).map((p,i)=>readPhotoFields(form,p,i));
        if(!photos.length||photos.some(p=>!validMemoryDate(p.date))) return;
        let nextPhotos=[...data.photos.filter(p=>!photos.some(x=>x.id===p.id)),...photos];
        if(editing?.cover&&editing.date!==photos[0].date) nextPhotos=chooseCover(nextPhotos,editing.id);
        await save(validateMemories({...data,photos:nextPhotos}));
        openDay(photos[0].date);
      }
      repaint();
    });
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-memory]');
    if(!b) return;
    const {memory,value}=b.dataset;
    switch(memory) {
      case 'back':
        screen=({form:seed?'':'day',anniversary:'anniversaries','anniversary-details':cardReturn,'anniversary-share':'anniversary-details','anniversary-screenshot':'anniversary-share',day:'',recap:'',anniversaries:''})[screen]||'';
        seed=null; break;
      case 'add': if(screen!=='day') day=month===jstDate().slice(0,7)?jstDate():month+'-01'; seed=null;editing=null;screen='form';break;
      case 'day': openDay(value);break;
      case 'month': month=shiftMonth(month,Number(value));break;
      case 'photo-menu': photoMenu=photoMenu===value?'':value;break;
      case 'edit': editing=photoBy(value);seed=null;screen='form';break;
      case 'cover': run(async()=>{await save({...get(),photos:chooseCover(get().photos,value)});repaint();});return;
      case 'remove': if(confirm(t('confirmImage'))) run(async()=>{await save(removeMemory(get(),value));repaint();});return;
      case 'anniversaries': screen='anniversaries';break;
      case 'linked': { const p=photoBy(value); if(p){artist='';openDay(p.date);} break; }
      case 'anniversary-details': openDetails(value);break;
      case 'anniversary-preset': {
        const form=b.form || root.querySelector('[data-memory-form=anniversary]');
        const name=form.elements['artist-name'].value.trim()||form.elements['preset-artist']?.value||liveBy(form.elements.liveId.value)?.artists[0];
        form.elements.name.value=(name?translate('metTitle',{artist:name}):t('genericMetTitle')).slice(0,100);
        form.elements.name.focus();
        return;
      }
      case 'share-anniversary': {
        const a=anniversaryBy(selectedAnniversary);
        shareStyle={background:'',showDate:true,mode:'elapsed',...a.share};
        screen='anniversary-share';
        break;
      }
      case 'screenshot': screen='anniversary-screenshot';break;
      case 'save-card-style': run(async()=>{
        await save({...get(),anniversaries:get().anniversaries.map(a=>a.id===selectedAnniversary?{...a,share:{...shareStyle}}:a)});
        screen='anniversary-details';
        repaint();
      });return;
      case 'share-png': downloadCanvas(root.querySelector('#anniversary-canvas'),'oshi-ticket-anniversary.png');return;
      case 'new-anniversary': editing={photoId:value,name:'',date:photoBy(value)?.date||jstDate(),yearly:true,reminder:'none'};screen='anniversary';break;
      case 'edit-anniversary': editing=get().anniversaries.find(a=>a.id===value);screen='anniversary';break;
      case 'remove-anniversary': if(confirm(t('removeAnniversary'))) run(async()=>{await save({...get(),anniversaries:get().anniversaries.filter(a=>a.id!==value)});repaint();});return;
      case 'summary': excluded=new Set();overrides=new Map();showNotes=showCredit=false;screen='recap';break;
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
  function cancelPress() {
    if(press) clearTimeout(press.timer);
    press=null;
  }
  root.addEventListener('pointerdown',e=>{
    const card=e.target.closest('.memory-photo');
    if(!e.isPrimary||e.pointerType==='mouse'||!card||e.target.closest('button,img')) return;
    cancelPress();
    press={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
      photoMenu=card.dataset.photoId;
      suppressClick=true;
      repaint();
      setTimeout(()=>{suppressClick=false;},700);
    },550)};
  });
  root.addEventListener('pointermove',e=>{
    if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10) cancelPress();
  });
  window.addEventListener('pointerup',cancelPress);
  window.addEventListener('pointercancel',cancelPress);
  window.addEventListener('scroll',cancelPress,true);
  root.addEventListener('click',e=>{
    if(suppressClick&&e.target.closest('.memory-panel')) {e.stopImmediatePropagation();e.preventDefault();suppressClick=false;}
  },true);
  function startAnniversary(live) {
    start();
    editing={photoId:'',liveId:live.id,name:'',date:live.date,yearly:true,reminder:'none'};
    screen='anniversary';
  }
  function refreshDate() {
    const form=root.querySelector('[data-memory-form=anniversary]');
    if(form) updateCount(form);
    else if(['anniversary-details','anniversaries'].includes(screen)) repaint();
    else if(screen.startsWith('anniversary-')) drawAnniversary();
  }
  return {render,start,startAnniversary,drawAnniversary,drawRecap,openAnniversary,refreshDate};
}
