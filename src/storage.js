import {validateTicketAccess} from './organizer.js?v=organizer1';
import {emptyMemories,validateMemories} from './memories.js?v=organizer1';
import {statuses,methods,nodes,pickupNodes,roundFields,upgrade} from './domain.js?v=ink1';
const database = new Promise((resolve,reject) => {
  const open = indexedDB.open('oshi-ticket',1);
  open.onupgradeneeded = () => open.result.createObjectStore('data');
  open.onsuccess = () => resolve(open.result);
  open.onerror = () => reject(open.error);
});
async function access(mode, action) {
  const db = await database;
  return new Promise((resolve,reject) => {
    const tx = db.transaction('data',mode);
    const req = action(tx.objectStore('data'));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = tx.onerror = () => reject(tx.error || req.error);
  });
}
export const read = async () => ((await access('readonly', s => s.get('lives'))) ?? []).map(upgrade);
export const readMemories = async () => (await access('readonly', s => s.get('memories'))) ?? emptyMemories();
export const writeMemories = memories => access('readwrite', s => s.put(memories,'memories'));
export const restore = (lives,memories) => access('readwrite',s=>{
  s.put(memories,'memories');
  return s.put(lives,'lives');
});
export const write = lives => access('readwrite', s => s.put(lives,'lives'));
export const dataURL = file => new Promise((resolve,reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});
export const encode = (lives,memories) => JSON.stringify({format:'oshi-ticket',version:2,lives,...(memories?{memories}:{})});
const date = /^\d{4}-\d{2}-\d{2}$/;
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateTime = s => typeof s === 'string' && date.test(s.slice(0,10)) && s[10] === 'T' && time.test(s.slice(11)) && Number.isFinite(Date.parse(s));
export const imageData = /^data:image\/[\w.+-]+;base64,[a-z\d+/]+={0,2}$/i;
export function decode(text) {
  return decodeBackup(text).lives;
}
export function decodeBackup(text) {
  const data = JSON.parse(text);
  if (data?.format !== 'oshi-ticket' || ![1,2].includes(data.version) || !Array.isArray(data.lives)) throw Error('format');
  const ids = new Set();
  for (const l of data.lives) {
    if (!l || typeof l.id !== 'string' || ids.has(l.id) || typeof l.name !== 'string' || !l.name.trim()
      || typeof l.date !== 'string' || !date.test(l.date) || !Number.isFinite(Date.parse(l.date))
      || !Array.isArray(l.artists) || l.artists.some(a => typeof a !== 'string')
      || !['time','venue','announcement','official','notes','end'].every(k => typeof l[k] === 'string')
      || (l.doors !== undefined && (typeof l.doors!=='string' || (l.doors&&!time.test(l.doors))))
      || (l.time && !time.test(l.time)) || (l.end && !dateTime(l.end))
      || ['price','admissionPerk','saleLinkText','salePeriodText'].some(k=>l[k]!==undefined&&typeof l[k]!=='string')
      || (l.appearances!==undefined&&(!Array.isArray(l.appearances)||l.appearances.some(a=>!a||(a.stage!==undefined&&typeof a.stage!=='string')||['artist','appearanceTime','meetTime'].some(k=>typeof a[k]!=='string'))))
      || !Array.isArray(l.images) || l.images.some(i => !i || typeof i.name !== 'string' || !['ticket','timetable','photo'].includes(i.kind) || !imageData.test(i.src))) throw Error('record');
    if (data.version===1) {
      if (!statuses.includes(l.status) || !roundFields.filter(k=>!['lotteryStart','saleEnd'].includes(k)).every(k=>typeof l[k]==='string')
        || nodes.some(k=>l[k]&&!dateTime(l[k]))) throw Error('legacy');
    } else {
      const roundIds = new Set();
      if (!['pickedUp','notGoing'].every(k=>typeof l[k]==='boolean')
        || typeof l.pickupUrl!=='string' || pickupNodes.some(k=>typeof l[k]!=='string'||(l[k]&&!dateTime(l[k])))
        || !Array.isArray(l.rounds)||!l.rounds.length) throw Error('rounds');
      for (const r of l.rounds) {
        if (!r || typeof r.id!=='string' || roundIds.has(r.id) || typeof r.name!=='string'
          || !methods.includes(r.method) || !statuses.includes(r.status) || typeof r.paused!=='boolean'
          || roundFields.some(k=>typeof r[k]!=='string' && !(k==='saleEnd'&&r[k]===undefined)) || nodes.some(k=>r[k]&&!dateTime(r[k]))) throw Error('round');
        roundIds.add(r.id);
      }
    }
    validateTicketAccess(l.ticketAccess);
    ids.add(l.id);
  }
  return {includesMemories:data.memories!==undefined,lives:data.lives.map(l=>upgrade(l)),memories:data.memories===undefined?emptyMemories():validateMemories(data.memories)};
}
