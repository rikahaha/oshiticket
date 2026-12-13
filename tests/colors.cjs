// Run against a local static server with Playwright. All data lives in a temporary browser context.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.OSHI_URL || 'http://127.0.0.1:3000/';
(async () => {
  const browser = await chromium.launch({executablePath: process.env.OSHI_CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    const capture = async name=>{
      if(process.env.CAPTURES) await page.screenshot({path:process.env.CAPTURES+'/'+name+'.png'});
    };
    await page.goto(base);
    await page.waitForSelector('nav');
    await page.evaluate(async()=>{
      const {restore} = await import('./src/storage.js');
      const {jstDate,roundTemplate} = await import('./src/domain.js');
      const date = jstDate();
      const show = {id:'live',name:'Winter Lights',date,artists:['Luna','Mio'],venue:'Tokyo',time:'19:00',end:'',images:[],
        announcement:'',official:'',notes:'',pickedUp:false,notGoing:false,pickupStart:'',pickupEnd:'',pickupUrl:'',rounds:[roundTemplate()]};
      const photos = show.artists.map((name,i)=>{
        const canvas = document.createElement('canvas');
        canvas.width=180; canvas.height=260;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='white'; ctx.fillRect(0,0,180,260);
        ctx.fillStyle=i?'#00B4D8':'#EF476F'; ctx.fillRect(10,10,160,194);
        return {date,artists:[name],id:name,liveId:'live',src:canvas.toDataURL(),received:'',cover:!i,note:'',credit:'',category:'cheki'};
      });
      await restore([show],{photos,anniversaries:[]});
    });
    await page.reload();
    const nav = name=>page.click('nav [data-key="'+name+'"]');
    await nav('memories');
    await page.click('[data-act=oshi]');
    await page.locator('.oshi-row').nth(1).locator('[data-color="#EF476F"]').click();
    await page.locator('.oshi-row').nth(2).locator('[data-color="#00B4D8"]').click();
    await capture('web-colors');
    await page.click('[data-save]');
    await page.waitForSelector('.memory-grid .oshi-marks');
    await page.reload();
    await nav('list');
    assert.equal(await page.locator('.record .oshi-marks i').count(),2);
    await capture('web-live');
    await page.click('.record');
    assert.equal(await page.locator('.chips .oshi-marks i').count(),2);
    await page.click('[data-act=back]');
    await nav('calendar');
    assert.equal(await page.locator('.marked .day-types .showDays').count(),1);
    await nav('memories');
    assert.equal(await page.locator('.memory-grid .oshi-marks i').count(),2);
    await capture('web-memories');
    await page.selectOption('[name=memory-artist]','Mio');
    assert.equal(await page.locator('.memory-grid .oshi-marks i').count(),1);
    await page.click('[data-memory=summary]');
    await page.waitForSelector('#memory-canvas:visible');
    await page.waitForFunction(()=>{
      const c=document.querySelector('#memory-canvas');
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      return pixels.some((v,i)=>i%4===0 && v===0 && pixels[i+1]===180 && pixels[i+2]===216);
    });
    await page.locator("#memory-canvas").scrollIntoViewIfNeeded();
    await capture("web-recap");
    assert.ok(await page.evaluate(async()=>{
      const {read,readMemories,encode,decodeBackup} = await import('./src/storage.js');
      const {removeMemory} = await import('./src/memories.js');
      const memory = removeMemory(await readMemories(),'Luna');
      const backup = decodeBackup(encode(await read(),memory));
      if (backup.memories.oshiColors.Luna !== '#EF476F') return false;
      backup.memories.oshiColors.Luna = 'bad';
      try {decodeBackup(encode(backup.lives,backup.memories));return false;} catch {return true;}
    }));
    await page.click('[data-act=settings]');
    await page.selectOption('#language','ja-JP');
    await page.getByRole('button',{name:'推しカラー'}).click();
    await page.locator('.oshi-row').nth(1).locator('[data-reset]').click();
    await page.click('[data-save]');
    await page.waitForSelector('dialog',{state:'detached'});
    await page.selectOption('#language','en');
    await page.getByRole('button',{name:'Oshi colors'}).click();
    assert.equal(await page.locator('[aria-pressed=true]').count(),1);
    await page.locator('dialog form input').fill('Rin');
    await page.getByRole('button',{name:'Add group'}).click();
    await page.locator('.oshi-row').last().locator('input[type=color]').fill('#ab33cc');
    await page.locator('.oshi-row').first().locator('[data-color="#FFCD38"]').click();
    await page.click('[data-save]');
    await page.waitForSelector('dialog',{state:'detached'});
    const colors = await page.evaluate(async()=>{
      const {readMemories} = await import('./src/storage.js');
      return (await readMemories()).oshiColors;
    });
    assert.deepEqual(colors,{Mio:'#00B4D8',Rin:'#AB33CC','':'#FFCD38'});
    await page.click("[data-act=back]");
    await page.click('[data-memory=back]');
    await page.click('.memory-grid button:has(img)');
    await page.locator('[data-memory=open-photo]').first().click();
    await page.click('[data-memory=edit]');
    await page.click('[data-tag="Rin"]');
    assert.equal(await page.inputValue('[name=artists-0]'),'Rin');
    await page.click('[data-memory-form=photos] [type=submit]');
    await page.click('[data-memory=open-photo][data-value=Mio]');
    await page.waitForSelector('.memory-photo');
    assert.equal(await page.locator('.memory-photo i[style*="AB33CC"]').count(),1);
    assert.deepEqual(errors,[]);
    console.log('Color selection, persistence, calendar, filters, recap pixels, backups, reset, languages passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
