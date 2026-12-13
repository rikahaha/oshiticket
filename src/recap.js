import {firstOf,shiftMonth} from './memories.js?v=calendar2';
export const paperThemes={
  lilac:{paper:'#e9e0f6',white:'#fbf7ff',line:'#ded3ec',ink:'#382653',secondary:'#645273'},
  cream:{paper:'#f0e4d6',white:'#fffbf5',line:'#e4d5c4',ink:'#422f2b',secondary:'#715953'},
  ink:{paper:'#20223b',white:'#2e314c',line:'#434564',ink:'#f9f1ff',secondary:'#c9c5df'}
};
export function monthGrid(month) {
  const first=firstOf(month),offset=(first.getUTCDay()+6)%7;
  const count=(firstOf(shiftMonth(month,1))-first)/86400000;
  const rows=Math.ceil((offset+count)/7);
  return {rows,days:Array.from({length:count},(_,i)=>({date:month+'-'+String(i+1).padStart(2,'0'),number:i+1,cell:offset+i}))};
}
export function recapLayout(month,ratio) {
  const {rows,days}=monthGrid(month);
  const width=1080,height=ratio==='square'?1080:1350;
  const padding=52,left=padding,top=292,gap=9;
  const cellWidth=(width-padding*2-gap*6)/7,cellHeight=(height-top-94-gap*(rows-1))/rows;
  const cell=(i)=>({x:left+(i%7)*(cellWidth+gap),y:top+Math.floor(i/7)*(cellHeight+gap),w:cellWidth,h:cellHeight});
  return {width,height,padding,top,days:days.map(d=>({...d,...cell(d.cell)})),rows,cell};
}
function roundRect(c,x,y,w,h,r=12) {
  c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
}
function shorten(c,s,width) {
  if(c.measureText(s).width<=width) return s;
  const chars=[...s];
  while(chars.length&&c.measureText(chars.join('')+'…').width>width) chars.pop();
  return chars.join('')+'…';
}
export function paintRecap(canvas,layout,{theme,title,subtitle,weekdays,stamp,entries,showNotes,showCredit}) {
  canvas.width=layout.width;canvas.height=layout.height;
  const c=canvas.getContext('2d'),p=paperThemes[theme]||paperThemes.lilac;
  const {width,height,padding,top,days,rows,cell}=layout;
  c.fillStyle=p.paper;c.fillRect(0,0,width,height);
  c.fillStyle=p.white;roundRect(c,22,22,width-44,height-44,32);c.fill();
  c.textBaseline='middle';c.fillStyle=p.secondary;c.font='600 19px system-ui';
  c.fillText('OSHI TICKET   /   PHOTO DIARY',padding,78);
  c.fillStyle=p.ink;c.font='700 57px system-ui';c.fillText(shorten(c,title,width-padding*2),padding,148);
  c.fillStyle=p.secondary;c.font='27px system-ui';c.fillText(shorten(c,subtitle,width-padding*2),padding,211);
  c.textAlign='center';c.font='600 21px system-ui';
  weekdays.forEach((s,i)=>{const box=cell(i);c.fillText(s,box.x+box.w/2,top-30);});
  for(let i=0;i<rows*7;i++) {
    const d=days.find(d=>d.cell===i),rect=cell(i);
    const {x,y,w,h}=rect, entry=d&&entries.get(d.date);
    roundRect(c,x,y,w,h);c.fillStyle=p.paper;c.fill();
    if(!d) continue;
    if(entry) {
      const notes=[showNotes?entry.photo.note:'',showCredit?entry.photo.credit:''].filter(Boolean);
      const image=entry.image, zone=h-25-notes.length*16;
      const scale=Math.min((w-8)/image.naturalWidth,(zone-7)/image.naturalHeight);
      const dw=image.naturalWidth*scale,dh=image.naturalHeight*scale;
      c.drawImage(image,x+(w-dw)/2,y+24+(zone-dh)/2,dw,dh);
      const colors=entry.colors||[];
      colors.forEach((color,index)=>{
        c.fillStyle=color;
        c.fillRect(x+w-12-(colors.length-index)*9,y+12,8,5);
      });
      if(notes.length) {
        c.textAlign='center';c.fillStyle=p.ink;c.font='13px system-ui';
        notes.forEach((s,i)=>c.fillText(shorten(c,s.replace(/\s+/g,' '),w-8),x+w/2,y+h-(notes.length-i)*16+7));
      }
    }
    c.textAlign='left';c.fillStyle=entry?p.ink:p.secondary;c.font=entry?'700 19px system-ui':'17px system-ui';
    c.fillText(String(d.number),x+10,y+15);
  }
  c.textAlign='left';c.fillStyle=p.secondary;c.font='600 20px system-ui';c.fillText(stamp,padding,height-58);
}
