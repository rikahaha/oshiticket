// The application appearance is derived from the base color, independent of artist overrides and exported paper palettes.
export const themeModes=['system','light','dark'];
export const themeStorageKey='oshi-theme';
export const resolveThemeMode=value=>themeModes.includes(value)?value:'system';
export const effectiveTheme=(mode,prefersDark)=>resolveThemeMode(mode)==='system'?(prefersDark?'dark':'light'):mode;
export function createThemeController({storage,media,root,meta}) {
  let mode='system',base,applied;
  function setBase(value){
    base=/^#[0-9a-f]{6}$/i.test(value||'')?value:undefined;
    const dark=effectiveTheme(mode,!!media?.matches)==='dark';
    const key=base && base+dark;
    if(key===applied) return;
    applied=key;
    if(!base){
      root.removeAttribute('data-accent');
      root.style.removeProperty('--oshi-base');
      for(const name of ['primary','on-primary','container','border','tint']) root.style.removeProperty('--theme-'+name);
      return;
    }
    const style=window.getComputedStyle(root);
    const surfaces=['paper','background','control-surface','soft-surface','neutral-surface','media-surface','viewer-surface','overdue-surface','attention-surface'].map(name=>style.getPropertyValue('--'+name).trim());
    for(const [name,color] of Object.entries(accentTokens(base,dark,surfaces))) root.style.setProperty('--'+name,color);
    root.style.setProperty('--oshi-base',base);
    root.setAttribute('data-accent','custom');
  }
  try {mode=resolveThemeMode(storage?.getItem(themeStorageKey));} catch {}
  function apply() {
    const theme=effectiveTheme(mode,!!media?.matches);
    root.setAttribute('data-app-theme',theme);
    root.setAttribute('data-theme-mode',mode);
    setBase(base);
    meta?.setAttribute('content',theme==='dark'?'#17151c':'#f7f6fa');
  }
  function set(value) {
    mode=resolveThemeMode(value);
    try {storage?.setItem(themeStorageKey,mode);} catch {}
    apply();
  }
  apply();
  const onChange=()=>{if(mode==='system') apply();};
  if(media?.addEventListener) media.addEventListener('change',onChange);
  else media?.addListener?.(onChange);
  return {get mode(){return mode;},set,setBase};
}

// Interpolate toward a neutral endpoint in OKLCH. A neutral has no hue,
// so changing L and scaling a/b preserves the source hue until gamut clipping.
const linear=x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4;
const rgb=hex=>hex.slice(1).match(/../g).map(v=>linear(parseInt(v,16)/255));
function luminance(hex){
  const [r,g,b]=rgb(hex);
  return .2126*r+.7152*g+.0722*b;
}
export function contrast(a,b){
  const x=luminance(a)+.05,y=luminance(b)+.05;
  return Math.max(x,y)/Math.min(x,y);
}
function ramp(hex){
  const [r,g,b]=rgb(hex);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  const encode=v=>Math.round(255*Math.min(1,Math.max(0,v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055))).toString(16).padStart(2,'0');
  return (endpoint,amount)=>{
    const [x,y,z]=[l,m,s].map(v=>(v*(1-amount)+endpoint*amount)**3);
    return '#'+[4.0767416621*x-3.3077115913*y+.2309699292*z,
      -1.2684380046*x+2.6097574011*y-.3413193965*z,
      -.0041960863*x-.7034186147*y+1.707614701*z].map(encode).join('');
  };
}
export function accentTokens(seed,dark,surfaces){
  const mix=ramp(seed),ink=Number(dark),paper=1-ink;
  const tint=mix(paper,dark?.68:.89),onAction=mix(paper,1);
  const backgrounds=[...surfaces,tint,onAction];
  let accent=seed;
  for(let step=1;step<=100 && backgrounds.some(bg=>contrast(accent,bg)<4.6);step++)
    accent=mix(ink,step/100);
  return {'theme-primary':accent,'theme-on-primary':onAction,'theme-container':tint,
    'theme-border':mix(ink,.35),'theme-tint':accent+'1a'};
}

// Resolve foreground against a sample of the composited surface, not its base paint.
export const tones = { light: '#ffffff', dark: '#000000' };
export const blendHex = (front, back, alpha) => '#' + front.slice(1).match(/../g).map((pair,i)=>{
  const b=parseInt(back.slice(1+2*i,3+2*i),16);
  return Math.round(b+(parseInt(pair,16)-b)*alpha).toString(16).padStart(2,'0');
}).join('');
export function surfaceTokens(samples, preference='auto', custom=tones.dark) {
  const score = color => samples.reduce((sum,bg)=>sum+Math.min(1,contrast(color,bg)/7),0);
  const automatic=score(tones.light)>score(tones.dark)?tones.light:tones.dark;
  const ink=preference==='custom'?custom:tones[preference]||automatic;
  const low=samples.filter(bg=>contrast(ink,bg)<4.5).length;
  const halo=contrast(ink,tones.light)>contrast(ink,tones.dark)?tones.light:tones.dark;
  const mean=samples.reduce((x,y,i)=>blendHex(y,x,1/(i+1)));
  const muted=blendHex(ink,mean,.82);
  return {ink,halo,muted:contrast(muted,mean)>=4.5?muted:ink,low:low>0};
}
