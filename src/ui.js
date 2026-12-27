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
    <div class="navigation-leading">${back?button('‹ '+backLabel,'text navigation-back',`${attrs} aria-label="${esc(backLabel)}"`):'<span class="wordmark">oshi<span>ticket.</span></span>'}</div>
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

// Shared primary navigation uses a consistent, compact line icon vocabulary.
const iconPaths={
 pencil:'<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 today:'<path d="M3 10 12 3l9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
 live:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h2m4 0h2"/>',
 wallet:'<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M15 6v2m0 3v2m0 3v2"/>',
 oshi:'<path d="M12 20 4 12C-1 5 8 1 12 7c4-6 13-2 8 5z"/>',
 memories:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m3 17 6-5 4 4 3-3 5 5"/>'
};
export const lineIcon=icon=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${iconPaths[icon]||''}</svg>`;
export const editIcon=(action,label,attrs='')=>`<button type="button" class="edit-icon" data-act="${esc(action)}" aria-label="${esc(label)}" ${attrs}>${lineIcon('pencil')}</button>`;
export function primaryNavigation(items,selected,label) {
 return `<nav aria-label="${esc(label)}" class="primary-nav">${items.map(({key,text,icon})=>`<button type="button" data-act="nav" data-key="${esc(key)}" class="${key===selected?'chosen':''}" ${key===selected?'aria-current="page"':''}>${lineIcon(icon)}<span>${esc(text)}</span></button>`).join('')}</nav>`;
}
