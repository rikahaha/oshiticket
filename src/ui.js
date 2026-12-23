// Small, framework-free HTML primitives shared by ticketing and the photo diary.
// Dynamic text and values are escaped here; attrs are trusted caller markup only.
export const esc = value => String(value ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const button = (label, cls='', attrs='') => `<button type="button" class="${esc(cls)}" ${attrs}>${esc(label)}</button>`;
export const inputField = ({name,label,value='',type='text',attrs='',multiline=false,required=false}) =>
  `<label>${esc(label)}${required?' *':''}${multiline
    ?`<textarea name="${esc(name)}" ${attrs} ${required?'required':''}>${esc(value)}</textarea>`
    :`<input type="${esc(type)}" name="${esc(name)}" value="${esc(value)}" ${attrs} ${required?'required':''}>`}</label>`;
export const selectField = ({name,label,keys,value,localize,attrs=''}) =>
  `<label>${esc(label)}<select name="${esc(name)}" ${attrs}>${keys.map(k=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(localize(k))}</option>`).join('')}</select></label>`;
export const emptyState = label => `<p class="empty">${esc(label)}</p>`;
export const meta = (...strings) => `<small>${strings.filter(Boolean).map(esc).join(' · ')}</small>`;
export const weekdays = dateLabel => Array.from({length:7},(_,i)=>dateLabel('2026-12-'+(14+i),{weekday:'short'}));
export const weekRow = dateLabel => `<div class="week">${weekdays(dateLabel).map(s=>`<span>${esc(s)}</span>`).join('')}</div>`;

// A render replaces the DOM, so identify the focused control by its stable
// action/value or form identity rather than the old element instance.
const focusKeys=['id','name','data-act','data-memory','data-value','data-key','data-date','data-id','data-round','data-index','data-status'];
export function captureFocus(root,active) {
  if(!active || !root.contains?.(active)) return null;
  const keys=focusKeys.flatMap(k=>active.hasAttribute(k)?[[k,active.getAttribute(k)]]:[]);
  return {tag:active.tagName, keys};
}
export function restoreFocus(root,identity) {
  if(!identity) return false;
  const match=identity.keys.length&&[...root.querySelectorAll(identity.tag)].find(el=>
    !el.disabled&&identity.keys.every(([k,value])=>el.getAttribute(k)===value));
  if(match) {match.focus({preventScroll:true});return true;}
  return false;
}

// App-level navigation block. Feature modules choose a navigation target, not a
// second control or a layout. Focused previews keep the same escape position.
export function navigationHeader({mode='root',backLabel,backTarget='app',settingsLabel,showSettings=false}) {
  const back=mode!=='root';
  const attrs=backTarget==='memory'?'data-memory="back"':'data-act="back"';
  return `<header class="navigation-header" data-navigation-mode="${esc(mode)}">
    <div class="navigation-leading">${back?button('‹ '+backLabel,'text navigation-back',`${attrs} aria-label="${esc(backLabel)}"`):'<span class="wordmark">OSHI TICKET <i>推しチケ</i></span>'}</div>
    <div class="header-end">${mode==='focus'?'':`<span class="jst">JST</span>${showSettings?button('⚙','icon',`data-act="settings" aria-label="${esc(settingsLabel)}" title="${esc(settingsLabel)}"`):''}`}</div>
  </header>`;
}

// Store only a bounded number of scroll positions. Browser history remains
// independent; these positions are used on explicit in-app Back.
export function createScrollMemory(limit=64) {
  const positions=new Map();
  return {
    remember(key,position) {
      if(!key) return;
      positions.delete(key);
      positions.set(key,Number.isFinite(position)?Math.max(0,position):0);
      if(positions.size>limit) positions.delete(positions.keys().next().value);
    },
    restore(key) {return positions.get(key)||0;}
  };
}
