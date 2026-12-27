import {esc} from './ui.js?v=organizer1';
import {calendarDayDifference,dueAnniversaries,nextAnniversary} from './memories.js?v=organizer1';

export function countLabel(days,t,lang){
  if(!days)return t('countToday');
  const key=(days>0?'countSince':'countUntil')+(Math.abs(days)===1?'One':'');
  return t(key).replace('{n}',new Intl.NumberFormat(lang).format(Math.abs(days)));
}

export function anniversaryCount(a,today,mode=a.share?.mode){
  const next=nextAnniversary(a,today);
  const countdown=mode==='countdown'&&!!next&&a.date<today;
  const target=countdown?next:a.date;
  return {countdown,target,days:calendarDayDifference(target,today)};
}

export function orderedDates(items,today){
  const due=new Set(dueAnniversaries(items,today));
  const rank=a=>a.homePinned?0:nextAnniversary(a,today)===today?1:due.has(a)?2:3;
  const when=a=>nextAnniversary(a,today);
  return [...items].sort((a,b)=>rank(a)-rank(b)||
    Number(!when(a))-Number(!when(b))||when(a).localeCompare(when(b))||
    b.date.localeCompare(a.date));
}

export function homeAnniversary(items,date,t){
  const [a]=orderedDates(items,date);
  if(!a)return '';
  const count=countLabel(anniversaryCount(a,date).days,t,document.documentElement.lang);
  return `<button type="button" class="card anniversary-home" data-act="anniversary-today">
    <span><small>${t('anniversaries')}</small><strong>${esc(a.name)}</strong></span>
    <b>${count}</b><span aria-hidden="true">›</span></button>`;
}

export function anniversaryActions(a,t,editableOnly=false){
  const icon=(action,key,path)=>`<button type="button" class="icon" data-memory="${action}" data-value="${esc(a.id)}" aria-label="${esc(t(key)+' · '+a.name)}">
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg></button>`;
  return `<div class="anniversary-actions">${icon('edit-anniversary','editAnniversary','M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4')}
    ${editableOnly?'':icon('remove-anniversary','remove','M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7')}</div>`;
}
