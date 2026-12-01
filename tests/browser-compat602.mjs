// Isolated browser regression for the 6.0.2 launcher, fallback dialog and recovery.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {chromium531} from './browser531-support.mjs';
import {initializedBrowserState61} from './initialized-browser61.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'tests/generated/compat602');
await mkdir(out,{recursive:true});
const scope='/compat602/';
const engines=process.env.QICHENG_LEGACY_PLAYWRIGHT;
const engine=process.env.QICHENG_COMPAT_ENGINE||'edge';
const launcher=engine==='edge'?chromium531:createRequire(import.meta.url)(engines)[engine];
const browser=await launcher.launch(engine==='edge'?{executablePath:process.env.QICHENG_BROWSER||
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}:{});
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json',
  '.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
let fault='';
let allowWorker=false;
const requestPaths=[];
const server=createServer(async(req,res)=>{
 try{
  const name=new URL(req.url,'http://localhost').pathname.slice(scope.length)||'index.html';
  const full=path.resolve(root,name);
  if(!full.startsWith(path.resolve(root)+path.sep))throw Error('path');
  requestPaths.push(name);
  if(name==='service-worker.js'&&!allowWorker)throw Error('Service Worker disabled for failure injection');
  if(fault==='resource'&&name==='js/app.js'||fault==='raw'&&['js/app.js','js/recovery-tools.js'].includes(name))throw Error('intentional missing file');
  let bytes=await readFile(full);
  if(fault==='parse'&&name==='js/app.js')bytes=Buffer.from('function {');
  if(fault==='init'&&name==='js/app.js')bytes=Buffer.from(bytes.toString().replace('async function boot () {',
    'async function boot () { throw new Error("Synthetic startup failure");'));
  res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(bytes);
 }catch(error){res.writeHead(404);res.end('Missing');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+scope;
const checks=[];
const storageState=initializedBrowserState61(url);
const context=await browser.newContext({viewport:{width:1360,height:900},locale:'zh-CN',acceptDownloads:true,serviceWorkers:'block',storageState});
const page=await context.newPage();
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const version=(await readFile(path.join(root,'package.json'),'utf8')).match(/"version": "([^"]+)/)[1];
const name='兼容验收 · 合成资料';
const binary=btoa('qicheng-compatible-blob');
const detail=()=>page.$eval('#recoveryDiagnostics',node=>node.value);
const mode=()=>page.evaluate(()=>({selected:QichengStartup.mode,active:QichengStartup.effective}));
const flag=()=>page.evaluate(()=>!!window.ResumeStudio);
const visible=async(selector)=>!!await page.$(selector);
async function check(label,test){
 await test();
 checks.push(label);
 console.log('PASS '+engine+' '+label);
}
async function ready(target=page){
 try{await target.waitForFunction(()=>window.ResumeStudio&&document.querySelector('#workspaceContent'),undefined,{timeout:30000});}
 catch(error){throw Error('No workspace at '+target.url()+': '+(await target.$eval('#recoveryDiagnostics',el=>el.value).catch(()=>''))+' '+error.message);}
 if(await target.$('#startupChoice52[open]'))await target.click('#startupContinue52');
}
async function settings(target=page){
 await target.evaluate(()=>ResumeStudio.go3('settings'));
 await target.click('[data-settings-category53="navigation"]');
 await target.waitForSelector('#browserMode602',{state:'visible'});
}
async function changeMode(value){
 await settings();
 try{
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:15000}),page.selectOption('#browserMode602',value)]);
 }catch(error){
  const status=await page.$eval('[data-browser-mode-status]',el=>el.textContent).catch(()=>'');
  const diagnostics=await page.evaluate(()=>({mode:localStorage.getItem('qicheng-browser-mode'),path:location.pathname,toast:document.querySelector('#toast')?.textContent})).catch(()=>null);
  throw Error('Mode '+value+' failed: '+status+' '+JSON.stringify(diagnostics)+' '+error.message);
 }
 await ready();
}
async function captureDownload(selector){
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:15000}),page.click(selector)]);
 return JSON.parse(await readFile(await download.path(),'utf8'));
}
async function recovery(){
 try{await page.waitForSelector('#recoveryTitle',{state:'visible',timeout:30000});}
 catch(error){
  const state=await page.evaluate(()=>({booted:!!window.ResumeStudio,stage:sessionStorage.getItem('qicheng-startup-failure'),
   startup:!!window.QichengStartup,worker:!!navigator.serviceWorker?.controller})).catch(()=>({}));
  throw Error('Recovery not visible at '+page.url()+' '+JSON.stringify({fault,state,errors,recent:requestPaths.slice(-12)})+' '+error.message);
 }
 assert.match(page.url(),/recovery\.html$/);
 assert.equal(await flag(),false);
}
let backup;
try{
 await check('automatic mode boots with native features or patches as needed',async()=>{
  await page.goto(url);
  await ready();
  assert.equal(await page.evaluate(()=>ResumeStudio.version),version);
  const actual=await mode();
  assert.deepEqual(actual,{selected:'auto',active:engine==='edge'?'standard':'compat'});
  assert.equal(requestPaths.includes('js/compat.js'),engine!=='edge');
  await settings();
  assert.equal(await page.$eval('#browserMode602',node=>node.value),'auto');
 });
 await check('two-button confirmation, Escape, focus return and dynamically created dialogs',async()=>{
  const show=()=>page.evaluate(async()=>{const {confirmDialog60}=await import('./js/utils/confirm-dialog60.js');window.answer=confirmDialog60('兼容测试','合成资料','继续');});
  await page.focus('#browserMode602');
  await show();
  await page.waitForSelector('#confirmDialog[open]');
  if(engine==='webkit'){
   assert.ok(await visible('.browser-dialog-backdrop'));
   await page.keyboard.press('Shift+Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'confirmAccept');
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>window.answer),false);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'browserMode602');
  await show();
  await page.click('#confirmAccept');
  assert.equal(await page.evaluate(()=>window.answer),true);
  await page.evaluate(async()=>{
   const {showQichengDialog}=await import('./js/utils/browser-dialog.js');
   const dialog=document.createElement('dialog');
   dialog.id='regression-dialog';
   dialog.innerHTML='<button type="button">关闭</button>';
   dialog.firstElementChild.onclick=()=>dialog.close();
   document.body.append(dialog);
   showQichengDialog(dialog);
  });
  await page.click('#regression-dialog button');
  assert.equal(await visible('#regression-dialog[open]'),false);
 });
 await check('settings reload all three modes with one database, saved workspace and Blob',async()=>{
  await page.evaluate(async({name,binary})=>{
   const draft=ResumeStudio.getState();
   draft.profile.name=name;
   draft.theme='obsidian';
   draft.assets=[{id:'compat-file',kind:'file',mime:'application/pdf',name:'sample.pdf',size:23,
     data:'data:application/pdf;base64,'+binary,createdAt:'2026-11-28T00:00:00.000Z',source:'upload'}];
   ResumeStudio.setState(draft);
  },{name,binary});
  for(const value of ['standard','compat','auto']){
   await changeMode(value);
   assert.equal((await mode()).selected,value);
   assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),name);
   const payload=await page.evaluate(async()=>{
    const {storage,DATABASE_NAME,DATABASE_VERSION}=await import('./js/storage.js');
    const workspace=await storage.getCurrent();
    return {db:DATABASE_NAME,version:DATABASE_VERSION,content:workspace.assets[0].data};
   });
   assert.deepEqual(payload,{db:'qicheng-v4',version:2,content:'data:application/pdf;base64,'+binary});
  }
  await settings();
  await page.screenshot({path:path.join(out,engine+'-settings-dark.png')});
  assert.deepEqual(errors,[]);
 });
 await check('parse failure enters the separate recovery document and shows copyable diagnostics',async()=>{
  fault='parse';
  await page.goto(url+'?parse-test=1');
  await recovery();
  const diagnostic=await detail();
  assert.ok(diagnostic.includes(version));
  assert.match(diagnostic,/SyntaxError|Unexpected|解析/);
  assert.ok(await page.$eval('#recoveryTitle',element=>element.textContent.includes('启程无法正常加载')));
  await page.click('summary');
  await page.click('#recoveryCopy');
  await page.waitForFunction(()=>document.querySelector('#recoveryCopyStatus').textContent.includes('诊断信息'));
  await page.screenshot({path:path.join(out,engine+'-recovery-dark-expanded.png')});
  backup=await captureDownload('#exportEmergency');
  assert.equal(backup.backupVersion,4);
  assert.equal(backup.records.current.profile.name,name);
  assert.equal(backup.records.current.assets[0].data,'data:application/pdf;base64,'+binary);
 });
 await check('resource or initialization failures allow recovery without a reload loop',async()=>{
  fault='resource';
  await Promise.all([page.waitForNavigation(),page.click('#retryStartup')]);
  await recovery();
  assert.match(await detail(),/TypeError|Error/);
  fault='init';
  await page.goto(url);
  await recovery();
  assert.match(await detail(),/Synthetic startup failure/);
  if(engine==='edge'){
   await Promise.all([page.waitForNavigation(),page.click('#recoveryCompat')]);
   await recovery();
   assert.deepEqual(await mode(),{selected:'compat',active:'compat'});
   assert.equal(await page.$eval('#recoveryCompat',node=>node.hidden),true);
   assert.match(await page.$eval('#recoveryReason',node=>node.textContent),/仍未能启动/);
   await Promise.all([page.waitForNavigation(),page.click('#recoveryStandard')]);
   await recovery();
   assert.equal((await mode()).selected,'standard');
  }
 });
 await check('damaged recovery dependencies keep export read-only and refuse restore and clear',async()=>{
  fault='raw';
  await page.goto(url);
  await recovery();
  const archive=await captureDownload('#exportEmergency');
  assert.equal(archive.rawVersion,1);
  assert.ok(archive.rows.some(row=>row[0].startsWith('@521:blob:')&&(row[1]==='blob'?row[2].base64===binary:row[2]==='data:application/pdf;base64,'+binary)));
  await page.click('#restoreEmergency');
  await page.waitForFunction(()=>document.querySelector('#emergencyStatus').textContent.includes('无法安全恢复'));
  await page.click('#clearEmergency');
  assert.equal(await page.$eval('#recoveryClearConfirm',node=>node.disabled),true);
  await page.fill('#recoveryClearText','清除本地数据');
  await page.click('#recoveryClearConfirm');
  await page.waitForFunction(()=>document.querySelector('#recoveryClearStatus').textContent.includes('已保留本地数据'));
  fault='';
  await page.goto(url);
  await ready();
  assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),name);
 });
 await check('complete restore validates checksum and restores original attachment bytes',async()=>{
  const incoming=await page.evaluate(async()=>{
   const {makeBackupEnvelope60}=await import('./js/safety60.js');
   const {storage}=await import('./js/storage.js');
   const {records,clock}=await storage.getAll({withClock:true});
   records.current.profile.name='恢复验收 · 合成资料';
   return makeBackupEnvelope60(records,clock,'合成测试备份');
  });
  fault='init';
  await page.goto(url);
  await recovery();
  await page.click('#restoreEmergency');
  await page.waitForSelector('[data-rescue-file]');
  const select=async(data)=>page.setInputFiles('[data-rescue-file]',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await select({...incoming,sha256:'0'.repeat(64)});
  await page.waitForFunction(()=>document.querySelector('[data-rescue-notice]').textContent.includes('校验失败'));
  assert.equal(await page.$eval('[data-rescue-apply]',node=>node.hidden),true);
  await select(incoming);
  await page.waitForSelector('[data-rescue-apply]',{state:'visible'});
  page.once('dialog',dialog=>dialog.dismiss());
  await page.click('[data-rescue-apply]');
  assert.match(page.url(),/recovery\.html$/);
  fault='';
  page.once('dialog',dialog=>dialog.accept());
  await Promise.all([page.waitForNavigation(),page.click('[data-rescue-apply]')]);
  await ready();
  const restored=await page.evaluate(async()=>{
   const {storage}=await import('./js/storage.js');
   const state=await storage.getCurrent();
   return {name:state.profile.name,data:state.assets[0].data};
  });
  assert.deepEqual(restored,{name:'恢复验收 · 合成资料',data:'data:application/pdf;base64,'+binary});
 });
 if(engine==='edge')await check('clear requires explicit typed confirmation and creates a protected snapshot',async()=>{
  fault='init';
  await page.goto(url);
  await recovery();
  await page.click('#clearEmergency');
  await page.fill('#recoveryClearText','清除');
  assert.equal(await page.$eval('#recoveryClearConfirm',node=>node.disabled),true);
  await page.click('#recoveryClearCancel');
  assert.equal(await page.$eval('#recoveryClearStep',node=>node.hidden),true);
  await page.click('#clearEmergency');
  await page.fill('#recoveryClearText','清除本地数据');
  fault='';
  await Promise.all([page.waitForNavigation(),page.click('#recoveryClearConfirm')]);
  await ready();
  const result=await page.evaluate(async()=>{
   const {storage}=await import('./js/storage.js');
   const {snapshotList60,readSnapshot60}=await import('./js/safety60.js');
   const snapshot=(await snapshotList60()).find(item=>item.reason==='启动恢复页清除前');
   return {cleared:await storage.get('__seedCleared'),prior:(await readSnapshot60(snapshot.id)).records.current.profile.name};
  });
  assert.deepEqual(result,{cleared:true,prior:'恢复验收 · 合成资料'});
 });
 if(engine==='edge')await check('registered PWA opens offline and serves standalone recovery when its entry cache is missing',async()=>{
  fault='';
  allowWorker=true;
  const installed=await browser.newContext({viewport:{width:1100,height:760},acceptDownloads:true,storageState});
  try{
   const offline=await installed.newPage();
   await offline.goto(url);
   await ready(offline);
   assert.equal(await offline.evaluate(()=>Promise.race([
    navigator.serviceWorker.ready.then(()=>true),
    new Promise(resolve=>setTimeout(()=>resolve(false),55000))
   ])),true,'The offline cache must finish installing.');
   await offline.goto(url+'index.html');
   await ready(offline);
   await offline.waitForFunction(()=>navigator.serviceWorker.controller);
   await offline.evaluate(async()=>{
    const draft=ResumeStudio.getState();draft.profile.name='离线恢复合成资料';ResumeStudio.setState(draft);
    await ResumeStudio.save();
   });
   await installed.setOffline(true);
   await offline.reload();
   await ready(offline);
   assert.equal(await offline.evaluate(()=>ResumeStudio.getState().profile.name),'离线恢复合成资料');
   await offline.goto(url+'recovery.html');
   await offline.waitForSelector('#recoveryTitle');
   const [download]=await Promise.all([offline.waitForEvent('download'),offline.click('#exportEmergency')]);
   assert.equal(JSON.parse(await readFile(await download.path(),'utf8')).records.current.profile.name,'离线恢复合成资料');
   await offline.evaluate(async()=>{
    const cacheName=(await caches.keys()).find(name=>name.startsWith('qicheng-static-'));
    const cache=await caches.open(cacheName);
    await cache.delete(new URL('index.html',location.href));
   });
   await offline.goto(url);
   await offline.waitForSelector('#recoveryTitle');
   assert.equal(await offline.evaluate(()=>!!window.ResumeStudio),false);
   await installed.setOffline(false);
   await offline.click('#retryStartup');
   await ready(offline);
   assert.equal(await offline.evaluate(()=>ResumeStudio.getState().profile.name),'离线恢复合成资料');
  }finally{allowWorker=false;await installed.close();}
 });
 if(engine==='edge'&&!process.argv.includes('--desktop'))await check('mobile installation copy and 390 px light and dark recovery layout',async()=>{
  const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'iPhone',serviceWorkers:'block',storageState});
  try{
   const mobile=await phone.newPage();
   fault='';
   await mobile.goto(url);
   await ready(mobile);
   await mobile.evaluate(()=>ResumeStudio.go3('settings'));
   await mobile.click('[data-settings-category53="updates"]');
   await mobile.click('[data-pwa-install]');
   assert.equal(await mobile.$eval('#toast',node=>node.textContent),'请点击添加到主屏幕。');
   fault='resource';
   await mobile.goto(url);
   await mobile.waitForSelector('#recoveryTitle');
   assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth),390);
   await mobile.screenshot({path:path.join(out,'edge-phone-recovery-light.png'),fullPage:true});
   await mobile.evaluate(()=>localStorage.setItem('qicheng-browser-theme','obsidian'));
   await mobile.reload();
   await mobile.screenshot({path:path.join(out,'edge-phone-recovery-dark.png'),fullPage:true});
  }finally{await phone.close();}
 });
}finally{
 await writeFile(path.join(out,engine+'-summary.json'),JSON.stringify({engine,version:await browser.version(),checks,errors},null,2));
 await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
