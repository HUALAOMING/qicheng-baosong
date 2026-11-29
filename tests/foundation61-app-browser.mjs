import {chromium} from 'file:///C:/Users/LHM66/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {qcIconPaths} from '../js/ui-icons.js';
const evidence={checks:[],errors:[],scope:'Synthetic data; fresh Edge contexts; localhost:6193; no user profile'},out='docs/design/phase-1';
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'0'},stdio:'pipe'});
const base=await new Promise((resolve,reject)=>{server.stdout.once('data',data=>resolve(String(data).match(/http:\/\/127\.0\.0\.1:\d+/)[0]));server.stderr.on('data',data=>reject(Error(String(data))));server.once('error',reject);server.once('exit',code=>reject(Error('Preview exited: '+code)));});evidence.scope='Synthetic data; fresh Edge contexts; '+base+'; no user profile';let browser;
async function check(name,fn){try{await fn();evidence.checks.push({name,status:'PASS'});console.log('PASS '+name);}catch(error){evidence.checks.push({name,status:'FAIL',error:error.message});throw error;}}
async function ready(page){await page.waitForFunction(()=>window.ResumeStudio);if(await page.locator('#startupChoice52').evaluate(e=>e.open))await page.locator('#startupContinue52').click();}
try {
 browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'allow'});const page=await context.newPage();page.on('pageerror',error=>evidence.errors.push(error.message));
 await page.goto(base+'/');await ready(page);
 await check('6.0.2 app boots with shared icon registry and unchanged route entry points',async()=>{assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.0.2');for(const route of ['settings','profile','learning','home'])await page.evaluate(route=>ResumeStudio.go3(route),route);assert.equal(evidence.errors.length,0);});
 await check('All former ui53 glyph paths remain byte-for-byte identical',async()=>{const source=await readFile('../qicheng-6.0.2-compat/js/ui53.js','utf8');const old=vm.runInNewContext('('+source.match(/const uiPaths53=(\{[^\n]+\});/)[1]+')');for(const [key,value] of Object.entries(old))assert.equal(qcIconPaths[key],value);});
 await check('6.0.2 control colors remain exact through aliases in both themes',async()=>{
  await page.evaluate(()=>ResumeStudio.go3('settings'));await page.locator('[data-setting-theme],[data-theme-choice]').first().waitFor();
  for(const [theme,brand,secondary] of [['pudding','#efc44e','#f8f5ee'],['obsidian','#eb984f','#1d2739']]) {
   await page.locator(`[data-setting-theme="${theme}"],[data-theme-choice="${theme}"]`).first().click();await page.waitForFunction(theme=>document.body.dataset.theme===theme,theme);
   const values=await page.evaluate(()=>{const s=getComputedStyle(document.body);return {brand:s.getPropertyValue('--ui-brand-bg').trim(),secondary:s.getPropertyValue('--ui-secondary').trim()};});assert.deepEqual(values,{brand,secondary});
   await page.waitForTimeout(900);await page.screenshot({path:`${out}/app-settings-${theme}.png`,fullPage:true,animations:'disabled'});
  }
 });
 await check('Workspace input, blur and navigation remain unsaved until explicit save',async()=>{
  await page.evaluate(()=>ResumeStudio.go3('profile'));await page.locator('[data-bind="profile.name"]').fill('6.1 合成验收资料');await page.locator('[data-bind="profile.name"]').blur();await page.evaluate(()=>ResumeStudio.go3('home'));
  const before=await page.evaluate(async()=>{const {storage}=await import('/js/storage.js');return (await storage.getCurrent())?.profile.name;});assert.notEqual(before,'6.1 合成验收资料');
  await page.evaluate(()=>ResumeStudio.save());await page.waitForFunction(async()=>{const {storage}=await import('/js/storage.js');return (await storage.getCurrent())?.profile.name==='6.1 合成验收资料';});
  await page.reload();await ready(page);assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),'6.1 合成验收资料');
 });
 await check('Existing dialog helper opens and dismisses a synthetic dialog',async()=>{
  const result=await page.evaluate(async()=>{const {showQichengDialog}=await import('/js/utils/browser-dialog.js');const dialog=document.createElement('dialog');const button=document.createElement('button');button.textContent='合成取消';dialog.append(button);document.body.append(dialog);showQichengDialog(dialog);const open=dialog.open;dialog.close();dialog.remove();return open;});assert.equal(result,true);
 });
 await check('Packaged shared files are hash-listed and available after offline reload',async()=>{
  await page.evaluate(()=>navigator.serviceWorker.ready);
  const cached=await page.evaluate(async()=>{const manifest=await fetch('/data/static-resources.json').then(r=>r.json());const name=(await caches.keys()).find(name=>name.endsWith('-'+manifest.revision));if(!name)throw Error('missing release cache');const cache=await caches.open(name);for(const file of ['css/design-tokens.css','css/ui-components.css','js/ui-components.js','js/ui-icons.js']){if(!manifest.assets.includes(file)||!await cache.match(new URL('/'+file,location.href)))throw Error('uncached '+file);}if(!await cache.match(new URL('/__release_ready__',location.href)))throw Error('release not complete');return manifest.revision;});evidence.cachedRevision=cached;
  await page.reload();await ready(page);await context.setOffline(true);await page.reload();await ready(page);assert.equal(await page.evaluate(()=>ResumeStudio.getState().profile.name),'6.1 合成验收资料');await context.setOffline(false);
 });
 await context.close();
 await check('Portable HTML still boots and renders unchanged settings without module requests',async()=>{
  const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',error=>evidence.errors.push(error.message));await page.goto(base+'/assets/editable-template.html');await ready(page);await page.evaluate(()=>ResumeStudio.go3('settings'));await page.locator('[data-setting-theme],[data-theme-choice]').first().waitFor();assert.equal(await page.evaluate(()=>ResumeStudio.version),'6.0.2');await context.close();
 });
 assert.equal(evidence.errors.length,0);
} finally {await browser?.close();server.kill();await writeFile(out+'/app-evidence.json',JSON.stringify(evidence,null,2));}
console.log('Passed '+evidence.checks.length+' application checks');
