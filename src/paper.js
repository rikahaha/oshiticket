export const paperThemes={
  lilac:{paper:'#e9e0f6',white:'#fbf7ff',line:'#ded3ec',ink:'#382653',secondary:'#645273'},
  cream:{paper:'#f0e4d6',white:'#fffbf5',line:'#e4d5c4',ink:'#422f2b',secondary:'#715953'},
  ink:{paper:'#20223b',white:'#2e314c',line:'#434564',ink:'#f9f1ff',secondary:'#c9c5df'}
};
export const validTheme = key => typeof key==='string' &&
  (Object.hasOwn(paperThemes,key)||/^#[0-9a-f]{6}$/i.test(key));

function mix(hex,target,amount) {
  return '#'+hex.slice(1).match(/../g).map(pair=>
    Math.round(parseInt(pair,16)*(1-amount)+target*amount).toString(16).padStart(2,'0')).join('');
}
export function paperFor(key) {
  if(!validTheme(key)) return paperThemes.lilac;
  if(paperThemes[key]) return paperThemes[key];
  // Keep the selected hue on the frame. Soften the date cells for legible numbers.
  const light=key.slice(1).match(/../g).map(pair=>{
    const v=parseInt(pair,16)/255;
    return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;
  });
  const dark=0.2126*light[0]+0.7152*light[1]+0.0722*light[2]<0.179;
  const base=dark?0:255, text=dark?255:0;
  return {paper:mix(key,base,0.42),white:mix(key,base,0.82),frame:key,contrast:dark?'#fff':'#000',
    ink:mix(key,text,0.82),secondary:mix(key,text,0.67)};
}
