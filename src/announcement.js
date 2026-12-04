const normalize = s => s.normalize('NFKC');
const pad = n => String(n).padStart(2,'0');
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed=new Date(value+'T00:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0,10)===value;
}
const dateLine = /^(?:(?:日程|日時|開催日|日期|DATE)\s*:?\s*)?(\d{4})(?:年(\d{1,2})月(\d{1,2})日|[-/.](\d{1,2})[-/.](\d{1,2}))(?:\s*\([^)]{1,12}\))?\s*$/i;
const shortDateLine = /^(?:(?:日程|日時|開催日|日期|DATE)\s*:?\s*)?(\d{1,2})月(\d{1,2})日(?:\s*\(([^)]{1,12})\))?$/i;
const venueLine = /^(?:場所|会場|场地|VENUE)\s*:\s*/i;
const titleLine = /^(?:公演名|イベント名|演出名称|TITLE)\s*:\s*/i;
const wrappedTitle = /^(?:『([^』]+)』|「([^」]+)」|【([^】]+)】)$/;
const sessionLine = /^(?:【)?((?:昼|夜|午前|午後)(?:公演|の部|場)|[昼夜]の回|第?[1-9]\d*部|[昼夜]場|午场|晚场)(?:】)?\s*:?\s*(.*)$/;
const urlLine = /^(チケットURL|チケット|販売URL|販売リンク|予約|購入|[\w-]+受付URL|售票链接|TICKETS?|告知URL|告知リンク|官宣链接|ANNOUNCEMENT)\s*[:：]\s*((?:https?:\/\/)?\S+)\s*$/i;
const marker = /(開場|開演|入場|开场|开演|\bOPEN\b|\bSTART\b)\s*:?\s*(\d{1,2}):(\d{2})(?!\d)/gi;
const priceLine = /^(?:値段|料金|価格|票价|PRICE)\s*:\s*/i;
const salesLine = /^(?:販売期間|售票期间|SALE PERIOD)\s*:\s*(.*)$/i;
const artistLine = /^(.{1,70}?)\s*(?:出演時間|出番)\s*[:：]?\s*$/;
const perkLine = /^(?:入場特典|入场特典|来場特典|指名特典|特典)\s*[:：]\s*/;
const salesRoundLine = /^((?:一般販売|先着販売|販売期間|先行販売|抽選受付|チケット販売|[A-Za-z0-9 -]+先行)(?:\([^)]{1,80}\))?)\s*:\s*(.*)$/i;
const appearanceLine = /^(LIVE|特典会)\s*[:：]\s*(.+)$/i;
const bareLink = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S+$/i;
function parsePeriod(value, showDate) {
  const dates=[...value.matchAll(/(?:(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})|(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日)\s*(?:\([^)]{1,12}\)\s*)?(\d{1,2}):(\d{2})/g)];
  if(dates.length!==2) return null;
  let inferred=false;
  const parts=dates.map(([,iy,im,id,jy,jm,jd,h,min])=>{
    let year=iy??jy; const m=im??jm,d=id??jd;
    if(!year) {
      if(!showDate) return '';
      inferred=true;
      year=String(Number(showDate.slice(0,4))-(+m>+showDate.slice(5,7)?1:0));
    }
    const day=year+'-'+pad(m)+'-'+pad(d);
    return validDate(day)&&+h<24&&+min<60?day+'T'+pad(h)+':'+min:'';
  });
  if(!parts.every(Boolean)||parts[0]>parts[1]) return null;
  return {sale:parts[0],saleEnd:parts[1],inferredYear:inferred};
}
export function parseAnnouncements(text) {
  const shows=[];
  let date='', monthDay='', item=null, shared=null, split=false, prefixVenue='', artist=null;
  const flush=()=>{if(item?.name) shows.push(item); item=null; artist=null;};
  const start=name=>{
    const year=name.match(/(?:^|[^\d])(20\d{2})(?!\d)/)?.[1];
    const inferred=year&&monthDay?year+'-'+monthDay:'';
    const inferredDate=Boolean(!date&&inferred&&validDate(inferred));
    const showDate=date||(inferredDate?inferred:'');
    return {name,date:showDate,venue:prefixVenue,doors:'',time:'',announcement:'',saleUrl:'',price:'',admissionPerk:'',
      sale:'',saleEnd:'',saleLinkText:'',appearances:[],salePeriodText:'',inferredYear:false,saleRounds:[],
      inferredDate};
  };
  for(const line of text.split(/\r\n?|\n/)) {
    const original=line.trim();
    const raw=original.replace(/^\*\*(.*)\*\*$/,'$1').replace(/^[^\p{L}\p{N}『「【]+/u,'').trim();
    if(!raw) continue;
    const n=normalize(raw);
    if(item) {
      const match=raw.replace(/^[✖×❌︎️\s]+|[✖×❌︎️\s]+$/gu,'').match(artistLine);
      if(match) {
        const name=match[1].trim();
        artist=item.appearances.find(a=>a.artist===name)||{artist:name,appearanceTime:'',meetTime:''};
        if(!item.appearances.includes(artist)) item.appearances.push(artist);
        continue;
      }
      const slot=raw.match(appearanceLine);
      if(slot && artist) { artist[/^LIVE$/i.test(slot[1])?'appearanceTime':'meetTime']=slot[2].trim(); continue; }
    }
    const d=n.match(dateLine), short=n.match(shortDateLine);
    if(d||short) {
      flush(); shared=null; split=false; prefixVenue='';
      const value=d?d[1]+'-'+pad(d[2]??d[4])+'-'+pad(d[3]??d[5]):'';
      date=validDate(value)?value:'';
      monthDay=short?pad(short[1])+'-'+pad(short[2]):'';
      continue;
    }
    if(item?.price&&original.startsWith('※')) {item.price+=' / '+original;continue;}
    if(item&&(original.startsWith('🎁')||perkLine.test(raw))) {
      const value=raw.replace(perkLine,'').trim();
      if(value) item.admissionPerk=[item.admissionPerk,value].filter(Boolean).join(' / ');
      continue;
    }
    if(item&&artist&&original.startsWith('📍')) {artist.stage=raw;continue;}
    if(/^(?:【|『|「)?(?:販売スケジュール|チケット情報|公演情報|イベント概要)(?:】|』|」)?$/.test(raw)) {artist=null;continue;}
    const title=raw.match(wrappedTitle);
    const session=n.match(sessionLine);
    if(session && (item||shared)) {
      if(!split) {
        shared={...item,doors:'',time:''};
        if(item.time||item.doors) flush();
        split=true;
      } else flush();
      item={...shared,appearances:shared.appearances.map(a=>({...a})),name:shared.name+' · '+session[1]};
      artist=null;
    } else if(title || titleLine.test(n)) {
      flush(); shared=null; split=false;
      const name=(title?.slice(1).find(Boolean)??raw.slice(raw.indexOf(':')>=0?raw.indexOf(':')+1:raw.indexOf('：')+1)).trim();
      if(name) item=start(name);
      continue;
    }
    if(venueLine.test(n)) {
      const value=raw.replace(/^(?:場所|会場|场地|VENUE)\s*[:：]\s*/i,'').trim();
      if(item) item.venue=value; else prefixVenue=value;
      continue;
    }
    if(item&&priceLine.test(n)) {
      item.price=raw.replace(/^(?:値段|料金|価格|票价|PRICE)\s*[:：]\s*/i,'').trim();
      continue;
    }
    const round=n.match(salesRoundLine);
    if(item&&round&&round[1]!=='販売期間') {
      const parsed=parsePeriod(round[2],item.date);
      if(parsed) {
        const name=raw.slice(0,raw.search(/[:：]/)).trim();
        item.saleRounds.push({name,sale:parsed.sale,saleEnd:parsed.saleEnd});
        item.inferredYear||=parsed.inferredYear;
      } else item.salePeriodText=[item.salePeriodText,raw].filter(Boolean).join(' / ');
      artist=null;
      continue;
    }
    const period=n.match(salesLine);
    if(item&&period) {
      const parsed=parsePeriod(period[1],item.date);
      if(parsed) Object.assign(item,parsed);
      else item.salePeriodText=raw.slice(raw.search(/[:：]/)+1).trim();
      artist=null;
      continue;
    }
    const url=raw.match(urlLine);
    if(item&&(url||bareLink.test(raw))) {
      const value=url?.[2]??raw;
      const key=url&&/告知|官宣|ANNOUNCEMENT/i.test(url[1])?'announcement':'saleUrl';
      if(/…|\.\.\./.test(value)) item.saleLinkText=value;
      else try {
        const address=new URL(/^https?:\/\//i.test(value)?value:'https://'+value).href;
        if(url||/^(?:[^.]+\.)?(?:livepocket\.jp|tiget\.net|ticketdive\.com|eplus\.jp|pia\.jp|l-tike\.com|ticketbook\.jp)$/i.test(new URL(address).hostname)) item[key]=address;
        else item.saleLinkText=value;
      } catch {item.saleLinkText=value;}
      continue;
    }
    const times=[...n.matchAll(marker)];
    if(times.length && item) {
      for(const [,label,hh,mm] of times) {
        if(+hh<24 && +mm<60) item[/開場|入場|开场|OPEN/i.test(label)?'doors':'time']=pad(hh)+':'+mm;
      }
      continue;
    }
    if(!item && !original.startsWith('#') && !raw.includes('#') && !/^https?:\/\/|[:：]/i.test(raw) && raw.length<=160) item=start(raw);
  }
  flush();
  return shows;
}
