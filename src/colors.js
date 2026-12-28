import {wallpaperButton,refreshWallpaper} from './wallpaper.js';
import {storageMessage} from './errors.js';
import {captureFocus,restoreFocus} from './ui.js?v=organizer1';
// The empty key is the fallback. Artist names remain user data, not CSS.
export const palette = ['#EF476F','#FF883C','#FFCD38','#23B576','#00B4D8','#4375F5','#9755D9','#FF87C5','#FFFFFF','#272735'];
export const valid = color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
export function validateColors(colors) {
  if (colors !== undefined && (!colors || typeof colors !== 'object' || Array.isArray(colors) ||
      !Object.values(colors).every(valid))) throw Error('oshiColors');
}
export function colorsFor(colors, artists, focus='') {
  if (!colors) return [];
  const names = focus && artists.includes(focus) ? [focus] : artists;
  const result = names.map(name=>Object.hasOwn(colors,name) && colors[name]).filter(valid);
  return result.length ? result : [colors['']].filter(valid);
}
export function marks(colors) {
  if (!colors.length) return '';
  return '<span class="oshi-marks" aria-hidden="true">'+colors.filter(valid).slice(0,6)
    .map(c=>`<i style="--oshi:${c}"></i>`).join('')+'</span>';
}

export function editColors({wallpaper,names,colors,t,esc,save,resolveName=n=>n,preview=()=>{}}) {
  const opener = document.activeElement, focusRoot = document.querySelector('#app');
  const focused=focusRoot?captureFocus(focusRoot,opener):null;
  const draft = new Map(Object.entries(colors || {}));
  const groups = new Set([...names,...draft.keys()].filter(Boolean));
  const dialog = document.createElement('dialog');
  dialog.className = 'oshi-dialog';
  dialog.setAttribute('aria-labelledby','oshi-title');
  dialog.innerHTML = `<header><h2 id="oshi-title">${t('oshi')}</h2>
    <button type="button" data-cancel aria-label="${t('back')}">×</button></header>
    <p>${t('colorHint')}</p><form class="inline"><input required placeholder="${t('groupName')}" aria-label="${t('groupName')}">
    <button class="soft">${t('addGroup')}</button></form><div class="oshi-rows"></div>
    <output role="status"></output><div class="oshi-save"><button class="primary wide" data-save>${t('saveColors')}</button></div>`;
  const rows = dialog.querySelector('.oshi-rows');
  const addRow=name=>colorRow(rows,name,draft,t,esc,preview);
  addRow('');
  if(wallpaper){
    rows.firstElementChild.insertAdjacentHTML('beforeend',wallpaperButton(t));
    rows.querySelector('.wallpaper-button').onclick=wallpaper;
  }
  for (const name of groups) addRow(name);
  dialog.querySelector('form').onsubmit = e=>{
    e.preventDefault();
    const input = e.target.querySelector('input'), name = resolveName(input.value.trim());
    if (!name) return;
    if (!groups.has(name)) {
      groups.add(name);
      draft.set(name,palette[0]);
      addRow(name);
    }
    input.value='';
    rows.children[[...groups].indexOf(name)+1].scrollIntoView({block:'center'});
  };
  dialog.querySelector('[data-save]').onclick = async e=>{
    const button = e.currentTarget;
    button.disabled = true;
    try { await save(Object.fromEntries(draft)); dialog.close(); }
    catch (error) { dialog.querySelector('output').textContent = storageMessage(error,t); button.disabled = false; }
  };
  dialog.querySelector('[data-cancel]').onclick = ()=>dialog.close();
  dialog.onclose = ()=>{preview();dialog.remove();if(opener?.isConnected) opener.focus({preventScroll:true});else if(focusRoot) restoreFocus(focusRoot,focused);};
  document.body.append(dialog);
  refreshWallpaper();
  dialog.showModal();
  dialog.querySelector('[data-cancel]').focus();
}

function colorRow(rows,name,draft,t,esc,preview,onChange=()=>{},caption='') {
    const row = document.createElement('section');
    row.className = 'oshi-row';
    const label = esc(caption || name || t('defaultColor'));
    row.innerHTML = `<div class="oshi-name"><strong>${label}</strong>
      <button type="button" class="text" data-reset>${t('resetColor')}</button>
      <input type="color" aria-label="${label} · ${t('customColor')}"></div>
      <div class="oshi-swatches">${palette.map(c=>`<button type="button" aria-label="${c}" data-color="${c}" style="--oshi:${c}"></button>`).join('')}</div>`;
    const picker = row.querySelector('input');
    function refresh() {
      picker.classList.toggle('assigned',draft.has(name));
      picker.value = draft.get(name) || draft.get('') || '#6558E8';
      row.querySelector('[data-reset]').disabled = !draft.has(name);
      for (const b of row.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed',String(b.dataset.color === draft.get(name)));
    }
    function change(color) {
      if (color) draft.set(name,color.toUpperCase()); else draft.delete(name);
      if (name === '') preview(draft.get(''));
      if (name === '') rows.querySelectorAll('section').forEach(r=>r.dispatchEvent(new Event('palette')));
      else refresh();
      onChange(draft.get(name));
    }
    picker.oninput = ()=>change(picker.value);
    row.addEventListener('palette',refresh);
    row.onclick = e=>{
      if (e.target.hasAttribute('data-reset')) change(null);
      if (e.target.dataset.color) change(e.target.dataset.color);
    };
    rows.append(row);
    refresh();
    return row;
  }

export function profileColor(field,colors,name,t,esc){
  const draft=new Map(Object.entries(colors||{}));
  const key=name||Symbol();
  field.value=draft.get(key)||'';
  colorRow(field.parentElement,key,draft,t,esc,null,color=>{
    field.value=color||'';
    field.dispatchEvent(new Event('input',{bubbles:true}));
  },t('oshi'));
}
