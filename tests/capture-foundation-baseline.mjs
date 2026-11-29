import {chromium} from 'file:///C:/Users/LHM66/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
const server=spawn(process.execPath,['../qicheng-6.0.2-compat/scripts/serve.mjs'],{env:{...process.env,QICHENG_PORT:'6191'},stdio:'pipe'});
await new Promise(resolve=>server.stdout.once('data',resolve));
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const page=await context.newPage();await page.goto('http://127.0.0.1:6191/');await page.waitForFunction(()=>window.ResumeStudio);
 if(await page.locator('#startupChoice52').evaluate(e=>e.open)) await page.locator('#startupContinue52').click();
 await mkdir('docs/design/phase-1',{recursive:true});
 for(const theme of ['pudding','obsidian']) {
  await page.evaluate(()=>ResumeStudio.go3('settings'));
  await page.locator('[data-theme-choice],[data-setting-theme]').first().waitFor();
  await page.locator(`[data-theme-choice="${theme}"],[data-setting-theme="${theme}"]`).first().click();
  await page.waitForFunction(theme=>document.body.dataset.theme===theme,theme);
  await page.waitForTimeout(900); // Let the existing 6.0 theme cross-fade settle.
  await page.screenshot({path:`docs/design/phase-1/baseline-settings-${theme}.png`,fullPage:true});
 }
 await context.close();
} finally {await browser.close();server.kill();}
