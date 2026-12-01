import {initializedBrowserState61} from './initialized-browser61.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium531} from './browser531-support.mjs';

const out='tests/generated/learning61';
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'0'},stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser;
try {
  const base=await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.once('exit',code=>reject(new Error('Preview exited with code '+code)));
    server.stdout.once('data',data=>resolve(String(data).match(/http:\/\/127\.0\.0\.1:\d+/)[0]));
  });
  browser=await chromium531.launch({channel:'msedge',headless:true});
  const context=await browser.newContext({storageState:initializedBrowserState61(base),viewport:{width:1440,height:1000},locale:'zh-CN',timezoneId:'Asia/Shanghai',reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  async function ready(atHome=true){
    await page.waitForFunction(()=>window.ResumeStudio);
    if(atHome)await page.locator('#startupContinue52').click();
  }
  async function go(route,target=page){
    await target.evaluate(route=>ResumeStudio.go3(route),route);
    await target.waitForFunction(route=>ResumeStudio.getState().route===route,route);
  }

  await page.goto(base);await ready();
  await go('reading');
  await page.locator('[data-reading-center61]').getByRole('link',{name:/阅读进度/}).click();
  await page.getByRole('heading',{name:'阅读进度',exact:true}).waitFor();
  assert.equal(await page.locator('#journalReadingForm').count(),0);
  const book='合成读物（第 2 版）';
  for(const [title,chapter,note] of [[book,'第一章','原始小记'],[book,'第二章','<b>保留纯文本</b>'],['另一合成书目','序言','不属于第一本书']]){
    await page.locator('[data-journal-reading-new61]').click();
    for(const name of ['date','book','author','language','chapter']){
      assert.ok(await page.locator('#journalReadingForm [name="'+name+'"]').evaluate(field=>field.required));
    }
    for(const [field,value] of Object.entries({book:title,author:'虚构作者',language:'中文',chapter,pages:'12–24',note})){
      await page.locator('#journalReadingForm [name="'+field+'"]').fill(value);
    }
    await page.locator('#journalReadingForm [type="submit"]').click();
    await page.waitForFunction(()=>document.querySelector('#journalReadingFeedback')?.textContent.includes('已保存'));
  }
  const readingRows=page.locator('[data-journal-reading-group61] .qc-list > li');
  assert.equal(await readingRows.count(),2);
  assert.doesNotMatch(await readingRows.allTextContents().then(rows=>rows.join(' ')),/第一章|第二章|原始小记/);
  const link=page.getByRole('link',{name:new RegExp(book)});
  const bookUrl=await link.getAttribute('href');
  await link.click();
  await page.getByRole('heading',{name:book,exact:true}).waitFor();
  assert.equal(await readingRows.count(),2);
  await page.locator('summary').filter({hasText:'第二章'}).click();
  await page.getByText('<b>保留纯文本</b>',{exact:true}).waitFor();
  assert.equal(await page.locator('.reading-note61 b').count(),0);
  const edit=page.locator('details[open] [data-journal-reading-edit]');
  const savedId=await edit.getAttribute('data-journal-reading-edit');
  await edit.click();
  await page.locator('#journalReadingForm [name="note"]').fill('未保存阅读小记');
  await go('reading');await page.goto(bookUrl);
  await page.locator('#journalReadingForm').waitFor();
  assert.equal(await page.locator('#journalReadingForm [name="note"]').inputValue(),'未保存阅读小记');
  await page.locator('#journalReadingForm [type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector('#journalReadingFeedback')?.textContent.includes('已保存'));
  await page.reload();await ready(false);
  await page.getByRole('heading',{name:book,exact:true}).waitFor();
  const after=await page.evaluate(async()=> (await import('/js/modules/journal.js')).getReadingProgress());
  assert.equal(after.find(item=>item.id===savedId).note,'未保存阅读小记');
  assert.equal(after.length,3);
  assert.equal(await page.evaluate(()=>ResumeStudio.getState().learning.books.length),0);
  await page.getByRole('button',{name:'整理为简历阅读经历'}).click();
  await page.locator('[data-reading-mode="progress"]').click();
  await page.locator('#readingExperienceBook').selectOption({label:book});
  await page.locator('[data-reading-import]').click();
  assert.equal(await page.locator('[data-bind="bookDraft.title"]').inputValue(),book);
  assert.equal(await page.evaluate(()=>ResumeStudio.getState().learning.books.length),0);
  console.log('PASS reading center, normalized book route, escaped chapter notes, draft retention, stable ID and distinct resume workflow');

  await go('self-introductions');
  await page.locator('[data-intro-new52]').click();
  const introForm=page.locator('#introductionForm52');
  for(const [field,value] of Object.entries({title:'合成英文面试稿',language:'English',minutes:'1',seconds:'30',note:'合成备注',body:'Synthetic rehearsal script.'})){
    await introForm.locator('[name="'+field+'"]').fill(value);
  }
  await introForm.locator('[type="submit"]').click();
  await page.locator('#introScript541').waitFor();
  const introRoute=await page.evaluate(()=>ResumeStudio.getState().route);
  assert.ok(introRoute.startsWith('introduction:'));
  assert.equal(await page.locator('#introScript541').textContent(),'Synthetic rehearsal script.');
  await page.locator('[data-intro-timer52="toggle"]').click();
  await page.locator('#introFontSize541').press('End');
  assert.equal(await page.locator('#introScript541').evaluate(node=>getComputedStyle(node).fontSize),'32px');
  await go('calendar');
  await page.getByRole('radio',{name:'周',exact:true}).click();
  assert.equal(await page.locator('[data-journal-date]').count(),7);
  await page.getByRole('radio',{name:'月',exact:true}).click();
  assert.equal(await page.locator('[data-journal-date]').count(),42);
  await go(introRoute);
  assert.equal(await page.locator('[data-intro-timer52="toggle"]').textContent(),'暂停');
  assert.equal(await page.locator('#introScript541').evaluate(node=>getComputedStyle(node).fontSize),'32px');
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.syntheticClipboard61=text;}},configurable:true});
  });
  await page.getByRole('button',{name:'更多操作'}).click();
  await page.getByRole('menuitem',{name:'复制正文'}).click();
  assert.equal(await page.evaluate(()=>window.syntheticClipboard61),'Synthetic rehearsal script.');
  await page.locator('[data-intro-edit52]').click();
  await introForm.locator('[name="note"]').fill('更正后的合成备注');
  await introForm.locator('[type="submit"]').click();
  assert.equal(await page.evaluate(()=>ResumeStudio.getState().route),introRoute);
  assert.equal(await page.locator('.intro-note61').textContent(),'更正后的合成备注');
  await page.evaluate(()=>ResumeStudio.save());
  await page.reload();await ready(false);
  await page.getByRole('heading',{name:'合成英文面试稿',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>ResumeStudio.getState().route),introRoute);
  assert.equal(await page.locator('.intro-note61').textContent(),'更正后的合成备注');
  await go('self-introductions');
  assert.equal(await page.locator('[data-intro-open52]').count(),1);
  assert.equal(await page.locator('[data-intro-edit52],[role="menuitem"]').count(),0);
  console.log('PASS introduction list, direct detail, editor, copied text, preserved rehearsal timer, font size and calendar control');

  for(const [width,height,theme,locale] of [[1440,1000,'pudding','zh'],[820,1180,'obsidian','en']]){
    await page.setViewportSize({width,height});
    await page.evaluate(({theme,locale})=>{
      const state=ResumeStudio.getState();state.theme=theme;state.uiLang=locale;ResumeStudio.setState(state);
    },{theme,locale});
    for(const [route,file] of [['reading','reading'],['calendar','calendar'],[introRoute,'intro']]){
      await go(route);
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' at '+width);
      await page.screenshot({path:out+'/'+file+'-'+width+'.png',animations:'disabled'});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS desktop light and regular tablet dark layout, including English, no page errors');
} finally {
  await browser?.close();
  server.kill();
}
