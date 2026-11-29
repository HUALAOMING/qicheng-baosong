import {chromium531 as chromium} from './browser531-support.mjs';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),out=path.join(root,'tests/generated/tasks-focus60');
const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
    if(!file.startsWith(root+path.sep))throw Error();
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port,errors=[];
let browser;
try{
  await mkdir(out,{recursive:true});
  browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext({viewport:{width:1366,height:900},locale:'zh-CN',reducedMotion:'reduce',timezoneId:'Asia/Shanghai',serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(9000);page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text());});
  async function ready(p=page,expectedRoute='home'){
    await p.waitForFunction(()=>window.ResumeStudio,null,{timeout:15000});
    if(expectedRoute==='home')await p.locator('#startupContinue52').click();
    else await p.waitForFunction(route=>ResumeStudio.getState().route===route,expectedRoute);
  }
  const route=(name,p=page)=>p.evaluate(name=>window.ResumeStudio.go3(name),name);
  const state=()=>page.evaluate(async()=>{const db=await import('/js/workbench-data60.js');return {tasks:await db.list60('tasks'),instances:await db.list60('taskInstances'),timer:await db.get60('focusState','active'),sessions:await db.list60('focusSessions')};});
  await page.goto(base);await ready();
  await route('tasks60');
  await page.locator('.task-quick60 [name=title]').fill('合成资料 · 数学练习');
  const failNext=()=>page.evaluate(async()=>{
    const {storage}=await import('/js/storage.js'),original=storage.setMany;
    storage.setMany=async(...args)=>{storage.setMany=original;throw new DOMException('模拟配额耗尽','QuotaExceededError');};
  });
  await failNext();await page.locator('.task-quick60 [type=submit]').click();await page.locator('[data-task-error60]:not(:empty)').waitFor();
  assert.equal((await state()).tasks.length,0);assert.equal(await page.locator('.task-quick60 [name=title]').inputValue(),'合成资料 · 数学练习');
  await page.locator('.task-quick60 [type=submit]').click();await page.locator('[data-task-edit60]').click();
  const editor=page.locator('[data-task-editor60]');
  await editor.locator('[name=rule]').selectOption('daily');
  await editor.locator('[name=group]').fill('模拟测试');
  await editor.locator('[name=tags]').fill('复习，练习');
  await editor.locator('[name=notes]').fill('检查步骤与订正。');
  await editor.locator('[name=priority]').selectOption('high');
  await editor.locator('[type=submit]').click();
  const check=page.locator('[data-task-check60]');await failNext();await check.click();await page.locator('[data-task-error60]:not(:empty)').waitFor();assert.ok(!await check.isChecked());await check.click();
  await page.waitForFunction(()=>document.querySelector('[data-task-check60]')?.checked);
  await route('home');await route('tasks60');assert.ok(await check.isChecked());
  const snapshot=await state();const date=snapshot.instances[0].date;
  const future=await page.evaluate(async date=>(await import('/js/task-model60.js')).shiftTaskDate60(date,1),date);
  await page.locator('[data-task-filter60=date]').fill(future);await page.waitForFunction(()=>!document.querySelector('[data-task-check60]')?.checked);
  await page.locator('[data-task-filter60=date]').fill(date);await page.waitForFunction(()=>document.querySelector('[data-task-check60]')?.checked);
  await check.click();await page.waitForFunction(()=>!document.querySelector('[data-task-check60]')?.checked);
  await page.screenshot({path:out+'/tasks-desktop-light.png'});
  await page.locator('[data-task-focus60]').click();
  const form=page.locator('[data-focus-form60]');
  assert.equal(await form.locator('[name=taskId]').inputValue(),snapshot.tasks[0].id);
  const clickFocus=key=>page.locator('[data-focus-action60="'+key+'"]').click();
  const modes=form.locator('input[name=mode]');
  assert.equal(await modes.count(),3);
  await modes.first().press('ArrowRight');
  assert.equal(await form.locator('[data-focus-mode60]').getAttribute('data-focus-mode60'),'countdown');
  await form.locator('[name=mode][value=countdown]').press('ArrowRight');
  assert.equal(await form.locator('[data-focus-mode60]').getAttribute('data-focus-mode60'),'stopwatch');
  const offset=()=>page.locator('[data-focus-arc60]').getAttribute('stroke-dashoffset');
  await clickFocus('start');await page.waitForFunction(()=>document.querySelector('[data-focus-digits60]').textContent==='00:01');
  assert.ok(Number(await offset())<100);
  await failNext();await clickFocus('pause');await page.getByText('模拟配额耗尽',{exact:true}).waitFor();assert.equal((await state()).timer.status,'running');
  await clickFocus('pause');const paused=(await state()).timer;
  assert.ok(paused.bankedMs>=1000);
  const frozen=await offset();
  await page.waitForTimeout(650);
  assert.equal(await offset(),frozen);
  await page.reload();await ready(page,'focus60');assert.equal((await state()).timer.status,'paused');
  await clickFocus('start');await route('tasks60');await route('focus60');
  await clickFocus('reset');await page.locator('#confirmDialog[open]').waitFor();
  assert.match(await page.locator('#confirmAccept').getAttribute('class'),/danger-button/);
  await page.keyboard.press('Escape');await page.locator('#confirmDialog').waitFor({state:'hidden'});
  assert.equal((await state()).timer.status,'running');
  await clickFocus('end');await page.locator('#confirmDialog[open] #confirmAccept').click();
  await page.locator('[data-focus-action60=start]').waitFor();
  const history=(await state()).sessions;assert.equal(history.length,1);assert.equal(history[0].taskId,snapshot.tasks[0].id);assert.ok(history[0].durationMs>=paused.bankedMs);
  assert.equal((await state()).instances[0].done,false);
  await form.locator('[name=mode][value=pomodoro]').check();await form.locator('[name=focus]').fill('0.04');await form.locator('[name=short]').fill('0.02');
  await clickFocus('start');const peer=await context.newPage();await peer.goto(base);await ready(peer);await route('focus60',peer);
  await page.waitForFunction(()=>document.querySelector('[data-focus-action60=skip]'));
  const complete=await state();assert.equal(complete.sessions.length,2);assert.equal(complete.timer.phase,'short');assert.equal(complete.timer.status,'ready');
  await clickFocus('skip');await page.waitForFunction(()=>!document.querySelector('[data-focus-action60=skip]'));await peer.close();
  const viewports=process.argv.includes('--desktop-tablet')?
    [[820,1180,'tablet'],[1024,768,'tablet-landscape'],[1366,900,'desktop']]:
    [[390,844,'phone'],[1133,744,'ipad-mini-landscape'],[1366,900,'desktop']];
  for(const [width,height,name] of viewports){
    await page.setViewportSize({width,height});
    for(const theme of ['pudding','obsidian']){
      await page.evaluate(async theme=>{(await import('/js/state.js')).ctx.state.theme=theme;},theme);
      for(const pageName of ['tasks60','focus60']){
        await route(pageName);
        await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        await page.waitForTimeout(450);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name+' '+pageName);
        await page.screenshot({path:out+'/'+pageName+'-'+name+'-'+theme+'.png'});
      }
    }
  }
  await route('tasks60');await page.locator('[data-task-extra-filters60] summary').click();await page.locator('[data-task-filter60=view]').selectOption('upcoming');
  await page.waitForFunction(()=>document.querySelectorAll('[data-task-row60]').length===7);
  const rowCount=await page.evaluate(async date=>{
    const {put60,list60}=await import('/js/workbench-data60.js'),{todayTasks60}=await import('/js/modules/tasks60.js');
    const {storage}=await import('/js/storage.js');
    const base=(await list60('tasks'))[0], linked={...base,id:'linked',questionTarget:1,subject:'math',rev:0};
    await put60('tasks',linked,0);
    const record={id:'submitted',submittedAt:new Date().toISOString(),bankId:'test-bank',questions:[{id:'q1',trainingSubject:'math',answer:1}],answers:[1]};
    await storage.set('quiz:record:submitted',record);
    const first=await todayTasks60(date);const repeated=await todayTasks60(date);
    return {first:first.rows.find(r=>r.taskId==='linked')?.done,repeat:repeated.done,all:(await list60('taskInstances')).filter(i=>i.taskId==='linked').length};
  },date);
  assert.deepEqual(rowCount,{first:true,repeat:1,all:1});
  await route('tasks60');
  await page.locator('[data-task-row60^="'+snapshot.tasks[0].id+'_"] [data-task-edit60]').first().click();
  await page.locator('[data-task-remove60]').click();
  const confirmation=page.locator('#confirmDialog[open]');
  await confirmation.waitFor();
  assert.ok(await confirmation.locator('.danger-button').count());
  await confirmation.locator('#confirmCancel').click();
  assert.ok(!(await state()).tasks.find(t=>t.id===snapshot.tasks[0].id).retiredOn);
  await page.locator('[data-task-remove60]').click();
  await confirmation.locator('#confirmAccept').click();
  await page.waitForFunction(async id=>!!(await (await import('/js/workbench-data60.js')).get60('tasks',id))?.retiredOn,snapshot.tasks[0].id);
  assert.equal((await state()).sessions.filter(s=>s.taskId===snapshot.tasks[0].id).length,2);
  assert.deepEqual(errors,[]);
  console.log('PASS | task edits, group/labels, recurrence, undo, stopwatch, pause/reload, task navigation, simultaneous completion, short break, 3 viewport sizes × 2 themes × 2 pages');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}


