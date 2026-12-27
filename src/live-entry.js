import {esc,button} from './ui.js?v=organizer1';
const prefKey='oshi-live-fields-v1',prefix='oshi-live-draft-v1:';
const defaults={artists:true,venue:true,doors:true,time:true,end:false,price:false,admissionPerk:true,artistSchedule:true,announcement:true,official:false,saleUrl:true,platform:true,sale:true,saleEnd:true,lotteryStart:true,deadline:true,result:true,payment:true,paymentUrl:true,pickupStart:false,pickupEnd:false,pickupUrl:false,notes:true,attachments:true,linkReminder:false};
let prefs={...defaults};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(prefKey)||'{}'));}catch{/* storage unavailable */}
export const visible=k=>prefs[k]!==false;
const action=(t,k,act,id='')=>button(t(k),'soft',`data-act="${act}" data-id="${esc(id)}"`);
export function preferences(t){
 return `<details class="entry-prefs"><summary>${t('liveFields')}</summary><p class="muted">${t('fieldsHint')}</p>${Object.keys(defaults).map(k=>`<label><input type="checkbox" data-pref="${k}" ${visible(k)?'checked':''}>${t(k)}</label>`).join('')}${action(t,'colorDefault','reset-fields')}<output role="status"></output></details>`;
}
export function savePrefs(el,reset=false){
 const next=reset?{...defaults}:{...prefs,[el.dataset.pref]:el.checked};
 const panel=el.closest('.entry-prefs');
 try{localStorage.setItem(prefKey,JSON.stringify(next));prefs=next;}
 finally{for(const box of panel.querySelectorAll('[data-pref]'))box.checked=visible(box.dataset.pref);}
}
export function applyFields(main,t){
 const form=main.querySelector('#live-form');
 if(!form)return;
 const hidden=new Set();
 for(const el of main.querySelectorAll('#live-form [name],.announcement-result [name],[data-optional]')){
   const key=el.dataset.optional||el.name.replace(/-\d+$/,'');
   const block=el.dataset.optional?el:el.closest('label');
   if(!block)continue;
   if(['saleLinkText','salePeriodText'].includes(key)){block.hidden=true;continue;}
   if(visible(key)||main.querySelector('[data-show-field="'+key+'"][hidden]'))continue;
   block.hidden=true;block.dataset.concealed=key;hidden.add(key);
 }
 const more=form.querySelector('.entry-more');
 for(const k of hidden)if(!more.querySelector('[data-show-field="'+k+'"]'))
   more.insertAdjacentHTML('beforeend',button('+ '+t(k),'soft',`data-act="show-field" data-show-field="${k}"`));
 more.hidden=!more.querySelector('[data-show-field]:not([hidden])');
}
export function reveal(main,k){
 for(const node of main.querySelectorAll('[data-concealed]'))if(node.dataset.concealed===k)node.hidden=false;
 const more=main.querySelector('.entry-more');
 if(!more)return;
 for(const b of more.querySelectorAll('[data-show-field]'))if(b.dataset.showField===k)b.hidden=true;
 more.hidden=!more.querySelector('[data-show-field]:not([hidden])');
}
export function draftList(t,active=''){
 const items=[];
 try{
  for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i);
   if(!k.startsWith(prefix)||k===prefix+active)continue;
   try{const d=JSON.parse(localStorage.getItem(k));if(d.id&&Array.isArray(d.values))items.push(d);}catch{/* skip damaged record */}
  }
 }catch{return '';}
 if(!items.length)return '';
 const rows=items.sort((a,b)=>b.updated-a.updated).map(d=>`<article><strong>${esc(d.title||t('add'))}</strong><small>${esc(new Date(d.updated).toLocaleString())}</small><div class="actions">${action(t,'resumeDraft','resume-draft',d.id)}${action(t,'clearDraft','delete-draft',d.id)}</div></article>`);
 return `<section class="draft-banner"><strong>${t('drafts')} · ${rows.length}</strong>${rows[0]}${rows.length>1?`<details><summary>${t('moreDrafts')}</summary>${rows.slice(1).join('')}</details>`:''}</section>`;
}
const controls=main=>[...main.querySelectorAll('#announcement-text,#live-form :is(input,textarea,select),#announcement-form :is(input,textarea,select)')].filter(el=>el.id!=='copy-source');
export function storeDraft(main,id,artists,parsed,review){
 const values=controls(main).map(el=>[el.name||el.id,el.value,el.checked,!!el.dataset.manual]);
 const raw=main.querySelector('#announcement-text').value;
 const title=main.querySelector('#live-form [name=name]').value||raw.trim().split('\n')[0].slice(0,64);
 const data={id,title,artists,parsed,review,values,updated:Date.now(),scroll:window.scrollY,
   batch:!!main.querySelector('#announcement-form'),count:main.querySelector('#appearances').children.length,
   expanded:!main.querySelector('#announcement-panel').hidden,
   details:[...main.querySelectorAll('#live-form details,.preview-fields')].map(d=>d.open),
   shown:[...main.querySelectorAll('[data-show-field][hidden]')].map(b=>b.dataset.showField)};
 localStorage.setItem(prefix+id,JSON.stringify(data));
}
export const readDraft=id=>JSON.parse(localStorage.getItem(prefix+id));
export const removeDraft=id=>{if(id)localStorage.removeItem(prefix+id);};
export function fillDraft(main,d){
 const fields=controls(main);
 if(fields.length!==d.values.length||fields.some((el,i)=>(el.name||el.id)!==d.values[i][0]))throw Error('draft');
 fields.forEach((el,i)=>{
   const [,value,checked,manual]=d.values[i];
   el.value=value;if(el.type==='checkbox')el.checked=checked;
   if(manual)el.dataset.manual='1';
 });
 main.querySelectorAll('#live-form details,.preview-fields').forEach((node,i)=>node.open=d.details[i]);
 for(const k of d.shown)reveal(main,k);
}
