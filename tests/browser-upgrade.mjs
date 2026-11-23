// Opt-in integration acceptance using an existing browser in an isolated context.
// Start scripts/serve.mjs first, then: node tests/browser-upgrade.mjs
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,access,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(root,'tests/generated/browser-upgrade');
await mkdir(output,{recursive:true});
const runtime=process.env.QICHENG_PLAYWRIGHT || 'C:/Users/LHM66/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const {chromium}=await import(pathToFileURL(runtime).href);
const executable=process.env.QICHENG_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
await access(executable);
const base=process.env.QICHENG_BASE_URL || 'http://127.0.0.1:4177/';
const browser=await chromium.launch({executablePath:executable,headless:true});
const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true,locale:'zh-CN',timezoneId:'Asia/Shanghai',reducedMotion:'reduce'});
const page=await context.newPage();
page.setDefaultTimeout(10000);
const errors=[],requests=[],checks=[];
page.on('pageerror',error=>errors.push({kind:'pageerror',message:error.message}));
page.on('console',message=>{if(message.type()==='error')errors.push({kind:'console',message:message.text()});});
page.on('request',request=>requests.push(request.url()));
const report={startedAt:new Date().toISOString(),browser:await browser.version(),base,isolatedContext:true,checks,errors,screenshots:[],limitations:['Headless desktop Edge with emulated viewport/touch; no actual iPhone, Safari or installed-app shell.','Resource update responses are intercepted fixtures; no production service is contacted.']};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function check(name,fn){
  const start=Date.now();
  try{const detail=await fn();checks.push({name,status:'PASS',milliseconds:Date.now()-start,detail});console.log('PASS '+name);}
  catch(error){checks.push({name,status:'FAIL',milliseconds:Date.now()-start,error:error.stack});console.log('FAIL '+name+': '+error.message);await page.screenshot({path:path.join(output,'failure-'+checks.length+'.png'),fullPage:true}).catch(()=>{});await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close())).catch(()=>{});}
  await writeFile(path.join(output,'summary.json'),JSON.stringify(report,null,2));
}
async function ready(){await page.waitForSelector('#workspaceContent');await page.waitForFunction(async()=>!!(await import('/js/state.js')).ctx.initialized);}
async function go(route){await page.evaluate(async route=>(await import('/js/app.js')).go3(route),route);}
async function getRecords(){return page.evaluate(async()=>(await import('/js/storage.js')).storage.getAll());}
async function saveDownload(action,name){await action();if(await page.locator('#confirmDialog[open]').count())await page.locator('#confirmAccept').click();await page.waitForSelector('#downloadDialog[open]');const [item]=await Promise.all([page.waitForEvent('download'),page.locator('#downloadLink').click()]);const filename=path.join(output,name||item.suggestedFilename());await item.saveAs(filename);await page.locator('#closeDownload').click();return filename;}
async function openQuizFromHome(target=page){await target.locator('.home-shortcuts [data-go3="explore"]').click();await target.locator('.explore-quiz [data-go3="quiz"]').click();}
async function backToBanks(){if(await page.locator('[data-quiz-back]').count())await page.locator('[data-quiz-back]').click();}
async function startGroup(bank,size,mode='random'){
  await go('quiz');await backToBanks();await page.locator('[data-quiz-bank="'+bank+'"]').click();
  await page.locator('#quizMode').selectOption(mode);await page.locator('#quizSize').fill(String(size));await page.locator('[data-quiz-start]').click();
  if(await page.locator('#confirmDialog[open]').count())await page.locator('#confirmAccept').click();
  await page.waitForSelector('#quizQuestion');
}
async function currentQuestion(bank){
  const label=await page.locator('.quiz-question > .quiz-actions > span').textContent();
  const id=label.split('·').at(-1).trim();
  return page.evaluate(async({bank,id})=>(await import('/js/resources.js')).listQuizBanks().find(item=>item.bank.id===bank).questions.find(item=>item.id===id),{bank,id});
}
async function completeGroup(bank,size,{wrongFirst=false,favoriteFirst=false}={}){
  const total=await page.locator('[data-quiz-jump]').count();assert.equal(total,size);
  assert.equal(await page.locator('.quiz-explanation,.quiz-result,.quiz-option.correct,.quiz-jump.correct').count(),0);
  await page.locator('[data-quiz-submit]').click();assert.equal(await page.locator('.quiz-result').count(),0);
  for(let i=0;i<total;i++){
    await page.locator('[data-quiz-jump="'+i+'"]').click();const q=await currentQuestion(bank);
    let answer=q.type==='true-false'?(q.answer?0:1):q.options.findIndex(option=>option.id===q.answer);
    if(i===0&&wrongFirst)answer=(answer+1)%(q.options?.length||2);
    await page.locator('[data-quiz-option="'+answer+'"]').click();
    if(i===0&&favoriteFirst){await page.locator('[data-quiz-favorite]').click();await page.waitForFunction(()=>document.querySelector('[data-quiz-favorite]')?.getAttribute('aria-pressed')==='true');}
    assert.equal(await page.locator('.quiz-explanation,.quiz-result').count(),0);
  }
  // Previous/next and changing a selection really update the answer draft.
  if(total>1){await page.locator('[data-quiz-prev]').click();assert.equal(await page.locator('[data-quiz-jump="'+(total-2)+'"]').getAttribute('aria-current'),'step');await page.locator('[data-quiz-next]').click();}
  await page.locator('[data-quiz-jump="0"]').click();const chosen=await page.locator('.quiz-option.selected').getAttribute('data-quiz-option');
  const alternate=String((Number(chosen)+1)%(await page.locator('[data-quiz-option]').count()));
  await page.locator('[data-quiz-option="'+alternate+'"]').click();assert.equal(await page.locator('.quiz-option.selected').getAttribute('data-quiz-option'),alternate);
  await page.locator('[data-quiz-option="'+chosen+'"]').click();
  await page.locator('[data-quiz-submit]').click();await page.waitForSelector('.quiz-result');
  const recent=await page.evaluate(async()=>(await import('/js/modules/quiz.js')).getRecentQuiz());
  assert.equal(recent.total,total);assert.equal(recent.correct,total-(wrongFirst?1:0));
  assert.equal(recent.correct,recent.questions.filter((q,i)=>q.answer===recent.answers[i]).length);
  assert.equal(await page.locator('.quiz-result-stats > div').count(),4);assert.deepEqual(await page.locator('.quiz-result-stats dd').allTextContents(),[String(total),String(recent.correct),String(total-recent.correct),Math.round(recent.correct/total*100)+'%']);
  return recent;
}
let oldFixture,backupFile,portableFile;
try{
  await check('cold boot opens home and makes no manifest update request',async()=>{
    await page.goto(base);await ready();assert.equal(await page.evaluate(async()=>(await import('/js/state.js')).ctx.state.route),'home');
    
    assert.equal(requests.filter(url=>/\/data\/resources\/manifest\.json/.test(url)).length,0);
    assert.equal(requests.filter(url=>!url.startsWith(base)&&!url.startsWith('data:')&&!url.startsWith('blob:')).length,0);
  });
  await check('old current record persists files, export history, theme, drafts while startup returns home',async()=>{
    oldFixture=JSON.parse(await readFile(path.join(root,'tests/fixtures/input.json'),'utf8'));
    oldFixture.theme='obsidian';oldFixture.route='profile';
    oldFixture.assets=[{id:'browser-file',name:'retained.txt',mime:'text/plain',kind:'file',data:'data:text/plain;base64,aGVsbG8=',size:5,createdAt:'2026-10-12T00:00:00Z',source:'browser test'},{id:'browser-export',name:'retained.md',mime:'text/markdown',kind:'export',data:'data:text/markdown;base64,IyBoaQ==',size:4,createdAt:'2026-10-12T00:00:00Z',source:'browser test'}];
    oldFixture.exportHistory=[{id:'browser-export-log',assetId:'browser-export',name:'retained.md',type:'md',createdAt:'2026-10-12T00:00:00Z',versionId:oldFixture.versions[0].id,purpose:'resume'}];
    await page.evaluate(async fixture=>{const {storage}=await import('/js/storage.js');const {validateDraft}=await import('/js/utils/validation.js');await storage.set('current',validateDraft(fixture));},oldFixture);
    await page.reload();await ready();const state=await page.evaluate(async()=>(await import('/js/state.js')).ctx.state);
    assert.equal(state.route,'home');assert.equal(state.theme,'obsidian');assert.deepEqual(state.assets,oldFixture.assets);assert.deepEqual(state.exportHistory,oldFixture.exportHistory);assert.deepEqual(state.profile,oldFixture.profile);for(const key of ['awardDraft','experienceDraft','practiceDraft','achievementDraft','examDraft','bookDraft','versions','learning'])assert.deepEqual(state[key],oldFixture[key]);
  });
  await check('navigation, legacy pages and menu toggle remain usable',async()=>{
    await page.locator('.home-shortcuts [data-go3="profile"]').click();assert.equal(await page.evaluate(async()=>(await import('/js/state.js')).ctx.state.route),'profile');
    const toggle=page.locator('.menu-toggle');const expanded=await toggle.getAttribute('aria-expanded');await toggle.click();assert.notEqual(await toggle.getAttribute('aria-expanded'),expanded);await toggle.click();
    const routes=['profile','education','statement','academics','awards','experiences','practices','sort-awards','sort-experiences','sort-practices','learning','achievements','custom','dashboard','images','files','outputs','studio','archive','schools'];
    for(const route of routes){await go(route);assert.ok((await page.locator('#workspaceContent').textContent()).trim().length>10,route);}
  });
  await check('4.2 home and menu open the learning center with quiz and four classics',async()=>{
    await go('home');assert.match(await page.locator('.home-shortcuts [data-go3="explore"]').textContent(),/学习中心/);
    await page.locator('.home-shortcuts [data-go3="explore"]').click();assert.equal(await page.locator('.explore-center h1').textContent(),'学习中心');
    assert.equal(await page.locator('.explore-book').count(),4);assert.equal(await page.locator('.explore-quiz [data-go3="quiz"]').count(),1);
    await page.locator('.explore-quiz [data-go3="quiz"]').click();assert.equal(await page.locator('#quizSize').count(),1);await page.locator('#workspaceContent > [data-go3="explore"]').click();
    for(const id of ['lunyu','daodejing','zhuangzi']){await page.locator('[data-go3="classic:'+id+'"]').click();assert.match(await page.locator('.classic-empty').textContent(),/尚未收录/);await page.locator('.classic-reader > [data-go3="reading"]').click();}
    const state=await page.evaluate(()=>window.ResumeStudio.getState());assert.deepEqual(state.profile,oldFixture.profile);assert.deepEqual(state.assets,oldFixture.assets);
  });
  await check('Guanzi reader preserves 100 passages and source, filters chapters and downloads the exact Markdown',async()=>{
    await page.locator('[data-go3="classic:guanzi"]').click();assert.equal(await page.locator('.classic-passage').count(),100);assert.equal(await page.locator('#classicChapter option').count(),27);
    assert.match(await page.locator('#guanzi-030').textContent(),/必顺于礼义/);assert.match(await page.locator('#guanzi-061').textContent(),/政平则人安；士教和/);assert.match(await page.locator('#guanzi-100').textContent(),/轻重无数。物发而应之，闻声而乘之/);
    assert.match(await page.locator('.classic-afterword').textContent(),/能准确复述原文/);
    await page.locator('#classicSearch').fill('方圜');assert.equal(await page.locator('.classic-passage').count(),1);assert.equal(await page.locator('#guanzi-059').count(),1);
    await page.locator('#classicChapter').selectOption('一、牧民第一');assert.equal(await page.locator('.classic-passage').count(),0);assert.match(await page.locator('.classic-no-results').textContent(),/未找到/);
    await page.locator('#classicSearch').fill('');assert.equal(await page.locator('.classic-passage').count(),7);await page.locator('#classicChapter').selectOption('');assert.equal(await page.locator('.classic-passage').count(),100);
    await page.locator('.classic-source summary').click();assert.match(await page.locator('.classic-source').textContent(),/ISBN 9787101133325/);assert.match(await page.locator('.classic-source').textContent(),/校勘重点/);
    const sourceFile=await saveDownload(()=>page.locator('[data-classic-download]').click(),'guanzi-source.md');assert.equal(createHash('sha256').update(await readFile(sourceFile)).digest('hex'),'0822133bfe03e4b1d2dfd20c3b35139d47c6bbf01699eab18974d26fb600c8c5');
    await page.screenshot({path:path.join(output,'guanzi-reader-desktop.png'),fullPage:false});await page.locator('.classic-reader > [data-go3="reading"]').click();
  });
  await check('settings retains themes and Markdown template/import/export through existing controls',async()=>{
    await page.evaluate(()=>window.ResumeStudio.openSettings());
    assert.equal(await page.locator('.sidebar-tools button').count(),1);
    const template=await saveDownload(()=>page.locator('.settings-page [data-md-template31]').click(),'template.md');assert.match(await readFile(template,'utf8'),/基本信息/);
    await page.locator('.settings-page [data-md-import31]').click();await page.locator('#mdFile31').setInputFiles({name:'materials.md',mimeType:'text/markdown',buffer:Buffer.from('## 基本信息\n- 姓名：浏览器导入同学\n','utf8')});
    await page.locator('#confirmAccept').click();
    await page.waitForFunction(()=>window.ResumeStudio.getState().profile.name==='浏览器导入同学');await page.waitForFunction(async()=>!document.querySelector('#mdImport31[open]')&&!(await import('/js/state.js')).ctx.busy);
    await page.evaluate(()=>window.ResumeStudio.openSettings());
    const exported=await saveDownload(()=>page.locator('.settings-page [data-settings-md-export]').click(),'exported.md');assert.match(await readFile(exported,'utf8'),/浏览器导入同学/);
  });
  await check('countdown saved through UI and day-based quote functions',async()=>{
    await go('home');await page.locator('.home-countdown-editor summary').click();await page.locator('#homeCountdownForm input[name="name"]').fill('验收目标');await page.locator('#homeCountdownForm input[name="date"]').fill('2027-01-01');await page.locator('#homeCountdownForm button').click();
    await page.waitForFunction(()=>document.querySelector('.home-countdown h2')?.textContent==='验收目标');
    assert.deepEqual((await getRecords())['settings:countdown'],{name:'验收目标',date:'2027-01-01'});
    const result=await page.evaluate(async()=>{const h=await import('/js/modules/home.js');const r={quotes:[{text:'first'},{text:'second'},{text:'third'}]};const day=new Date(2026,9,13,1);return{a:h.homeQuoteForDate(r,day),b:h.homeQuoteForDate(r,new Date(2026,9,13,23)),next:h.homeQuoteForDate(r,new Date(2026,9,14,1)),today:h.homeCountdownDays(new Date(2027,0,1)),after:h.homeCountdownDays(new Date(2027,0,2))};});
    assert.deepEqual(result.a,result.b);assert.notDeepEqual(result.a,result.next);assert.equal(result.today,0);assert.equal(result.after,-1);
  });
  await check('home has no rail or version badges; daily text links to the exact Guanzi passage',async()=>{
    await go('home');assert.equal(await page.locator('#homeCardRail,.brand-version,.sidebar-version,.home-versions').count(),0);
    const daily=await page.evaluate(async()=>{const r=await import('/js/resources.js');const h=await import('/js/modules/home.js');return {count:r.getQuotesResource().quotes.length,quote:h.homeQuoteForDate(r.getQuotesResource())};});
    assert.equal(daily.count,100);assert.equal((await page.locator('.topbar-quote').textContent()).trim(),daily.quote.text);
    await page.locator('.topbar-quote').click();await page.waitForSelector('#'+daily.quote.passageId+'.quote-target');assert.equal(await page.locator('#'+daily.quote.passageId).count(),1);
  });
  await check('navigation and temporary UI write nothing; an edit followed immediately by navigation saves exactly once',async()=>{
    await page.evaluate(async()=>{await window.ResumeStudio.save();const {storage}=await import('/js/storage.js');window.__currentWrites=0;window.__originalSet=storage.set;storage.set=async function(key,value){if(key==='current')window.__currentWrites++;return window.__originalSet(key,value);};});
    for(const route of ['profile','home','explore','studio'])await go(route);
    await page.locator('.menu-toggle').click();await page.locator('[data-nav-group]').first().click();await page.locator('[data-nav-group]').first().click();await page.locator('.menu-toggle').click();
    for(const button of await page.locator('[data-studio-tab]').all())await button.click();
    await wait(700);assert.equal(await page.evaluate(()=>window.__currentWrites),0);
    await go('profile');await page.locator('[data-bind="profile.name"]').fill('立即切页仍保存');await go('explore');
    await page.waitForFunction(()=>window.__currentWrites===1);assert.equal((await getRecords()).current.profile.name,'立即切页仍保存');
    for(const route of ['home','profile','settings','quiz'])await go(route);await wait(650);assert.equal(await page.evaluate(()=>window.__currentWrites),1);
    await page.evaluate(async()=>{(await import('/js/storage.js')).storage.set=window.__originalSet;});
  });
  await check('settings repeatedly opens as a working page, scrolls normally and saves only changed theme/language',async()=>{
    for(const route of ['home','profile','explore','quiz','home']){await go(route);await page.evaluate(()=>window.ResumeStudio.openSettings());assert.equal(await page.locator('dialog#settingsDialog').count(),0);assert.equal(await page.locator('.settings-page').count(),1);assert.equal(await page.locator('.topbar-quote').count(),0);await page.locator('[data-setting-theme="blue"]').click();assert.equal(await page.locator('body').getAttribute('data-theme'),'blue');await page.locator('[data-setting-theme="obsidian"]').click();}
    await page.locator('#uiLanguage').selectOption('en');assert.equal(await page.locator('.settings-page h1').textContent(),'Settings');await page.locator('#uiLanguage').selectOption('zh');
    await page.locator('.settings-versions').scrollIntoViewIfNeeded();const before=await page.evaluate(()=>scrollY);await page.mouse.move(800,400);await page.mouse.wheel(0,-400);await wait(100);assert.ok(await page.evaluate(()=>scrollY)<before);assert.match(await page.locator('.settings-versions').textContent(),/5\.0\.0/);
  });
  await check('file upload, confirmed deletion and layout edits persist while subsequent navigation stays clean',async()=>{
    await go('files');await page.locator('[data-import3="center"]').setInputFiles({name:'save-check.txt',mimeType:'text/plain',buffer:Buffer.from('persist this file')});
    await page.waitForFunction(async()=>!(await import('/js/state.js')).ctx.uploadBusy && window.ResumeStudio.getState().assets.some(a=>a.name==='save-check.txt'));
    assert.ok((await getRecords()).current.assets.some(a=>a.name==='save-check.txt'));
    const asset=await page.evaluate(()=>window.ResumeStudio.getState().assets.find(a=>a.name==='save-check.txt'));
    await page.locator('[data-delete-asset3="'+asset.id+'"]').click();await page.locator('#confirmAccept').click();await page.waitForFunction(()=>!window.ResumeStudio.getState().assets.some(a=>a.name==='save-check.txt'));
    await go('studio');await page.locator('[data-studio-tab="style"]').click();await page.locator('[data-v-number="fontSize"]').fill('14');await go('settings');
    for(let attempt=0;attempt<60;attempt++){const current=(await getRecords()).current;if(current.versions.find(v=>v.id===current.activeVersion).fontSize===14)break;await wait(50);}
    const snapshot=(await getRecords()).current;assert.ok(!snapshot.assets.some(a=>a.name==='save-check.txt'));assert.equal(snapshot.versions.find(v=>v.id===snapshot.activeVersion).fontSize,14);
  });
  for(const [bank,size] of [['english-grammar',10],['english-vocabulary',20]])await check(bank+' '+size+' grouped questions with delayed grading',async()=>{await startGroup(bank,size);return completeGroup(bank,size,{wrongFirst:true,favoriteFirst:true});});
  await check('wrong-answer and favorite practice reuse recorded marks',async()=>{
    await startGroup('english-grammar',10,'wrong');await completeGroup('english-grammar',1);
    await startGroup('english-grammar',10,'favorites');await completeGroup('english-grammar',1);
  });
  // Review the deliberately wrong questions before later random groups may correctly answer them.
  for(const [bank,size] of [['english-grammar',20],['english-vocabulary',10]])await check(bank+' '+size+' alternate size works',async()=>{await startGroup(bank,size);return completeGroup(bank,size);});
  await check('Chinese starter banks empty and custom true-false JSON works',async()=>{
    await go('quiz');await backToBanks();await page.locator('[data-quiz-bank="chinese-ancient-culture"]').click();assert.equal(await page.locator('[data-quiz-start]').isDisabled(),true);
    const resource={schemaVersion:1,bank:{id:'browser-chinese-tf',name:'验收判断题',subject:'chinese',section:'ancient-culture',version:'1.0.0'},questions:[{id:'browser-tf-1',type:'true-false',question:'验收用判断题：请选择正确。',answer:true,explanation:'用于交互验证的合成题。'},{id:'browser-tf-2',type:'true-false',question:'验收用判断题：请选择错误。',answer:false,explanation:'用于交互验证的合成题。'}]};
    await page.evaluate(()=>window.ResumeStudio.openSettings(false,true));await page.locator('#resourceJSONInput').setInputFiles({name:'custom.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(resource))});await page.waitForFunction(()=>document.querySelector('#resourceResult')?.textContent.includes('已导入并保存'));await go('home');
    await startGroup('browser-chinese-tf',10);await completeGroup('browser-chinese-tf',2);
  });
  await check('invalid resource JSON is rejected without changing IDB',async()=>{
    const before=await getRecords();const message=await page.evaluate(async()=>{try{await(await import('/js/resources.js')).importResourceJSON('{broken');return '';}catch(error){return error.message;}});assert.match(message,/JSON/);assert.deepEqual(await getRecords(),before);
  });
  await check('online update button downloads verified bank and daily quotes; failure keeps every old resource',async()=>{
    const bank=await page.evaluate(async()=>(await import('/js/resources.js')).listQuizBanks().find(item=>item.bank.id==='english-grammar'));
    delete bank.origin;bank.bank.version='1.0.1';
    const quotes={schemaVersion:1,version:'2.0.0',quotes:[{id:'QA-Q1',text:'浏览器验收用每日一句甲',source:'合成测试资源'},{id:'QA-Q2',text:'浏览器验收用每日一句乙',source:'合成测试资源'},{id:'QA-Q3',text:'浏览器验收用每日一句丙',source:'合成测试资源'}]};
    const payloads={'english-grammar':JSON.stringify(bank),'daily-quotes':JSON.stringify(quotes)};
    let corrupt=false;
    await context.route('**/data/resources/manifest.json',async route=>{
      const resources=Object.entries(payloads).map(([id,bytes])=>({id,type:id==='daily-quotes'?'quotes':'quiz-bank',version:id==='daily-quotes'?(corrupt?'2.0.1':'2.0.0'):(corrupt?'1.0.2':'1.0.1'),url:'https://qicheng-test.invalid/'+id+'.json',sha256:corrupt&&id==='daily-quotes'?'0'.repeat(64):createHash('sha256').update(bytes).digest('hex')}));
      await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({schemaVersion:1,resources})});
    });
    await context.route('https://qicheng-test.invalid/**',async route=>route.fulfill({status:200,contentType:'application/json',body:payloads[new URL(route.request().url()).pathname.slice(1,-5)]}));
    await go('home');await page.evaluate(()=>window.ResumeStudio.save());await page.evaluate(()=>window.ResumeStudio.openSettings(false,true));
    await page.locator('[data-resource-update]').click();await page.waitForFunction(()=>document.querySelector('#resourceResult')?.textContent.includes('已更新并保存'));
    assert.equal((await getRecords())['resource:official:english-grammar'].bank.version,'1.0.1');
    assert.equal((await getRecords())['resource:official:daily-quotes'].quotes.length,3);
    const before=await getRecords();corrupt=true;
    // Make the bank valid at the newer version so the later quote checksum fails atomically.
    bank.bank.version='1.0.2';payloads['english-grammar']=JSON.stringify(bank);
    await page.locator('[data-resource-update]').click();await page.waitForFunction(()=>document.querySelector('#resourceResult')?.textContent.includes('更新失败'));
    assert.match(await page.locator('#resourceResult').textContent(),/SHA-256/);assert.deepEqual(await getRecords(),before);
    await go('home');await go('home');assert.match(await page.locator('.home-quote').textContent(),/浏览器验收用每日一句/);
  });
  await check('backup download contains all user records and excludes official resources',async()=>{
    await go('backup');backupFile=await saveDownload(()=>page.locator('#workspaceContent [data-action="backup"]').click(),'backup.json');
    const data=JSON.parse(await readFile(backupFile,'utf8')).data;assert.ok(data.current);assert.ok(data['settings:countdown']);assert.ok(data['resource:custom:browser-chinese-tf']);assert.ok(Object.keys(data).some(key=>key.startsWith('quiz:record:')));assert.ok(Object.keys(data).some(key=>key.startsWith('quiz:mark:')));assert.equal(Object.keys(data).some(key=>key.startsWith('resource:official:')),false);assert.deepEqual(data.current.assets.filter(asset=>['browser-file','browser-export'].includes(asset.id)),oldFixture.assets);for(const key of ['route','section','step','menuOpen','sidebarHidden'])assert.equal(Object.hasOwn(data.current,key),false);
  });
  await check('backup restore through file input preserves official installed bank',async()=>{
    await page.locator('#backupInput').setInputFiles(backupFile);await page.waitForSelector('#confirmDialog[open]');await page.locator('#confirmAccept').click();await page.waitForFunction(async()=>!(await import('/js/state.js')).ctx.busy);assert.equal((await getRecords())['resource:official:english-grammar'].bank.version,'1.0.1');
    const prior=await getRecords();await page.locator('#backupInput').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{broken')});await wait(200);assert.deepEqual(await getRecords(),prior);
  });
  await check('portable file download bundles user and installed resource records',async()=>{
    await go('backup');portableFile=await saveDownload(()=>page.locator('#workspaceContent [data-action="offlineCopy"]').click(),'portable.html');assert.ok((await readFile(portableFile)).length>100000);
  });
  await check('service worker, install manifest, offline fresh page and downloaded IDB reuse',async()=>{
    const cdp=await context.newCDPSession(page);const installability=await cdp.send('Page.getInstallabilityErrors');assert.ok(installability.installabilityErrors.every(error=>error.errorId==='in-incognito'));report.incognitoInstallability=installability.installabilityErrors;await cdp.detach();await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.reload();await ready();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const manifest=await page.evaluate(async()=>{const url=document.querySelector('link[rel="manifest"]').href;return(await fetch(url)).json();});assert.ok(manifest.name);assert.ok(manifest.icons.some(icon=>icon.sizes==='192x192'));assert.ok(manifest.icons.some(icon=>icon.sizes==='512x512'));assert.ok(['standalone','minimal-ui'].includes(manifest.display));
    await context.setOffline(true);const fresh=await context.newPage();await fresh.goto(base);await fresh.waitForSelector('.home-dashboard');assert.equal(await fresh.evaluate(async()=>(await import('/js/resources.js')).listQuizBanks().find(item=>item.bank.id==='english-grammar').bank.version),'1.0.1');assert.equal(await fresh.evaluate(async()=>(await import('/js/modules/quiz.js')).getRecentQuiz().total),2);assert.match(await fresh.locator('.home-quote').textContent(),/浏览器验收用每日一句/);await openQuizFromHome(fresh);assert.equal(await fresh.locator('[data-quiz-bank="english-grammar"] span').textContent(),'118 题');await fresh.locator('[data-quiz-bank="english-vocabulary"]').click();await fresh.locator('#quizMode').selectOption('random');await fresh.locator('[data-quiz-start]').click();assert.equal(await fresh.locator('[data-quiz-jump]').count(),10);assert.equal(await fresh.locator('.quiz-explanation').count(),0);await fresh.evaluate(async()=>(await import('/js/app.js')).go3('classic:guanzi'));assert.equal(await fresh.locator('.classic-passage').count(),100);await fresh.locator('#classicSearch').fill('方圜');assert.equal(await fresh.locator('#guanzi-059').count(),1);await fresh.close();await context.setOffline(false);
  });
  await check('Windows Edge installability has no errors in an isolated normal profile',async()=>{
    const profile=await mkdtemp(path.join(output,'installability-profile-'));
    let persistent;
    try {
      persistent=await chromium.launchPersistentContext(profile,{executablePath:executable,headless:true,viewport:{width:1280,height:900},reducedMotion:'reduce'});
      const installedPage=await persistent.newPage();await installedPage.goto(base);await installedPage.waitForSelector('.home-dashboard');
      if(await installedPage.locator('#finishSettings').isVisible())await installedPage.locator('#finishSettings').click();
      await installedPage.evaluate(async()=>await navigator.serviceWorker.ready);await installedPage.reload();await installedPage.waitForSelector('.home-dashboard');
      const cdp=await persistent.newCDPSession(installedPage);const result=await cdp.send('Page.getInstallabilityErrors');assert.deepEqual(result.installabilityErrors,[]);report.normalProfileInstallability=result;await cdp.detach();
    } finally {
      await persistent?.close();
      if(!path.resolve(profile).startsWith(path.resolve(output)+path.sep))throw new Error('Temporary profile cleanup escaped test directory.');
      await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:200});
    }
  });
  await check('portable file works under file URL offline with all learning state',async()=>{
    const offline=await browser.newContext({offline:true,viewport:{width:1280,height:900}});const portable=await offline.newPage();const portableErrors=[];portable.on('pageerror',error=>portableErrors.push(error.message));
    try{await portable.goto(pathToFileURL(portableFile).href);await portable.waitForSelector('.home-dashboard');assert.match(await portable.locator('.home-countdown').textContent(),/验收目标/);assert.equal(await portable.evaluate(()=>window.ResumeStudio.listQuizBanks()[0].bank.version),'1.0.1');await openQuizFromHome(portable);assert.ok(await portable.locator('[data-quiz-bank="browser-chinese-tf"]').count());assert.ok(await portable.locator('[data-quiz-review]').count());await portable.evaluate(()=>window.ResumeStudio.go3('classic:guanzi'));assert.equal(await portable.locator('.classic-passage').count(),100);assert.match(await portable.locator('#guanzi-061').textContent(),/政平则人安；士教和/);assert.deepEqual(portableErrors,[]);await portable.screenshot({path:path.join(output,'portable-offline.png'),fullPage:true});}finally{await offline.close();}
  });
  await check('three themes at desktop tablet and mobile widths include center and classics without overflow',async()=>{
    for(const [device,width,height] of [['desktop',1280,900],['tablet',820,1180],['mobile',390,844]]){
      await page.setViewportSize({width,height});
      for(const theme of ['pudding','obsidian','blue']){
        await page.evaluate(async theme=>{const {ctx}=await import('/js/state.js');ctx.state.theme=theme;(await import('/js/app.js')).render();},theme);
        for(const route of ['home','profile','quiz','explore','classic:guanzi','settings']){
          await go(route);if(route==='quiz')await backToBanks();const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));assert.ok(dimensions.scroll<=dimensions.client+1,device+' '+theme+' '+route+' '+JSON.stringify(dimensions));
          const name=device+'-'+theme+'-'+route.replace(':','-')+'.png';await page.screenshot({path:path.join(output,name),fullPage:!route.startsWith('classic:')});report.screenshots.push(name);
        }
      }
    }
  });
  await check('touch device opens the left menu and regular settings without an overlay',async()=>{
    const touch=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const mobile=await touch.newPage();
    try{await mobile.goto(base);await mobile.waitForSelector('.home-dashboard');await mobile.locator('.menu-toggle').tap();assert.equal(await mobile.locator('.menu-toggle').getAttribute('aria-expanded'),'true');await mobile.locator('.sidebar-tools [data-go3="settings"]').tap();await mobile.waitForSelector('.settings-page');assert.equal(await mobile.locator('.menu-toggle').getAttribute('aria-expanded'),'false');await mobile.locator('[data-setting-theme="blue"]').tap();assert.equal(await mobile.locator('body').getAttribute('data-theme'),'blue');await mobile.locator('.settings-versions').scrollIntoViewIfNeeded();await mobile.screenshot({path:path.join(output,'mobile-touch.png'),fullPage:true});}finally{await touch.close();}
  });
  await check('downloaded samples import offline into quiz, classics and daily quotes, then survive full backup restore',async()=>{
    await page.setViewportSize({width:1280,height:900});await go('settings');await page.locator('.resource-guide summary').click();
    const samples={};for(const kind of ['quiz','classic','quotes']){const file=await saveDownload(()=>page.locator('[data-resource-sample="'+kind+'"]').click(),kind+'-sample.json');samples[kind]=JSON.parse(await readFile(file,'utf8'));}
    const guide=await saveDownload(()=>page.locator('[data-resource-sample="ai"]').click(),'AI-guide.md');const guideText=await readFile(guide,'utf8');assert.match(guideText,/DeepSeek/);assert.match(guideText,/GLM/);assert.match(guideText,/千问/);
    await context.setOffline(true);
    for(const kind of ['quiz','classic','quotes']){await go('settings');await page.locator('#resourceJSONInput').setInputFiles({name:kind+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(samples[kind]))});await page.waitForFunction(()=>document.querySelector('#resourceResult')?.textContent.includes('已导入并保存'));}
    await go('explore');await page.locator('[data-go3="classic:my-classic"]').click();assert.match(await page.locator('.classic-passage').textContent(),/请在此填写经核对的原文/);
    await startGroup('my-english-grammar',10);await completeGroup('my-english-grammar',2);
    await go('home');assert.ok(await page.locator('.topbar-quote').textContent());
    const file=await page.evaluate(async()=>JSON.stringify(await(await import('/js/backup.js')).getCurrentBackup()));const content=JSON.parse(file);assert.ok(content.data['resource:custom:classic:my-classic']);assert.ok(content.data['resource:custom:daily-quotes']);
    await page.evaluate(async file=>(await import('/js/backup.js')).commitBackup(file),file);await go('classic:my-classic');assert.equal(await page.locator('.classic-passage').count(),1);
    await go('settings');const before=await getRecords();await page.locator('#resourceJSONInput').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{broken')});await page.waitForFunction(()=>document.querySelector('#resourceResult')?.textContent.includes('导入失败'));assert.deepEqual(await getRecords(),before);
    await context.setOffline(false);
  });
  await check('beta encouragement and featured university persist independently and survive navigation',async()=>{
    await context.setOffline(false);await page.setViewportSize({width:1280,height:900});await go('home');await page.locator('.home-motto-editor summary').click();await page.locator('#homeMottoForm [name="motto"]').fill('把今天走好，让明天更近。');await page.locator('#homeMottoForm [type="submit"]').click();await page.waitForFunction(()=>document.querySelector('.home-intro h1')?.textContent==='把今天走好，让明天更近。');
    await go('schools');await page.locator('#homeSchoolChoice').selectOption('浙江大学');await page.waitForFunction(()=>document.querySelector('#homeSchoolChoice')?.value==='浙江大学');await page.evaluate(async()=>await(await import('/js/modules/home.js')).waitForHomeWrites());await go('home');
    assert.match(await page.locator('.home-university h2').textContent(),/浙江大学/);assert.match(await page.locator('.home-school-short').textContent(),/ZJU/);await page.locator('.home-university-seal img').waitFor();assert.ok(await page.locator('.home-university-seal img').evaluate(i=>i.complete&&i.naturalWidth>0));
    assert.equal(await page.locator('.home-shortcuts').evaluate(e=>e.getBoundingClientRect().top>document.querySelector('.home-goals').getBoundingClientRect().bottom),true);
    const prefs=(await getRecords())['settings:home'];assert.equal(prefs.motto,'把今天走好，让明天更近。');assert.equal(prefs.featuredSchool,'浙江大学');
    for(const route of ['home','profile','settings','home'])await go(route);assert.deepEqual((await getRecords())['settings:home'],prefs);await page.reload();await ready();assert.equal(await page.locator('.home-intro h1').textContent(),'把今天走好，让明天更近。');assert.match(await page.locator('.home-university h2').textContent(),/浙江大学/);
  });
  await check('beta classic JSON supplies daily reading and updated passages stay linked in both views',async()=>{
    await go('settings');await page.locator('#homeQuoteSource').selectOption('classic:my-classic');await page.evaluate(async()=>await(await import('/js/modules/home.js')).waitForHomeWrites());await go('home');assert.match(await page.locator('.home-quote blockquote').textContent(),/请在此填写经核对的原文/);await page.locator('.topbar-quote').click();await page.waitForSelector('#P0001.quote-target');
    await go('settings');await page.locator('#homeQuoteSource').selectOption('classic:guanzi');await page.evaluate(async()=>await(await import('/js/modules/home.js')).waitForHomeWrites());await go('home');const quote=await page.evaluate(async()=>{const h=await import('/js/modules/home.js');return h.homeQuoteForDate(h.getDailyQuoteResource());});assert.equal((await page.locator('.topbar-quote').textContent()).trim(),quote.text);await page.locator('.topbar-quote').click();await page.waitForSelector('#'+quote.passageId+'.quote-target');
  });
  await check('beta manually entered seven-question countdown expires without revealing or saving answers',async()=>{
    await page.clock.install();await go('quiz');await backToBanks();await page.locator('[data-quiz-bank="english-grammar"]').click();await page.locator('#quizSize').fill('7');await page.locator('#quizCountdown').check();await page.locator('#quizMinutes').fill('1');
    await page.evaluate(async()=>{const {storage}=await import('/js/storage.js');window.__betaSet=storage.set;window.__betaMany=storage.setMany;window.__betaWrites=0;window.__betaCurrent=0;storage.set=async(k,v)=>{window.__betaWrites++;if(k==='current')window.__betaCurrent++;return window.__betaSet(k,v);};storage.setMany=async v=>{window.__betaWrites++;return window.__betaMany(v);};});
    await page.locator('[data-quiz-start]').click();assert.equal(await page.locator('[data-quiz-jump]').count(),7);assert.equal(await page.locator('#quizClock').textContent(),'01:00');await page.clock.fastForward(61000);await page.waitForSelector('#quizTimeNotice:not([hidden])');assert.equal(await page.locator('#quizClock').textContent(),'00:00');assert.equal(await page.locator('.quiz-result,.quiz-explanation,.quiz-option.correct').count(),0);assert.equal(await page.evaluate(()=>window.__betaWrites),0);
    const record=await completeGroup('english-grammar',7);assert.ok(record.timing.elapsedSeconds>=61);assert.equal(record.timing.limitSeconds,60);assert.equal(await page.evaluate(()=>window.__betaCurrent),0);const frozen=await page.locator('.quiz-time-summary').textContent();await page.clock.fastForward(5000);assert.equal(await page.locator('.quiz-time-summary').textContent(),frozen);
    await page.evaluate(async()=>{const {storage}=await import('/js/storage.js');storage.set=window.__betaSet;storage.setMany=window.__betaMany;});await page.clock.resume();
  });
  await check('beta untimed clock continues across page changes and invalid manual sizes cannot start',async()=>{
    await go('quiz');await backToBanks();await page.locator('#quizCountdown').uncheck();await page.locator('#quizSize').fill('5');await page.locator('[data-quiz-start]').click();await page.clock.fastForward(2500);assert.ok(await page.evaluate(async()=>(await import('/js/modules/quiz.js')).quizTimeState().elapsedSeconds>=2));await go('home');await page.clock.fastForward(8000);await go('quiz');assert.ok(await page.evaluate(async()=>(await import('/js/modules/quiz.js')).quizTimeState().elapsedSeconds>=10));assert.equal(await page.locator('.quiz-explanation').count(),0);await backToBanks();
    for(const value of ['0','201','1.5']){await page.locator('#quizSize').fill(value);await page.locator('[data-quiz-start]').click();assert.equal(await page.locator('#quizSize').evaluate(e=>e.validity.valid),false);assert.equal(await page.locator('#quizQuestion').count(),0);}await page.clock.resume();
  });
  await check('beta app update control is always visible and checking never saves content',async()=>{
    await go('settings');await page.locator('[data-pwa-check]').scrollIntoViewIfNeeded();assert.equal(await page.locator('[data-pwa-check]').isVisible(),true);await page.evaluate(()=>window.ResumeStudio.save());const before=await getRecords();await page.locator('[data-pwa-check]').click();await page.waitForFunction(()=>!document.querySelector('[data-pwa-check]').disabled);assert.match(await page.locator('[data-pwa-update-status]').textContent(),/最新版本|新版已下载/);assert.deepEqual(await getRecords(),before);
    await context.setOffline(true);await page.locator('[data-pwa-check]').click();assert.match(await page.locator('[data-pwa-update-status]').textContent(),/当前离线/);assert.deepEqual(await getRecords(),before);await context.setOffline(false);
  });
  await check('beta home preferences and classic bindings survive complete backup and offline portable HTML',async()=>{
    const file=await page.evaluate(async()=>JSON.stringify(await(await import('/js/backup.js')).getCurrentBackup()));const parsed=JSON.parse(file);assert.equal(parsed.data['settings:home'].quoteBookId,'guanzi');assert.equal(parsed.data['settings:home'].featuredSchool,'浙江大学');await page.evaluate(async()=>await(await import('/js/modules/home.js')).saveHomePreferences({motto:'temporary'}));await page.evaluate(async file=>await(await import('/js/backup.js')).commitBackup(file),file);await go('home');assert.equal(await page.locator('.home-intro h1').textContent(),'把今天走好，让明天更近。');
    await go('settings');const copy=await saveDownload(()=>page.locator('[data-action="offlineCopy"]').click(),'beta-portable.html');const offline=await browser.newContext({offline:true,viewport:{width:1280,height:900}});const copyPage=await offline.newPage();try{await copyPage.goto(pathToFileURL(copy).href);await copyPage.waitForSelector('.home-dashboard');assert.equal(await copyPage.locator('.home-intro h1').textContent(),'把今天走好，让明天更近。');assert.match(await copyPage.locator('.home-university h2').textContent(),/浙江大学/);assert.ok(await copyPage.locator('.home-university-seal img').evaluate(i=>i.complete&&i.naturalWidth>0));await copyPage.locator('.topbar-quote').click();await copyPage.waitForSelector('.quote-target');}finally{await offline.close();}
  });
  await check('beta dashboard screenshots show clear sections and readable secondary text in three themes',async()=>{
    for(const [device,width,height] of [['desktop',1440,1000],['tablet',820,1180],['mobile',390,844]]){await page.setViewportSize({width,height});for(const theme of ['pudding','obsidian','blue']){await page.evaluate(theme=>{window.ResumeStudio.getState();document.body.dataset.theme=theme;},theme);await page.evaluate(async theme=>{(await import('/js/state.js')).ctx.state.theme=theme;window.ResumeStudio.render();},theme);await go('home');const dims=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));assert.ok(dims.scroll<=dims.client+1);for(const selector of ['.home-date','.home-subtitle','.home-progress-label','.home-quote-source'])assert.ok(await page.locator(selector).first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=14));const name='beta-'+device+'-'+theme+'.png';await page.screenshot({path:path.join(output,name),fullPage:true});report.screenshots.push(name);}}
  });
  await check('no unexpected browser console or uncaught errors',async()=>{assert.deepEqual(errors,[]);});
}finally{
  await context.setOffline(false).catch(()=>{});await context.close();await browser.close();report.finishedAt=new Date().toISOString();report.passed=checks.filter(item=>item.status==='PASS').length;report.failed=checks.filter(item=>item.status==='FAIL').length;report.result=report.failed?'FAIL':'PASS';await writeFile(path.join(output,'summary.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({result:report.result,passed:report.passed,failed:report.failed,output}));if(report.failed)process.exitCode=1;
}
