const CACHE='oshi-ticket-share-inbox-v1';
export async function receiveShare(){
  const match=location.hash.match(/^#share=([a-f0-9-]{36})$/);
  if(!match)return null;
  const cache=await caches.open(CACHE),key=new URL('./share-inbox/'+match[1],new URL('./',location.href));
  const response=await cache.match(key);
  if(!response)throw Error('share');
  const data=await response.json();
  return {...data,consume:async()=>{
    await cache.delete(key);
    if(location.hash===match[0])window.history.replaceState(null,'',location.pathname+location.search);
  }};
}
