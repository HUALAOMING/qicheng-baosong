// Same-origin upgrade of the actual 6.0.2 worker using only synthetic records.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {chromium531} from './browser531-support.mjs';

const root=process.cwd(),old=path.resolve(process.env.QICHENG_ACCESS_LEGACY || '../qicheng-6.0.2-compat');
const scope='/qicheng-baosong/';
const oldRelease=JSON.parse(await readFile(path.join(old,'data/static-resources.json')));
const release=JSON.parse(await readFile(path.join(root,'data/static-resources.json')));
assert.equal(oldRelease.appVersion,'6.0.2');
assert.equal(release.appVersion,'6.1.0');
assert.equal(release.mandatoryUpdate,true);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
let deployed=old,corrupt=false;
const workerChecks=[];
async function snapshot(dir,manifest){
  const files=new Map();
  const names=[...manifest.assets,'service-worker.js','data/static-resources.json','data/resources/manifest.json'];
  if(dir===root)names.push('data/resources/access-ratify.json');
  for(const name of names){
    const bytes=await readFile(path.join(dir,name));
    if(manifest.hashes[name])assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.hashes[name],'Rebuild before testing '+name);
    files.set(name,bytes);
  }
  return files;
}
const files=new Map([[old,await snapshot(old,oldRelease)],[root,await snapshot(root,release)]]);
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname===scope+'service-worker.js')workerChecks.push({version:deployed===old?'old':'new',query:url.search});
  if(url.pathname==='/install-fixture') {res.writeHead(200,{'Content-Type':'text/html'});res.end('<title>Isolated fixture</title>');return;}
  const pathname=path.resolve(deployed,url.pathname.slice(scope.length)||'index.html');
  if(!url.pathname.startsWith(scope)||!pathname.startsWith(deployed+path.sep)){res.writeHead(404).end();return;}
  try {
    const content=corrupt && url.pathname===scope+'js/app.js'?'incomplete deployment':files.get(deployed).get(url.pathname.slice(scope.length)||'index.html');
    if(!content){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(pathname)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(content);
  } catch {res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port,base=origin+scope;
const browser=await chromium531.launch({channel:'msedge',headless:true});
async function ready(page) {
  await page.waitForFunction(()=>window.ResumeStudio);
  const button=page.locator('#startupChoice52[open] #startupContinue52');
  if(await button.count())await button.click();
}
async function installed(context) {
  deployed=old;corrupt=false;
  context ||= await browser.newContext({viewport:{width:1360,height:900}});
  const seed=await context.newPage();
  await seed.goto(origin+'/install-fixture');
  // Simulate an installation previously upgraded through the opt-in protocol.
  await seed.evaluate(async({scope,revision})=>{
    const reg=await navigator.serviceWorker.register(scope+'service-worker.js?revision='+revision,{scope,updateViaCache:'none'});
    await new Promise((resolve,reject)=>{
      const worker=reg.installing||reg.active;
      function changed(){if(worker.state==='activated')resolve();else if(worker.state==='redundant')reject(Error('legacy install failed'));}
      worker.addEventListener('statechange',changed);changed();
    });
  },{scope,revision:oldRelease.revision});
  const page=await context.newPage();
  await page.goto(base);await ready(page);
  assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.0.2');
  assert.match(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),new RegExp(oldRelease.revision));
  await seed.close();
  return {context,page};
}
async function observe(page) {
  await page.evaluate(()=>{
    window.updateEvents=[];
    navigator.serviceWorker.addEventListener('message',({data})=>{
      if(data.type!=='UPDATE_CACHE_PROGRESS')updateEvents.push(data.type);
    });
  });
}
async function registerDiscovery(page) {
  // For fault injection, invoke the same browser update algorithm on the saved
  // registration. The separate cold-start check below only navigates normally.
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update().catch(()=>{});});
}
const setup=page=>page.locator('[data-access-screen=setup]');
try {
  if(!process.argv.includes('--cold-only')){
  const {context,page}=await installed();await observe(page);
  await page.evaluate(()=>ResumeStudio.go3('quiz'));
  const draft=await page.evaluate(async()=>{
    const quiz=await import('./js/modules/quiz.js');
    const resources=await import('./js/resources.js');
    const sampleResource521=await resources.loadPracticeSample('english-grammar',{size:2});
    const session=quiz.quizStart('english-grammar','random',2,Math.random,{sampleResource521});
    const answer=session.questions[0].answer;
    quiz.quizAnswer(0,answer);
    return {id:session.id,answer};
  });
  await page.evaluate(()=>ResumeStudio.go3('profile'));
  const field=page.locator('[data-bind="profile.name"]');
  await field.fill('合成升级资料');
  const peer=await context.newPage();
  await peer.goto(base);await ready(peer);
  deployed=root;corrupt=true;
  // The installed page has the 6.0.2 manifest parser. Record its presentation
  // and prove that dismissing this old banner cannot cancel mandatory discovery.
  await page.evaluate(async()=>{const {pwa}=await import('./js/pwa.js');await pwa.checkUpdate();});
  const legacyDismiss=page.locator('[data-pwa-offer] [data-pwa-dismiss]');
  assert.ok(await legacyDismiss.isVisible());
  await legacyDismiss.focus();await legacyDismiss.press('Enter');
  assert.equal(await page.locator('[data-pwa-offer]').isVisible(),false);
  console.log('Observed legacy 6.0.2 banner before native discovery; dismissed in this test');
  await registerDiscovery(page);
  await page.waitForFunction(()=>updateEvents.includes('UPDATE_CACHE_FAILED'));
  assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.0.2');
  assert.equal(await field.inputValue(),'合成升级资料');
  await context.setOffline(true);
  await peer.reload();await ready(peer);
  assert.equal(await peer.evaluate(()=>ResumeStudio.version),'6.0.2');
  console.log('PASS hash mismatch keeps the verified 6.0.2 cache, dirty input and offline startup');
  corrupt=false;await context.setOffline(false);
  await registerDiscovery(page);
  await page.waitForFunction(()=>updateEvents.includes('UPDATE_ABORTED'));
  assert.equal(await field.inputValue(),'合成升级资料');
  assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.0.2');
  console.log('PASS editing peer vetoes switching until it can save safely');
  const blocked=await page.evaluate(async()=>{(await import('./js/state.js')).ctx.busy=true;return updateEvents.filter(type=>type==='UPDATE_ABORTED').length;});
  await peer.close();
  await page.waitForFunction(count=>updateEvents.filter(type=>type==='UPDATE_ABORTED').length>count,blocked);
  assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.0.2');
  await page.evaluate(async()=>{(await import('./js/state.js')).ctx.busy=false;});
  console.log('PASS active write guard defers automatic restart and retries once clear');
  await setup(page).waitFor({timeout:75000});
  assert.equal(await page.evaluate(()=>!!window.ResumeStudio),false);
  const form=setup(page).locator('form');
  for(const [name,value] of Object.entries({name:'合成身份',school:'合成学校',grade:'合成年级'}))await form.locator('[name='+name+']').fill(value);
  await form.locator('[type=submit]').click();
  await page.locator('#releaseNotice61 button').click();await ready(page);
  assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.1.0');
  assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),'合成升级资料');
  const persisted=await page.evaluate(async()=>{const {storage}=await import('./js/storage.js');return storage.get('quiz:draft:active');});
  assert.equal(persisted.id,draft.id);assert.equal(persisted.answers[0],draft.answer);
  await context.setOffline(true);await page.reload();await ready(page);
  assert.equal(await setup(page).count(),0);assert.equal(await page.locator('#releaseNotice61[open]').count(),0);
  assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),'合成升级资料');
  console.log('PASS automatic save, activation, reload, quiz draft, access, once-only notice and offline 6.1.0 restart');
  await context.close();
  }

  const profile=await mkdtemp(path.join(tmpdir(),'qicheng-mandatory61-'));
  const launch=()=>chromium531.launchPersistentContext(profile,{channel:'msedge',headless:true,viewport:{width:1360,height:900}});
  let restored;
  try{
  const next=await installed(await launch());await next.context.close();
  deployed=root;restored=await launch();
  const checksBefore=workerChecks.length;
  const startup=await restored.newPage();
  await startup.addInitScript(()=>{
    const logs=JSON.parse(sessionStorage.getItem('upgrade-test-events')||'[]');
    navigator.serviceWorker.addEventListener('message',({data})=>{
      if(data.type!=='UPDATE_CACHE_PROGRESS'){logs.push([data.type,data.detail]);sessionStorage.setItem('upgrade-test-events',JSON.stringify(logs));}
    });
  });
  await startup.goto(base);
  // No calls to register/update/skipWaiting and no update button interactions.
  try{await setup(startup).waitFor({timeout:70000});}
  catch(error){
    console.log('Cold-launch diagnostics',workerChecks.slice(checksBefore),await startup.evaluate(async()=>({
      version:window.ResumeStudio?.version,events:sessionStorage.getItem('upgrade-test-events'),waiting:(await navigator.serviceWorker.getRegistration())?.waiting?.state
    })));throw error;
  }
  console.log('PASS ordinary launch of installed 6.0.2 discovers and activates mandatory 6.1.0 without an update click');
  }finally{
    await restored?.close();
    await rm(profile,{recursive:true,force:true});
  }
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
