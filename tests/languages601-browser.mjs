import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium531 as chromium} from './browser531-support.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const baseline = process.env.QICHENG_LANGUAGE_BASELINE;
const out = path.join(root, 'tests/generated/languages601');
const scope = '/qicheng-baosong/';
const types = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf'};
await mkdir(out, {recursive:true});
let release = baseline ? path.resolve(baseline) : root;
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    assert.ok(url.pathname.startsWith(scope));
    const relative = decodeURIComponent(url.pathname.slice(scope.length)) || 'index.html';
    const dir = path.resolve(release);
    const target = path.resolve(dir, relative);
    assert.ok(target.startsWith(dir + path.sep));
    const bytes = await readFile(target);
    response.writeHead(200, {'Content-Type':types[path.extname(target)] || 'application/octet-stream','Cache-Control':'no-store'});
    response.end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port + scope;
const legacy = {languageLearning:'合成中文朗诵记录',certificates:'合成证书十一级'};
const record = '.language-record';
const errors = [];
let browser;
const rows = page => page.locator(record);
const form = page => page.locator('#languageRecordForm');
const field = (page, key) => page.locator('[data-language-field="' + key + '"]');
const submit = page => form(page).locator('[type=submit]').click();
const go = (page, route) => page.evaluate(route => ResumeStudio.go3(route), route);
const pwa = (page, method) => page.evaluate(async method => (await import('./js/pwa.js')).pwa[method](), method);
const saved = page => page.waitForFunction(() => document.querySelector('#savedStatus')?.textContent === '已保存');
async function ready(page) {
  await page.waitForFunction(() => !!window.ResumeStudio);
  if (await page.locator('#startupChoice52[open]').count()) await page.locator('#startupContinue52').click();
}
async function open(context) {
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await ready(page);
  return page;
}
async function settings(page) {
  await go(page, 'settings');
  await page.locator('.settings-nav53 [data-settings-category53="importexport"]').click();
}
async function screenshot(page, file) {
  await page.screenshot({path:path.join(out,file), fullPage:true, animations:'disabled'});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}
try {
  browser = await chromium.launch({executablePath:process.env.QICHENG_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const context = await browser.newContext({viewport:{width:1440,height:960}, locale:'zh-CN', reducedMotion:'reduce'});
  const page = await open(context);
  if (baseline) {
    assert.equal(await page.evaluate(() => ResumeStudio.version), '6.0.0');
    await go(page, 'academics');
    for (const [key,value] of Object.entries(legacy)) await page.locator('[data-bind="academics.' + key + '"]').fill(value);
    await page.locator('.topbar3 [data-action="save"]').click();
    await saved(page);
    await screenshot(page, 'before.png');
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active, null, {timeout:60000});
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    release = root;
    assert.equal(await pwa(page, 'checkUpdate'), true);
    assert.equal(await page.evaluate(() => ResumeStudio.version), '6.0.0');
    assert.equal(await pwa(page, 'downloadUpdate'), true);
    assert.equal(await page.evaluate(() => ResumeStudio.version), '6.0.0');
    await page.evaluate(() => document.activeElement?.blur());
    await Promise.all([page.waitForNavigation({waitUntil:'load',timeout:60000}), pwa(page,'applyUpdate')]);
    await ready(page);
    console.log('6.0.0 → 6.0.1 opt-in update completed');
  } else {
    await page.evaluate(async data => {
      const state = ResumeStudio.getState();
      state.academics = data;
      ResumeStudio.setState(state);
      assertSave(await ResumeStudio.save());
      function assertSave(ok) { if (!ok) throw new Error('Could not save legacy fixture'); }
    },legacy);
  }
  assert.equal(await page.evaluate(() => ResumeStudio.version), '6.0.1');
  await go(page, 'academics');
  await rows(page).first().waitFor();
  assert.equal(await rows(page).count(), 1);
  assert.match(await rows(page).first().innerText(), /合成证书十一级/);

  await field(page,'languageLearning').fill('合成西语学习');
  await go(page,'awards');
  await go(page,'academics');
  assert.equal(await field(page,'languageLearning').inputValue(), '合成西语学习');
  assert.equal(await page.evaluate(async () => (await (await import('./js/storage.js')).storage.getCurrent()).academics.entries?.length || 0), 0);
  await field(page,'certificates').fill('合成西语证书 B2');
  await submit(page);
  await saved(page);
  await field(page,'certificates').fill('合成法语证书 A2');
  await submit(page);
  await saved(page);
  assert.equal(await rows(page).count(), 3);
  await rows(page).nth(1).locator('[data-language-edit]').click();
  await field(page,'certificates').fill('合成西语证书 C1');
  await submit(page);
  await saved(page);

  await page.evaluate(async () => {
    const {storage}=await import('./js/storage.js');
    window.retryLanguageSave = storage.commitCurrent;
    storage.commitCurrent = async () => { throw new DOMException('synthetic quota error', 'QuotaExceededError'); };
  });
  await field(page,'languageLearning').fill('保存重试测试');
  await submit(page);
  await page.waitForFunction(() => /请重试保存进度/.test(document.querySelector('#toast')?.textContent));
  assert.equal(await rows(page).count(), 4);
  await page.evaluate(async () => { (await import('./js/storage.js')).storage.commitCurrent = window.retryLanguageSave; });
  await page.locator('.topbar3 [data-action="save"]').click();
  await saved(page);
  await rows(page).last().locator('[data-language-remove]').click();
  await page.locator('#confirmCancel').click();
  assert.equal(await rows(page).count(),4);
  await rows(page).last().locator('[data-language-remove]').click();
  await page.locator('#confirmAccept').click();
  await saved(page);

  await page.reload();
  await ready(page);
  await go(page,'academics');
  assert.equal(await rows(page).count(),3);
  assert.match(await rows(page).nth(1).innerText(), /合成西语证书 C1/);
  assert.match(await rows(page).first().innerText(), /合成证书十一级/);
  const summary = await page.evaluate(async () => {
    const {resolveResume53}=await import('./js/resume-model53.js');
    return resolveResume53().workspace.academics;
  });
  assert.equal(summary.languageLearning,'合成中文朗诵记录\n\n合成西语学习');
  assert.equal(summary.certificates,'合成证书十一级\n\n合成西语证书 C1\n\n合成法语证书 A2');
  await screenshot(page,'desktop-light.png');
  await page.evaluate(() => {const state=ResumeStudio.getState();state.theme='obsidian';ResumeStudio.setState(state);});
  await screenshot(page,'desktop-dark.png');

  await settings(page);
  await page.locator('[data-backup-part54="profile"]').check();
  await page.locator('[data-backup-export54]').click();
  await page.locator('#downloadDialog[open]').waitFor();
  const exported = await page.evaluate(async () => {
    const {ctx}=await import('./js/state.js');
    return {name:ctx.activeDownload.name,text:await ctx.activeDownload.blob.text()};
  });
  await page.locator('#closeDownload').click();
  assert.equal(JSON.parse(exported.text).data.current.academics.entries.length, 2);
  const mobile = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,locale:'zh-CN',reducedMotion:'reduce',serviceWorkers:'block'});
  const phone = await open(mobile);
  assert.equal(await phone.locator('body').getAttribute('data-run-mode'),'lite');
  await settings(phone);
  await phone.locator('[data-backup-import54="profile"]').setInputFiles({name:exported.name,mimeType:'application/json',buffer:Buffer.from(exported.text)});
  await phone.locator('#confirmAccept').click();
  await phone.waitForFunction(() => document.querySelector('[data-backup-notice54]')?.textContent.includes('导入成功'));
  await phone.locator('button.menu-toggle').click();
  const information = phone.locator('[data-nav-group="entry"]');
  if (await information.getAttribute('aria-expanded') === 'false') await information.click();
  await phone.locator('#sidebar3 [data-go3="academics"]').click();
  assert.equal(await rows(phone).count(),3);
  await screenshot(phone,'phone-dark.png');
  await phone.evaluate(() => {const state=ResumeStudio.getState();state.theme='pudding';ResumeStudio.setState(state);});
  await screenshot(phone,'phone-light.png');
  await rows(phone).first().locator('[data-language-edit]').click();
  assert.equal(await field(phone,'certificates').inputValue(), legacy.certificates);
  await form(phone).locator('[data-language-cancel]').click();
  assert.equal(await rows(phone).count(),3);
  if (baseline) {
    await context.setOffline(true);
    await page.reload();
    await ready(page);
    await go(page,'academics');
    assert.equal(await rows(page).count(),3);
    assert.equal(await page.evaluate(() => ResumeStudio.version),'6.0.1');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS legacy data, multiple entries, edit, remove/cancel, save retry, reload, resume projection, backup restore, Edge desktop and phone');
} finally {
  await browser?.close();
  server.close();
}
