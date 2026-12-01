import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';

const playwrightPath = process.env.QICHENG_ACCESS_WEBKIT || '../tmp/qicheng-compat-tools90/node_modules/playwright';
const {webkit} = createRequire(import.meta.url)(path.resolve(playwrightPath));
const server = spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'0'},windowsHide:true});
let browser;
try {
  const [message] = await once(server.stdout,'data');
  const base = String(message).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  browser = await webkit.launch({headless:true});
  const context = await browser.newContext({viewport:{width:1280,height:840},locale:'zh-CN'});
  await context.addInitScript(()=>{
    localStorage.setItem('qicheng-browser-mode','compat');
    // Service Workers are covered by the independent installed PWA scenario.
    Object.defineProperty(navigator,'serviceWorker',{value:undefined});
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  const setup = '[data-access-screen="setup"]';
  await page.goto(base+'/#route=explore');
  await page.waitForSelector(setup,{timeout:18000});
  assert.equal(await page.$eval('html',element=>element.getAttribute('data-browser-mode')),'compat');
  assert.equal(await page.$eval('body',element=>element.getAttribute('data-celestial-mode')),'static');
  await page.fill(setup+' [name="name"]','Safari 合成测试');
  await page.fill(setup+' [name="grade"]','测试年级');
  await page.fill(setup+' [name="school"]','合成学校');
  await page.click(setup+' [type="submit"]');
  await page.waitForFunction(()=>window.ResumeStudio?.getState().route==='explore');
  await page.waitForSelector('#releaseNotice61[open]');
  assert.equal(await page.$$eval('#releaseNotice61 button',buttons=>buttons.length),1);
  await page.click('#releaseNotice61 button');
  await page.waitForFunction(()=>!document.querySelector('#releaseNotice61[open]'));
  assert.equal(await page.evaluate(()=>localStorage.getItem('qicheng-release-notice:qicheng-v4:6.1.0')),'seen');
  assert.equal(await page.$(setup),null);
  const profile = await page.evaluate(()=>JSON.parse(localStorage.getItem('qicheng-access-profile:qicheng-v4')));
  assert.equal(profile.initialized,true);
  assert.equal(profile.name,'Safari 合成测试');
  assert.deepEqual(errors,[]);
  await mkdir('tests/generated/access61',{recursive:true});
  const result = {version:await browser.version(),mode:'compat',result:'PASS'};
  await writeFile('tests/generated/access61/webkit.json',JSON.stringify(result,null,2));
  console.log('PASS '+result.version+' compatibility startup, static atlas, saved initialization, version notice and deep link');
} finally {
  await browser?.close();
  server.kill();
}
