import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium531} from './browser531-support.mjs';

const root=process.cwd(), out=path.resolve('tests/generated/access61');
const legacy=path.resolve(process.env.QICHENG_ACCESS_LEGACY || '../qicheng-6.0.2-compat');
const profileKey='qicheng-access-profile:qicheng-v4';
const noticeKey='qicheng-release-notice:qicheng-v4:6.1.0';
const policyKey='qicheng-access-policy:/data/resources/access-ratify.json';
const policyPath='/data/resources/access-ratify.json';
const names={allow:'合成访客甲',deny:'合成访客乙',other:'合成访客丙'};
const grade='测试年级', school='合成学校';
const rules=(mode,blacklist=[],whitelist=[])=>({mode,blacklist,whitelist});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
let variant=root, policy=rules('open'), failure='';
const requests=[];
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname===policyPath){
    requests.push({method:req.method,query:url.search,cookie:req.headers.cookie,referrer:req.headers.referer});
    const status=failure==='http'?503:failure==='missing'?404:200;
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'public, max-age=3600'});
    res.end(failure==='json'?'{malformed':JSON.stringify(policy));
    return;
  }
  const file=path.resolve(variant,'.'+(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname));
  if(!file.startsWith(variant+path.sep)){res.writeHead(403);res.end();return;}
  try{
    const bytes=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(bytes);
  } catch {res.writeHead(404);res.end();}
});
await mkdir(out,{recursive:true});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
let browser;
const passed=[];
const check=label=>{passed.push(label);console.log('PASS '+label);};
const dialog=page=>page.locator('#startupChoice52[open] #startupContinue52');
const setup=page=>page.locator('[data-access-screen=setup]');
const restricted=page=>page.locator('[data-access-screen=restricted]');
const options={viewport:{width:1440,height:950},locale:'zh-CN',acceptDownloads:true,serviceWorkers:'block'};
async function enter(page,name){
  const form=setup(page).locator('form');
  await form.locator('[name=name]').fill(name);
  await form.locator('[name=grade]').fill(grade);
  await form.locator('[name=school]').fill(school);
  await form.locator('[type=submit]').click();
}
async function ready(page,route='home'){
  await page.waitForFunction(()=>window.ResumeStudio);
  const shouldShow = await page.evaluate(key=>ResumeStudio.version==='6.1.0' && localStorage.getItem(key)!=='seen',noticeKey);
  if(shouldShow){
    const notice=page.locator('#releaseNotice61[open]');
    await notice.waitFor();
    assert.equal(await notice.getByRole('button').count(),1);
    assert.equal(await page.locator('dialog[open]').count(),1);
    await notice.getByRole('button').click();
    await notice.waitFor({state:'detached'});
  }
  if(route==='home') await dialog(page).click();
  assert.equal(await page.locator('#releaseNotice61[open]').count(),0);
}
async function expectRestriction(page){
  await restricted(page).waitFor();
  assert.equal(await page.evaluate(()=>Boolean(window.ResumeStudio)),false);
  assert.equal(await setup(page).count(),0);
  assert.equal(await page.locator('dialog[open]').count(),0);
  const originalHash=await page.evaluate(()=>{const hash=location.hash;location.hash='#route=settings';return hash;});
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  assert.equal(await restricted(page).isVisible(),true);
  assert.equal(await page.evaluate(()=>Boolean(window.ResumeStudio)),false);
  await page.evaluate(hash=>history.replaceState(null,'',location.pathname+location.search+hash),originalHash);
  assert.doesNotMatch(await restricted(page).innerText(),/黑名单|白名单|blacklist|whitelist|合成访客/);
}
const start=(page,route='home')=>page.goto(base+'/#route='+route);

try {
  browser=await chromium531.launch({channel:'msedge',headless:true});
  const context=await browser.newContext(options);
  const page=await context.newPage();
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await context.addCookies([{name:'access_test_cookie',value:'synthetic',url:base}]);
  await start(page,'planning60');
  await setup(page).waitFor();
  assert.equal(await setup(page).getByRole('heading').innerText(),'欢迎使用启程');
  assert.match(await setup(page).innerText(),/已有学习资料会保留/);
  assert.equal(await page.evaluate(()=>Boolean(window.ResumeStudio)),false);
  await page.evaluate(()=>localStorage.setItem('qicheng-release-notice:qicheng-v4:6.0.2','seen'));
  await page.waitForFunction(()=>Number(getComputedStyle(document.getElementById('celestialAtlas')).opacity)>.99);
  await page.screenshot({path:path.join(out,'setup-light.png')});
  await enter(page,'   ');
  await page.locator('[aria-invalid=true]').waitFor();
  await enter(page,'  '+names.allow+'  ');
  const notice=page.locator('#releaseNotice61[open]');
  await notice.getByRole('heading',{name:'启程 6.1 · 全新体验'}).waitFor();
  assert.equal(await page.locator('dialog[open]').count(),1);
  assert.equal(await notice.getByRole('button',{name:'开始体验'}).count(),1);
  await page.screenshot({path:path.join(out,'release-notice-light.png')});
  await page.keyboard.press('Control+k');
  assert.equal(await page.locator('dialog[open]').count(),1);
  const peer=await context.newPage();
  await start(peer,'quiz');
  await peer.locator('#releaseNotice61[open]').waitFor();
  await notice.getByRole('button').focus();
  await page.keyboard.press('Escape');
  await peer.locator('#releaseNotice61').waitFor({state:'detached'});
  await peer.close();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),noticeKey),'seen');
  await ready(page,'planning60');
  await page.waitForFunction(()=>ResumeStudio.getState().route==='planning60');
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),profileKey),
    {name:names.allow,grade,school,initialized:true});
  assert.equal(requests.length,2);
  assert.ok(requests[0].query && !requests[0].cookie && !requests[0].referrer);
  assert.ok(!JSON.stringify(requests).includes(names.allow));
  await page.reload();await ready(page,'planning60');
  assert.equal(await setup(page).count(),0);
  assert.notEqual(requests[0].query,requests[1].query);
  check('open mode initializes once, trim required values, preserves deep links, and sends no profile or credentials');

  policy=rules('blacklist',[names.allow],[names.allow]);
  await page.reload();await expectRestriction(page);
  await page.getByRole('button',{name:'重新检查访问权限'}).click();
  await expectRestriction(page);
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),policyKey),policy);
  failure='json';
  await page.reload();await expectRestriction(page);
  failure='http';
  await page.reload();await expectRestriction(page);
  failure='missing';
  await page.reload();await expectRestriction(page);
  failure='';
  policy=rules('whitelist',[names.allow],[names.allow]);
  await page.reload();await ready(page,'planning60');
  policy=rules('whitelist',[],[names.deny]);
  await page.reload();await expectRestriction(page);
  check('blacklist and whitelist update without repackaging and malformed or failed reads preserve restrictions');
  assert.deepEqual(errors,[]);
  await context.close();

  const extra=await browser.newContext({...options,viewport:{width:820,height:1180}});
  await extra.addInitScript(()=>{
    localStorage.setItem('qicheng-browser-mode','compat');
    localStorage.setItem('qicheng-appearance61',JSON.stringify({low:true,solid:true}));
  });
  const extraPage=await extra.newPage();
  policy=rules('whitelist',[],[names.allow]);
  await start(extraPage);
  await setup(extraPage).waitFor();
  assert.equal(await extraPage.locator('html').getAttribute('data-browser-mode'),'compat');
  assert.equal(await extraPage.locator('body').getAttribute('data-celestial-mode'),'off');
  assert.equal(await extraPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await extraPage.screenshot({path:path.join(out,'setup-solid-tablet.png')});
  await enter(extraPage,names.other);
  await expectRestriction(extraPage);
  assert.equal(await extraPage.evaluate(key=>localStorage.getItem(key),profileKey),null);
  await extraPage.getByRole('button',{name:'返回填写'}).click();
  await enter(extraPage,names.allow);await ready(extraPage);
  check('regular tablet, solid and low-performance modes in compatibility startup; denied first setup writes no identity');
  await extra.close();

  {
    const upgrade=await browser.newContext(options), oldPage=await upgrade.newPage();
    await readFile(path.join(legacy,'index.html'));
    variant=legacy;
    await start(oldPage);
    await ready(oldPage);
    await oldPage.evaluate(async()=>{
      const state=ResumeStudio.getState();
      state.profile.name='旧版本合成资料';
      state.theme='obsidian';
      state.uiLang='en';
      ResumeStudio.setState(state);
      await ResumeStudio.save();
      const {storage}=await import('/js/storage.js');
      await storage.set('access-fixture:learning',{notes:'Synthetic previous study record'});
    });
    variant=root;
    policy=rules('blacklist',[names.deny]);
    await oldPage.reload();await setup(oldPage).waitFor();
    assert.equal(await oldPage.locator('body').getAttribute('data-theme'),'obsidian');
    await oldPage.waitForTimeout(750);
    await oldPage.screenshot({path:path.join(out,'upgrade-dark.png')});
    await enter(oldPage,names.allow);
    const englishNotice=oldPage.locator('#releaseNotice61[open]');
    await englishNotice.getByRole('button',{name:'Get started'}).waitFor();
    assert.equal(await oldPage.locator('dialog[open]').count(),1);
    await oldPage.screenshot({path:path.join(out,'release-notice-dark-en.png')});
    await ready(oldPage);
    assert.equal(await oldPage.evaluate(()=>ResumeStudio.getState().profile.name),'旧版本合成资料');
    policy=rules('blacklist',[names.allow]);
    await oldPage.reload();await expectRestriction(oldPage);
    await oldPage.waitForTimeout(750);
    await oldPage.screenshot({path:path.join(out,'restricted-dark.png')});
    await oldPage.getByRole('button',{name:'Export local study data'}).click();
    const [download]=await Promise.all([oldPage.waitForEvent('download'),oldPage.locator('#downloadLink').click()]);
    const raw=JSON.parse(await readFile(await download.path(),'utf8'));
    assert.equal(raw.records.current.profile.name,'旧版本合成资料');
    assert.equal(raw.records['access-fixture:learning'].notes,'Synthetic previous study record');
    assert.equal(JSON.stringify(raw).includes(names.allow),false);
    assert.equal(JSON.stringify(raw).includes(school),false);
    policy=rules('open');
    await oldPage.reload();await ready(oldPage);
    const after=await oldPage.evaluate(async ({key,raw})=>{
      const {storage}=await import('/js/storage.js');
      const {makeBackupEnvelope60}=await import('/js/safety60.js');
      const {planRecovery60,commitRecovery60}=await import('/js/safety60-merge.js');
      const local=localStorage.getItem(key);
      raw.records.current.profile.name='合成恢复资料';
      raw.records[key]={initialized:true,name:'从备份输入的姓名'};
      const incoming=await makeBackupEnvelope60(raw.records,raw.clock,'合成恢复');
      await commitRecovery60(await planRecovery60(incoming),{defaultMode:'incoming'},{confirmedDestructive:true});
      return {local,after:localStorage.getItem(key),stored:(await storage.getCurrent()).profile.name};
    },{key:profileKey,raw});
    assert.equal(after.local,after.after);
    assert.equal(after.stored,'合成恢复资料');
    check('real 6.0.2 upgrade requires setup, restricted export preserves old learning data, and full import leaves access identity intact');
    await upgrade.close();

    const pwa=await browser.newContext({...options,serviceWorkers:'allow'});
    const installed=await pwa.newPage();
    policy=rules('open');
    await start(installed);await setup(installed).waitFor();
    await enter(installed,names.allow);await ready(installed);
    const cacheReady=await installed.evaluate(()=>Promise.race([
      navigator.serviceWorker.ready.then(()=>true),
      new Promise(resolve=>setTimeout(()=>resolve(false),55000))
    ]));
    assert.equal(cacheReady,true,'The verified offline cache must finish installing before opening a controlled page.');
    await installed.goto(base+'/?installed=1#route=home');await ready(installed);
    const control=await installed.evaluate(async()=>{
      const registration=await navigator.serviceWorker.getRegistration();
      return {controller:navigator.serviceWorker.controller?.scriptURL,scope:registration?.scope,
        state:registration?.active?.state,url:location.href};
    });
    assert.ok(control.controller,JSON.stringify(control));
    policy=rules('whitelist',[],[names.deny]);
    await installed.reload();await expectRestriction(installed);
    await pwa.setOffline(true);
    await installed.reload();await expectRestriction(installed);
    assert.equal(await installed.evaluate(key=>localStorage.getItem(key),noticeKey),'seen');
    await installed.evaluate(({profileKey,policyKey})=>{
      localStorage.removeItem(profileKey);localStorage.removeItem(policyKey);
    },{profileKey,policyKey});
    await start(installed);await setup(installed).waitFor();
    await enter(installed,names.allow);await ready(installed);
    await installed.reload();await ready(installed);
    check('version notice follows access, supports English and keyboard dismissal, and stays dismissed in other windows and after an offline reboot');
    check('active Service Worker sees live policy changes, offline reload respects last valid policy, and first offline setup uses the bundled policy');
    await pwa.close();

    const toolContext=await browser.newContext({...options,offline:true});
    const tool=await toolContext.newPage();
    const external=[];
    tool.on('request',request=>{if(/^https?:/.test(request.url())) external.push(request.url());});
    await tool.goto(pathToFileURL(path.join(root,'dev/access-admin.html')).href);
    const editor=tool.locator('.list-panel').first();
    await editor.locator('textarea').fill(' 甲合成 \n乙合成\n甲合成');
    await editor.getByRole('button',{name:'加入黑名单'}).click();
    assert.match(await tool.locator('#status').innerText(),/重复姓名/);
    await editor.locator('li input').first().fill('甲修订');
    await editor.getByRole('button',{name:'保存',exact:true}).first().click();
    await editor.getByRole('button',{name:'删除',exact:true}).last().click();
    await tool.locator('#importPolicy').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
    await tool.getByText('导入失败。',{exact:false}).waitFor();
    assert.equal(await editor.locator('li input').first().inputValue(),'甲修订');
    const managed=rules('open',['甲修订'],['甲修订','白名单合成']);
    await tool.locator('#importPolicy').setInputFiles({name:'access-ratify.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(managed))});
    await tool.getByText('已导入配置。',{exact:true}).waitFor();
    await tool.locator('#mode').selectOption('blacklist');
    await tool.locator('#mode').selectOption('whitelist');
    const [exported]=await Promise.all([tool.waitForEvent('download'),tool.locator('#exportPolicy').click()]);
    assert.equal(exported.suggestedFilename(),'access-ratify.json');
    assert.deepEqual(JSON.parse(await readFile(await exported.path(),'utf8')),{...managed,mode:'whitelist'});
    assert.deepEqual(external,[]);
    await tool.screenshot({path:path.join(out,'developer-tool.png')});
    await toolContext.close();
    check('standalone developer tool imports, edits, removes, deduplicates and exports both lists over file URL without network');
  }
  await writeFile(path.join(out,'edge.json'),JSON.stringify({browser:browser.version(),passed},null,2));
} finally {
  await browser?.close();
  server.close();
}
