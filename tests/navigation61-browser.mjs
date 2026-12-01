import {initializedBrowserState61} from './initialized-browser61.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium531 as chromium} from './browser531-support.mjs';

const out='tests/generated/phase2-navigation';
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'0'},stdio:'pipe',windowsHide:true});
const base=await new Promise((resolve,reject)=>{
  server.stdout.once('data',data=>resolve(String(data).match(/http:\/\/127\.0\.0\.1:\d+/)[0]));
  server.once('error',reject);
  server.once('exit',code=>reject(Error('Local server exited: '+code)));
});
const result={checks:[],errors:[]};
let browser;
let page;
let context;
const go=route=>page.evaluate(target=>ResumeStudio.go3(target),route);
const current=()=>page.evaluate(()=>ResumeStudio.getState().route);
const path=()=>page.locator('.app-breadcrumb61:visible [aria-current=page]').innerText();
const ready=async()=>{
  await page.waitForFunction(()=>window.ResumeStudio);
  if(await page.locator('#startupChoice52[open]').count()) await page.locator('#startupContinue52').click();
};
async function check(label,fn){
  await fn();
  result.checks.push(label);
  console.log('PASS '+label);
}
try{
  browser=await chromium.launch({channel:'msedge',headless:true});
  context=await browser.newContext({storageState:initializedBrowserState61(base),locale:'zh-CN',viewport:{width:1440,height:950},reducedMotion:'reduce',serviceWorkers:'block'});
  page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>result.errors.push(error.message));
  await page.goto(base);
  await ready();
  await check('Primary sidebar, legacy routes, and a single practice section navigation',async()=>{
    assert.equal(await page.locator('.sidebar3 .nav-sub').count(),0);
    await go('learning-stats');
    assert.equal(await current(),'practice-dashboard');
    assert.equal(await path(),'练习统计');
    assert.equal(await page.getByRole('navigation',{name:'练习中心栏目'}).getByRole('link').count(),6);
    await go('backup');
    assert.equal(await current(),'settings:importexport');
    await page.locator('#modularBackup54').waitFor();
    assert.equal(await page.locator('[data-bank-create]').count(),0);
    await go('calendar');
    assert.equal(await page.getByRole('navigation',{name:'学习规划栏目'}).getByRole('link').count(),4);
    assert.equal(await path(),'学习日历');
  });
  await check('Startup JSON and pasted legacy JSON both enter comparison before any write',async()=>{
    const legacy=await page.evaluate(async()=>{
      const {getCurrentBackup}=await import('/js/backup.js');
      return getCurrentBackup();
    });
    const bytes=Buffer.from(JSON.stringify(legacy));
    await go('settings:storage');
    await page.getByText('高级工具',{exact:true}).click();
    await page.locator('#settingsBackupText').click();
    await page.locator('#backupTextValue').fill(bytes.toString());
    await page.locator('#restoreBackupText').click();
    await page.locator('[data-diff60] h2').waitFor();
    assert.equal(await current(),'safety60');
    const other=await browser.newContext({storageState:initializedBrowserState61(base),viewport:{width:1440,height:950},serviceWorkers:'block'});
    try{
      const startup=await other.newPage();
      await startup.goto(base);
      await startup.locator('#startupChoice52[open]').waitFor();
      await startup.locator('#startupFile52').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:bytes});
      await startup.locator('[data-diff60] h2').waitFor();
      assert.equal(await startup.locator('#startupChoice52[open]').count(),0);
      assert.equal(await startup.evaluate(async()=>await (await import('/js/storage.js')).storage.getCurrent()),undefined);
    }finally{await other.close();}
  });
  await check('Direct entry works and separates the actual previous page from its parent',async()=>{
    await go('dashboard');
    await go('calendar');
    await page.evaluate(()=>history.back());
    await page.waitForFunction(()=>ResumeStudio.getState().route==='dashboard');
    await go('calendar');
    await page.getByRole('button',{name:'上一级',exact:true}).click();
    await page.waitForFunction(()=>ResumeStudio.getState().route==='planning60');
    await page.goto(base+'/#route='+encodeURIComponent('settings:learning'));
    await page.getByRole('link',{name:'学习与资源',exact:true}).waitFor();
    assert.equal(await path(),'学习与资源');
  });
  await check('Only section subpages expose an Up button, including on tablet',async()=>{
    const controls=page.locator('[data-app-path61] .app-path-actions61');
    const back=controls.getByRole('button',{name:'返回',exact:true});
    const up=controls.getByRole('button',{name:'上一级',exact:true});
    await go('dashboard');
    await go('profile');
    await page.reload();
    await ready();
    assert.equal(await back.count(),0);
    await page.evaluate(()=>history.back());
    await page.waitForFunction(()=>ResumeStudio.getState().route==='dashboard');
    for(const route of ['home','explore','settings','settings:learning']){
      await go(route);
      assert.equal(await controls.count(),0);
    }
    await go('quiz');
    await up.click();
    await page.waitForFunction(()=>ResumeStudio.getState().route==='explore');
    await go('profile');
    await page.setViewportSize({width:820,height:1180});
    try{
      assert.equal(await controls.getByRole('button').count(),1);
      await up.click();
      await page.waitForFunction(()=>ResumeStudio.getState().route==='information');
      for(const [route,icon] of [['explore','learning'],['resumes','content']]){
        const glyph=await page.locator('.sidebar3 [data-go3="'+route+'"] path').getAttribute('d');
        assert.equal(glyph,await page.evaluate(async name=>(await import('/js/ui-icons.js')).qcIconPaths[name],icon));
      }
      await page.getByRole('link',{name:'个人基本信息',exact:true}).click();
      await page.screenshot({path:out+'/profile-path-tablet.png'});
    }finally{await page.setViewportSize({width:1440,height:950});}
    const direct=await context.newPage();
    try{
      await direct.goto(base+'/#route=education');
      await direct.waitForFunction(()=>window.ResumeStudio?.getState().route==='education');
      assert.equal(await direct.getByRole('button',{name:'返回',exact:true}).count(),0);
      await direct.getByRole('button',{name:'上一级',exact:true}).click();
      await direct.waitForFunction(()=>ResumeStudio.getState().route==='information');
    }finally{await direct.close();}
  });
  await check('The update prompt can be clicked above the standard and resume toolbars',async()=>{
    const prompt=page.locator('[data-pwa-offer]');
    for(const route of ['profile','resume-review:'+await page.evaluate(()=>ResumeStudio.getState().versions[0].id)]){
      await go(route);
      await prompt.evaluate(element=>{element.hidden=false;element.querySelector('[data-pwa-offer-title]').textContent='测试更新';});
      assert.ok(await prompt.evaluate(element=>{
        const bounds=element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(bounds.left+15,bounds.top+15));
      }));
    }
    await prompt.evaluate(element=>{element.hidden=true;});
  });
  await check('Navigation retains pending profile input and active quiz answer drafts',async()=>{
    await go('profile');
    await page.locator('[data-bind="profile.name"]').fill('Phase II 合成同学');
    await go('quiz');
    await page.evaluate(async()=>{
      const quiz=await import('/js/modules/quiz.js');
      const {loadPracticeSample}=await import('/js/resources.js');
      const sampleResource521=await loadPracticeSample('english-grammar',{size:2});
      const session=quiz.quizStart('english-grammar','random',2,Math.random,{sampleResource521});
      quiz.quizAnswer(0,session.questions[0].answer);
      await quiz.flushQuizDraft();
    });
    await go('question-bank');
    await go('quiz-history');
    await go('quiz');
    assert.equal(await page.evaluate(async()=> (await import('/js/modules/quiz.js')).getUnfinishedQuiz()?.answered),1);
    await go('profile');
    assert.equal(await page.locator('[data-bind="profile.name"]').inputValue(),'Phase II 合成同学');
    assert.notEqual(await page.evaluate(async()=> (await (await import('/js/storage.js')).storage.getCurrent())?.profile.name),'Phase II 合成同学');
  });
  const original=Buffer.from('Phase II local fixture bytes');
  let fileId;
  let folderId;
  await check('Folder upload, dynamic detail, rename, and linked source bytes',async()=>{
    await go('files');
    await page.getByRole('button',{name:'新建文件夹',exact:true}).click();
    await page.locator('#materialName54').fill('面试准备');
    await page.locator('#materialDialog54 button[type=submit]').click();
    await page.waitForFunction(()=>ResumeStudio.getState().route.startsWith('files:folder/'));
    folderId=await page.evaluate(()=>ResumeStudio.getState().assetFolders.find(folder=>folder.name==='面试准备').id);
    await page.locator('[data-import3="center"]').setInputFiles({name:'英文自我介绍.pdf',mimeType:'application/pdf',buffer:original});
    const item=page.getByRole('link',{name:/英文自我介绍\.pdf/});
    await item.waitFor();
    fileId=await item.getAttribute('data-material-asset61');
    await item.click();
    await page.waitForFunction(()=>ResumeStudio.getState().route.startsWith('files:item/'));
    assert.equal(await path(),'英文自我介绍.pdf');
    assert.equal(await page.getByRole('link',{name:'面试准备',exact:true}).count(),1);
    await page.getByRole('button',{name:'更多操作'}).click();
    await page.getByRole('menuitem',{name:'重命名',exact:true}).click();
    await page.locator('#materialName54').fill('面试英文版');
    await page.locator('#materialDialog54 button[type=submit]').click();
    assert.equal(await path(),'面试英文版.pdf');
    await page.getByRole('button',{name:'打开原件'}).click();
    await page.locator('#assetViewer521 a').waitFor();
    await page.locator('#assetViewer521 button').click();
    const bytes=await page.evaluate(async id=>{
      const {ctx}=await import('/js/state.js');
      const {storage}=await import('/js/storage.js');
      const file=ctx.state.assets.find(asset=>asset.id===id);
      return {folder:file.folderId,bytes:[...new Uint8Array(await(await storage.assetBlob(file)).arrayBuffer())]};
    },fileId);
    assert.equal(bytes.folder,folderId);
    assert.deepEqual(Buffer.from(bytes.bytes),original);
    assert.equal(await page.evaluate(()=>ResumeStudio.save()),true);
    await page.reload();
    await ready();
    await page.waitForFunction(id=>ResumeStudio.getState().route==='files:item/'+id,fileId);
    assert.equal(await path(),'面试英文版.pdf');
  });
  await check('Search opens file detail and history restores the search query',async()=>{
    await go('home');
    await page.locator('[data-open-search53]').first().click();
    await page.locator('#globalSearchInput53').fill('面试英文版');
    await page.locator('#globalSearchForm53').evaluate(form=>form.requestSubmit());
    await page.locator('[data-search-result53]').filter({hasText:'面试英文版'}).first().click();
    await page.waitForFunction(id=>ResumeStudio.getState().route==='files:item/'+id,fileId);
    await page.evaluate(()=>history.back());
    await page.locator('#globalSearchInput53').waitFor();
    assert.equal(await page.locator('#globalSearchInput53').inputValue(),'面试英文版');
    await page.keyboard.press('Escape');
  });
  await check('Record management, resume routing and English path labels share stable data',async()=>{
    await go('information');
    await page.getByRole('link',{name:'个人荣誉',exact:true}).click();
    await page.getByRole('link',{name:'录入与编辑',exact:true}).click();
    await page.locator('[data-record3="awardDraft"][data-key="title"]').fill('综合荣誉合成样本');
    await page.locator('[data-record-form3="awards"] button[type="submit"]').click();
    await page.getByRole('link',{name:'浏览与排序',exact:true}).click();
    await page.getByText('综合荣誉合成样本',{exact:true}).waitFor();
    await page.getByRole('button',{name:'编辑',exact:true}).click();
    await page.locator('.app-breadcrumb61:visible [aria-current=page]').filter({hasText:'综合荣誉合成样本'}).waitFor();
    assert.equal(await path(),'综合荣誉合成样本');
    await go('resumes');
    const resume=page.locator('[data-resume-open53]').first();
    const resumeId=await resume.getAttribute('data-resume-open53');
    await resume.click();
    await page.waitForFunction(id=>ResumeStudio.getState().route.endsWith(id),resumeId);
    assert.equal(await page.getByRole('link',{name:'简历管理',exact:true}).count(),1);
    await go('settings');
    await page.locator('[data-setting-language=en]').click();
    await go('files:item/'+fileId);
    assert.equal(await page.getByRole('navigation',{name:'Page path'}).getByRole('link',{name:'Materials',exact:true}).count(),1);
    assert.equal(await path(),'面试英文版.pdf');
  });
  await check('Desktop and ordinary tablet layouts in both themes',async()=>{
    for(const [size,width,height] of [['desktop',1440,950],['tablet-landscape',1024,768],['tablet-portrait',820,1180]]){
      await page.setViewportSize({width,height});
      for(const [theme,label] of [['pudding','light'],['obsidian','dark']]){
        await go('settings');
        await page.locator('[data-theme-choice="'+theme+'"],[data-setting-theme="'+theme+'"]').first().click();
        for(const [route,name] of [['explore','learning'],['question-bank','banks'],['files:folder/'+folderId,'files'],['safety60','backup']]){
          await go(route);
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,size+' '+label+' '+route);
          await page.screenshot({path:out+'/'+size+'-'+label+'-'+name+'.png',animations:'disabled'});
        }
      }
    }
  });
  assert.deepEqual(result.errors,[]);
}catch(error){
  result.failure=error.message;
  await page?.screenshot({path:out+'/failure.png',animations:'disabled'}).catch(()=>{});
  throw error;
}finally{
  await writeFile(out+'/result.json',JSON.stringify(result,null,2));
  await context?.close();
  await browser?.close();
  server.kill();
}
