// Run "seed" while 6.0.2 is live, then "verify" after Pages serves 6.1.0.
// Only this test's isolated Edge profile receives the synthetic fixture.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {chromium531} from './browser531-support.mjs';

const task=process.argv[2];
assert.ok(['seed','verify'].includes(task),'Specify seed or verify');
const site='https://hualaoming.github.io/qicheng-baosong/';
const out=fileURLToPath(new URL('./generated/release61-live/',import.meta.url));
await mkdir(out,{recursive:true});
const marker=path.join(out,'old-install.json');
const fixture='Qicheng release QA · synthetic';
if(task==='verify') assert.equal(JSON.parse(await readFile(marker)).version,'6.0.2');
const context=await chromium531.launchPersistentContext(path.join(out,'isolated-edge'),{
  channel:'msedge',headless:true,viewport:{width:1360,height:900},locale:'zh-CN'
});
const page=context.pages()[0]||await context.newPage();
page.setDefaultTimeout(45000);
const version=()=>page.locator('meta[name=qicheng-version]').getAttribute('content');
async function ready(){
  await page.waitForFunction(()=>window.ResumeStudio&&document.querySelector('#workspaceContent'));
  const startup=page.locator('#startupChoice52[open] #startupContinue52');
  if(await startup.count()) await startup.click();
}
try {
  await page.goto(site,{waitUntil:'domcontentloaded'});
  if(task==='seed'){
    await ready();
    assert.equal(await version(),'6.0.2');
    await page.evaluate(async name=>{
      const state=ResumeStudio.getState();
      state.profile.name=name;
      ResumeStudio.setState(state);
      if(!await ResumeStudio.save()) throw Error('Synthetic workspace save failed');
      const {storage}=await import('./js/storage.js');
      await storage.set('release61:fixture',{note:'offline continuity'});
    },fixture);
    const active=await page.evaluate(()=>Promise.race([
      navigator.serviceWorker.ready.then(registration=>registration.active?.scriptURL),
      new Promise(resolve=>setTimeout(()=>resolve(null),240000))
    ]));
    assert.ok(active,'Production 6.0.2 must finish installing its verified cache.');
    await page.goto(site+'index.html',{waitUntil:'domcontentloaded'});
    await ready();
    assert.ok(await page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL));
    assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),fixture);
    const record={site,version:await version(),scope:await page.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).scope)};
    await writeFile(marker,JSON.stringify(record,null,2));
    console.log('PASS installed production 6.0.2 with active worker and persisted synthetic records',record);
  } else {
    const setup=page.locator('[data-access-screen=setup]');
    await setup.waitFor({timeout:300000});
    assert.equal(await version(),'6.1.0');
    const policy=await page.evaluate(async()=>{const r=await fetch('./data/resources/access-ratify.json',{cache:'no-store'});return {status:r.status,value:await r.json()};});
    assert.deepEqual(policy,{status:200,value:{mode:'open',blacklist:[],whitelist:[]}});
    await setup.locator('[name=name]').fill('Release QA');
    await setup.locator('[name=grade]').fill('Test grade');
    await setup.locator('[name=school]').fill('Synthetic school');
    await setup.locator('[type=submit]').click();
    await ready();
    const announcement=page.getByRole('dialog').filter({hasText:'启程 6.1 · 全新体验'});
    await announcement.waitFor();
    await announcement.getByRole('button').click();
    await ready();
    assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),fixture);
    assert.equal(await page.evaluate(async()=>(await (await import('./js/storage.js')).storage.get('release61:fixture')).note),'offline continuity');
    const worker=await page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL);
    assert.ok(worker);
    for(const route of ['home','quiz','question-bank','settings:appearance']){
      await page.evaluate(route=>ResumeStudio.go3(route),route);
      await page.waitForFunction(route=>ResumeStudio.getState().route===route,route);
      assert.ok((await page.locator('#workspaceContent').innerText()).trim());
    }
    await context.setOffline(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await ready();
    assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.1.0');
    assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),fixture);
    assert.equal(await setup.count(),0);
    assert.equal(await announcement.count(),0);
    console.log('PASS production automatic upgrade, retained records, policy, onboarding, announcement, navigation, offline restart',worker);
  }
} finally {await context.close();}
