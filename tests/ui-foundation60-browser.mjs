import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {chromium531} from './browser531-support.mjs';

const out='tests/generated/ui60';
await mkdir(out,{recursive:true});
let resolveAddress,rejectAddress;
const readyAddress=new Promise((resolve,reject)=>{resolveAddress=resolve;rejectAddress=reject;});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'0'},windowsHide:true});
server.stdout.on('data',data=>{
  const address=String(data).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  if(address)resolveAddress(address);
});
server.once('error',rejectAddress);
server.once('exit',code=>rejectAddress(new Error('Local preview exited: '+code)));
const timeout=setTimeout(()=>rejectAddress(new Error('Local preview unavailable')),10000);
let browser;
try{
 const base=await readyAddress;
 clearTimeout(timeout);
 browser=await chromium531.launch({channel:'msedge'});
 for(const [device,width,height] of [['desktop',1360,900],['ipad-mini-landscape',1133,744],['phone',390,844]]){
  const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block',locale:'zh-CN'});
  try{
   const page=await context.newPage(),native=[],errors=[];
   page.on('dialog',dialog=>{native.push(dialog.type());dialog.dismiss();});
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(base);
   const startup=page.locator('#startupChoice52[open]');
   await startup.waitFor();
   for(const theme of ['pudding','obsidian']){
    await page.evaluate(theme=>{document.body.dataset.theme=theme;},theme);
    const rects=await startup.locator('.actions button').evaluateAll(nodes=>nodes.map(b=>b.getBoundingClientRect().toJSON()));
    for(const rect of rects){
     assert.ok(Math.abs(rect.width-rects[0].width)<1);
     assert.ok(Math.abs(rect.height-rects[0].height)<1);
    }
    if(width>560){
     assert.ok(rects.every(box=>Math.abs(box.top-rects[0].top)<1));
     assert.ok(Math.abs((rects[2].left-rects[1].right)-(rects[1].left-rects[0].right))<1);
    }else{
     assert.ok(rects.every(box=>Math.abs(box.left-rects[0].left)<1));
     assert.ok(rects[2].top>rects[1].top && rects[1].top>rects[0].top);
    }
    await page.screenshot({path:out+'/startup-'+device+'-'+theme+'.png'});
   }
   await page.locator('#startupContinue52').click();
   await page.evaluate(()=>{
    const saved=ResumeStudio.getState();
    saved.profile.name='确认流程测试资料';
    ResumeStudio.setState(saved);
    return ResumeStudio.save();
   });
   const escapeResult=page.evaluate(async()=>{
    const {confirmAction}=await import('/js/app.js');
    const opener=document.querySelector('.menu-toggle');
    opener.focus();
    return confirmAction('确认删除当前测试记录？','删除后，测试记录将从列表移除。','删除',{danger:true});
   });
   const dialog=page.locator('#confirmDialog[open]');
   await dialog.waitFor();
   assert.equal(await page.evaluate(()=>document.activeElement.id),'confirmCancel');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'confirmAccept');
   assert.equal(await page.locator('#confirmAccept').evaluate(b=>getComputedStyle(b).color),'rgb(255, 255, 255)');
   assert.ok(await page.locator('#confirmAccept').evaluate(b=>b.classList.contains('danger-button')));
   await page.screenshot({path:out+'/danger-'+device+'.png'});
   await page.keyboard.press('Escape');
   assert.equal(await escapeResult,false);
   assert.ok(await page.evaluate(()=>document.activeElement.classList.contains('menu-toggle')));
   await page.evaluate(()=>ResumeStudio.go3('calendar'));
   const toolbar=page.locator('.topbar-actions');
   const tools=await toolbar.locator('.global-search-button53, #helpToggle').evaluateAll(nodes=>nodes.map(b=>b.getBoundingClientRect().toJSON()));
   assert.equal(tools.length,2);
   assert.ok(tools.every(box=>box.width===44 && box.height===44 && Math.abs(box.top-tools[0].top)<1));
   await toolbar.locator('#helpToggle').click();
   await page.locator('#helpPanel:visible').waitFor();
   await page.keyboard.press('Escape');
   await page.locator('#helpPanel').waitFor({state:'hidden'});
   if(device==='desktop'){
    await page.evaluate(async()=>{(await import('/js/modules/markdown.js')).openMarkdownImport31();});
    const input=page.locator('#mdFile31');
    const file={name:'synthetic.md',mimeType:'text/markdown',buffer:Buffer.from('## 基本信息\n- 姓名：覆盖确认测试\n')};
    await input.setInputFiles(file);
    await page.locator('#confirmCancel').click();
    assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),'确认流程测试资料');
    await input.setInputFiles(file);
    await page.locator('#confirmAccept').click();
    await page.waitForFunction(()=>ResumeStudio.getState().profile.name==='覆盖确认测试');
   }
   assert.deepEqual(native,[]);
   assert.deepEqual(errors,[]);
   console.log('PASS | '+device+' startup alignment and danger confirmation keyboard behavior');
  }finally{await context.close();}
 }
}finally{
 clearTimeout(timeout);
 await browser?.close();
 server.kill();
}
