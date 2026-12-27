import {firstOf,shiftMonth} from './memories.js?v=organizer1';
import {paperFor} from './paper.js?v=ink1';
export function monthGrid(month) {
  const first=firstOf(month),offset=(first.getUTCDay()+6)%7;
  const count=(firstOf(shiftMonth(month,1))-first)/86400000;
  const rows=Math.ceil((offset+count)/7);
  return {rows,days:Array.from({length:count},(_,i)=>({date:month+'-'+String(i+1).padStart(2,'0'),number:i+1,cell:offset+i}))};
}
export function recapLayout(month,ratio) {
  const {rows,days}=monthGrid(month);
  const width=1080,height=ratio==='square'?1080:1350;
  const gap=width/270,padding=gap,left=padding,top=width/7;
  const cellWidth=(width-padding*2-gap*6)/7,cellHeight=(height-top-padding-gap*(rows-1))/rows;
  const cell=(i)=>({x:left+(i%7)*(cellWidth+gap),y:top+Math.floor(i/7)*(cellHeight+gap),w:cellWidth,h:cellHeight});
  return {width,height,padding,top,days:days.map(d=>({...d,...cell(d.cell)})),rows,cell};
}
function shorten(c,s,width) {
  if(c.measureText(s).width<=width) return s;
  const chars=[...s];
  while(chars.length&&c.measureText(chars.join('')+'…').width>width) chars.pop();
  return chars.join('')+'…';
}
export function paintRecap(canvas,layout,{theme,title,subtitle,weekdays,entries,showNotes,showCredit}) {
  canvas.width=layout.width;canvas.height=layout.height;
  const c=canvas.getContext('2d'),p=paperFor(theme);
  const {width,height,padding,top,days,rows,cell}=layout;
  c.fillStyle=p.frame||p.white;c.fillRect(0,0,width,height);
  c.fillStyle=p.white;c.fillRect(padding,padding,width-2*padding,height-2*padding);
  c.textAlign='center';c.textBaseline='middle';
  const label=(text,size,y,color,weight=400)=>{
    c.font=weight+' '+size+'px system-ui';
    c.fillStyle=color;
    c.fillText(shorten(c,text,width-cell(0).w),width/2,y);
  };
  if(title) label(title,top*.22,top*.2,p.ink,500);
  label(subtitle,top*(title ? .18 : .25),top*(title ? .48 : .32),p.secondary);
  c.font='400 '+top*.17+'px system-ui';
  weekdays.forEach((s,i)=>{const box=cell(i);c.fillText(s,box.x+box.w/2,top*.8);});
  for(let i=0;i<rows*7;i++) {
    const {x,y,w,h}=cell(i);
    c.fillStyle=p.paper;c.globalAlpha=.38;c.fillRect(x,y,w,h);
    c.fillStyle=p.ink;c.globalAlpha=.035;c.fillRect(x,y,w,h);c.globalAlpha=1;
  }
  for(const {date,number,x,y,w,h} of days){
    const entry=entries.get(date);
    c.save();
    if(entry){
      const {image,photo}=entry;
      // Center-crop only the rendered thumbnail. Original attachments stay intact.
      const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
      const sw=w/scale,sh=h/scale;
      c.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x,y,w,h);
      const notes=[showNotes&&photo.note,showCredit&&photo.credit].filter(Boolean);
      if(notes.length){
        const line=w*.13,base=y+h-line*notes.length;
        c.fillStyle='rgba(0,0,0,.62)';c.fillRect(x,base,w,h+y-base);
        c.fillStyle='white';c.font=line*.78+'px system-ui';
        notes.forEach((s,j)=>c.fillText(shorten(c,s.replace(/\s+/g,' '),w*.94),x+w/2,base+line*(j+.5)));
      }
      c.shadowColor='rgba(0,0,0,.95)';c.shadowBlur=w*.035;c.shadowOffsetY=1;
    }
    c.font='300 '+Math.min(w,h)*.33+'px system-ui';
    const text=String(number),cx=x+w/2,cy=y+h/2;
    if(entry){
      c.strokeStyle='rgba(0,0,0,.32)';c.lineWidth=w*.012;c.strokeText(text,cx,cy);
    }
    c.fillStyle=entry?'white':p.secondary;
    c.fillText(text,cx,cy);
    c.restore();
  }
}
