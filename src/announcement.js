import names, {artistHashtags} from './names.js?v=artisttags1';
import {jstDate} from './domain.js?v=ink1';
function known(kind,text) {
  const key=text.normalize('NFKC').toLowerCase().replace(/\s/g,'');
  return Object.hasOwn(names[kind],key)?names[kind][key]:'';
}
const normalize = s => s.normalize('NFKC');
const pad = n => String(n).padStart(2,'0');
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed=new Date(value+'T00:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0,10)===value;
}
const dateLine = /^(?:(?:日程|日時|開催日|日期|DATE)\s*:?\s*)?(\d{4})(?:年(\d{1,2})月(\d{1,2})日|[-/.](\d{1,2})[-/.](\d{1,2}))(?:\s*\([^)]{1,12}\))?\s*$/i;
const shortDateLine = /^(?:(?:日程|日時|開催日|日期|DATE)\s*:?\s*)?(\d{1,2})[月./](\d{1,2})日?\s*(?:\([^)]{1,12}\)|mon|tue|wed|thu|fri|sat|sun)?$/i;
function prepare(text) {
  const lines=text.split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean);
  const result=[];
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(/^[^\p{L}\p{N}『「【]*(?:TT|タイテ|タイムテーブル)\s*(?:公開|解禁|発表|更新)[^\p{L}\p{N}]*$/iu.test(normalize(line))) continue;
    if(result.length>=3 && /^(?:\d{4}[./年])?\d{1,2}[./月]\d/.test(normalize(line)) &&
       /^(?:@|＠|会場|場所|📍|VENUE)/i.test(lines[i+2]) &&
       result.slice(-3).every((s,k)=>s===lines[i+k])) result.splice(-3);
    result.push(line);
  }
  return result;
}
const venueLine = /^(?:場所|会場|场地|VENUE)\s*:\s*/i;
const titleLine = /^(?:公演名|イベント名|演出名称|TITLE)\s*:\s*/i;
const wrappedTitle = /^(?:『([^』]+)』|「([^」]+)」|【([^】]+)】)$/;
const sessionLine = /^(?:【)?((?:昼|夜|午前|午後)(?:公演|の部|場)|[昼夜]の回|第?[1-9]\d*部|[昼夜]場|午场|晚场)(?:】)?\s*:?\s*(.*)$/;
const urlLine = /^(チケットURL|チケット|販売URL|販売リンク|予約|購入|[\w-]+受付URL|售票链接|TICKETS?|告知URL|告知リンク|官宣链接|ANNOUNCEMENT)\s*[:：]\s*((?:https?:\/\/)?\S+)\s*$/i;
const marker = /(開場|開演|入場|开场|开演|\bOPEN\b|\bSTART\b)\s*:?\s*(\d{1,2}):(\d{2})(?!\d)/gi;
const priceLine = /^(?:値段|料金|価格|票价|PRICE)\s*:\s*/i;
const salesLine = /^(?:販売期間|售票期间|SALE PERIOD)\s*:\s*(.*)$/i;
const artistLine = /^(.{1,70}?)\s*(?:出演時間|出番)\s*[:：]?\s*$/;
const perkLine = /^(?:お目当て|入場特典|入场特典|来場特典|指名特典|特典)\s*[:：]\s*/;
const salesRoundLine = /^((?:一般販売|先着販売|販売期間|先行販売|抽選受付|チケット販売|[A-Za-z0-9 -]+先行)(?:\([^)]{1,80}\))?)\s*:\s*(.*)$/i;
const appearanceLine = /^(LIVE|特典会)\s*[:：|｜]\s*(.+)$/i;
const bareLink = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S+$/i;
function parsePeriod(value, showDate) {
  const dates=[...value.matchAll(/(?:(?:(\d{4})[-/.])?(\d{1,2})[-/.](\d{1,2})|(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日)\s*(?:\([^)]{1,12}\)\s*)?(\d{1,2}):(\d{2})/g)];
  if(!dates.length || dates.length>2 || (dates.length===1 && /(?:締切|終了|まで|期限)/.test(value))) return null;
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
  return {sale:parts[0],saleEnd:parts[1]||'',inferredYear:inferred};
}
// Names are matched only in artist-like contexts, never in arbitrary body text.
const artistKey = value => normalize(value).toLowerCase().replace(/\s/g,'');
function artistMatcher(userArtists) {
  const local=new Map(), preferred=new Map();
  for(const value of userArtists) {
    const name=String(value).trim();
    if(!name) continue;
    local.set(artistKey(name),name);
    const canonical=known('artist',name);
    if(canonical && !preferred.has(canonical)) preferred.set(canonical,name);
  }
  const lookup=value=>{
    const canonical=known('artist',value);
    return local.get(artistKey(value))||preferred.get(canonical)||canonical||'';
  };
  const suggest=value=>{const name=lookup(value);return name==='NEWS'?'':name;};
  const hashtag=value=>{
    const exact=suggest(value);
    if(exact) return exact;
    const key=artistKey(value);
    if(Object.hasOwn(artistHashtags,key)) return suggest(artistHashtags[key]);
    const base=value.replace(/(?:ライブ情報更新|ライブ情報|ライブINFO|LIVE情報更新|LIVE情報|LIVEINFO|ライブ告知|LIVE告知|ライブ|告知)$/i,'');
    return base!==value?suggest(base):'';
  };
  const lineup=value=>{
    if(lookup(value)) return [lookup(value)];
    return value.split(/[、,，／/\n]+/).map(s=>s.trim()).filter(Boolean).map(s=>lookup(s)||s);
  };
  const title=value=>{
    const found=[];
    // Accept a name at the start of a title or a clearly separated title segment.
    // A compact Japanese title must have a recognizable event suffix.
    for(const segment of normalize(value).split(/[【】「」『』×／/|｜]/)) {
      const part=segment.trim();
      for(let i=part.length;i>0;i--) {
        const prefix=part.slice(0,i).trim(), rest=part.slice(i);
        if(!prefix || (artistKey(prefix).length<3 && !local.has(artistKey(prefix)))) continue;
        if(rest&&!/^(?:\s|[-–—:：]|生誕祭|周年|ワンマン|単独公演|定期公演|主催|ツアー|ライブ)/u.test(rest)) continue;
        const name=suggest(prefix);
        if(name) {found.push(name);break;}
      }
    }
    return [...new Set(found)];
  };
  return {lookup,suggest,hashtag,lineup,title};
}
export function parseAnnouncements(text, today=jstDate(), userArtists=[]) {
  const matchArtist=artistMatcher(userArtists);
  let pendingArtists=[];
  let ticketClass='',priceBlock=false,periodName='';
  function preservePeriod(text) {
    item.salePeriodText=[item.salePeriodText,text].filter(Boolean).join(' / ');
  }
  function addWindow(name,period,lottery) {
    const fields=lottery ? {lotteryStart:period.sale,deadline:period.saleEnd,method:'lottery'}
      : {sale:period.sale,saleEnd:period.saleEnd,method:'firstCome'};
    item.saleRounds.push({name:[ticketClass,name].filter(Boolean).join(' · '),...fields});
    item.inferredYear ||= period.inferredYear;
  }
  function suggestArtist(name,sharedTag=false) {
    if(!name) return;
    const candidates=item?item.artistCandidates:pendingArtists;
    if(!candidates.includes(name)) candidates.push(name);
    if(sharedTag && daySections.size) {
      const common=daySections.get(0).artistCandidates;
      if(!common.includes(name)) common.push(name);
    }
    if(item) item.suggestion=candidates[0];
  }
  const shows=[];
  let moreDays=[];
  // Key zero keeps the shared header intact even when DAY2 is listed first.
  const daySections=new Map();
  const selectDay=number=>{
    if(!daySections.size) daySections.set(0,item);
    if(!daySections.has(number)) daySections.set(number,structuredClone(daySections.get(0)));
    item=daySections.get(number);
    artist=null;
  };
  function infer(md) {
    const year=+today.slice(0,4)+Number(+today.slice(5,7)-Number(md.slice(0,2))>6);
    const day=year+'-'+md;
    return validDate(day)?day:'';
  }
  let date='', monthDay='', item=null, shared=null, split=false, prefixVenue='', artist=null, saleHeading=false;
  const finishShow=item=>{
    if(item?.name) {
      // Keep standalone application windows separate from first-come sales.
      if (item.lotteryStart && (item.sale || item.saleRounds.length)) {
        item.saleRounds.unshift({name:'抽選',method:'lottery',lotteryStart:item.lotteryStart,deadline:item.deadline||'',result:item.result||'',payment:item.payment||''});
        item.lotteryStart=item.deadline=item.result=item.payment='';
      }
      if (item.saleRounds.length && item.sale && !item.saleRounds.some(r=>r.sale===item.sale && r.saleEnd===item.saleEnd)) {
        item.saleRounds.push({name:'一般販売',sale:item.sale,saleEnd:item.saleEnd,method:'firstCome'});
      }
      if(!item.appearances.length)
        for(const name of item.artistCandidates) item.appearances.push({artist:name,appearanceTime:'',meetTime:''});
      if(item.appearances.length===1 && item.slots) Object.assign(item.appearances[0],item.slots);
      shows.push(item);
    }
  };
  const flush=()=>{
    if(item?.name) {
      const days=[item.date,...moreDays];
      for(const [i,day] of days.entries()) {
        if(i && (!day||days.indexOf(day)!==i)) continue;
        const show=daySections.get(i+1)??(moreDays.length?structuredClone(daySections.get(0)??item):item);
        show.date=day;
        if(daySections.size) {
          show.artistCandidates=[...new Set([...show.artistCandidates,...daySections.get(0).artistCandidates])];
          show.suggestion=show.artistCandidates[0]||'';
        }
        finishShow(show);
      }
      daySections.clear();
    }
    item=null; artist=null; saleHeading=false;
    ticketClass=periodName='';priceBlock=false;
  };
  const start=name=>{
    const year=name.match(/(?:^|[^\d])(20\d{2})(?!\d)/)?.[1];
    const inferred=monthDay?(year?year+'-'+monthDay:infer(monthDay)):'';
    const inferredDate=Boolean(!date&&inferred&&validDate(inferred));
    const showDate=date||(inferredDate?inferred:'');
    const artistCandidates=[...new Set([...pendingArtists,...matchArtist.title(name)])];
    pendingArtists=[];
    return {name,artistCandidates,suggestion:artistCandidates[0]||'',date:showDate,venue:prefixVenue,doors:'',time:'',announcement:'',saleUrl:'',price:'',admissionPerk:'',
      sale:'',saleEnd:'',saleLinkText:'',appearances:[],salePeriodText:'',inferredYear:false,saleRounds:[],
      inferredDate};
  };
  const prepared=prepare(text);
  let skip=-1;
  for(const [index,line] of prepared.entries()) {
    if(index===skip) continue;
    const original=line.trim();
    const raw=original.replace(/^\*\*(.*)\*\*$/,'$1').replace(/^[^\p{L}\p{N}『「【]+/u,'').trim();
    if(!raw) continue;
    const n=normalize(raw);
    // Hashtag-only lines may start with decorative symbols (e.g. idol announcements).
    if(/^[^\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\d]*[#＃]/u.test(original)){
      for(const [,tag] of normalize(original).matchAll(/#([^#\s]+)/gu)) {
        const clean=tag.replace(/[⤬𓏴】〗]+$/gu,'');
        const name=matchArtist.hashtag(clean);
        // Announcement-header hashtags belong to the next date, not the preceding show.
        const next=normalize(prepared[index+1]||'').split('📍')[0].trim();
        if(name&&item&&/(?:live情報|ライブ情報|明日の|live予定)/i.test(clean)&&(dateLine.test(next)||shortDateLine.test(next))) {
          if(!pendingArtists.includes(name)) pendingArtists.push(name);
        } else suggestArtist(name,true);
      }
      continue;
    }
    // A bare day after a slash inherits the previous month. A full date
    // stays on the regular single-date path.
    const pair=n.match(/^(?:(\d{4})[年./])?(\d{1,2})[月./](\d{1,2})日?\s*\/\s*(?:(\d{1,2})[月./])?(\d{1,2})日?(?:\s*\([^)]*\))?$/);
    if(pair) {
      flush(); shared=null; split=false; prefixVenue='';
      const [,year,m,d,m2=m,d2]=pair;
      monthDay=pad(m)+'-'+pad(d);
      date=year?year+'-'+monthDay:'';
      const first=date||infer(monthDay);
      const second=(Number(first.slice(0,4))+Number(+m2<+m))+'-'+pad(m2)+'-'+pad(d2);
      if(!validDate(first)) date=monthDay='';
      moreDays=validDate(first)&&validDate(second)&&second!==first?[second]:[];
      continue;
    }
    const section=normalize(original).match(/^[《【〈\[「<]?\s*DAY\s*([12])\s*[》】〉\]」>]?\s*:?$/i);
    if(item && moreDays.length && section) {
      selectDay(Number(section[1]));
      continue;
    }
    const outfit=raw.match(/^衣装\s*[:：|｜]\s*(.+)$/);
    if(item && outfit) {
      item.notes=[item.notes,'衣装：'+outfit[1]].filter(Boolean).join('\n');
      continue;
    }
    if(item) {
      const match=raw.replace(/^[✖×❌︎️\s]+|[✖×❌︎️\s]+$/gu,'').match(artistLine);
      if(match) {
        const name=matchArtist.lookup(match[1].trim())||match[1].trim();
        artist=item.appearances.find(a=>a.artist===name)||{artist:name,appearanceTime:'',meetTime:''};
        if(!item.appearances.includes(artist)) item.appearances.push(artist);
        continue;
      }
      const slot=raw.match(appearanceLine);
      if(slot) {
        const key=/^LIVE$/i.test(slot[1])?'appearanceTime':'meetTime';
        if(artist) artist[key]=slot[2].trim();
        else item.slots={...item.slots,[key]:slot[2].trim()};
        continue;
      }
    }
    if(item && /^(?:🎤|📸|📷|物販|特典会)/u.test(original)) {
      const value=original.replace(/^(?:🎤|📸|📷|物販|特典会)\s*[:：]?\s*/u,'');
      const slot=original.startsWith('🎤')?'appearanceTime':'meetTime';
      if(artist) artist[slot]=value;
      else item.slots={...item.slots,[slot]:value};
      continue;
    }
    if(item && /^(?:🎫|🎟)/u.test(original) && (shortDateLine.test(n) || dateLine.test(n))) {
      item.salePeriodText=original;
      continue;
    }
    const inlineVenue=raw.match(/^(.+?)\s*📍\s*(.+)$/u);
    const dateText=inlineVenue?normalize(inlineVenue[1]):n;
    const d=dateText.match(dateLine), short=dateText.match(shortDateLine);
    if(d||short) {
      const pending=item && !item.date && !monthDay && !date;
      if(!pending) flush();
      moreDays=[]; shared=null; split=false; prefixVenue=inlineVenue?(known('venue',inlineVenue[2])||inlineVenue[2]):'';
      const value=d?d[1]+'-'+pad(d[2]??d[4])+'-'+pad(d[3]??d[5]):'';
      date=validDate(value)?value:'';
      monthDay=short?pad(short[1])+'-'+pad(short[2]):'';
      if(pending) {
        const candidate=start(item.name);
        Object.assign(item,{date:candidate.date,inferredDate:candidate.inferredDate});
        if(prefixVenue&&!item.venue) item.venue=prefixVenue;
      }
      continue;
    }
    if (item && priceBlock) {
      if (/^(?:[✖×]|[（(]|※(?!当落|抽選結果|当選発表|結果|入金|お?支払|決済))/.test(original) || /(?:円|[¥￥]\d)/.test(original) && !priceLine.test(n)) {
        item.price=[item.price,original.replace(/^[／/]\s*/,'')].filter(Boolean).join(' / ');
        continue;
      }
      priceBlock=false;
    }
    if(item?.price&&!saleHeading&&/^(?:※(?!当落|抽選結果|当選発表|結果|入金|お?支払|決済)|[／/])/.test(original)) {item.price+=' / '+original.replace(/^[／/]\s*/,'');continue;}
    if(!item&&/^(?:タイテ情報|タイテ変更|タイムテーブル情報|タイムテーブル決定|LIVE情報|ライブ情報|告知情報)/i.test(raw)) continue;
    if(item&&(original.startsWith('🎁')||perkLine.test(raw))) {
      const value=raw.replace(perkLine,'').trim();
      if(value) item.admissionPerk=[item.admissionPerk,value].filter(Boolean).join(' / ');
      continue;
    }
    if(item&&artist&&original.startsWith('📍')) {artist.stage=raw;continue;}
    if(/^(?:【|『|「)?(?:販売スケジュール|チケット情報|公演情報|イベント概要)(?:】|』|」)?$/.test(raw)) {artist=null;saleHeading=/販売スケジュール|チケット情報/.test(raw);continue;}
    const title=raw.match(wrappedTitle);
    const session=n.match(sessionLine);
    if(session && (item||shared)) {
      if(!split) {
        shared={...item,artistCandidates:[...item.artistCandidates],appearances:item.appearances.map(a=>({...a})),doors:'',time:''};
        if(item.time||item.doors) flush();
        split=true;
      } else flush();
      item={...shared,artistCandidates:[...shared.artistCandidates],appearances:shared.appearances.map(a=>({...a})),name:shared.name+' · '+session[1]};
      artist=null;
    } else if(title || titleLine.test(n)) {
      flush(); shared=null; split=false;
      const name=(title?.slice(1).find(Boolean)??raw.slice(raw.indexOf(':')>=0?raw.indexOf(':')+1:raw.indexOf('：')+1)).trim();
      if(name) item=start(name);
      continue;
    }
    const at=normalize(original).match(/^(?:@(?=\s|[^a-zA-Z0-9_])|📍)\s*(.+)$/);
    if(at || known('venue',raw)) {
      const value=at?.[1]||known('venue',raw);
      if(item) { if(at||!item.venue) item.venue=value; }
      else if(!prefixVenue||at) prefixVenue=value;
      continue;
    }
    // Leading punctuation can belong to an artist (&TEAM, =LOVE, [Alexandros]).
    // Treat a bare NEWS heading as metadata, while keeping explicit artist lines.
    const group=matchArtist.suggest(original)||matchArtist.suggest(raw);
    if(group) {suggestArtist(group);continue;}
    if(!item && /^NEWS$/i.test(n)) continue;
    const artists=n.match(/^(?:出演者?|ARTISTS?)\s*:\s*(.+)$/i);
    if(item && artists) {
      for(const name of matchArtist.lineup(artists[1]))
        if(!item.appearances.some(a=>a.artist===name)) item.appearances.push({artist:name,appearanceTime:'',meetTime:''});
      continue;
    }
    if(venueLine.test(n)) {
      const value=raw.replace(/^(?:場所|会場|场地|VENUE)\s*[:：]\s*/i,'').trim();
      if(item) item.venue=value; else prefixVenue=value;
      continue;
    }
    if(item&&/^(?:🎫|🎟)/u.test(original)&&/円|[¥￥]/u.test(raw)&&!priceLine.test(n)) {
      item.price=raw;continue;
    }
    if(item&&priceLine.test(n)) {
      priceBlock=true;
      item.price=raw.replace(/^(?:値段|料金|価格|票价|PRICE)\s*[:：]\s*/i,'').trim();
      continue;
    }
    if (item && /^◉/.test(original)) { ticketClass=raw; periodName=''; continue; }
    if (item && /^先行抽選\s+※/.test(n)) {periodName=raw;continue;}
    if (item && /^(?:前方先着販売|一般先着|先行抽選|抽選販売|一般販売)$/.test(n)) {
      periodName=raw;
      continue;
    }
    const windowLine=n.match(/^(.{1,24}?(?:エリア|チケット)\((?:抽選販売|先着販売)\)|先行抽選|抽選販売|一般先着|先着販売|一般販売|前方先着販売|一般発売)\s*:\s*(.*)$/);
    if (item && (windowLine || (periodName && /^\d/.test(n)))) {
      const label=windowLine?.[1]||periodName;
      const period=parsePeriod(windowLine?.[2]??n,item.date);
      if(period) addWindow(label,period,label.includes('抽選'));
      else preservePeriod(original);
      periodName='';
      continue;
    }
    const node=n.match(/^(抽選受付|申込受付|申込期間|抽選申込|受付期間|応募期間|申込締切|当落発表|当落|結果発表|抽選結果|当選発表|(?:入金|お?支払い?|決済)(?:期間|期限|締切)|発券開始|発券期間|販売終了)\s*:?\s*(.*)$/);
    if(item && node) {
      const key=/当落|結果|当選/.test(node[1])?'result':/入金|支払|決済/.test(node[1])?'payment':
        /発券/.test(node[1])?'pickupStart':/締切/.test(node[1])?'deadline':
        /販売終了/.test(node[1])?'saleEnd':'lotteryStart';
      let value=node[2];
      if(!value && /^\d/.test(normalize(prepared[index+1]||''))) {
        value=normalize(prepared[index+1]); skip=index+1;
      }
      // Only an explicit end is a deadline. Never use the start of an
      // open-ended payment period or invent a time for a date-only result.
      const originalValue=value;
      if(key==='payment') {
        const parts=value.split(/[~〜～–—]|(?<=:\d{2}|日|\))\s*-|から/);
        value=parts.at(-1).trim().replace(/まで.*$/,'');
        if(parts.length===1 && node[1].endsWith('期間') && !/まで/.test(originalValue)) value='';
      }
      const parsed=parsePeriod(value,item.date);
      const draw=item.saleRounds.findLast(r=>r.method==='lottery'&&(!ticketClass||r.name.startsWith(ticketClass+' · ')));
      if (!parsed) {preservePeriod(node[2]?original:original+' '+(skip===index+1?prepared[skip]:'')); continue;}
      const target=(key==='result'||key==='payment'||key==='deadline')&&draw?draw:item;
      if(key==='lotteryStart' && (ticketClass||draw||item.lotteryStart||periodName.includes('抽選'))) {
        if(item.lotteryStart) {
          item.saleRounds.push({name:'抽選',method:'lottery',lotteryStart:item.lotteryStart,deadline:item.deadline||'',result:item.result||'',payment:item.payment||''});
          item.lotteryStart=item.deadline=item.result=item.payment='';
        }
        addWindow(periodName||node[1],parsed,true);periodName='';
      } else if(!target[key]) {
        target[key]=key==='payment'?(parsed.saleEnd||parsed.sale):parsed.sale;
        if(key==='lotteryStart' && parsed.saleEnd) item.deadline=parsed.saleEnd;
        if(key==='pickupStart' && parsed.saleEnd) item.pickupEnd=parsed.saleEnd;
        item.inferredYear||=parsed.inferredYear;
      } else preservePeriod(original);
      continue;
    }
    if(item&&saleHeading&&/^\d{1,2}[/.月]\d{1,2}/.test(n)) {
      const parsed=parsePeriod(n,item.date);
      if(parsed&&!item.sale) Object.assign(item,parsed);
      else item.salePeriodText=[item.salePeriodText,raw].filter(Boolean).join(' / ');
      continue;
    }
    const ticket=n.match(/^(?:tickets?|チケ発|チケット|一般発売|発売|販売|先着)\s*:?\s*(\d.*)$/i)
      || (/^(🎫|🎟)/u.test(original) && n.match(/^(\d.*)$/));
    if(item && ticket){
      const parsed=parsePeriod(ticket[1],item.date);
      if(parsed && !item.sale && !item.saleRounds.length) Object.assign(item,parsed);
      else if(parsed){
        if(!item.saleRounds.length) item.saleRounds.push({name:'',sale:item.sale,saleEnd:item.saleEnd});
        item.saleRounds.push({name:'',sale:parsed.sale,saleEnd:parsed.saleEnd});
      } else item.salePeriodText=raw;
      artist=null;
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
        if(url||/^(?:[^.]+\.)?(?:t-dv\.com|livepocket\.jp|tiget\.net|ticketdive\.com|eplus\.jp|pia\.jp|l-tike\.com|ticketbook\.jp|ticketvillage\.jp|animate-ticket\.com)$/i.test(new URL(address).hostname)) item[key]=address;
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
    if(!item && !original.startsWith('#') && !raw.includes('#') && !/^https?:\/\/|[:：]/i.test(raw) && raw.length<=160) item=start(known('event',raw)||raw);
  }
  flush();
  return shows;
}
