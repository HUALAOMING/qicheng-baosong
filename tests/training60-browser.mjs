import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'file:///C:/Users/LHM66/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';

const root=process.cwd(),out=path.join(root,'tests/generated/training60');
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  try{
    if(!file.startsWith(root+path.sep))throw Error();
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const context=await browser.newContext({viewport:{width:1366,height:900},locale:'zh-CN',serviceWorkers:'block'}),page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const go=route=>page.evaluate(route=>ResumeStudio.go3(route),route);
  page.setDefaultTimeout(12000);
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>!!window.ResumeStudio);
  if(await page.locator('#startupChoice52[open]').count())await page.locator('#startupContinue52').click();
  await page.evaluate(async()=>{
    const {importResourceJSON}=await import('/js/resources.js');
    const fixture={schemaVersion:1,bank:{id:'training-fixture',name:'验收用题包',subject:'math',section:'custom',version:'1.0.0'},
      questions:[{id:'fixture-1',type:'single-choice',question:'测试题：投掷一枚均匀硬币，正面朝上的概率？',options:['1/4','1/2','1','0'].map((text,i)=>({id:'ABCD'[i],text})),answer:'B',explanation:'两种结果等可能。',category:'概率',difficulty:'medium'}]};
    await importResourceJSON(fixture,{newBankName:'验收用题库',newBankSubject:'math'});
  });
  await go('quiz');
  await page.locator('nav[aria-label="练习中心栏目"] a[href="#route=training60"]').click();
  assert.equal(await page.locator('#mathStarter60, #chineseStarter60').count(),0);
  await page.waitForFunction(()=>!!document.querySelector('#trainingForm60 [name=subject] option[value=math]'));
  async function selectQuestion(){
    const form=page.locator('#trainingForm60');
    await form.locator('[name=subject]').selectOption('math');await form.locator('[name=size]').fill('1');
    await form.locator('summary').click();await form.locator('[name=topic]').fill('概率');
    await form.locator('[type=submit]').click();await page.locator('#quizQuestion').waitFor();
  }
  
  await selectQuestion();
  assert.equal(await page.locator('.quiz-explanation').count(),0);
  await page.locator('[data-quiz-option="0"]').click();
  await page.locator('[data-quiz-submit]').click();await page.locator('.quiz-result').waitFor();
  assert.match(await page.locator('.quiz-result').innerText(),/0%/);
  await go('question:training-fixture/fixture-1');await page.locator('#wrongEditor60 [name=reason]').fill('方法混淆');
  await page.locator('#wrongEditor60 [name=correction]').fill('先计算等可能组合数');
  await page.locator('#wrongEditor60 [type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#wrongEditor60')?.parentNode.textContent.includes('先计算等可能组合数'));
  await page.locator('[data-wrong-defer60]').click();
  await page.waitForFunction(()=>document.querySelector('#wrongEditor60')?.parentNode.textContent.includes('下次'));
  await go('training60');
  assert.match(await page.locator('#trainingForm60').evaluate(form=>form.parentNode.textContent),/今日到期错题 · 0/);
  await go('practice-dashboard');
  await page.locator('#trainingReport60 button').click();await page.waitForFunction(()=>document.querySelector('#trainingResults60')?.textContent.includes('实际作答 1'));
  await go('training60');await selectQuestion();await page.locator('[data-quiz-option="1"]').click();
  await page.waitForFunction(()=>document.querySelector('#quizDraftStatus')?.textContent.includes('暂存到本机'));
  await page.reload();await page.waitForFunction(()=>!!window.ResumeStudio&&!!document.querySelector('[data-quiz-resume]'));
  if(await page.locator('#startupChoice52[open]').count())await page.locator('#startupContinue52').click();
  await go('quiz');await page.locator('[data-quiz-resume]').click();
  await page.locator('[data-quiz-submit]').click();await page.locator('.quiz-result').waitFor();
  assert.match(await page.locator('.quiz-result').innerText(),/100%/);
  const stats=await page.evaluate(async()=>{
    const {storage}=await import('/js/storage.js'),api=await import('/js/learning-metrics60.js');
    const real=Object.values(await storage.getPrefix('quiz:record:'));
    const seed=real.find(r=>r.correct===1),index=await storage.get('v60:activities:'+seed.id),rows={};
    for(let n=0;n<103;n++){
      const id='synthetic-'+String(n).padStart(4,'0');
      rows['quiz:record:'+id]={...seed,id};
      if(n%2===0)rows['v60:activities:'+id]={...index,id};
    }
    await storage.setMany(rows);
    const start=performance.now();
    const stats=await api.trainingCounts60({subject:'math'}),ms=Math.round(performance.now()-start);
    return {...stats,ms};
  });
  assert.equal(stats.total,105);assert.equal(stats.correct,104);
  console.log('PASS 105 groups across key-cursor pages; legacy and indexed results, '+stats.ms+' ms');
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [size,width,height] of [['desktop',1366,900],['tablet',1024,768]]){
    await page.setViewportSize({width,height});
    for(const [theme,label] of [['pudding','light'],['obsidian','dark']]){
      await page.evaluate(theme=>{const s=ResumeStudio.getState();s.theme=theme;ResumeStudio.setState(s);},theme);
      await go('training60');await page.waitForFunction(theme=>document.body.dataset.theme===theme,theme);
      await page.waitForFunction(()=>!document.querySelector('.toast.show,#toast.show'));
      await page.waitForTimeout(600);
      await page.screenshot({path:path.join(out,size+'-'+label+'.png'),animations:'disabled'});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS training60: mathematics, targeted drill, group grading, correction, defer, report, draft reload, tablet dark.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}

