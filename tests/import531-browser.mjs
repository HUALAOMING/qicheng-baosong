import {chromium531 as chromium} from './browser531-support.mjs';
import {createServer} from 'node:http';import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
const root=process.cwd(),out=path.resolve('tests/generated/import531');await mkdir(out,{recursive:true});
const mime={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(root+path.sep))throw Error();res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000},acceptDownloads:true}),page=await context.newPage(),checks=[],errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
const go=route=>page.evaluate(route=>ResumeStudio.go3(route),route);
async function resourceSettings(){await go('settings:learning');}
async function screenshot(name){
 while(await page.locator('#taskProgress521 button').count())await page.locator('#taskProgress521 button').last().click();
 await page.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));
 await page.screenshot({path:path.join(out,name),fullPage:true,animations:'disabled'});
}
async function openCreate(){
 await go('question-bank');
 await page.getByRole('button',{name:'新建题库',exact:true}).press('Enter');
 return page.locator('#newPracticeBank531');
}
async function bank(name){return page.evaluate(async name=>(await import('/js/resources.js')).listPracticeBankSummaries().find(b=>b.bank.name===name),name);}
async function check(name,fn){
 try{await fn();checks.push({name,status:'PASS'});console.log('PASS '+name);}
 catch(error){
  checks.push({name,status:'FAIL',error:error.stack});console.log('FAIL '+name+': '+error.message);
  await page.screenshot({path:path.join(out,'failure-'+checks.length+'.png'),fullPage:true}).catch(()=>{});
 }
}
const pack=id=>({schemaVersion:1,bank:{id,name:'导入样例题包 '+id,subject:'custom',section:'custom',version:'1.0.0'},questions:[{id:'Q1',type:'true-false',question:'新增题包中的检索关键词火星',answer:true,explanation:'用于验证全部题目均归入目标题库'}]});
const choosePack=(selector,id)=>page.locator(selector).setInputFiles({name:id+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack(id)))});
try{
 await page.goto(base);await page.waitForFunction(()=>window.ResumeStudio);
 if(await page.locator('#startupContinue52').isVisible())await page.locator('#startupContinue52').click();
 await page.emulateMedia({reducedMotion:'reduce'});
 await check('complete AI instructions download from Practice and clipboard contains the short brief',async()=>{
  await go('question-bank');
  await page.locator('[data-bank-guide61] summary').click();
  await page.getByRole('button',{name:'AI 出题完整指令',exact:true}).click();
  await page.locator('#downloadDialog[open]').waitFor();
  const pending=page.waitForEvent('download');
  await page.locator('#downloadLink').click();const file=await pending;
  assert.equal(file.suggestedFilename(),'启程-AI出题完整指令.md');
  const dest=path.join(out,'AI-instructions.md');await file.saveAs(dest);const content=await readFile(dest,'utf8');
  assert.match(content,/schemaVersion/);assert.match(content,/12 MB/);assert.match(content,/题库的科目用于筛选/);
  assert.ok(content.length>2500);await page.locator('#closeDownload').click();
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__aiBrief531=text;}}}));
  await page.getByRole('button',{name:'复制 AI 说明',exact:true}).click();
  const brief=await page.evaluate(()=>window.__aiBrief531);
  assert.ok(brief.length<600);assert.match(brief,/启程-AI出题完整指令.md/);assert.match(brief,/主题【填写】/);assert.ok(!brief.includes('"questions": ['));
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
  await page.getByRole('button',{name:'复制 AI 说明',exact:true}).click();
  assert.equal(await page.locator('#copyAI52 textarea').inputValue(),brief);
  await page.locator('#copyAI52 button').click();
 });
 await check('Practice requires a subject and reuses newly named subjects in regular training',async()=>{
  let form=await openCreate();
  await form.locator('[name=name]').fill('English拓展题库');
  assert.equal(await form.locator('[name=subject]').evaluate(input=>input.checkValidity()),false);
  assert.equal(await bank('English拓展题库'),undefined);
  await form.locator('[name=subject]').selectOption('english');
  await form.locator('[type=submit]').click();
  await page.getByRole('heading',{name:'English拓展题库',level:1}).waitFor();
  assert.equal((await bank('English拓展题库')).bank.subject,'english');
  form=await openCreate();
  await form.locator('[name=name]').fill('综合数学题库');
  await form.locator('[name=subject]').selectOption('new');
  await form.locator('[name=subjectName]').fill('数学');
  await form.locator('[type=submit]').click();
  await page.getByRole('heading',{name:'综合数学题库',level:1}).waitFor();
  const math=await bank('综合数学题库');assert.ok(math.bank.subject.startsWith('subject-'));
  await go('quiz');await page.locator('#quizSubject531').selectOption(math.bank.subject);
  assert.equal(await page.locator('[data-quiz-bank]').count(),1);
  assert.match(await page.locator('[data-quiz-bank]').textContent(),/综合数学题库/);
 });
 await check('legacy Settings file entry delegates to Practice, where chosen bank contents become searchable',async()=>{
  const math=await bank('综合数学题库');
  await resourceSettings();
  assert.equal(await page.locator('.quiz-library').count(),0);
  await choosePack('#resourceJSONInput','import531');
  const form=page.locator('#bankImportForm61');
  await form.locator('[name=target]').selectOption(math.bank.id);
  await form.locator('[type=submit]').click();await page.locator('#confirmDialog[open]').waitFor();
  assert.equal((await bank('综合数学题库')).questionCount,0);
  await page.locator('#confirmAccept').click();
  await page.getByRole('heading',{name:'综合数学题库',level:1}).waitFor();
  assert.equal((await bank('综合数学题库')).questionCount,1);
  await page.locator('#bankSearch53').fill('火星');
  await page.locator('#bankSearch53').press('Enter');
  await page.getByRole('link',{name:/新增题包中的检索关键词火星/}).waitFor();
  await screenshot('imported-bank-search.png');
 });
 await check('atomic create and import requires a valid subject and exposes the new bank in practice',async()=>{
  await go('question-bank');await choosePack('#bankJSON53','new-from-pack531');
  const form=page.locator('#bankImportForm61');
  await form.locator('[name=target]').selectOption('new');
  await form.locator('[name=name]').fill('中文拓展库');
  assert.equal(await form.locator('[name=subject]').evaluate(input=>input.checkValidity()),false);
  assert.equal(await bank('中文拓展库'),undefined);
  await form.locator('[name=subject]').selectOption('chinese');
  await form.locator('[type=submit]').click();await page.locator('#confirmDialog[open]').waitFor();await page.locator('#confirmAccept').click();
  await page.getByRole('heading',{name:'中文拓展库',level:1}).waitFor();
  const created=await bank('中文拓展库');assert.equal(created.bank.subject,'chinese');assert.equal(created.questionCount,1);
  await go('quiz');await page.locator('#quizSubject531').selectOption('chinese');
  assert.equal(await page.locator('[data-quiz-bank="'+created.bank.id+'"]').count(),1);
  await screenshot('subject-bank-pack.png');
 });
}finally{await context.close();await browser.close();await new Promise(r=>server.close(r));await writeFile(path.join(out,'evidence.json'),JSON.stringify({checks,errors},null,2));}
console.log(JSON.stringify({passed:checks.filter(c=>c.status==='PASS').length,total:checks.length,errors}));if(checks.some(c=>c.status!=='PASS')||errors.length)process.exitCode=1;
