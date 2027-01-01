import {esc} from './ui.js';
import {button} from './controls.js';
import {makeImportPrompt} from './import-prompt.js';
import {validDate} from './announcement.js';
import {jstDate} from './domain.js';
import {MAX_IMPORT_SIZE} from './live-import.js';

export function smartImportPanel(t, names) {
  const today=jstDate();
  return `<details class="announcement smart-import" id="smart-import">
  <summary>${esc(t('smartImport'))}</summary>
  <p class="muted">${esc(t('smartIntro'))}</p>
  ${names.length?`<label>${esc(t('artists'))}
    <select id="smart-artists" multiple size="${Math.max(2,Math.min(names.length,5))}">${names.map(a=>`<option value="${esc(a)}">${esc(a)}</option>`).join('')}</select>
  </label>`:''}
  <label>${esc(t(names.length?'smartAdditionalArtists':'artists'))}<input id="smart-artist-text" autocomplete="off"></label>
  <label>${esc(t('smartMode'))}<select id="smart-mode"><option value="history">${esc(t('smartHistory'))}</option><option value="upcoming">${esc(t('smartUpcoming'))}</option><option value="both">${esc(t('smartBoth'))}</option></select></label>
  <div class="form-pair"><label>${esc(t('smartFrom'))}<input id="smart-from" type="date" value="${jstDate(Date.now()-365*86400000)}"></label><label>${esc(t('smartTo'))}<input id="smart-to" type="date" value="${today}"></label></div>
  <label>${esc(t('smartKeywords'))}<input id="smart-keywords" placeholder="#LIVE"></label>
  <label>${esc(t('smartSources'))}<textarea id="smart-sources" rows="2" placeholder="@official"></textarea></label>
  ${button(t('smartCopy'),'smart-copy','primary wide')}
  <textarea readonly id="smart-prompt" rows="6" hidden aria-label="${esc(t('smartPrompt'))}"></textarea>
  <div class="actions"><a class="button soft" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT</a><a class="button soft" href="https://gemini.google.com/" target="_blank" rel="noopener noreferrer">Gemini</a></div>
  <p id="smart-status" role="status"></p>
  </details>`;
}
export async function copyImportPrompt(root,t,lang){
  const get=id=>root.querySelector('#smart-'+id);
  const artists=[...new Set([...(get('artists')?.selectedOptions||[])].map(a=>a.value).concat(get('artist-text').value.split(/[,\n、]/).map(a=>a.trim()).filter(Boolean)))];
  const from=get('from').value,to=get('to').value;
  const status=get('status'), output=get('prompt');
  if(!artists.length||!validDate(from)||!validDate(to)||from>to){status.textContent=t('smartCriteria');return;}
  output.value=makeImportPrompt(lang,{artists,from,to,mode:get('mode').value,keywords:get('keywords').value,sources:get('sources').value});
  output.hidden=false;
  try{await navigator.clipboard.writeText(output.value);status.textContent=t('smartCopied');}
  catch{output.focus();output.select();status.textContent=t('smartCopyManual');}
}
export async function readImportFile(file){
  if(file.size>MAX_IMPORT_SIZE)throw Error('smartTooLarge');
  return file.text();
}
