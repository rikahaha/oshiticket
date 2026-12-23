import {validateTicketAccess} from './organizer.js?v=organizer1';
import {emptyMemories,validateMemories} from './memories.js?v=organizer1';
import {statuses,methods,nodes,pickupNodes,roundFields,upgrade} from './domain.js?v=ink1';
export {readSnapshot, read, readMemories, write, writeMemories, restore, dataURL} from './database.js?v=storage4';

async function checksum(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

// Optional field keeps exports readable by v2 clients. Detect accidental edits,
// not malicious changes. Legacy exports still pass through the schema checks.
export async function exportBackup(lives, memories) {
  const text = encode(lives, memories);
  decodeBackup(text);
  return text.slice(0, -1) + ',"sha256":"' + await checksum(text) + '"}';
}

export async function importBackup(text) {
  const {sha256, ...payload} = JSON.parse(text);
  if (sha256 !== undefined && sha256 !== await checksum(JSON.stringify(payload))) throw Error('checksum');
  return decodeBackup(text);
}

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
      || typeof l.date !== 'string' || (!(data.version===2 && l.date==='') && (!date.test(l.date) || !Number.isFinite(Date.parse(l.date))))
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
