import { validDate } from './announcement.js';
import { methods, nodes, roundTemplate } from './domain.js';

export const IMPORT_FORMAT = 'oshiticket-live-import';
export const MAX_IMPORT_SIZE = 512 * 1024;
export const MAX_EVENTS = 200;
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const dateTime = value => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && validDate(value.slice(0,10)) && time.test(value.slice(11));
const publicFields = ['name','date','doors','time','venue','announcement','official','price','admissionPerk'];
const roundFields = ['name','method','platform','saleUrl',...nodes];
const appearanceFields = ['artist','stage','appearanceTime','meetTime'];
const allowed = (value, keys, warnings) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('smartInvalid');
  if (Object.keys(value).some(key=>!keys.includes(key))) warnings.add('smartIgnored');
};
const str = value => {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length>10000) throw Error('smartInvalid');
  return value.trim();
};
const array = value => {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length>MAX_EVENTS) throw Error('smartInvalid');
  return value;
};
export function validPublicLink(value) {
  if(!value)return true;
  try { const url=new URL(value); return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password; }
  catch { return false; }
}
export const looksLikeImport = raw => /^[\s\uFEFF]*(?:\{|\[\s*(?:\{|\[|\]|\"|-?\d|true\b|false\b|null\b)|```(?:json\b|\s*[\[{]))/i.test(raw);
export function parseLiveImport(raw, resolveArtist = name=>name) {
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > MAX_IMPORT_SIZE) throw Error('smartTooLarge');
  const json=raw.trim().replace(/^```(?:json)?\s*\n?([\s\S]*?)\n?\s*```$/i,'$1');
  let data;
  try { data=JSON.parse(json); } catch { throw Error('smartInvalid'); }
  const warnings=new Set();
  allowed(data,['format','version','events'],warnings);
  if(data.format!==IMPORT_FORMAT||data.version!==1)throw Error('smartVersion');
  if(!Array.isArray(data.events))throw Error('smartInvalid');
  if(data.events.length>MAX_EVENTS)throw Error('smartTooLarge');
  const events=data.events.map((input,index)=>{
    try {
      allowed(input,[...publicFields,'artists','appearances','rounds'],warnings);
      const show=Object.fromEntries(publicFields.map(k=>[k,str(input[k])]));
      if(!show.name||(show.date&&!validDate(show.date))||[show.time,show.doors].some(v=>v&&!time.test(v))
        ||(show.doors&&show.time&&show.doors>show.time)||![show.announcement,show.official].every(validPublicLink))throw Error('smartInvalid');
      const appearances=array(input.appearances).map(a=>{
        allowed(a,appearanceFields,warnings);
        const row=Object.fromEntries(appearanceFields.map(k=>[k,str(a[k])]));
        if(!row.artist)throw Error('smartInvalid');
        row.artist=resolveArtist(row.artist);
        return row;
      });
      const artists=[...new Set([...array(input.artists).map(str).filter(Boolean).map(resolveArtist),...appearances.map(a=>a.artist)])];
      const rounds=array(input.rounds).map(r=>{
        allowed(r,roundFields,warnings);
        const row=Object.fromEntries(roundFields.map(k=>[k,str(r[k])]));
        row.method ||= 'unspecified';
        if(!methods.includes(row.method)||!validPublicLink(row.saleUrl)||nodes.some(k=>row[k]&&!dateTime(row[k]))
          ||(row.sale&&row.saleEnd&&row.sale>row.saleEnd)||(row.lotteryStart&&row.deadline&&row.lotteryStart>row.deadline))throw Error('smartInvalid');
        return row;
      });
      return {...show,artists,appearances,rounds};
    } catch { throw Error('smartInvalid:'+ (index+1)); }
  });
  return {events,warnings:[...warnings]};
}
export function asReviewRow(show){
  const {rounds,artists,...fields}=show;
  const [first,...extraRounds]=rounds;
  const slots=[...fields.appearances,...artists.filter(a=>!fields.appearances.some(s=>s.artist===a)).map(artist=>({artist,stage:'',appearanceTime:'',meetTime:''}))];
  return {...fields,appearances:slots,smart:true,roundName:first?.name||'',method:first?.method||'unspecified',platform:first?.platform||'',saleUrl:first?.saleUrl||'',
    ...Object.fromEntries(nodes.map(k=>[k,first?.[k]||''])),extraRounds};
}
const norm = value => (value||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
export function classifyImport(candidate, existing) {
  const name=norm(candidate.name), date=candidate.date||'', start=candidate.time||'', venue=norm(candidate.venue);
  const compatible=existing.filter(row=>norm(row.name)===name&&(!date||!row.date||row.date===date)&&(!start||!row.time||row.time===start));
  const exact=compatible.filter(row=>date&&row.date===date&&start===(row.time||'')&&venue===norm(row.venue)&&(start||venue));
  if(exact.length===1)return {kind:'duplicate',match:exact[0]};
  if(exact.length>1||compatible.length>1)return {kind:'possible',match:null};
  if(compatible.length===1)return {kind:'possible',match:compatible[0]};
  return {kind:'new',match:null};
}
// Merge public blanks only; do not infer or rewrite personal ticket state.
export function fillMissingLive(existing,candidate) {
  const next={...existing};
  for(const k of publicFields.filter(k=>k!=='name'&&k!=='date'))if(!next[k]&&candidate[k])next[k]=candidate[k];
  if(!next.date&&candidate.date)next.date=candidate.date;
  if(next.doors&&next.time&&next.doors>next.time){next.doors=existing.doors;next.time=existing.time;}
  // Never change the existing artist relationships or ticket rounds during a fill.
  return next;
}
export function newImportRound(data) {
  const clean=Object.fromEntries(roundFields.filter(k=>k!=='method').map(k=>[k,data[k]||'']));
  return {...roundTemplate(),...clean,method:methods.includes(data.method)?data.method:'unspecified'};
}
