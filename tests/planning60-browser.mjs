import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium531} from './browser531-support.mjs';

const root=process.cwd(),out='tests/generated/functional60';
await mkdir(out,{recursive:true});
const mime={'.js':'application/javascript','.html':'text/html','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
  const file=path.resolve(root,name);
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(body);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium531.launch({channel:'msedge'}),checks=[];
const context=await browser.newContext({viewport:{width:1360,height:900},timezoneId:'Asia/Shanghai'});
const page=await context.newPage(),errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.setDefaultTimeout(10000);
async function ready(){
  await page.waitForFunction(()=>window.ResumeStudio);
  if(await page.locator('#startupChoice52[open]').count())await page.locator('#startupContinue52').click();
}
async function go(route){await page.evaluate(route=>ResumeStudio.go3(route),route);assert.equal(await page.evaluate(()=>ResumeStudio.getState().route),route);}
async function create(kind,fields){
  await page.locator('[data-plan-edit60="'+kind+'"][data-id=""]').click();
  const d=page.locator('#planEditor60[open]');
  if(fields.source)await d.locator('details summary').click();
  for(const [key,value] of Object.entries(fields)){
    const control=d.locator('[name="'+key+'"]');
    if(await control.evaluate(el=>el.tagName==='SELECT'))await control.selectOption(value);
    else await control.fill(value);
  }
  await d.locator('.primary').click();
  await d.waitFor({state:'hidden'});
}
try{
  await page.goto(base);await ready();
  await page.locator('.menu-toggle').click();
  await page.locator('[data-nav-group="learning-center"]').click();
  const learning=page.locator('.nav-group').filter({has:page.locator('[data-nav-group="learning-center"]')});
  const top=learning.locator('.nav-item');
  assert.equal(await top.first().getAttribute('data-go3'),'explore');
  assert.equal(await learning.locator('[data-go3="training60"],[data-go3="tasks60"],[data-go3="learning-review"]').count(),0);
  await top.first().click();
  await page.waitForFunction(()=>ResumeStudio.getState().route==='explore');
  await learning.locator('[data-go3="question-bank"]').click();
  await page.locator('[data-bank-tab53=wrong]').click();
  await page.locator('#reviewScope53').waitFor();
  assert.equal(await page.locator('#reviewScope53').inputValue(),'wrong');
  await page.locator('[data-bank-tab53=favorites]').click();
  await page.waitForFunction(()=>document.querySelector('#reviewScope53')?.value==='favorites');
  await go('planning60');
  const today=await page.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
  const end=new Date(Date.parse(today+'T12:00:00Z')+41*86400000).toISOString().slice(0,10);
  const destination=page.locator('.plan-destination60 input');
  const previousDestination=await page.evaluate(async()=>{
    const {storage}=await import('./js/storage.js');
    return (await storage.getCurrent({lazyAssets:true}))?.profile.targetSchool||'';
  });
  await destination.fill('合成示例大学');
  assert.equal(await page.evaluate(async()=>{
    const {storage}=await import('./js/storage.js');
    return (await storage.getCurrent({lazyAssets:true}))?.profile.targetSchool||'';
  }),previousDestination);
  await page.locator('.plan-destination60 [data-action=save]').click();
  await page.waitForFunction(async()=>{
    const {storage}=await import('./js/storage.js');
    return (await storage.getCurrent({lazyAssets:true}))?.profile.targetSchool==='合成示例大学';
  });
  const id=(coll,title)=>page.evaluate(async ([c,name])=>(await (await import('./js/workbench-data60.js')).list60(c)).find(row=>!name||row.title===name).id,[coll,title]);
  await create('stages',{title:'专项突破',start:today,end,notes:'保留现有备注'});
  assert.equal(await page.evaluate(async()=>(await (await import('./js/workbench-data60.js')).list60('plans')).length),0);
  const stageId=await id('stages');
  await page.evaluate(async id=>{
    const {get60,put60}=await import('./js/workbench-data60.js');
    const stage=await get60('stages',id);
    await put60('stages',{...stage,order:42,focus:'旧版学习重点',outcome:'完成首轮诊断'},stage.rev);
  },stageId);
  await go('planning60');
  await page.locator('[data-plan-edit60="stages"][data-id="'+stageId+'"]').click();
  const stageEditor=page.locator('#planEditor60[open]');
  assert.deepEqual(await stageEditor.locator('[name]').evaluateAll(fields=>fields.map(field=>field.name)),['title','start','end','notes']);
  await stageEditor.locator('[name=title]').fill('专项突破阶段');
  await stageEditor.locator('.primary').click();
  await stageEditor.waitFor({state:'hidden'});
  const retained=await page.evaluate(async id=>(await import('./js/workbench-data60.js')).get60('stages',id),stageId);
  assert.deepEqual([retained.order,retained.focus,retained.outcome,retained.notes],[42,'旧版学习重点','完成首轮诊断','保留现有备注']);
  await create('goals',{title:'完成练习任务',stageId,type:'quantity',source:'tasks',target:'2'});
  await create('goals',{title:'整理复习记录',stageId});
  const stage=page.locator('[data-stage-disclosure60]');
  const goalCheck=stage.getByRole('checkbox',{name:'整理复习记录'});
  await stage.locator(':scope > summary').click();
  assert.equal(await goalCheck.isVisible(),false);
  await stage.locator(':scope > summary').press('Enter');
  assert.equal(await stage.getByRole('checkbox',{name:'完成练习任务'}).count(),0);
  await goalCheck.check();
  await page.waitForFunction(()=>document.querySelector('[data-goal-complete60=true]'));
  assert.equal(await stage.locator('[data-goal-complete60=true]').count(),1);
  assert.match(await stage.locator('.plan-meter60 small').innerText(),/0 \/ 2/);
  await goalCheck.uncheck();
  await page.waitForFunction(()=>!document.querySelector('[data-goal-complete60=true]'));
  await create('events',{title:'材料截止',date:end,zone:'Asia/Shanghai',stageId});
  await create('events',{title:'模拟面试',date:end,time:'14:30',zone:'America/New_York',stageId});
  await page.waitForFunction(()=>document.querySelectorAll('[data-plan-primary60]').length===2);
  await page.locator('[data-plan-primary60]').first().click();
  await page.locator('[data-plan-primary60]:disabled').waitFor();
  checks.push('ui-create-hierarchy-multiple-milestones');
  await page.locator('nav[aria-label="学习规划"] [data-go3="tasks60"]').click();
  const add=page.locator('.task-quick60');
  await add.locator('details summary').click();
  if(await add.locator('details:not([open]) summary').count())await add.locator('details:not([open]) summary').click();
  await add.locator('[name=title]').fill('合成阅读任务');
  await add.locator('[name=date]').fill(today);
  await add.locator('[name=group]').fill('合成分组');
  await add.locator('[name=tags]').fill('复习，阅读');
  await add.locator('[name=priority]').selectOption('high');
  await add.locator('[name=goalId]').selectOption(await id('goals','完成练习任务'));
  await add.locator('[type=submit]').click();
  const task=page.locator('.task-list60 li').first();
  await task.waitFor();
  for(const name of ['合成分组','#复习','#阅读','完成练习任务'])assert.ok((await task.innerText()).includes(name));
  assert.equal(await task.getAttribute('data-task-priority60'),'high');
  const group=page.locator('[data-task-filter60=group]');
  await group.selectOption({label:'合成分组'});
  await page.locator('[data-task-filter60=sort]').selectOption('priority');
  await task.locator('[data-task-edit60]').click();
  await task.locator('[name=notes]').fill('测试备注');
  await task.getByRole('button',{name:'保存任务',exact:true}).click();
  await task.locator('[data-task-editor60]').waitFor({state:'hidden'});
  await task.locator('input[type=checkbox]').click();
  await page.waitForFunction(()=>document.querySelector('.task-list60 li input[type=checkbox]')?.checked);
  if(await add.locator('details:not([open]) summary').count())await add.locator('details:not([open]) summary').click();
  await add.locator('[name=title]').fill('直接关联阶段');
  await add.locator('[name=goalId]').selectOption('stage:'+stageId);
  await add.locator('[name=priority]').selectOption('orange');
  await add.locator('[type=submit]').click();
  const directTask=page.locator('.task-list60 li').filter({hasText:'直接关联阶段'});
  await directTask.locator('input[type=checkbox]').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-task-check60]')].every(box=>box.checked));
  await page.locator('nav[aria-label="学习规划"] [data-go3="planning60"]').click();
  await page.waitForFunction(()=>document.querySelector('#planning60 [data-stage-progress60]')?.textContent.includes('任务完成 2 / 2'));
  await page.waitForFunction(()=>document.querySelector('.plan-meter60 small')?.textContent.includes('1 / 2'));
  await go('home');
  await page.locator('#homeWorkbench60').getByText('合成阅读任务',{exact:false}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.home-countdown h2').textContent==='材料截止');
  const selection=page.locator('[data-home-event60]');
  await selection.selectOption({label:'模拟面试 · '+end});
  await page.waitForFunction(()=>document.querySelector('.home-countdown h2').textContent==='模拟面试');
  await page.locator('[data-home-edit-event60]').click();
  const shifted=new Date(Date.parse(end+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  await page.locator('#planEditor60 [name=date]').fill(shifted);
  await page.locator('#planEditor60 .primary').click();
  await page.waitForFunction(d=>document.querySelector('.home-countdown .hint')?.textContent.includes(d),shifted);
  await go('planning60');
  assert.match(await page.locator('#planning60 [data-event60]').filter({hasText:'模拟面试'}).innerText(),new RegExp(shifted));
  assert.match(await page.locator('#planning60 [data-plan-stage60]').filter({hasText:'专项突破'}).innerText(),new RegExp(shifted));
  assert.equal(await page.locator('#planning60 [data-event60]').count(),2);
  const milestone=page.locator('article[data-event60]').filter({hasText:'模拟面试'});
  await milestone.locator('[data-plan-edit60]').click();
  await page.locator('#planEditor60 [name=date]').fill(end);
  await page.locator('#planEditor60 .primary').click();
  await page.locator('#planEditor60').waitFor({state:'hidden'});
  await go('home');
  await page.waitForFunction(d=>document.querySelector('.home-countdown .hint')?.textContent.includes(d),end);

  const homeGoal=page.locator('[data-stage-overview60]').getByRole('checkbox',{name:'整理复习记录'});
  await homeGoal.check();
  await page.waitForFunction(()=>document.querySelector('.stage-overview-progress60 progress')?.value===1);
  await page.locator('[data-stage-open60]').click();
  await stage.waitFor();
  assert.equal(await goalCheck.isChecked(),true);
  checks.push('home-stage-task-objective-primary-countdown');
  await go('calendar');
  const todayCell=page.locator('[data-journal-date="'+today+'"]');
  await todayCell.click();
  await page.locator('[data-journal-status=good]').click();
  await page.waitForFunction(d=>document.querySelector('[data-journal-date="'+d+'"]')?.classList.contains('status-good'),today);

  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload();await ready();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.reload();await ready();
  await page.waitForFunction(d=>document.querySelector('.home-countdown .hint')?.textContent.includes(d)&&document.querySelector('.home-countdown h2')?.textContent==='模拟面试',end);
  assert.equal(await homeGoal.isChecked(),true);
  await go('explore');
  await homeGoal.waitFor();
  assert.equal(await homeGoal.isChecked(),true);
  for(const route of ['planning60','tasks60','focus60','training60','safety60','resumes','quiz','question-bank'])await go(route);
  await go('planning60');assert.match(await page.locator('.plan-stage-notes60').textContent(),/完成首轮诊断/);
  assert.equal(await destination.inputValue(),'合成示例大学');
  checks.push('offline-cold-restart-eight-routes-and-relations');
  await go('calendar');
  assert.match(await todayCell.getAttribute('class'),/status-good/);
  await todayCell.click();
  assert.equal(await page.locator('[data-journal-status=good]').getAttribute('aria-pressed'),'true');
  await page.locator('[data-journal-status-clear]').click();
  await page.locator('#confirmCancel').click();
  assert.match(await todayCell.getAttribute('class'),/status-good/);
  if(!await page.locator('#journalDayPopover:popover-open').count())await todayCell.click();
  await page.locator('[data-journal-status-clear]').click();
  await page.locator('#confirmAccept').click();
  await page.waitForFunction(d=>!document.querySelector('[data-journal-date="'+d+'"]')?.classList.contains('status-good'),today);
  await todayCell.click();
  await page.locator('[data-journal-status=steady]').click();
  await page.waitForFunction(d=>document.querySelector('[data-journal-date="'+d+'"]')?.classList.contains('status-steady'),today);
  checks.push('daily-reflection-save-reload-custom-clear');
  await context.setOffline(false);
  for(const [device,width,height] of [['desktop',1360,900],['phone',390,844],['mini',744,1133],['mini-wide',1133,744]]){
    await page.setViewportSize({width,height});
    for(const theme of ['pudding','obsidian']){
      await page.evaluate(theme=>{const s=ResumeStudio.getState();s.theme=theme;ResumeStudio.setState(s);},theme);
      for(const route of ['planning60','tasks60','focus60','training60','safety60','calendar']){
        await go(route);await page.evaluate(()=>window.scrollTo(0,0));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),device+' '+route+' overflow');
        await page.screenshot({path:out+'/'+device+'-'+theme+'-'+route+'.png',animations:'disabled'});
        if(route==='calendar'){
          await todayCell.click();
          await page.locator('#journalDayPopover:popover-open').screenshot({path:out+'/'+device+'-'+theme+'-reflection.png'});
          await page.locator('[data-journal-popover-close]').click();
        }
        if(route==='tasks60')await page.locator('.task-list60').screenshot({path:out+'/'+device+'-'+theme+'-task-cards.png',animations:'disabled'});
      }
    }
  }
  checks.push('four-viewports-two-themes-six-routes');
  const portable=await context.newPage();await portable.goto(pathToFileURL(path.join(root,'assets/editable-template.html')).href);
  await portable.waitForFunction(()=>!!window.ResumeStudio);await portable.locator('#startupContinue52').click();
  for(const r of ['planning60','tasks60','focus60','training60','safety60'])await portable.evaluate(r=>ResumeStudio.go3(r),r);
  await portable.locator('#storageCenter60').waitFor();
  checks.push('standalone-five-routes');
  assert.deepEqual(errors,[]);
  console.log(checks);
} catch(e) {
  await page.screenshot({path:out+'/failure.png'});console.error((await page.locator('body').innerText()).slice(-2800),errors);throw e;
} finally {
  await writeFile(out+'/planning-browser.json',JSON.stringify({checks,errors,browser:browser.version()},null,2));
  await browser.close();await new Promise(r=>server.close(r));
}
