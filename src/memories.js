import {validateOrganizer} from './organizer.js?v=organizer1';
import {validTheme} from './paper.js?v=ink1';
import {validateColors,valid as validColor} from './colors.js?v=organizer1';
export const categories = ['cheki','concertPhoto','fanPhoto'];
export const reminderOptions = ['none','sameDay','dayBefore'];
export const emptyMemories = () => ({photos:[],anniversaries:[]});
export const validMemoryDate = date => typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date;
const isImage = src => typeof src==='string' && /^data:image\/(?:jpeg|png|gif|webp|avif|bmp|heic|heif);base64,[a-z\d+/]+={0,2}$/i.test(src);
export function validateMemories(data, stored = () => false) {
  if (!Array.isArray(data?.photos)||!Array.isArray(data?.anniversaries)) throw Error('memories');
  validateColors(data.oshiColors);
  if(data.calendarColors!==undefined){
    const prefs=data.calendarColors;
    if(!prefs||typeof prefs!=='object'||Array.isArray(prefs)||Object.entries(prefs).some(([key,value])=>
      key==='follow'?typeof value!=='boolean':!['ticket','showDays','sale','lottery','draw','payment','pickup'].includes(key)||!validColor(value)))throw Error('calendarColors');
  }
  validateOrganizer(data, stored);
  const photos = new Set(), anniversaries = new Set();
  for (const p of data.photos) {
    if (!p || typeof p.id!=='string'||!p.id||photos.has(p.id)||!validMemoryDate(p.date)||
      (p.received&&!validMemoryDate(p.received))||!['received','note','credit','liveId'].every(k=>typeof p[k]==='string')||
      typeof p.cover!=='boolean'||!categories.includes(p.category)||(!stored(p.src)&&!isImage(p.src))||
      !Array.isArray(p.artists)||p.artists.some(a=>typeof a!=='string')) throw Error('photo');
    photos.add(p.id);
  }
  for (const a of data.anniversaries) {
    if (!a || typeof a.id!=='string'||!a.id||anniversaries.has(a.id)||!validMemoryDate(a.date)||
      typeof a.name!=='string'||!a.name.trim()||typeof a.yearly!=='boolean'||!reminderOptions.includes(a.reminder)||
      typeof a.photoId!=='string'||(a.photoId&&!photos.has(a.photoId))||
      (a.liveId!==undefined&&typeof a.liveId!=='string')||
      (a.share!==undefined&&(!a.share||typeof a.share.showDate!=='boolean'||typeof a.share.background!=='string'||
        (a.share.textColor!==undefined&&!validColor(a.share.textColor))||
        (a.share.theme!==undefined&&!validTheme(a.share.theme))||
        (a.share.mode!==undefined&&!['elapsed','countdown'].includes(a.share.mode))||
        (a.share.background&&!photos.has(a.share.background))))) throw Error('anniversary');
    anniversaries.add(a.id);
  }
  return data;
}
export const firstOf = month => new Date(month+'-01T00:00Z');
export function shiftMonth(month, amount) {
  const d=firstOf(month);
  d.setUTCMonth(d.getUTCMonth()+amount);
  return d.toISOString().slice(0,7);
}
export function groupMemories(photos,month,artist='') {
  const groups=new Map();
  for(const p of photos) {
    if(p.date.slice(0,7)!==month || (artist&&!p.artists.includes(artist))) continue;
    if(!groups.has(p.date)) groups.set(p.date,[]);
    groups.get(p.date).push(p);
  }
  return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([date,photos])=>({
    date,photos,cover:photos.find(p=>p.cover)||photos[0]
  }));
}
export function summaryDays(groups, excluded, overrides) {
  return groups.filter(g=>!excluded.has(g.date)).map(g=>{
    const available=g.photos.filter(p=>!p.recapExcluded);
    const photo=available.find(p=>p.id===overrides.get(g.date))||
      available.find(p=>p.id===g.cover.id)||available[0];
    return {date:g.date,photo};
  }).filter(item=>item.photo);
}
export function chooseCover(photos,id) {
  const photo=photos.find(p=>p.id===id);
  return photo ? photos.map(p=>p.date===photo.date?{...p,cover:p.id===id}:p) : photos;
}
export function unlinkPhoto(data,id) {
  if(!data.memos)return data;
  return {...data,memos:data.memos.map(m=>m.photoIds?.includes(id)?{...m,photoIds:m.photoIds.filter(x=>x!==id)}:m)};
}
export function removeMemory(data,id) {
  return {...unlinkPhoto(data,id),photos:data.photos.filter(p=>p.id!==id),anniversaries:data.anniversaries.map(a=>({ ...a,photoId:a.photoId===id?'':a.photoId,
    ...(a.share?.background===id?{share:{...a.share,background:''}}:{}) }))};
}
export function dueAnniversaries(anniversaries,today) {
  const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
  return anniversaries.filter(a=>{
    if(a.reminder==='none') return false;
    return anniversaryOccurs(a,today) || (a.reminder==='dayBefore' && anniversaryOccurs(a,tomorrow));
  });
}

export function calendarDayDifference(start,today) {
  return Math.round((Date.parse(today)-Date.parse(start))/86400000);
}
function anniversaryInYear(date,year) {
  const candidate=String(year).padStart(4,'0')+date.slice(4);
  return validMemoryDate(candidate)?candidate:candidate.slice(0,8)+'28';
}
export function anniversaryOccurs(anniversary,date) {
  return date>=anniversary.date && (anniversary.yearly
    ? date===anniversaryInYear(anniversary.date,Number(date.slice(0,4))) : date===anniversary.date);
}
export function nextAnniversary(anniversary,today) {
  if(today<=anniversary.date) return anniversary.date;
  if(!anniversary.yearly) return '';
  const year=Number(today.slice(0,4));
  const candidate=anniversaryInYear(anniversary.date,year);
  return candidate>=today?candidate:anniversaryInYear(anniversary.date,year+1);
}
