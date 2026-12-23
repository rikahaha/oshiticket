// Keep the download/share request inside the user's click handler (important on iOS).
export function exportPng(canvas,filename,{onPreview=()=>{},onError=()=>{},env=globalThis}={}) {
  try {
    if(!canvas) throw Error('canvas');
    const data=canvas.toDataURL('image/png');
    if(!data.startsWith('data:image/png;base64,')) throw Error('png');
    const bytes=Uint8Array.from(env.atob(data.split(',')[1]),c=>c.charCodeAt(0));
    const blob=new env.Blob([bytes],{type:'image/png'});
    onPreview(data);
    const nav=env.navigator;
    if(typeof env.File==='function'&&typeof nav?.share==='function'&&typeof nav?.canShare==='function') {
      const file=new env.File([blob],filename,{type:'image/png'});
      const payload={files:[file]};
      if(nav.canShare(payload)) {
        try {
          Promise.resolve(nav.share(payload)).catch(error=>{
            if(error?.name!=='AbortError') onError(error);
          });
          return;
        } catch(error) {
          if(error?.name==='AbortError') return;
          // A synchronous failure can still fall through to a download.
        }
      }
    }
    const url=env.URL.createObjectURL(blob);
    const a=env.document.createElement('a');
    a.href=url; a.download=filename;
    env.document.body.appendChild(a);
    try { a.click(); }
    finally { a.remove();env.setTimeout(()=>env.URL.revokeObjectURL(url),60000); }
  } catch(error) {onError(error);}
}
