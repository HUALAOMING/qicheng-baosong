import {chromium} from 'file:///C:/Users/LHM66/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),filename=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!filename.startsWith(root+path.sep))throw Error();res.writeHead(200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(filename));}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'zh-CN'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.ResumeStudio);await page.locator('#startupContinue52').click();
 const schools=await page.evaluate(async()=>{const {SCHOOL_DETAILS3}=await import('/js/data.js'),home=await import('/js/modules/home.js'),s=ResumeStudio.fresh();s.onboarded=true;s.profile.targetSchool=SCHOOL_DETAILS3[0].name;s.dreamSchools=SCHOOL_DETAILS3.slice(0,7).map(x=>x.name);ResumeStudio.setState(s);await home.initializeHome({});await ResumeStudio.save();ResumeStudio.go3('home');return s.dreamSchools;});
 await page.waitForSelector('.home-edit-button53');assert.equal(await page.locator('[data-home-dream-school52]').count(),5);
 await page.locator('.home-edit-button53').click();await page.locator('[data-home-card-choice53="timer"]').check();await page.locator('[data-home-card-choice53="quote"]').uncheck();await page.locator('.home-edit-button53').click();assert.equal(await page.locator('[data-home-card53="quote"]').isVisible(),false);assert.equal(await page.locator('[data-home-timer53]').isVisible(),true);
 await page.locator('[data-home-timer53] [data-go3="focus60"]').click();
 await page.locator('[data-focus-form60] [name=mode][value=countdown]').check();
 await page.locator('[data-focus-form60] [name=focus]').fill('0.02');
 await page.locator('[data-focus-action60=start]').click();
 await page.locator('[data-focus-action60=pause]').waitFor();
 await page.locator('[data-focus-action60=start]').waitFor();
 await page.evaluate(()=>ResumeStudio.go3('home'));
 await page.locator('.home-destination').click({button:'right'});await page.locator('#homeSchoolDisplay53').waitFor({state:'visible'});await page.locator('#homeSchoolDisplay53 input[name="school"]').nth(0).uncheck();await page.locator('#homeSchoolDisplay53 input[name="school"]').nth(5).check();await page.locator('#homeSchoolDisplay53 select[name="featured"]').selectOption(schools[5]);await page.locator('#homeSchoolDisplay53 button[type="submit"]').click();await page.locator('#homeSchoolDisplay53').waitFor({state:'hidden'});assert.equal(await page.locator('[data-home-dream-stage52]').getAttribute('data-featured'),schools[5]);assert.equal(await page.locator('[data-home-dream-school52]').count(),5);
 await page.reload();await page.waitForFunction(()=>window.ResumeStudio);await page.locator('#startupContinue52').click();await page.waitForSelector('[data-home-timer53]');assert.equal(await page.locator('[data-home-card53="quote"]').isVisible(),false);assert.equal(await page.locator('[data-home-dream-stage52]').getAttribute('data-featured'),schools[5]);await page.waitForFunction(()=>document.querySelector('[data-focus-home-clock60]')?.textContent==='00:02');
 await page.evaluate(async()=>{const {storage}=await import('/js/storage.js');await storage.set('settings:learning-overview53',{pendingWrong:17});});await page.waitForFunction(()=>document.querySelector('.home-study-grid53 article strong')?.textContent==='17');
 const other=await page.context().newPage();await other.goto('http://127.0.0.1:'+server.address().port);await other.waitForFunction(()=>window.ResumeStudio);await other.locator('#startupContinue52').click();await other.evaluate(async()=>{const {storage}=await import('/js/storage.js');await storage.set('settings:learning-overview53',{pendingWrong:23});});await page.waitForFunction(()=>document.querySelector('.home-study-grid53 article strong')?.textContent==='23');await other.close();
 await mkdir('tests/generated/home53',{recursive:true});for(const theme of ['pudding','obsidian']){await page.evaluate(async theme=>{const {ctx}=await import('/js/state.js');ctx.state.theme=theme;ResumeStudio.render();},theme);await page.screenshot({path:'tests/generated/home53/'+theme+'.png',fullPage:true});}
 assert.deepEqual(errors,[]);console.log('PASS home card persistence, five-school picker, primary school sync, unified focus timer/finish/reload, overview local and cross-tab updates');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}

