import {test} from 'node:test';
import assert from 'node:assert/strict';

// Exercise the actual module and HTML generation against an isolated in-memory
// browser API stub. This is not a layout, real DOM, or assistive-tech test.
test('dashboard, calendar and list use shared cards and translated states',async()=>{
 const date=i=>new Date(Date.now()+32400000+i*86400000).toISOString().slice(0,10);
 const show=(id,when,status,deadline)=>({id,name:id,artists:['Sample artist'],date:when,time:'18:00',doors:'17:30',end:'',venue:'Sample hall',notes:'',official:'',announcement:'',notGoing:false,pickedUp:false,pickupStart:'',pickupEnd:'',pickupUrl:'',images:[],appearances:[],rounds:[{id:'r-'+id,name:'Main',method:'lottery',status,deadline,paused:false,platform:'',saleUrl:'',paymentUrl:''}]});
 const records=[show('Today show',date(0),'paid',''),show('Overdue show',date(5),'waiting',date(-1)+'T23:59'),show('Due show',date(6),'waiting',date(0)+'T23:59'),show('Future show',date(7),'waiting',date(3)+'T23:59')];
 const handlers={};
 const results={innerHTML:''};
 const root={innerHTML:'',querySelector:s=>s==='#results'?results:null,addEventListener:(k,f)=>(handlers[k]??=[]).push(f)};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{languages:['en-GB']}});
 globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
 globalThis.document={querySelector:s=>s==='#app'?root:s==='#results'?results:null,documentElement:{},addEventListener:()=>{}};
 globalThis.window={scrollTo:()=>{}};
 const store={get:k=>({result:k==='lives'?records:undefined})};
 const db={transaction:()=>{const tx={objectStore:()=>store};queueMicrotask(()=>tx.oncomplete());return tx;}};
 globalThis.indexedDB={open:()=>{const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}};
 const oldInterval=globalThis.setInterval;globalThis.setInterval=()=>0;
 try {
  await import('../src/app.js');
  assert.equal(document.documentElement.lang,'en');
  assert.match(root.innerHTML,/Needs attention/);
  assert.match(root.innerHTML,/priority-task overdue-task/);
  assert.match(root.innerHTML,/Due show/);
  assert.match(root.innerHTML,/Today show/);
  assert.ok(root.innerHTML.indexOf('Today’s shows')<root.innerHTML.indexOf('Coming up'));
  assert.match(root.innerHTML,/Future show/);
  const click=dataset=>handlers.click.forEach(fn=>fn({target:{closest:s=>s==='[data-act]'?{dataset}:null}}));
  click({act:'nav',key:'list'});
  assert.match(root.innerHTML,/list-filters/);
  assert.match(root.innerHTML,/status-badge mint/);
  assert.match(root.innerHTML,/aria-current="page"/);
  handlers.input.forEach(fn=>fn({target:{id:'search',value:'no matching fixture'}}));
  assert.match(results.innerHTML,/No matching shows/);
  click({act:'nav',key:'calendar'});
  assert.match(root.innerHTML,/live-card/);
  assert.match(root.innerHTML,/aria-pressed="true"/);
  click({act:'settings'});
  assert.match(root.innerHTML,/Settings &amp; backup/);
  handlers.change.forEach(fn=>fn({target:{id:'language',value:'ja-JP'}}));
  assert.equal(document.documentElement.lang,'ja-JP');
  assert.match(root.innerHTML,/設定とバックアップ/);
 } finally {
  globalThis.setInterval=oldInterval;
 }
});
