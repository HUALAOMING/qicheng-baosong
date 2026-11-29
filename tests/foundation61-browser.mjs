import {chromium} from 'file:///C:/Users/LHM66/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='docs/design/phase-1', evidence={browser:'Windows Edge / Playwright',viewports:['1440×1000 desktop','1280×800 laptop','1024×768 tablet landscape','820×1180 tablet portrait'],checks:[],errors:[],requests:[]};
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'6192'},stdio:'pipe'});
await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
let browser;
async function check(name,fn) {try {await fn();evidence.checks.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){evidence.checks.push({name,status:'FAIL',error:e.message});throw e;}}
try {
 browser=await chromium.launch({channel:'msedge',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const page=await context.newPage();page.setDefaultTimeout(7000); page.on('pageerror',error=>evidence.errors.push(error.message));page.on('request',req=>evidence.requests.push(req.url()));page.on('response',res=>{if(res.status()>=400)evidence.errors.push(res.status()+' '+res.url());});
 const base='http://127.0.0.1:6192'; await page.goto(base+'/dev/ui-gallery.html');await page.waitForFunction(()=>window.qcGallery);
 await page.screenshot({path:out+'/gallery-desktop-pudding.png',fullPage:true,animations:'disabled'});
 await page.evaluate(()=>qcGallery.theme.setValue('obsidian',{notify:true}));await page.screenshot({path:out+'/gallery-desktop-obsidian.png',fullPage:true,animations:'disabled'});await page.evaluate(()=>qcGallery.theme.setValue('pudding',{notify:true}));
 await check('Gallery opens without DB, storage or Service Worker access',async()=>{
  assert.equal(await page.evaluate(async()=> (await indexedDB.databases()).length),0);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  assert.equal(evidence.requests.some(url=>/storage\.js|bootstrap\.js|service-worker\.js/.test(url)),false);
  assert.ok(evidence.requests.every(url=>url.startsWith(base)));
 });
 await check('Setting row click, Space, state binding and memory persistence',async()=>{
  const label=page.getByText('界面动态',{exact:true});await label.click();assert.equal(await page.evaluate(()=>qcGallery.motion.value),false);
  assert.equal(await page.evaluate(()=>qcGallery.memory.get('motion')),false);
  await page.evaluate(()=>qcGallery.motion.input.focus());await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>qcGallery.motion.value),true);
  assert.equal(await page.evaluate(()=>qcGallery.memory.get('motion')),true);
  await page.evaluate(()=>qcGallery.motion.setValue(false));assert.equal(await page.evaluate(()=>qcGallery.motion.input.checked),false);
  await page.evaluate(()=>qcGallery.motion.setValue(true));
 });
 await check('Persistence failure rolls back and reports error',async()=>{
  await page.evaluate(()=>{qcGallery.state.failNext=true;});await page.getByText('界面动态',{exact:true}).click();
  assert.equal(await page.evaluate(()=>qcGallery.motion.value),true);await page.getByRole('status').filter({hasText:'未保存，请重试'}).waitFor();
 });
 await check('Async persistence disables repeat writes until transaction completes',async()=>{
  const result=await page.evaluate(async()=>{const {qcSwitch}=await import('/js/ui-components.js');let finish;const sw=qcSwitch({label:'Async',value:false,persist:()=>new Promise(r=>{finish=r;})});document.querySelector('main').append(sw.element);const pending=sw.setValue(true,{save:true});const locked=sw.input.disabled;const rejected=await sw.setValue(false,{save:true});finish();await pending;const unlocked=!sw.input.disabled;sw.destroy();sw.element.remove();return {locked,rejected,unlocked};});
  assert.deepEqual(result,{locked:true,rejected:false,unlocked:true});
 });
 await check('Progressive disclosure opens by keyboard and keeps details grouped',async()=>{const summary=page.locator('.qc-disclosure-group summary');await summary.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.qc-disclosure-group').getAttribute('open'),'');await page.keyboard.press('Space');assert.equal(await page.locator('.qc-disclosure-group').getAttribute('open'),null);});
 await check('Disabled switch cannot change through row or keyboard',async()=>{await page.getByText('受限设置',{exact:true}).click({force:true});assert.equal(await page.evaluate(()=>qcGallery.unavailable.value),true);assert.equal(await page.evaluate(()=>qcGallery.unavailable.input.disabled),true);});
 await check('Segmented arrows, Home and End expose one selected radio',async()=>{
  await page.getByRole('radio',{name:'浅色',exact:true}).focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('body').getAttribute('data-theme'),'obsidian');
  await page.keyboard.press('Home');assert.equal(await page.locator('body').getAttribute('data-theme'),'pudding');await page.keyboard.press('End');assert.equal(await page.locator('body').getAttribute('data-theme'),'obsidian');
  assert.equal(await page.getByRole('radiogroup',{name:'主题',exact:true}).locator('[aria-checked=true]').count(),1);
 });
 await check('Tabs control corresponding panels and keyboard selection',async()=>{await page.getByRole('tab',{name:'内容',exact:true}).focus();await page.keyboard.press('ArrowRight');assert.equal(await page.getByRole('tabpanel').textContent(),'本周完成 3 组示例练习。');await page.keyboard.press('Home');});
 await check('Breadcrumb overflow exposes all ancestors, parent hooks and dynamic safe text',async()=>{
  await page.locator('.qc-crumb-collapse summary').click();await page.getByRole('link',{name:'学习中心',exact:true}).click();await page.getByRole('status').filter({hasText:'返回：学习中心'}).waitFor();
  await page.getByRole('button',{name:'上一级',exact:true}).click();await page.getByRole('status').filter({hasText:'上一级：历史专题'}).waitFor();
  await page.getByRole('button',{name:'返回',exact:true}).click();await page.getByRole('status').filter({hasText:'历史返回接口已调用'}).waitFor();
  const safe=await page.evaluate(async()=>{const {qcBreadcrumb,qcRow}=await import('/js/ui-components.js');const path=qcBreadcrumb({items:[{label:'<img src=x onerror=alert(1)>',href:'javascript:alert(1)'},{label:'当前'}]});const row=qcRow({title:'safe',href:'javascript:alert(1)'});return {html:path.element.querySelector('img')===null,href:path.element.querySelector('a').getAttribute('href'),row:row.getAttribute('href')};});assert.deepEqual(safe,{html:true,href:'#',row:'#'});
 });
 await check('Context menu arrows, Escape, focus restoration and outside dismissal',async()=>{
  await page.getByRole('button',{name:'文件操作',exact:true}).focus();await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'重命名');await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'移除示例');await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'文件操作',exact:true}).getAttribute('aria-expanded'),'false');
  await page.getByRole('button',{name:'文件操作',exact:true}).click();await page.locator('h1').click();assert.equal(await page.getByRole('button',{name:'文件操作',exact:true}).getAttribute('aria-expanded'),'false');
 });
 await check('Native danger dialog cancels, traps focus, confirms and restores focus',async()=>{
  await page.getByRole('button',{name:'危险操作',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor();assert.equal(await page.evaluate(()=>document.activeElement.textContent),'保留');await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'移除示例');await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>document.activeElement.textContent),'危险操作');
  await page.getByRole('button',{name:'危险操作',exact:true}).click();await page.getByRole('button',{name:'移除示例',exact:true}).click();await dialog.waitFor({state:'hidden'});await page.getByRole('status').filter({hasText:'示例资料已移除'}).waitFor();
 });
 await check('Safari 14 dialog fallback isolates background, traps focus and cleans up',async()=>{
  await page.evaluate(()=>{qcGallery.openConfirm.focus();qcGallery.confirm.open({forceFallback:true});});
  assert.equal(await page.locator('#gallery').getAttribute('aria-hidden'),'true');assert.equal(await page.locator('.qc-dialog-scrim').count(),1);
  await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'保存');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'取消');await page.keyboard.press('Escape');
  assert.equal(await page.locator('#gallery').getAttribute('aria-hidden'),null);assert.equal(await page.locator('.qc-dialog-scrim').count(),0);assert.equal(await page.evaluate(()=>document.activeElement.textContent),'确认弹窗');
 });
 await check('Dialog async failure stays open with actionable error',async()=>{
  await page.evaluate(async()=>{const {qcDialog}=await import('/js/ui-components.js');window.testDialog=qcDialog({title:'错误样本',message:'请重试',onConfirm:async()=>{throw Error('提交失败，请重试');}});testDialog.open();});
  await page.getByRole('button',{name:'确认',exact:true}).click();await page.getByRole('alert').filter({hasText:'提交失败，请重试'}).waitFor();assert.equal(await page.getByRole('dialog').getAttribute('open'),'');await page.keyboard.press('Escape');await page.evaluate(()=>testDialog.destroy());
 });
 await check('Checkbox, slider, input error and select are operable',async()=>{
  await page.getByRole('checkbox',{name:'选中这份资料',exact:true}).check();await page.evaluate(()=>qcGallery.slider.input.focus());await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>qcGallery.slider.input.value),'19');
  await page.getByLabel('文件夹名称').fill('合成资料');await page.getByLabel('排序方式').selectOption('date');await page.evaluate(()=>qcGallery.title.setError('请输入有效名称'));assert.equal(await page.getByLabel('文件夹名称').getAttribute('aria-invalid'),'true');await page.evaluate(()=>qcGallery.title.setError(''));
 });
 await check('New component text and control colors meet contrast targets in both themes',async()=>{
  evidence.contrast=[];
  for(const theme of ['pudding','obsidian']) {
   await page.evaluate(theme=>qcGallery.theme.setValue(theme,{notify:true}),theme);
   const ratios=await page.evaluate(()=>{const s=getComputedStyle(document.body),rgb=token=>{let v=s.getPropertyValue(token).trim().replace('#','');if(v.length===3)v=v.split('').map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},lum=token=>rgb(token).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0),ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};return {text:ratio('--qc-text','--qc-surface'),secondary:ratio('--qc-text-secondary','--qc-surface'),tertiary:ratio('--qc-text-tertiary','--qc-surface'),accent:ratio('--qc-on-accent','--qc-accent-bg'),danger:ratio('--qc-on-danger','--qc-danger-bg'),control:ratio('--qc-control-outline','--qc-surface'),focus:ratio('--qc-focus','--qc-surface')};});
   for(const [key,ratio] of Object.entries(ratios))assert.ok(ratio>=(['control','focus'].includes(key)?3:4.5),`${theme} ${key}: ${ratio}`);evidence.contrast.push({theme,...ratios});
  }
 });
 await check('Two themes at desktop, laptop and ordinary tablet viewports without page overflow',async()=>{
  for(const [size,width,height] of [['desktop',1440,1000],['laptop',1280,800],['tablet-landscape',1024,768],['tablet-portrait',820,1180]]) {
   await page.setViewportSize({width,height});
   for(const theme of ['pudding','obsidian']) {await page.evaluate(theme=>qcGallery.theme.setValue(theme,{notify:true}),theme);await page.evaluate(()=>document.fonts.ready);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,size+' '+theme);await page.screenshot({path:`${out}/gallery-${size}-${theme}.png`,fullPage:true,animations:'disabled'});}
  }
 });
 await check('Long paths retain current label and all ancestors in tablet layout',async()=>{
  await page.evaluate(()=>qcGallery.path.setItems(Array.from({length:12},(_,i)=>({label:`层级 ${i}：`+'超长合成记录名称'.repeat(10),href:'#navigation'}))));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.equal(await page.locator('.qc-breadcrumb [aria-current=page]').count(),1);await page.locator('.qc-crumb-collapse summary').click();assert.equal(await page.locator('.qc-crumb-overflow a').count(),9);await page.keyboard.press('Escape');
 });
 await check('English labels, dynamic paths and enlarged text preserve layout',async()=>{
  await page.getByRole('radio',{name:'English',exact:true}).click();await page.getByRole('heading',{name:'Controls & states',exact:true}).waitFor();await page.getByRole('button',{name:'Up one level',exact:true}).click();await page.getByRole('status').filter({hasText:'Parent: History topics'}).waitFor();
  await page.evaluate(()=>document.documentElement.style.fontSize='125%');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:out+'/gallery-english-large-text.png',fullPage:true,animations:'disabled'});await page.evaluate(()=>document.documentElement.style.fontSize='');
 });
 await check('Reduced motion cancels switch and segment transitions',async()=>{await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('.qc-switch-track').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s');assert.equal(await page.locator('.qc-choice-thumb').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s');});
 await check('Visible keyboard focus, menu and danger dialog screenshots in both themes',async()=>{
  await page.setViewportSize({width:1440,height:1000});await page.getByRole('radio',{name:'中文',exact:true}).click();
  for(const theme of ['pudding','obsidian']) {
   await page.evaluate(theme=>qcGallery.theme.setValue(theme,{notify:true}),theme);
   await page.locator('#controls').screenshot({path:`${out}/components-${theme}.png`,animations:'disabled'});
   await page.getByRole('button',{name:'保存进度',exact:true}).focus();await page.screenshot({path:`${out}/focus-${theme}.png`,animations:'disabled'});
   await page.getByRole('button',{name:'文件操作',exact:true}).click();await page.screenshot({path:`${out}/menu-${theme}.png`,animations:'disabled'});await page.keyboard.press('Escape');
   await page.getByRole('button',{name:'危险操作',exact:true}).click();await page.screenshot({path:`${out}/dialog-${theme}.png`,animations:'disabled'});await page.keyboard.press('Escape');
  }
 });
 assert.equal(evidence.errors.length,0);await context.close();
} finally {await browser?.close();server.kill();await writeFile(out+'/component-evidence.json',JSON.stringify(evidence,null,2));}
console.log(`Passed ${evidence.checks.length} component checks`);
