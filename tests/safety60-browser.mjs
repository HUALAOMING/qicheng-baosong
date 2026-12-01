import {initializedBrowserState61} from './initialized-browser61.mjs';
// Real Edge IndexedDB and site clearing. A test adapter maps the directory API
// to an isolated OS folder so the native chooser is not required in headless CI.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,access,mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium531 as chromium} from './browser531-support.mjs';
const base=process.env.QICHENG_TEST_URL60||'http://127.0.0.1:5849/',root=await mkdtemp(path.join(tmpdir(),'qicheng-recovery-edge-'));
const server=process.env.QICHENG_TEST_URL60?null:spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'5849'},stdio:'ignore',windowsHide:true});
let browser;
try{
 for(let i=0;i<70;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
 await page.exposeFunction('disk60',async(op,segments,text)=>{
  assert.ok(Array.isArray(segments)&&segments.length<=2&&segments.every(s=>/^[A-Za-z0-9_-]+(?:\.json)?$/.test(s)));
  const file=path.join(root,...segments);
  if(op==='dir')return mkdir(file,{recursive:true});
  if(op==='ls')return readdir(file);
  if(op==='file'){try{await writeFile(file,'',{flag:'ax'});}catch(e){if(e.code!=='EEXIST')throw e;}return;}
  if(op==='stat'){try{await access(file);return true;}catch{return false;}}
  if(op==='write')return writeFile(file,text);
  if(op==='read')return readFile(file,'utf8');
  throw Error('Unknown disk operation');
 });
 await page.addInitScript(()=>{
  globalThis.syntheticFolder60=(segments=[])=>({
   name:'Qicheng synthetic folder',
   async getDirectoryHandle(n,{create=false}={}){const p=[...segments,n];if(create)await disk60('dir',p);else if(!await disk60('stat',p))throw new DOMException('missing','NotFoundError');return syntheticFolder60(p);},
   async *entries(){for(const n of await disk60('ls',segments))yield [n,{kind:'file'}];},
   async getFileHandle(n,{create=false}={}){const p=[...segments,n];if(create)await disk60('file',p);else if(!await disk60('stat',p))throw new DOMException('missing','NotFoundError');
    return {getFile:async()=>new Blob([await disk60('read',p)]),createWritable:async()=>{let body;return {write:async data=>{body=data;},close:()=>disk60('write',p,body),abort:async()=>{}};}};
   }
  });
 });
 // Keep startup seeds and unrelated application timers out of this direct
 // storage roundtrip. All modules are loaded from the same application origin.
 const url=new URL('manifest.webmanifest',base).href;
 await page.goto(url);
 const before=await page.evaluate(async base=>{
  const {storage}=await import(new URL('js/storage.js',base)),{fresh}=await import(new URL('js/model.js',base));
  const {loadBuiltinData}=await import(new URL('js/data.js',base));await loadBuiltinData();
  const {captureBackup60,publishFolder60}=await import(new URL('js/safety60.js',base));
  const state=fresh();state.profile.name='合成恢复资料';state.versions[0].name='复原版本';
  const at=new Date().toISOString(),row=(id,extra)=>({id,rev:1,sourceDevice:'synthetic-test',updatedAt:at,...extra});
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/VZkAAAAASUVORK5CYII=';
  state.assets=[{id:'asset1',kind:'image',mime:'image/png',name:'synthetic.png',size:atob(png.split(',')[1]).length,data:png,createdAt:at,source:'test'}];
  const records={current:state,'v60:plans:p':row('p',{title:'总目标',start:'2026-01-01',end:'2027-01-01',status:'active'}),'v60:stages:s':row('s',{title:'学习阶段',planId:'p',start:'2026-01-01',end:'2027-01-01',status:'active'}),
   'v60:goals:g':row('g',{title:'学习目标',stageId:'s',target:2,source:'tasks'}),
   'v60:stages:new':row('new',{title:'直接创建的阶段',start:'2026-01-01',end:'2027-01-01',status:'active'}),
   'v60:goals:new':row('new',{title:'手动勾选的目标',stageId:'new',target:1,source:'manual',checked:true}),
   'v60:events:e':row('e',{title:'恢复后的里程碑',date:'2099-01-01',zone:'Asia/Shanghai',stageId:'s'}),
   'v60:plannerPrefs:home':row('home',{eventId:'e'}),
   'v60:tasks:t':row('t',{title:'每日阅读',goalId:'g',tagIds:[],priority:'orange',schedules:[{type:'daily',start:'2026-01-01',from:'2026-01-01'}]}),
   'v60:focusSessions:f':row('f',{mode:'pomodoro',taskId:'t',goalId:'g',startedAt:1000,endedAt:4000,durationMs:3000,completed:true,date:'2026-11-19'}),
   'resource:custom:synthetic':{schemaVersion:1,origin:'custom',bank:{id:'synthetic',name:'练习',version:'1.0.0',subject:'english',section:'grammar'},questions:[{id:'q',type:'true-false',question:'合成问题',answer:true,explanation:''}]},
   'question:note:synthetic/q':{schemaVersion:1,bankId:'synthetic',questionId:'q',text:'恢复批注',updatedAt:at}};
  await storage.setMany(records);
  const backup=await captureBackup60(),written=await publishFolder60(syntheticFolder60(),backup,[]);
  storage.close();return {name:written.name,expected:backup.records};
 },base);
 const session=await context.newCDPSession(page);
 await session.send('Storage.clearDataForOrigin',{origin:new URL(base).origin,storageTypes:'all'});
 await page.reload();
 const after=await page.evaluate(async ({base,name})=>{
  const {storage}=await import(new URL('js/storage.js',base));
  if(Object.keys(await storage.getAll()).length)throw Error('Site database was not cleared');
  const {loadBuiltinData}=await import(new URL('js/data.js',base));await loadBuiltinData();
  const {readFolderBackup60}=await import(new URL('js/safety60.js',base)),{planRecovery60,commitRecovery60}=await import(new URL('js/safety60-merge.js',base));
  const plan=await planRecovery60(await readFolderBackup60(syntheticFolder60(),name));await commitRecovery60(plan,{});
  return storage.getAll();
 },{base,name:before.name});
 for(const [key,value] of Object.entries(before.expected))assert.deepEqual(after[key],value,key);
 // Native handle cloning, locks and the debounced queue run separately
 // on a temporary OPFS handle. OPFS is only a test fixture for these APIs.
 const native=await page.evaluate(async base=>{
  const safety=await import(new URL('js/safety60.js',base)),{storage}=await import(new URL('js/storage.js',base));
  const root=await (await navigator.storage.getDirectory()).getDirectoryHandle('test-sync-queue',{create:true});
  const first=await safety.syncFolder60(root,[]);storage.enableActivityTracking();safety.startSafety60();
  await Promise.all(Array.from({length:8},(_,i)=>storage.set('synthetic:change:'+i,{n:i})));
  let status;
  for(let i=0;i<140;i++){
   status=await safety.safetyStatus60();
   if(status.pending===0&&status.link.versions.length>first.versions.length)break;
   await new Promise(r=>setTimeout(r,150));
  }
  const saved=await safety.readFolderBackup60(root,status.link.versions[0]);
  return {pending:status.pending,newVersions:status.link.versions.length-first.versions.length,count:Object.keys(saved.records).filter(k=>k.startsWith('synthetic:change:')).length};
 },base);
 assert.deepEqual(native,{pending:0,newVersions:1,count:8});
 // Keep a real second window open on the exact same task ID and revision.
 const peer=await context.newPage();await peer.goto(url);
 await peer.evaluate(async base=>{
  const {get60}=await import(new URL('js/workbench-data60.js',base));
  window.staleTask=await get60('tasks','t');
 },base);
 // Corrupt a synthetic workspace manifest so boot cannot project the old
 // DB. The independent bootstrap screen must recover without clearing it first.
 await page.evaluate(async base=>{
  const {storage}=await import(new URL('js/storage.js',base)),db=await storage.open();
  await new Promise((resolve,reject)=>{const tx=db.transaction('records','readwrite');tx.objectStore('records').put({__workspace521:1,fields:{missing:{ids:['absent']}}},'current');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
 },base);
 await page.evaluate(entries=>{for(const {name,value} of entries)localStorage.setItem(name,value);},initializedBrowserState61(base).origins[0].localStorage);
 await page.goto(base);await page.locator('#restoreEmergency').click();
 const rescueSource=await page.evaluate(async({base,name})=>(await import(new URL('js/safety60.js',base))).readFolderBackup60(syntheticFolder60(),name),{base,name:before.name});
 await page.locator('[data-rescue-file]').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rescueSource))});
 await page.locator('[data-rescue-apply]:visible').waitFor();
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('[data-rescue-apply]').click();
 await page.waitForFunction(()=>!!window.ResumeStudio);
 assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),'合成恢复资料');
 assert.ok(await page.evaluate(async()=>{const safety=await import('./js/safety60.js');const raw=await safety.safetyRead60(await safety.safetyRead60('last-rescue'));return raw.body.rows.some(([key,kind,value])=>key==='current'&&kind==='json'&&value.fields.missing.ids[0]==='absent');}));
 const conflict=await peer.evaluate(async base=>{
  const {put60}=await import(new URL('js/workbench-data60.js',base));
  try{await put60('tasks',{...window.staleTask,title:'Stale window'},window.staleTask.rev);return null;}
  catch(e){return e.name;}
 },base);
 assert.equal(conflict,'StorageConflictError');
 assert.equal(await page.evaluate(async()=>(await (await import('./js/workbench-data60.js')).get60('tasks','t')).title),'每日阅读');
 await peer.close();
 console.log('PASS stale open window could not overwrite the fully restored task with the same ID and revision.');
 console.log('PASS Edge site-data clear, physical external files and recovery of workspace, original bytes, bank, annotation, goals, task and focus history; native handle and Web Locks batched eight commits into one verified version.');
}finally{await browser?.close();server?.kill();}
