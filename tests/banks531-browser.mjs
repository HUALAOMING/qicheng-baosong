import {chromium531 as chromium} from './browser531-support.mjs';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),out=path.resolve('tests/generated/banks531');await mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep))throw Error();res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),context=await browser.newContext({viewport:{width:1440,height:1000},locale:'zh-CN',serviceWorkers:'block'}),page=await context.newPage(),checks=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
async function poll(fn){const end=Date.now()+15000;while(Date.now()<end){if(await page.evaluate(fn))return;await new Promise(r=>setTimeout(r,50));}throw Error('Polling timed out: '+fn.toString());}
const go=route=>page.evaluate(route=>ResumeStudio.go3(route),route);
async function check(name,fn){try{const details=await fn();checks.push({name,status:'PASS',details});console.log('PASS '+name);}catch(error){checks.push({name,status:'FAIL',error:error.stack});console.log('FAIL '+name+': '+error.message);console.log('STATE '+JSON.stringify(await page.evaluate(()=>({bank:document.querySelector('#bankSource53')?.value,query:document.querySelector('#bankSearch53')?.value,scope:document.querySelector('#reviewScope53')?.value,source:document.querySelector('#reviewSource53')?.value,pack:document.querySelector('#reviewPack53')?.value,tail:document.querySelector('#workspaceContent')?.textContent.slice(-600)}))));await page.screenshot({path:path.join(out,'failure-'+checks.length+'.png')}).catch(()=>{});throw error;}}

const bankRoute=(kind,...parts)=>'question-bank:'+kind+'/'+parts.map(encodeURIComponent).join('/');
const questionRows='[data-question-groups61] .qc-list > li';
let target,subject;
try{
 await page.goto(base);await poll(()=>!!window.ResumeStudio);if(await page.locator('#startupContinue52').count())await page.locator('#startupContinue52').click();
 await check('sidebar learning homepage and legacy statistics route resolve to the correct groups',async()=>{
  assert.equal(await page.locator('#sidebar3 [data-go3="explore"]').count(),1);assert.equal(await page.locator('#sidebar3 [data-go3="explore"]').count(),1);assert.equal(await page.locator('#sidebar3 [data-go3="learning-stats"]').count(),0);
  await go('explore');assert.equal(await page.evaluate(async()=> (await import('/js/app.js')).routeGroup3().id),'learning-center');
  await go('learning-stats');assert.equal(await page.evaluate(async()=> (await import('/js/state.js')).ctx.state.route),'practice-dashboard');assert.equal(await page.evaluate(async()=> (await import('/js/app.js')).routeGroup3().id),'dashboard');assert.equal(await page.locator('#workspaceContent h1').textContent(),'练习统计');
  assert.equal(await page.locator('nav[aria-label="练习中心栏目"] [aria-current=page]').textContent(),'练习统计');
 });
 await check('new bank requires subject and a new named subject appears in practice filters',async()=>{
  await go('question-bank');await page.getByRole('button',{name:'新建题库',exact:true}).click();const form=page.locator('#newPracticeBank531');await form.locator('[name=name]').fill('UI 数学531');assert.equal(await form.locator('[name=subject]').evaluate(el=>el.checkValidity()),false);await form.locator('[name=subject]').selectOption('new');await form.locator('[name=subjectName]').fill('数学531');await form.locator('[type=submit]').click();await poll(()=>!document.querySelector('#learningDialog53').open);
  const selected=await page.evaluate(async()=>{const r=await import('/js/resources.js');return r.listPracticeBankSummaries().find(b=>b.bank.name==='UI 数学531').bank;});target=selected.id;subject=selected.subject;await page.waitForFunction(route=>location.hash==='#route='+encodeURIComponent(route),bankRoute('bank',target));
  await go('quiz');assert.equal(await page.locator('#quizSubject531 option[value="'+subject+'"]').textContent(),'数学531');await page.locator('#quizSubject531').selectOption(subject);assert.equal(await page.locator('[data-quiz-bank]').count(),1);assert.equal(await page.locator('[data-quiz-bank]').getAttribute('data-quiz-bank'),target);
 });
 await check('management shows all packs, searches options and explanations, and edits the exact shared ID',async()=>{
  await page.evaluate(async target=>{const r=await import('/js/resources.js');for(const id of ['ui-first-531','ui-second-531'])await r.importResourceJSON({schemaVersion:1,bank:{id,name:id,subject:'custom',section:'custom',version:'1.0.0'},questions:Array.from({length:18},(_,i)=>({id:'same-'+i,type:'single-choice',question:id+' question '+i,options:[{id:'A',text:'选项唯一词'},{id:'B',text:'B'}],answer:'A',explanation:'解析唯一词'}))},{targetBankId:target});},target);
  while(await page.locator('#taskProgress521 button').count())await page.locator('#taskProgress521 button').last().click();
  await go('question-bank');
  assert.equal(await page.locator('#bankSearch53').count(),0);
  await page.getByRole('link',{name:/数学531/}).click();
  await page.getByRole('link',{name:/UI 数学531/}).click();
  await page.locator(questionRows).first().waitFor();
  assert.equal(await page.locator(questionRows).count(),30);
  assert.match(await page.locator('#workspaceContent').textContent(),/共 36 题/);
  assert.equal(await page.locator('[data-bank-groups61] .qc-list > li').count(),2);
  await page.locator('[data-learning-next53]').click();await poll(()=>document.querySelectorAll('[data-question-groups61] .qc-list > li').length===6);await page.locator('[data-learning-prev53]').click();await poll(()=>document.querySelectorAll('[data-question-groups61] .qc-list > li').length===30);
  await page.locator('#bankSearch53').fill('选项唯一词');await page.locator('#bankSearch53').press('Enter');await poll(()=>document.querySelector('#workspaceContent').textContent.includes('共 36 题'));await page.locator('#bankSearch53').fill('解析唯一词');await page.locator('[data-bank-search53]').click();await poll(()=>document.querySelectorAll('[data-question-groups61] .qc-list > li').length===30);
  await go(bankRoute('pack',target,'ui-second-531'));
  await page.getByRole('link',{name:/ui-second-531 question 0/}).click();
  await page.locator('[data-question-menu61] button').first().click();
  await page.getByRole('menuitem',{name:'编辑题目'}).click();
  await page.locator('#questionEditForm53 [name=question]').fill('UI 第二包精准编辑');
  await page.locator('#questionEditForm53 [type=submit]').click();
  await poll(()=>!document.querySelector('#learningDialog53').open);
  const pathText=await page.locator('.qc-breadcrumb').textContent();
  assert.match(pathText,/UI 数学531|ui-second-531/);
  assert.match(pathText,/UI 第二包精准编辑/);
  const rows=await page.evaluate(async()=>{const r=await import('/js/resources.js');return Promise.all(['ui-first-531','ui-second-531'].map(async id=>(await r.readQuestion(id,'same-0')).question.question));});assert.match(rows[0],/ui-first-531/);assert.equal(rows[1],'UI 第二包精准编辑');while(await page.locator('#taskProgress521 button').count())await page.locator('#taskProgress521 button').last().click();await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(out,'bank-all-packs-desktop.png')});
 });
 await check('selected bank defaults to all questions and a child pack limits the actual practice group',async()=>{
  while(await page.locator('#taskProgress521 button').count())await page.locator('#taskProgress521 button').last().click();await go('quiz');await page.locator('#quizSubject531').selectOption(subject);assert.equal(await page.locator('#quizPack531').inputValue(),'');assert.equal(await page.locator('#quizPack531 option').count(),3);await page.locator('#quizPack531').selectOption('ui-second-531');await page.locator('#quizSize').fill('30');await page.locator('[data-quiz-start]').click();await poll(()=>!!document.querySelector('.quiz-session'));
  const questions=await page.evaluate(async()=>(await import('/js/modules/quiz.js')).getQuizDraftRecord().questions);assert.equal(questions.length,18);assert.ok(questions.every(q=>q.learningBankId==='ui-second-531'));
  await page.evaluate(async()=>{const q=await import('/js/modules/quiz.js');q.getQuizDraftRecord().questions.forEach((v,i)=>q.quizAnswer(i,v.answer));await q.quizSubmit();});
  await page.locator('[data-quiz-back]').click();await page.locator('#quizPack531').selectOption('');await page.locator('#quizSize').fill('200');await page.locator('[data-quiz-start]').click();await poll(()=>!!document.querySelector('.quiz-session'));assert.equal(await page.evaluate(async()=>(await import('/js/modules/quiz.js')).getQuizDraftRecord().questions.length),36);
  await page.evaluate(async()=>{const q=await import('/js/modules/quiz.js');q.getQuizDraftRecord().questions.forEach((v,i)=>q.quizAnswer(i,v.answer));await q.quizSubmit();});
 });
 await check('dashboard time filters exclude old attempts and container performance merges packs',async()=>{
  await page.evaluate(async()=>{const {storage}=await import('/js/storage.js'),history=Object.values(await storage.getPrefix('quiz:record:'));await storage.set('quiz:record:old-531',{...history[0],id:'old-531',submittedAt:'2020-01-01T12:00:00.000Z'});});await go('practice-dashboard');assert.match(await page.locator('.learning-stat-grid53').textContent(),/练习组数2/);assert.match(await page.locator('.learning-stat-grid53').textContent(),/作答题次54/);assert.match(await page.locator('.learning-stat-grid53').textContent(),/不同题目36/);await page.locator('[data-stats-days53="0"]').click();await poll(()=>document.querySelector('.learning-stat-grid53').textContent.includes('练习组数3'));
  const body=await page.locator('#workspaceContent').textContent();assert.match(body,/UI 数学531/);assert.match(body,/分板块表现/);assert.match(body,/最近七组练习/);await page.screenshot({path:path.join(out,'integrated-practice-dashboard.png')});
 });
 await check('tablet bank search and nested practice filters fit the screen',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1024,height:768});await go(bankRoute('bank',target));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(out,'bank-tablet.png'),animations:'disabled'});await go('quiz');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(out,'practice-tablet.png'),animations:'disabled'});
 });

 await check('removing the last question on a later page returns to an existing page',async()=>{
  await page.setViewportSize({width:1440,height:1000});const id=await page.evaluate(async()=>{const r=await import('/js/resources.js'),bank=await r.createPracticeBank({name:'分页边界',subject:'english'});await r.importResourceJSON({schemaVersion:1,bank:{id:'page-boundary-531',name:'分页边界题包',subject:'custom',section:'custom',version:'1.0.0'},questions:Array.from({length:31},(_,i)=>({id:'page-'+i,type:'true-false',question:'分页 '+i,answer:true,explanation:'解析唯一词'}))},{targetBankId:bank.id});return bank.id;});
  while(await page.locator('#taskProgress521 button').count())await page.locator('#taskProgress521 button').last().click();
  await go(bankRoute('bank',id));await page.locator('#bankSearch53').fill('');await page.locator('[data-bank-search53]').click();await poll(()=>document.querySelector('#workspaceContent').textContent.includes('第 1 页 · 共 31 题'));await page.locator('[data-learning-next53]').click();await poll(()=>document.querySelectorAll('[data-question-groups61] .qc-list > li').length===1);await page.evaluate(async()=>{const r=await import('/js/resources.js'),row=await r.readQuestion('page-boundary-531','page-30');await r.deleteQuestion('page-boundary-531','page-30',{expectedRevision:row.revision});});await go(bankRoute('bank',id));assert.equal(await page.locator(questionRows).count(),30);assert.match(await page.locator('#workspaceContent').textContent(),/第 1 页 · 共 30 题/);
 });
 await check('moving a selected review pack and deleting its bank clear invalid filters',async()=>{
  await page.evaluate(async()=>{const {storage}=await import('/js/storage.js'),{quizMarkKey}=await import('/js/modules/quiz.js'),writes={};for(const bankId of ['ui-first-531','ui-second-531'])for(let i=0;i<18;i++){const questionId='same-'+i;writes[quizMarkKey(bankId,questionId)]={bankId,questionId,wrong:false,favorite:true};}await storage.setMany(writes);});
  while(await page.locator('#taskProgress521 button').count())await page.locator('#taskProgress521 button').last().click();await go('learning-review');await page.locator('#reviewScope53').selectOption('all');await poll(()=>document.querySelectorAll('[data-practice-review61] .qc-list > li').length===30);await page.locator('#reviewSource53').selectOption(target);await poll(()=>document.querySelectorAll('[data-practice-review61] .qc-list > li').length===30);await page.locator('#reviewPack53').selectOption('ui-second-531');await poll(()=>document.querySelectorAll('[data-practice-review61] .qc-list > li').length===18);assert.equal(await page.locator('[data-practice-review61] .qc-list > li').count(),18);
  await page.evaluate(async()=>{const r=await import('/js/resources.js'),bank=await r.createPracticeBank({name:'移入复习',subject:'english'});await r.moveImportedQuizPack('ui-second-531',bank.id);});await go('learning-review');assert.equal(await page.locator('#reviewPack53').inputValue(),'');assert.equal(await page.locator('[data-practice-review61] .qc-list > li').count(),18);
  await page.evaluate(async id=>{await(await import('/js/resources.js')).deletePracticeBank(id);},target);await go('learning-review');assert.equal(await page.locator('#reviewSource53').inputValue(),'');assert.equal(await page.locator('#reviewPack53').count(),0);assert.equal(await page.locator('[data-practice-review61] .qc-list > li').count(),30);
 });
 await check('bank JSON previews before writing, then creates a destination and imports atomically',async()=>{
  await go('question-bank');
  const bank={id:'fixture-import-61',name:'浏览器导入验收',subject:'custom',section:'custom',version:'1.0.0'};
  const data={schemaVersion:1,bank,questions:[{id:'fixture-q',type:'true-false',question:'合成题目',answer:true,explanation:'说明'}]};
  const selectFile=()=>page.locator('#bankJSON53').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  const openPreview=async()=>{
   await selectFile();
   const form=page.locator('#bankImportForm61');
   await form.locator('[name=target]').selectOption('new');
   await form.locator('[name=subject]').selectOption('english');
   await form.locator('[type=submit]').click();
   await page.locator('#confirmDialog[open]').waitFor();
  };
  const installed=()=>page.evaluate(async()=> (await import('/js/resources.js')).listImportedQuizPackSummaries().find(row=>row.bank.id==='fixture-import-61'));
  await openPreview();await page.locator('#confirmCancel').click();
  assert.equal(await installed(),undefined);
  await openPreview();await page.locator('#confirmAccept').click();
  await poll(async()=> (await import('/js/resources.js')).listImportedQuizPackSummaries().some(row=>row.bank.id==='fixture-import-61'));
  const result=await installed();
  await page.waitForFunction(route=>location.hash==='#route='+encodeURIComponent(route),bankRoute('bank',result.targetBankId));
  assert.equal(result.questionCount,1);
  await page.reload();
  await page.getByRole('heading',{level:1,name:'浏览器导入验收'}).waitFor();
  assert.equal(await page.locator(questionRows).count(),1);
 });
}finally{await writeFile(path.join(out,'evidence.json'),JSON.stringify({date:new Date().toISOString(),browser:browser.version(),platform:'Windows Edge headless, desktop and tablet viewport simulation',checks,errors},null,2));await context.close();await browser.close();await new Promise(r=>server.close(r));}
if(checks.some(c=>c.status!=='PASS')||errors.length)process.exitCode=1;
