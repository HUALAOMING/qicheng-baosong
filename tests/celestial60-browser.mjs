import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {chromium531} from './browser531-support.mjs';
import {initializedBrowserState61} from './initialized-browser61.mjs';

const out=process.env.QICHENG_ATLAS_TEST_OUT || 'tests/generated/phase3-visual';
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'0'},windowsHide:true});
const checks=[], evidence={checks};
let browser;
const high={cores:8,memory:8};
async function instrument(context,{cores=8,memory=8,legacy,solid=false,compat=false}={}) {
  await context.addInitScript(({cores,memory,legacy,solid,compat})=>{
    Object.defineProperty(navigator,'hardwareConcurrency',{value:cores});
    Object.defineProperty(navigator,'deviceMemory',{value:memory});
    if(legacy && !localStorage.getItem('qicheng-celestial-motion')) localStorage.setItem('qicheng-celestial-motion',legacy);
    if(solid) localStorage.setItem('qicheng-appearance61','{"low":false,"solid":true}');
    if(compat) localStorage.setItem('qicheng-browser-mode','compat');
    const request=window.requestAnimationFrame.bind(window);
    const cancel=window.cancelAnimationFrame.bind(window);
    const scheduled=new Set();
    const stats={requested:0,frames:0,peak:0,totalMs:0,maxMs:0,longTasks:0};
    window.phase3MotionStats=stats;
    window.requestAnimationFrame=fn=>{
      if(fn.name!=='tickCelestialScene') return request(fn);
      const id=request(now=>{
        scheduled.delete(id);
        const began=performance.now();
        fn(now);
        const duration=performance.now()-began;
        stats.frames++;
        stats.totalMs+=duration;
        stats.maxMs=Math.max(stats.maxMs,duration);
      });
      scheduled.add(id);
      stats.requested++;
      stats.peak=Math.max(stats.peak,scheduled.size);
      return id;
    };
    window.cancelAnimationFrame=id=>{scheduled.delete(id);cancel(id);};
    if(PerformanceObserver.supportedEntryTypes.includes('longtask')) {
      new PerformanceObserver(list=>{stats.longTasks+=list.getEntries().length;}).observe({type:'longtask'});
    }
  },{cores,memory,legacy,solid,compat});
}
const mark=label=>{checks.push(label);console.log('PASS '+label);};
async function ready(page) {
  await page.waitForFunction(()=>window.ResumeStudio);
  const continueButton=page.locator('#startupChoice52[open] #startupContinue52');
  if(await continueButton.count()) await continueButton.click();
}
function go(page,route) {
  return page.evaluate(route=>ResumeStudio.go3(route),route);
}
async function navigate(page,route) {
  await go(page,route);
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-celestial-transition'));
  await page.evaluate(()=>scrollTo(0,0));
}
function sample(page) {
  return page.evaluate(()=>{
    const sky=document.querySelector('#celestialAtlas');
    const drift=sky.querySelector('.celestial-drift');
    const comet=sky.querySelector('.celestial-comet');
    const chart=sky.querySelector('.celestial-chart');
    const orbits=[...(chart?.querySelectorAll('.celestial-orbits ellipse')||[])];
    const bodies=[...(chart?.querySelectorAll('.celestial-node')||[])].map(node=>{
      const [x,y]=node.getAttribute('transform').slice(10,-1).split(' ').map(Number);
      const ring=Number(node.dataset.orbit), ellipse=orbits[ring];
      const angle=ellipse.transform.baseVal[0].angle*Math.PI/180;
      const dx=x-ellipse.cx.baseVal.value,dy=y-ellipse.cy.baseVal.value;
      const a=(dx*Math.cos(angle)+dy*Math.sin(angle))/ellipse.rx.baseVal.value;
      const b=(-dx*Math.sin(angle)+dy*Math.cos(angle))/ellipse.ry.baseVal.value;
      return {x,y,ring,angle:Math.atan2(b,a),error:Math.abs(a*a+b*b-1)};
    });
    return {
      at:performance.now(),mode:document.body.dataset.celestialMode,scene:document.body.dataset.celestialScene,
      theme:document.body.dataset.theme,route:document.body.dataset.celestialRoute,color:getComputedStyle(document.body).backgroundColor,
      opacity:+getComputedStyle(sky).opacity,bodyCount:bodies.length,bodies,
      children:sky.childElementCount,canvas:sky.querySelector('canvas')?.width||0,
      drift:drift?getComputedStyle(drift).transform:null,
      driftAnimation:drift?getComputedStyle(drift).animationName:null,
      camera:sky.querySelector('.celestial-camera')?.style.transform||null,
      view:sky.querySelector('.celestial-camera')?getComputedStyle(sky.querySelector('.celestial-camera')).transform:null,
      pointer:sky.querySelector('.celestial-parallax')?.style.transform||null,
      comet:comet&&!comet.hidden?{transform:comet.style.transform,opacity:+comet.style.opacity}:null,
      sameCanvas:!!window.phase3Galaxy&&window.phase3Galaxy===sky.querySelector('canvas'),
      stats:{...window.phase3MotionStats}
    };
  });
}
const shot=(page,name)=>page.screenshot({path:out+'/'+name+'.png'});
const motion=page=>page.locator('[data-visual-preference=low]');
const color=page=>page.locator('[data-visual-preference=solid]');
async function toggle(page,control,yes) {
  if(await control.isChecked()!==yes) await control.press('Space');
  assert.equal(await control.isChecked(),yes);
  await page.waitForFunction(()=>!document.querySelector('#appearanceSettings61 [aria-busy=true]'));
}
async function paused(page,mode) {
  await page.waitForFunction(mode=>document.body.dataset.celestialMode===mode,mode);
  const before=await sample(page);
  await page.waitForTimeout(220);
  const after=await sample(page);
  assert.equal(before.stats.requested,after.stats.requested);
  assert.equal(after.driftAnimation==='celestial-orbit-drift',false);
  assert.equal(after.comet,null);
  assert.deepEqual(before.bodies,after.bodies);
  return after;
}
async function assertWidth(page) {
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),
    'Unexpected page overflow on '+await page.evaluate(()=>ResumeStudio.getState().route));
}
try {
  const [address]=await once(server.stdout,'data');
  const base=String(address).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  browser=await chromium531.launch({channel:'msedge',headless:true});
  evidence.browser=browser.version();
  const context=await browser.newContext({viewport:{width:1440,height:950},locale:'zh-CN',serviceWorkers:'block',storageState:initializedBrowserState61(base)});
  await instrument(context,high);
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'/#route=home');
  await ready(page);
  await page.waitForSelector('#celestialAtlas[data-ready]');
  evidence.viewport=page.viewportSize();
  await shot(page,'home-light');
  evidence.light=[await sample(page)];
  for(const name of ['home-frame-03s','home-frame-06s']) {
    await page.waitForTimeout(3000);
    await shot(page,name);
    evidence.light.push(await sample(page));
  }
  assert.ok(evidence.light.every(frame=>frame.bodyCount===24&&frame.bodies.every(body=>body.error<.0003)));
  const first=evidence.light[0],last=evidence.light.at(-1);
  assert.ok(Math.abs(last.bodies[0].angle-first.bodies[0].angle)>.2);
  assert.notEqual(last.drift,first.drift);
  assert.ok(last.bodies[0].angle-first.bodies[0].angle>last.bodies[2].angle-first.bodies[2].angle);
  assert.equal(first.canvas,0);
  await page.mouse.move(1260,200);
  await page.waitForFunction(()=>document.querySelector('.celestial-parallax').style.transform.includes('4.5px'));
  mark('24 independent bodies stay on their SVG ellipses, with different periods, camera drift and mouse parallax');

  await navigate(page,'settings:appearance');
  await page.locator('[data-setting-theme=obsidian]').press('End');
  assert.equal(await page.locator('[data-setting-theme=obsidian]').getAttribute('aria-checked'),'true');
  await navigate(page,'home');
  await page.evaluate(()=>{window.phase3Galaxy=document.querySelector('.celestial-galaxy');});
  assert.ok((await sample(page)).canvas>0);
  await page.locator('.celestial-comet:not([hidden])').waitFor({state:'attached',timeout:9500});
  // Keep screenshot latency out of the timing assertion.
  evidence.comet=await page.evaluate(async()=>{
    const comet=document.querySelector('.celestial-comet');
    const frames=[];
    for(let i=0;i<4;i++){
      await new Promise(resolve=>setTimeout(resolve,240));
      frames.push(comet.hidden?null:{transform:comet.style.transform,opacity:+comet.style.opacity});
    }
    return frames;
  });
  await shot(page,'comet-01');
  await page.locator('.celestial-comet[hidden]').waitFor({state:'attached'});
  assert.ok(evidence.comet.every(Boolean));
  assert.equal(new Set(evidence.comet.map(frame=>frame.transform)).size,4);
  assert.ok(Math.max(...evidence.comet.map(frame=>frame.opacity))>.5);
  await shot(page,'home-dark');
  await page.locator('.celestial-comet:not([hidden])').waitFor({state:'attached',timeout:20500});
  mark('Homepage comet was generated on the real clock, traveled with a tail, faded, and was removed');

  await navigate(page,'explore');
  await page.waitForTimeout(800);
  const learning=await sample(page);
  assert.equal(learning.mode,'dynamic');
  assert.equal(learning.comet,null);
  assert.ok(learning.sameCanvas);
  assert.notEqual(learning.view,last.view);
  await navigate(page,'focus60');
  const focus=await paused(page,'off');
  await page.waitForTimeout(500);
  assert.equal((await sample(page)).opacity,0);
  assert.equal(focus.stats.peak,1);
  await navigate(page,'home');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  evidence.hidden=await paused(page,'static');
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForFunction(()=>document.body.dataset.celestialMode==='dynamic');
  await page.emulateMedia({reducedMotion:'reduce'});
  evidence.reduced=await paused(page,'static');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>document.body.dataset.celestialMode==='dynamic');
  mark('Learning center, focus, simulated tab visibility and live system motion changes control the same loop');

  const preferences=async(low,solid)=>{
    await navigate(page,'settings:appearance');
    await toggle(page,motion(page),low);
    await toggle(page,color(page),solid);
    await navigate(page,'home');
    return solid?paused(page,'off'):low?paused(page,'static'):sample(page);
  };
  evidence.modes={dynamic:await preferences(false,false),low:await preferences(true,false),solid:await preferences(false,true),both:await preferences(true,true)};
  assert.equal(evidence.modes.dynamic.mode,'dynamic');
  assert.equal(evidence.modes.low.bodyCount,24);
  assert.equal(evidence.modes.solid.children,0);
  assert.equal(evidence.modes.both.children,0);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue('--qc-duration-control').trim()),'0ms');
  await page.reload();
  await ready(page);
  assert.equal((await paused(page,'off')).children,0);
  await navigate(page,'settings:appearance');
  assert.equal(await motion(page).isChecked(),true);
  assert.equal(await color(page).isChecked(),true);
  await toggle(page,motion(page),false);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue('--qc-duration-control').trim()),'180ms');
  await page.locator('[data-setting-theme=obsidian]').click();
  await navigate(page,'home');
  await page.waitForTimeout(760);
  assert.equal((await sample(page)).color,'rgb(23, 24, 27)');
  await shot(page,'home-solid-dark');
  await navigate(page,'settings:appearance');
  await page.locator('[data-setting-theme=pudding]').click();
  await navigate(page,'home');
  await page.waitForTimeout(760);
  assert.equal((await sample(page)).color,'rgb(247, 246, 242)');
  await shot(page,'home-solid-light');
  await page.evaluate(()=>{window.phase3Galaxy=null;});
  for(let i=0;i<3;i++){
    await preferences(false,false);
    assert.equal((await sample(page)).stats.peak,1);
    assert.equal((await preferences(true,true)).children,0);
  }
  await preferences(false,false);
  mark('Both preferences, all four combinations, reload, two solid palettes and repeated toggles without duplicate callbacks');

  await navigate(page,'settings:appearance');
  await page.evaluate(()=>{
    window.phase3OriginalSetItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='qicheng-appearance61') throw new DOMException('Synthetic local storage failure','QuotaExceededError');
      return window.phase3OriginalSetItem.call(this,key,value);
    };
  });
  await motion(page).press('Space');
  await page.locator('#appearanceSettings61 .qc-error').waitFor();
  assert.equal(await motion(page).isChecked(),false);
  await page.evaluate(()=>{Storage.prototype.setItem=window.phase3OriginalSetItem;});
  await page.evaluate(async()=>{
    const state=ResumeStudio.getState();
    state.introductions=[{id:'phase3-intro',language:'English',title:'英文面试 · 90 秒版',body:'Good morning. I am interested in language and history.',updatedAt:'2026-11-29T10:00:00Z',note:'合成文稿',durationSeconds:90}];
    ResumeStudio.setState(state);
    await ResumeStudio.save();
    const {batch60}=await import('/js/workbench-data60.js');
    const day=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
    await batch60([
      {collection:'stages',record:{id:'visual-foundations',title:'基础复习',start:day(-7),end:day(8),status:'active',notes:'检查错题，整理一页复习提纲。'}},
      {collection:'stages',record:{id:'visual-interview',title:'面试准备',start:day(9),end:day(22),status:'planned'}},
      {collection:'goals',record:{id:'visual-goal',title:'复习英文面试文稿',stageId:'visual-foundations',type:'milestone',source:'manual',target:1,value:0}},
      {collection:'events',record:{id:'visual-countdown',title:'综合素养模拟面试',date:day(19),zone:'Asia/Shanghai',stageId:'visual-interview'}},
      {collection:'plannerPrefs',record:{id:'home',eventId:'visual-countdown'}}
    ]);
  });
  await navigate(page,'settings:appearance');
  await shot(page,'appearance-light');
  await page.locator('[data-setting-language=zh]').focus();
  await page.keyboard.press('End');
  assert.equal(await page.getByRole('heading',{name:'Settings',exact:true}).count(),1);
  assert.equal(await page.locator('[data-setting-language=en]').evaluate(node=>node===document.activeElement),true);
  await page.locator('[data-setting-theme=obsidian]').click();
  await page.waitForTimeout(700);
  await shot(page,'appearance-dark-en');
  await page.setViewportSize({width:820,height:1180});
  await assertWidth(page);
  await shot(page,'appearance-tablet');
  await navigate(page,'question-bank');
  await assertWidth(page);
  await shot(page,'banks-tablet-dark');
  await page.setViewportSize({width:1280,height:800});
  await navigate(page,'settings:appearance');
  await page.locator('[data-setting-theme=pudding]').click();
  await page.locator('[data-setting-language=zh]').click();
  await navigate(page,'quiz');
  await page.locator('[data-quiz-bank]').first().waitFor();
  const quizCountdown=page.locator('#quizCountdown');
  await quizCountdown.press('Space');
  assert.equal(await page.locator('#quizMinutes').isEnabled(),true);
  await quizCountdown.press('Space');
  assert.equal(await page.locator('#quizMinutes').isEnabled(),false);
  await assertWidth(page);
  await shot(page,'practice-laptop');
  await page.setViewportSize({width:1440,height:950});
  await navigate(page,'home');
  await page.locator('.home-countdown h2', {hasText:'综合素养模拟面试'}).waitFor();
  await page.waitForTimeout(460);
  await shot(page,'home-with-plan');
  for (const [route,name] of [['question-bank','banks-list'],['question-bank:bank/english-grammar','banks-detail'],
    ['planning60','planning'],['self-introductions','introductions'],['introduction:phase3-intro','introduction-detail'],
    ['resumes','resumes'],['reading','reading'],['quiz-history','history'],['dashboard','dashboard']]) {
    await navigate(page,route);
    assert.equal(await page.evaluate(()=>ResumeStudio.getState().route),route);
    await assertWidth(page);
    await shot(page,name);
  }
  await navigate(page,'files');
  await page.getByRole('button',{name:'新建文件夹',exact:true}).click();
  await page.locator('#materialName54').fill('面试准备');
  await page.locator('#materialDialog54 button[type=submit]').click();
  await page.waitForFunction(()=>ResumeStudio.getState().route.startsWith('files:folder/'));
  await page.locator('[data-import3="center"]').setInputFiles({name:'英文自我介绍.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic interview material.')});
  await page.getByRole('link',{name:/英文自我介绍.txt/}).waitFor();
  const closeTask=page.locator('#taskProgress521 button:visible').first();
  if(await closeTask.count()) await closeTask.click();
  await page.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));
  await shot(page,'files-detail');
  await navigate(page,'files');
  await assertWidth(page);
  await shot(page,'files');
  await page.setViewportSize({width:1024,height:768});
  await assertWidth(page);
  await shot(page,'files-tablet');
  assert.deepEqual(errors,[]);
  mark('Bilingual shared settings and practice controls, synthetic navigation, and desktop/laptop/tablet width checks');

  for(const [scenario,opts,engine] of [
    ['migrated',{...high,legacy:'paused'},'standard'],
    ['low-device',{cores:2,memory:2},'standard'],
    ['pure-start',{...high,solid:true},'standard'],
    ['compat',{...high,compat:true},'compat']
  ]) {
    const lightweight=scenario==='low-device';
    const isolated=await browser.newContext({viewport:lightweight?{width:820,height:1180}:{width:1024,height:768},hasTouch:lightweight,serviceWorkers:'block',storageState:initializedBrowserState61(base)});
    try {
      await instrument(isolated,opts);
      const samplePage=await isolated.newPage();
      await samplePage.goto(base+'/#route=home');
      await ready(samplePage);
      let result;
      if(lightweight){
        await samplePage.locator('#celestialAtlas[data-ready]').waitFor({state:'attached'});
        const initial=await sample(samplePage);
        assert.equal(await samplePage.evaluate(()=>matchMedia('(pointer:coarse)').matches),true);
        await samplePage.evaluate(()=>{
          window.tabletMenuTransitions=[];
          for(const [selector,property] of [['.sidebar3','transform'],['.nav-backdrop','opacity']]){
            document.querySelector(selector).addEventListener('transitionrun',event=>{
              if(event.propertyName===property) window.tabletMenuTransitions.push(property);
            });
          }
        });
        const menu=samplePage.locator('.menu-toggle');
        await menu.tap();
        await samplePage.waitForFunction(()=>['transform','opacity'].every(property=>window.tabletMenuTransitions.includes(property)),null,{timeout:4000});
        await samplePage.screenshot({path:out+'/menu-tablet.png'});
        await samplePage.getByRole('button',{name:'收起菜单'}).first().tap();
        result=await sample(samplePage);
        assert.equal(result.mode,'dynamic');
        assert.notEqual(result.bodies[0].x,initial.bodies[0].x);
        assert.equal(result.stats.peak,1);
      } else {
        result=await paused(samplePage,opts.solid?'off':'static');
        assert.equal(result.stats.requested,0);
        assert.equal(result.children,opts.solid?0:2);
      }
      if(opts.compat) assert.equal(await samplePage.evaluate(()=>window.QichengStartup.effective),engine);
      await navigate(samplePage,'settings:appearance');
      assert.equal(await motion(samplePage).isChecked(),scenario==='migrated');
      if(scenario==='migrated'){
        await toggle(samplePage,motion(samplePage),false);
        await samplePage.reload();await ready(samplePage);
        assert.equal(await motion(samplePage).isChecked(),false);
      }
      evidence[scenario]=result;
    } finally {await isolated.close();}
  }
  mark('Legacy preference, explicit override, automatic device fallback, solid cold start and real Edge compatibility launcher');
  await writeFile(out+'/motion-report.json',JSON.stringify(evidence,null,2)+'\n');
} finally {
  await browser?.close();
  server.kill();
}
