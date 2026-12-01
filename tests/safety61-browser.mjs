import {initializedBrowserState61} from './initialized-browser61.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {chromium531 as chromium} from './browser531-support.mjs';

const server=process.env.QICHENG_SAFETY61_URL?null:spawn(process.execPath,['scripts/serve.mjs'],{
  env:{...process.env,QICHENG_PORT:'0'},stdio:['ignore','pipe','inherit'],windowsHide:true
});
let browser;
const out='tests/generated/safety61';
const checks=[];
const errors=[];
try {
  const base=process.env.QICHENG_SAFETY61_URL||await new Promise((resolve,reject)=>{
    server.on('error',reject);
    server.on('exit',code=>reject(Error('Preview exited: '+code)));
    server.stdout.on('data',data=>{
      const match=String(data).match(/http:\/\/127\.0\.0\.1:\d+/);
      if(match)resolve(match[0]);
    });
  });
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const context=await browser.newContext({storageState:initializedBrowserState61(base),viewport:{width:1440,height:1000},serviceWorkers:'block',locale:'zh-CN'});
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  async function waitForBoot(){
    await page.waitForFunction(()=>!!window.ResumeStudio);
    if(await page.locator('#startupChoice52[open]').count())await page.locator('#startupContinue52').click();
  }
  const at='2026-11-29T12:00:00.000Z';
  const localBody='My interview introduction starts here. '+('This full body must remain available to read. '.repeat(80))+'Local ending.';
  const incomingBody=localBody.replace('Local ending.','Incoming ending.');
  await mkdir(out,{recursive:true});
  await page.goto(base);
  await waitForBoot();
  const incoming=await page.evaluate(async ({at,localBody,incomingBody})=>{
    const {storage}=await import('/js/storage.js');
    const {captureBackup60,makeBackupEnvelope60}=await import('/js/safety60.js');
    const state=ResumeStudio.getState();
    state.profile.name='Synthetic legal name';
    state.introductions=[{id:'intro-check61',language:'English',title:'English interview introduction',body:localBody,updatedAt:at,note:'',durationSeconds:75}];
    ResumeStudio.setState(state);
    await ResumeStudio.save();
    const row=(id,properties)=>({id,rev:1,updatedAt:at,sourceDevice:'browser-test',...properties});
    await storage.set('v60:taskGroups:remove61',row('remove61',{title:'Synthetic local task group'}));
    const {records}=await captureBackup60();
    records.current.introductions[0].body=incomingBody;
    records['v60:taskGroups:remove61']=row('remove61',{deleted:true,rev:2});
    records['v60:taskGroups:add61']=row('add61',{title:'New synthetic task group'});
    return makeBackupEnvelope60(records,1,'Synthetic test backup');
  },{at,localBody,incomingBody});
  await page.evaluate(()=>ResumeStudio.go3('safety60'));
  const preview=page.locator('[data-diff60]');
  async function openFull(file=incoming) {
    await page.locator('[data-file60]').setInputFiles({name:'synthetic-full61.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
  }
  const changed=preview.locator('details[data-recovery-type61="conflict"]').filter({hasText:'English interview introduction'});
  const confirm=page.locator('[data-recovery-confirm61][open]');
  await openFull();
  await changed.locator('summary').first().click();
  const rowPicker=changed.locator('select[data-recovery-row61]');
  assert.equal(await rowPicker.inputValue(),'local');
  assert.match(await changed.innerText(),/正文/);
  assert.equal(await changed.locator('.recovery-value61').first().textContent(),localBody);
  assert.match(await changed.locator('mark').last().textContent(),/Incoming/);
  const fieldNode=await rowPicker.elementHandle();
  await rowPicker.selectOption('incoming');
  assert.equal(await changed.getAttribute('open'),'');
  assert.equal(await fieldNode.evaluate(el=>el.isConnected),true);
  const filter=preview.locator('select[name="recovery-filter"]');
  await filter.selectOption('delete');
  assert.equal(await changed.count(),0);
  await filter.selectOption('all');
  assert.equal(await changed.getAttribute('open'),'');
  assert.equal(await rowPicker.inputValue(),'incoming');
  assert.match(await preview.innerText(),/预计新增 1 项，覆盖 1 项，删除 0 项/);
  checks.push('v4 binds semantic record and field names, displays full long text and highlights changes, preserves choice and expansion across filters');
  await page.screenshot({path:out+'/comparison-desktop.png',animations:'disabled'});

  await preview.getByRole('button',{name:'检查所选并确认'}).click();
  await confirm.waitFor();
  assert.match(await confirm.innerText(),/覆盖或删除/);
  await confirm.getByRole('button',{name:'返回比较'}).click();
  assert.equal(await changed.getAttribute('open'),'');
  await context.newPage().then(async peer=>{
    await peer.goto(new URL('/manifest.webmanifest',base).href);
    await peer.evaluate(async()=>{const {storage}=await import('/js/storage.js');await storage.set('synthetic:late61',{title:'Concurrent synthetic write'});});
    await peer.close();
  });
  await preview.getByRole('button',{name:'检查所选并确认'}).click();
  await confirm.getByRole('button',{name:'应用所选结果'}).click();
  await confirm.getByRole('alert').filter({hasText:'重新比较'}).waitFor();
  assert.equal(await page.evaluate(async()=>{
    const {storage}=await import('/js/storage.js');
    return (await storage.getCurrent()).introductions[0].body.endsWith('Local ending.');
  }),true);
  await confirm.getByRole('button',{name:'返回比较'}).click();
  checks.push('confirmation shows real impact; cancelling keeps expanded comparison; concurrent tab blocks stale application');

  const damaged=structuredClone(incoming);
  damaged.records.current.profile.name='Changed after verification';
  await openFull(damaged);
  await page.locator('[data-notice60]').filter({hasText:'SHA-256'}).waitFor();
  assert.equal(await preview.locator('h2').count(),0);
  checks.push('tampered full backup is rejected before comparison or write');

  await openFull();
  await changed.locator('summary').first().click();
  await rowPicker.selectOption('incoming');
  const removed=preview.locator('details[data-recovery-type61="delete"]');
  await removed.locator('summary').first().click();
  await removed.locator('select[data-recovery-row61]').selectOption('incoming');
  await preview.getByRole('button',{name:'检查所选并确认'}).click();
  await Promise.all([page.waitForEvent('load'),confirm.getByRole('button',{name:'应用所选结果'}).click()]);
  await waitForBoot();
  const persisted=await page.evaluate(async()=>{
    const {storage}=await import('/js/storage.js');
    const {snapshotList60,readSnapshot60}=await import('/js/safety60.js');
    const rows=await storage.getAll();
    const snapshots=await snapshotList60();
    const protectedSnapshot=await readSnapshot60(snapshots.find(row=>row.reason==='恢复或合并前').id);
    return {name:rows.current.profile.name,body:rows.current.introductions[0].body,
      late:rows['synthetic:late61']?.title,deleted:rows['v60:taskGroups:remove61']?.deleted,added:rows['v60:taskGroups:add61']?.title,
      copy:protectedSnapshot.records.current.introductions[0].body};
  });
  assert.deepEqual(persisted,{name:'Synthetic legal name',body:incomingBody,late:'Concurrent synthetic write',
    deleted:true,added:'New synthetic task group',copy:localBody});
  checks.push('selected overwrite, addition and tombstone commit while retaining unrelated local data and protected snapshot');

  const part=await page.evaluate(async at=>{
    const {createPart54}=await import('/js/modular-backup54.js');
    const current=ResumeStudio.getState();
    current.learning.notes='Synthetic incoming notes';
    current.introductions=[{id:'new-intro61',language:'English',title:'Additional introduction',body:'New standalone script',updatedAt:at,note:'',durationSeconds:75}];
    return createPart54('learning',current,{});
  },at);
  await page.evaluate(async()=>{
    const {selectSettingsCategory53}=await import('/js/modules/settings.js');
    await ResumeStudio.go3('settings');
    await selectSettingsCategory53('importexport');
  });
  const modular=page.locator('[data-modular-diff61]');
  await page.locator('[data-backup-import54="learning"]').setInputFiles({
    name:'synthetic-learning61.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(part))
  });
  await modular.getByRole('heading',{name:'备份差异预览'}).waitFor();
  assert.match(await modular.innerText(),/预计新增 1 项，覆盖 0 项，删除 0 项/);
  await modular.getByRole('button',{name:'检查所选并确认'}).click();
  await confirm.getByRole('button',{name:'应用所选结果'}).click();
  try{await page.locator('[data-backup-notice54]').filter({hasText:'导入成功'}).waitFor({timeout:6000});}
  catch(error){throw new Error(error.message+'\n'+JSON.stringify({
    notices:await page.locator('[data-backup-notice54]').allTextContents(),
    openDialog:await confirm.allTextContents(),
    errors
  }));}
  const actual=await page.evaluate(async()=>{
    const {storage}=await import('/js/storage.js'),current=await storage.getCurrent();
    return {notes:current.learning.notes,intros:current.introductions.map(row=>row.id)};
  });
  assert.deepEqual(actual,{notes:'',intros:['intro-check61','new-intro61']});
  checks.push('v3 modular UI uses safe merge and specifically preserves blank local text and omitted scripts');

  assert.deepEqual(errors,[]);
  await context.close();
  await writeFile(out+'/result.json',JSON.stringify({status:'PASS',checks,errors},null,2));
  console.log(JSON.stringify({status:'PASS',checks},null,2));
} finally {
  await browser?.close();
  server?.kill();
}
