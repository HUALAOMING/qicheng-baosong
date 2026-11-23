import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir, writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {chromium531} from './browser531-support.mjs';

const output = path.resolve(process.env.QICHENG_ATLAS_TEST_OUT || 'tests/generated/celestial60');
await mkdir(output, {recursive:true});
const server = spawn(process.execPath, ['scripts/serve.mjs'], {
  env:{...process.env,QICHENG_PORT:'0'}, windowsHide:true
});
let browser;
try {
  const [address] = await once(server.stdout, 'data');
  const base = String(address).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  browser = await chromium531.launch({channel:'msedge', headless:true});
  const context = await browser.newContext({viewport:{width:1360,height:900},locale:'zh-CN'});
  await context.addInitScript(() => {
    Object.defineProperty(navigator,'hardwareConcurrency',{value:12});
    Object.defineProperty(navigator,'deviceMemory',{value:8});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const waitFrame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  const sample = () => page.evaluate(() => {
    const sky = document.querySelector('#celestialAtlas');
    const drift = sky.querySelector('.celestial-drift').getAnimations()[0];
    return {
      timestamp:performance.now(), time:drift?.currentTime, state:drift?.playState ?? 'disabled',
      opacity:Number(getComputedStyle(sky).opacity), theme:document.body.dataset.theme,
      scene:document.body.dataset.celestialScene, color:getComputedStyle(document.body).backgroundColor,
      camera:getComputedStyle(sky.querySelector('.celestial-camera')).transform,
      routeTransition:document.documentElement.hasAttribute('data-celestial-transition'),
      sameSky:sky === window.atlasDuringTest.sky,
      sameOrbit:sky.querySelector('.celestial-chart ellipse') === window.atlasDuringTest.orbit
    };
  });
  const go = route => page.evaluate(route => ResumeStudio.go3(route), route);
  const settle = () => page.waitForFunction(() => !document.documentElement.hasAttribute('data-celestial-transition'));
  const capture = async (name, label) => {
    const data = await sample();
    await page.screenshot({path:path.join(output,name + '-' + label + '.png')});
    return {label,...data};
  };
  const record = async (name, action) => {
    const frames = [await capture(name,'00-before')];
    await action();
    for (let i=1;i<=7;i++) {
      await waitFrame();
      frames.push(await capture(name,'0'+i));
    }
    await settle();
    await page.waitForTimeout(700);
    frames.push(await capture(name,'08-after'));
    return frames;
  };

  await page.goto(base);
  await page.waitForFunction(() => window.ResumeStudio);
  const start = page.locator('#startupChoice52[open] #startupContinue52');
  if (await start.count()) await start.click();
  await page.waitForSelector('#celestialAtlas[data-ready]');
  await page.evaluate(() => {
    const sky = document.querySelector('#celestialAtlas');
    window.atlasDuringTest = {sky,orbit:sky.querySelector('.celestial-chart ellipse')};
  });
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active);
  const resourceStatus = page.locator('#taskProgress521 > section').filter({hasText:'PWA 程序资源准备'});
  if (await resourceStatus.count()) await resourceStatus.getByRole('button',{name:'关闭'}).click();

  await go('settings'); await settle();
  const nightfall = await record('nightfall', () => page.locator('[data-setting-theme=obsidian]').click());
  const daylight = await record('daylight', () => page.locator('[data-setting-theme=pudding]').click());
  for (const frames of [nightfall,daylight]) {
    assert.equal(new Set(frames.map(frame=>frame.color)).size > 2,true);
    assert.equal(new Set(frames.map(frame=>frame.camera)).size,1);
    assert.ok(frames.at(-1).time > frames[0].time);
  }
  assert.equal(nightfall.at(-1).theme,'obsidian');
  assert.equal(daylight.at(-1).theme,'pudding');
  const pause = page.locator('[data-celestial-motion-toggle]');
  await pause.click();
  assert.equal((await sample()).state,'paused');
  await pause.click();
  assert.equal((await sample()).state,'running');
  await page.locator('[data-setting-theme=obsidian]').click();
  await go('home'); await settle(); await page.waitForTimeout(1500);
  const overview = await record('overview', () => go('explore'));
  const focus = await record('focus', () => go('focus60'));
  const resumed = await record('return', () => go('explore'));
  assert.ok(overview.some(frame=>frame.routeTransition));
  assert.notEqual(overview[0].camera,overview.at(-1).camera);
  assert.equal(focus.at(-1).opacity,0);
  assert.equal(focus.at(-1).state,'paused');
  assert.equal(resumed.at(-1).opacity,1);
  assert.ok(resumed.at(-1).time > focus.at(-1).time);
  assert.ok([...nightfall,...daylight,...overview,...focus,...resumed].every(frame=>frame.sameSky && frame.sameOrbit));

  const frameIntervals = await page.evaluate(() => new Promise(resolve => {
    let previous;
    const intervals = [];
    const count = timestamp => {
      if (previous !== undefined) intervals.push(timestamp - previous);
      previous = timestamp;
      if (intervals.length < 48) requestAnimationFrame(count);
      else resolve(intervals);
    };
    requestAnimationFrame(count);
  }));
  const cadence = frameIntervals.sort((a,b)=>a-b);
  await page.evaluate(() => {
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal((await sample()).state,'paused');
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal((await sample()).state,'running');

  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(() => document.body.hasAttribute('data-celestial-paused'));
  assert.equal((await sample()).state,'disabled');
  await go('focus60');
  assert.equal((await sample()).routeTransition,false);
  assert.equal((await sample()).opacity,0);
  assert.deepEqual(errors,[]);
  const lowContext = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  await lowContext.addInitScript(() => {
    Object.defineProperty(navigator,'hardwareConcurrency',{value:2});
    Object.defineProperty(navigator,'deviceMemory',{value:2});
  });
  try {
    const low = await lowContext.newPage();
    await low.goto(base);
    await low.waitForSelector('body[data-celestial-low-power] #celestialAtlas[data-ready]');
    assert.equal(await low.locator('.celestial-drift').evaluate(layer=>getComputedStyle(layer).animationPlayState),'paused');
    assert.ok(await low.locator('.celestial-galaxy').evaluate(canvas=>canvas.width < 1200));
  } finally {
    await lowContext.close();
  }
  const report = {
    browser:browser.version(),viewport:page.viewportSize(),nightfall,daylight,overview,focus,resumed,
    reducedMotion:true, simulatedHiddenTab:true, lowPowerFallback:true,
    ambientFrameIntervalMs:{median:cadence[24],p95:cadence[45]}
  };
  await writeFile(path.join(output,'motion-report.json'),JSON.stringify(report,null,2));
  console.log('PASS | shared atlas, nightfall/daylight, camera transition, focus fade/phase, settings pause, reduced motion');
} finally {
  await browser?.close();
  server.kill();
}
