// The application appearance is independent of artist colors and exported paper palettes.
export const themeModes=['system','light','dark'];
export const themeStorageKey='oshi-theme';
export const resolveThemeMode=value=>themeModes.includes(value)?value:'system';
export const effectiveTheme=(mode,prefersDark)=>resolveThemeMode(mode)==='system'?(prefersDark?'dark':'light'):mode;
export function createThemeController({storage,media,root,meta}) {
  let mode='system';
  try {mode=resolveThemeMode(storage?.getItem(themeStorageKey));} catch {}
  function apply() {
    const theme=effectiveTheme(mode,!!media?.matches);
    root.setAttribute('data-app-theme',theme);
    root.setAttribute('data-theme-mode',mode);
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
  return {get mode(){return mode;},set};
}
