export const statuses = ['waiting','applied','won','lost','bought','paid','door'];
export const methods = ['unspecified','lottery','firstCome'];
export const nodes = ['sale','saleEnd','lotteryStart','deadline','result','payment'];
export const pickupNodes = ['pickupStart','pickupEnd'];
export const roundFields = ['platform','saleUrl','paymentUrl',...nodes];
export const pending = status => status === 'waiting';
export const purchased = live => live.rounds.some(r => ['paid','bought'].includes(r.status));
export const roundTemplate = () => ({
  id:crypto.randomUUID(), name:'', method:'unspecified', status:'waiting', paused:false,
  ...Object.fromEntries(roundFields.map(k=>[k,'']))
});
export function upgrade(live) {
  if (Array.isArray(live.rounds)) return live;
  const {status,platform,saleUrl,paymentUrl,sale,deadline,result,payment,...show}=live;
  return {...show,rounds:[{id:'default',name:'',method:'unspecified',paused:false,status,platform,saleUrl,paymentUrl,sale,deadline,result,payment,lotteryStart:'',saleEnd:''}],
    pickupStart:'',pickupEnd:'',pickupUrl:'',pickedUp:false,notGoing:false};
}
export const jstDate = (ms = Date.now()) => new Date(ms + 32400000).toISOString().slice(0,10);
export const instant = value => value ? Date.parse(value + '+09:00') : NaN;
export const dayAfter = date => new Date(Date.parse(date) + 86400000).toISOString().slice(0,10);
export const archived = (live, now) => live.notGoing || now >= instant(live.end || (live.date ? dayAfter(live.date) + 'T00:00' : ''));
export const selectedArtist = (name,focus) => Array.isArray(focus)
  ? !focus.length || focus.includes(name) : !focus || focus===name;
export const artistSlots = (l,artist='') => (l.appearances||[]).filter(a=>a.appearanceTime&&selectedArtist(a.artist,artist));
export const byShow = (a,b,artist='') => {
  const time=l=>artistSlots(l,artist).map(x=>{
    const m=x.appearanceTime.match(/\b(\d{1,2}):([0-5]\d)/);
    return m&&+m[1]<24?m[1].padStart(2,'0')+':'+m[2]:'';
  }).filter(Boolean).sort()[0]||l.time||l.doors||'99:99';
  return (a.date+time(a)).localeCompare(b.date+time(b));
};
export const matches = (live, artist, query = '') => (!artist || live.artists.includes(artist)) &&
  [live.name, live.venue, ...live.artists].some(s => s.toLowerCase().includes(query.trim().toLowerCase()));
export function ticketDates(live) {
  return [...live.rounds.flatMap(round=>nodes.filter(key=>round[key]).map(key=>({key,at:round[key],round}))),
    ...pickupNodes.filter(key=>purchased(live)&&live[key]).map(key=>({key,at:live[key]}))];
}
// Presentation only: never overwrite the user's purchase or application state.
export function roundPhase(round, now = Date.now()) {
  if (!pending(round.status)) return round.status;
  if (round.paused) return 'paused';
  const windows = [[round.sale,round.saleEnd,'onSale'],[round.lotteryStart,round.deadline,'canApply']];
  let closed = false, future = false;
  for (const [start,end,phase] of windows) {
    if (end && instant(end)<=now) { closed=true; continue; }
    if (start && instant(start)<=now) return phase;
    if (start || end) future=true;
  }
  return closed && !future ? 'ended' : future ? 'waiting' : 'untracked';
}

export function reminders(lives, now) {
  const today = jstDate(now);
  return lives.filter(l => !archived(l,now)).flatMap(live => ticketDates(live).flatMap(({round,key,at})=>{
    const when = instant(at);
    if (!Number.isFinite(when)) return [];
    let label = key;
    if (round) {
      if (round.paused) return [];
      const eligible = {
        sale: pending(round.status) && (!round.saleEnd || now<instant(round.saleEnd)),
        saleEnd: pending(round.status),
        lotteryStart: pending(round.status) && (!round.deadline || now < instant(round.deadline)),
        deadline: pending(round.status),
        result: round.status === 'applied' && when <= now,
        payment: round.status === 'won'
      };
      if (!eligible[key]) return [];
      if (key==='lotteryStart') label=when>now?'openingSoon':'canApply';
    } else {
      if (!purchased(live) || live.pickedUp || (live.pickupStart && now < instant(live.pickupStart))) return [];
      if (key==='pickupStart' && live.pickupEnd && now >= instant(live.pickupEnd)) return [];
    }
    if (key==='sale' && when<=now) label='onSale';
    const started = ['onSale','canApply','result','pickupStart'].includes(label) && when<=now;
    const closed = ['saleEnd','deadline','pickupEnd','payment'].includes(key) && when<=now;
    const soon = ['saleEnd','deadline','pickupEnd','payment'].includes(key) && when>now && when-now<=86400000;
    const group = closed ? 0 : started || soon || at.slice(0,10)===today ? 1 : 2;
    return [{live,round,key,label,at,group}];
  })).sort((a,b) => a.group-b.group || a.at.localeCompare(b.at));
}
