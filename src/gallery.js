import {esc} from './ui.js?v=organizer1';
import {imageSource} from './image-view.js';
import {resolveImage} from './database.js?v=storage4';

export function gallery(images,t){
  if(!images.length) return '';
  const label=esc(t('galleryPhoto'));
  const multi=images.length>1;
  const arrow=(step,key,glyph)=>`<button type="button" class="gallery-arrow" data-step="${step}" aria-label="${esc(t(key))}" ${step<0?'disabled':''}>${glyph}</button>`;
  return `<div class="photo-deck" data-index="0">
    <div class="gallery-stage">
      <button type="button" class="gallery-main" aria-label="${esc(t('galleryOpen'))}">
        <img ${imageSource(images[0])} alt="${label} 1" draggable="false">
      </button>
      ${multi?arrow(-1,'galleryPrev','‹')+arrow(1,'galleryNext','›')+'<output aria-live="polite">1 / '+images.length+'</output>':''}
    </div>
    ${multi?`<div class="memo-gallery">${images.map((src,i)=>`<button type="button" data-pick="${i}" aria-pressed="${i===0}" aria-label="${label} ${i+1}"><img ${imageSource(src)} loading="lazy" draggable="false" alt=""></button>`).join('')}</div>`:''}
  </div>`;
}

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function bindGallery(root,t){
  let modal=null,inline=null,zoom=1,x=0,y=0,start=null,pinch=null,tapTimer,lastTap=0;
  const points=new Map();
  const main=deck=>deck.querySelector('.gallery-main');
  function transform(scale=1,dx=0,dy=0){
    zoom=clamp(scale,1,5);
    if(!modal) return;
    const img=modal.querySelector('.gallery-main img');
    const fit=Math.min(img.clientWidth/(img.naturalWidth||1),img.clientHeight/(img.naturalHeight||1));
    const bound=(size,frame)=>Math.max(0,(size*fit*zoom-frame)/2);
    const w=bound(img.naturalWidth,img.clientWidth),h=bound(img.naturalHeight,img.clientHeight);
    x=clamp(dx,-w,w);y=clamp(dy,-h,h);
    img.style.transform=`translate(${x}px,${y}px) scale(${zoom})`;
  }
  function select(deck,index){
    const picks=[...deck.querySelectorAll('[data-pick]')];
    if(!picks.length) return;
    const i=clamp(index,0,picks.length-1);
    if(i===Number(deck.dataset.index)) return;
    deck.dataset.index=String(i);
    deck.dispatchEvent(new Event('gallerychange',{bubbles:true}));
    picks.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    const selected=picks[i],strip=selected.parentElement;
    strip.scrollLeft+=selected.getBoundingClientRect().left-strip.getBoundingClientRect().left+(selected.clientWidth-strip.clientWidth)/2;
    for(const b of deck.querySelectorAll('[data-step]')) b.disabled=!picks[i+Number(b.dataset.step)];
    deck.querySelector('output').textContent=`${i+1} / ${picks.length}`;
    const source=selected.querySelector('img'),img=main(deck).querySelector('img');
    img.alt=selected.getAttribute('aria-label');
    img.removeAttribute('data-image');
    img.removeAttribute('src');
    if(source.getAttribute('src')) img.src=source.src;
    else if(source.dataset.image) {
      const ref=source.dataset.image;
      img.dataset.image=ref;
      resolveImage(ref).then(src=>{
        if(img.isConnected&&img.dataset.image===ref) img.src=src;
      }).catch(()=>{if(img.dataset.image===ref) img.alt=t('memoryImageError');});
    }
  }
  function move(deck,index){
    window.clearTimeout(tapTimer);lastTap=0;
    transform();select(deck,index);
    if(modal) select(inline,Number(deck.dataset.index));
  }
  function close(){
    if(!modal) return false;
    modal.close();return true;
  }
  function open(deck){
    inline=deck;
    const scroll=window.scrollY;
    const viewer=document.createElement('dialog');
    modal=viewer;
    viewer.className='gallery-viewer';
    viewer.setAttribute('aria-label',t('galleryPhoto'));
    const copy=deck.cloneNode(true);
    const exit=document.createElement('button');
    exit.type='button';exit.className='gallery-close';exit.textContent='×';
    exit.setAttribute('aria-label',t('galleryClose'));
    exit.onclick=close;
    viewer.append(exit,copy);
    root.append(viewer);
    viewer.onclose=()=>{
      window.clearTimeout(tapTimer);lastTap=0;points.clear();start=pinch=null;
      viewer.remove();modal=inline=null;zoom=1;
      main(deck).focus({preventScroll:true});window.scrollTo(0,scroll);
    };
    viewer.showModal();
    const selected=copy.querySelector('[aria-pressed=true]');
    if(selected) selected.parentElement.scrollLeft=deck.querySelector('.memo-gallery').scrollLeft;
    for(const img of copy.querySelectorAll('img[data-image]:not([src])')){
      const ref=img.dataset.image;
      resolveImage(ref).then(src=>{if(img.isConnected&&img.dataset.image===ref) img.src=src;})
        .catch(()=>{if(img.dataset.image===ref) img.alt=t('memoryImageError');});
    }
  }
  root.addEventListener('keydown',e=>{
    const deck=e.target.closest('.photo-deck')||modal?.querySelector('.photo-deck');
    if(!deck) return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();move(deck,Number(deck.dataset.index)+(e.key==='ArrowRight'?1:-1));
    }
  });
  let suppressUntil=0;
  root.addEventListener('click',e=>{
    const b=e.target.closest('button'),deck=b?.closest('.photo-deck');
    if(!deck) return;
    if(b.dataset.pick!==undefined) move(deck,Number(b.dataset.pick));
    else if(b.dataset.step) move(deck,Number(deck.dataset.index)+Number(b.dataset.step));
    else if(b===main(deck)&&Date.now()>suppressUntil){
      if(!modal){open(deck);return;}
      const now=Date.now();
      window.clearTimeout(tapTimer);
      if(now-lastTap<320){
        const rect=b.getBoundingClientRect();
        if(zoom>1) transform();
        else transform(2.5,(rect.left+rect.width/2-e.clientX)*1.5,(rect.top+rect.height/2-e.clientY)*1.5);
        lastTap=0;
      }else{
        lastTap=now;
        tapTimer=window.setTimeout(()=>modal?.classList.toggle('immersive'),320);
      }
    }
  });
  const distance=()=>{const [a,b]=points.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);};
  root.addEventListener('pointerdown',e=>{
    const area=e.target.closest('.gallery-main');
    if(!area||e.button!==0) return;
    area.setPointerCapture(e.pointerId);
    points.set(e.pointerId,e);
    if(points.size===1) start={px:e.clientX,py:e.clientY,x,y,area};
    else {
      start=null;
      if(modal&&points.size===2) pinch={distance:distance()||1,zoom,x,y};
    }
  });
  root.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId)) return;
    points.set(e.pointerId,e);
    if(pinch&&points.size===2) transform(pinch.zoom*distance()/pinch.distance,pinch.x,pinch.y);
    else if(start&&zoom>1) transform(zoom,start.x+e.clientX-start.px,start.y+e.clientY-start.py);
  });
  function end(e){
    if(!points.delete(e.pointerId)) return;
    pinch=null;
    const gesture=start;start=null;
    if(!gesture||e.type==='pointercancel'){suppressUntil=Date.now()+350;return;}
    const dx=e.clientX-gesture.px,dy=e.clientY-gesture.py;
    if(Math.hypot(dx,dy)<10) return;
    suppressUntil=Date.now()+350;
    window.clearTimeout(tapTimer);lastTap=0;
    if(zoom>1) return;
    const deck=gesture.area.closest('.photo-deck');
    if(Math.abs(dx)>Math.abs(dy)*1.3&&Math.abs(dx)>gesture.area.clientWidth*.1)
      move(deck,Number(deck.dataset.index)-Math.sign(dx));
    else if(modal&&dy>gesture.area.clientHeight*.14&&dy>Math.abs(dx)*1.3) close();
  }
  root.addEventListener('pointerup',end);
  root.addEventListener('pointercancel',end);
  window.addEventListener('resize',()=>{if(modal) transform(zoom,x,y);});
  return close;
}
