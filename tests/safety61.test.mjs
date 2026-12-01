import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './support.mjs';

const {factory} = await setup();
const {storage} = await import('../js/storage.js');
const {fresh} = await import('../js/model.js');
const {ctx} = await import('../js/state.js');
const {loadBuiltinData} = await import('../js/data.js');
const {makeBackupEnvelope60,snapshotList60,readSnapshot60} = await import('../js/safety60.js');
const {diffRecords60,planRecovery60,commitRecovery60} = await import('../js/safety60-merge.js');
const {recoveryFormat61} = await import('../js/safety61-semantics.js');
const {createPart54,planPartsPreview61,commitParts54} = await import('../js/modular-backup54.js');
const {initializeSaving301} = await import('../js/autosave.js');
await loadBuiltinData();

const date = '2026-11-29';
const at = date+'T14:00:00.000Z';
const row = (id, fields) => ({id,rev:1,sourceDevice:'synthetic',updatedAt:at,...fields});
const script = (id, title, body) => ({id,title,body,language:'English',note:'',durationSeconds:65,updatedAt:at});
const operation = (...path) => JSON.stringify(path);

async function install(records){
  await storage.replaceAll(records);
  ctx.state = await storage.getCurrent({lazyAssets:true}) || fresh();
  initializeSaving301();
}
async function makePlan(records){
  return planRecovery60(await makeBackupEnvelope60(records,0,'synthetic'));
}

test('semantic preview resolves real script, quiz, stage, task, reading and file records by ID',()=>{
  const workspace = fresh();
  workspace.profile.name = '本机姓名';
  workspace.introductions = [script('intro-61','英文自我介绍·面试版','旧正文')];
  workspace.assetFolders = [{id:'folder-61',name:'面试文件夹',createdAt:at}];
  workspace.assets = [{id:'file-61',name:'合成 PDF',kind:'file',folderId:'folder-61',size:1}];
  const old = {
    current:workspace,
    'v60:stages:stage-61':row('stage-61',{title:'第二阶段',start:date,end:date,status:'active'}),
    'v60:taskInstances:task-61':row('task-61',{title:'阅读任务',done:false}),
    'journal:reading:book-61':{id:'book-61',book:'合成书目',pages:'15',date},
    'resource:custom:pack-61':{bank:{id:'pack-61',name:'合成题库'},questions:[{id:'q61',question:'合成题目全文'}]},
    'question:note:pack-61/q61':{bankId:'pack-61',questionId:'q61',text:'旧批注'}
  };
  const next = structuredClone(old);
  next.current.profile.name = '导入姓名';
  next.current.introductions[0].body = '完全不同的新正文';
  next.current.assets[0].name = '新文件名';
  next['v60:stages:stage-61'].end = '2026-12-01';
  next['v60:taskInstances:task-61'].done = true;
  next['journal:reading:book-61'].pages = '22';
  next['question:note:pack-61/q61'].text = '新批注';
  const diff = diffRecords60(old,next);
  const byID = new Map(diff.describe('zh').map(entry=>[entry.id,entry]));
  const check = (path,module,title,field) => {
    const entry=byID.get(operation(...path));
    assert.equal(entry.moduleLabel,module);
    assert.ok(entry.title.startsWith(title),entry.title);
    assert.ok(entry.fields.some(item=>item.name===field),JSON.stringify(entry.fields));
  };
  check(['current','introductions','intro-61'],'自我介绍','英文自我介绍·面试版','正文');
  check(['current','profile','name'],'个人资料','个人基本信息','姓名');
  check(['v60:stages:stage-61'],'学习规划','第二阶段','结束日期');
  check(['v60:taskInstances:task-61'],'待办任务','阅读任务','完成状态');
  check(['journal:reading:book-61'],'阅读中心','合成书目','阅读页码');
  check(['question:note:pack-61/q61'],'练习中心','合成题目全文','个人笔记');
  check(['current','assets','file-61'],'文件管理','合成 PDF','名称');
  assert.equal(diff.describe('en').find(entry=>entry.title==='英文自我介绍·面试版').fields[0].name,'Body');
  assert.equal(recoveryFormat61('','body','en'),'Blank value');
  assert.equal(recoveryFormat61(undefined,'body','en'),'No value on this side');
  assert.equal(recoveryFormat61(65,'durationSeconds','en'),'1 min 5 sec');
});

test('safe defaults retain local blanks, unknowns, device settings and deletion markers',()=>{
  const old = {
    current:fresh(),
    'unknown:keep':{name:'Unknown local'},
    'meta:device-preferences53':{mode:'compatibility'},
    'v60:taskGroups:a':row('a',{title:'Keep local'}),
    'v60:taskGroups:b':row('b',{title:'Timestamp changed only'}),
    'quiz:draft:active':null
  };
  const source = structuredClone(old);
  delete source['unknown:keep'];
  delete source['quiz:draft:active'];
  source['unknown:new'] = {name:'New legacy data'};
  source['meta:device-preferences53'].mode='standard';
  source['v60:taskGroups:a'] = row('a',{deleted:true,rev:2});
  source['v60:taskGroups:b'].sourceDevice='other';
  source['v60:taskGroups:b'].updatedAt='2026-11-30T00:00:00.000Z';
  source['v60:taskGroups:missing'] = row('missing',{deleted:true,rev:2});
  source.current.profile.name = 'External name';
  const diff = diffRecords60(old,source);
  assert.equal(diff.changes.some(change=>change.path[0]==='v60:taskGroups:b'),false);
  assert.equal(diff.changes.find(change=>change.path[0]==='meta:device-preferences53').category,'device');
  const safe = diff.resolve();
  assert.equal(safe.current.profile.name,'');
  assert.equal(safe['v60:taskGroups:a'].title,'Keep local');
  assert.equal(safe['v60:taskGroups:missing'],undefined);
  assert.equal(safe['unknown:new'].name,'New legacy data');
  assert.equal(safe['quiz:draft:active'],null);
  const full = diff.resolve({defaultMode:'incoming'});
  assert.equal(full['unknown:keep'].name,'Unknown local');
  assert.equal(full['meta:device-preferences53'].mode,'compatibility');
  assert.equal(full['v60:taskGroups:a'].deleted,true);
  const impact = diff.impact({defaultMode:'incoming'});
  assert.equal(impact.delete,2);
  assert.equal(impact.removed,1);
  assert.equal(impact.requiresConfirmation,true);
});

test('restored question packs retain their individual library assignments and real names',async()=>{
  const bank=id=>({id,name:'Synthetic '+id,version:'1.0.0',subject:'custom',section:'custom'});
  const pack=id=>({schemaVersion:1,origin:'custom',bank:bank(id),questions:[
    {id:'q1',type:'true-false',question:'Synthetic question',answer:true,explanation:''}
  ]});
  const library='settings:quiz-library';
  const a=bank('user-local'), b=bank('user-incoming');
  const local={current:fresh(),[library]:{schemaVersion:1,banks:[a],assignments:{'pack-local':a.id,'pack-shared':a.id}},
    'resource:custom:pack-local':pack('pack-local'),'resource:custom:pack-shared':pack('pack-shared')};
  const incoming={current:local.current,[library]:{schemaVersion:1,banks:[b],assignments:{'pack-new':b.id,'pack-shared':b.id}},
    'resource:custom:pack-new':pack('pack-new'),'resource:custom:pack-shared':pack('pack-shared')};
  await install(local);
  const plan=await makePlan(incoming);
  const row=plan.diff.describe('en').find(change=>change.id===operation(library,'assignments','pack-shared'));
  assert.equal(row?.title,'Synthetic pack-shared');
  assert.deepEqual(row.fields.map(field=>[field.name,field.local,field.incoming]),[['Question pack assignments',a.name,b.name]]);
  await commitRecovery60(plan);
  const saved=await storage.getAll();
  assert.deepEqual({...saved[library].assignments},{'pack-local':a.id,'pack-shared':a.id,'pack-new':b.id});
  assert.equal(saved['resource:custom:pack-new'].questions.length,1);
});

test('the submitted quiz null marker is classified as a deletion, distinct from a blank answer',()=>{
  const key='quiz:draft:active';
  const old={[key]:{answers:[null],question:{id:'example'}}};
  const diff=diffRecords60(old,{[key]:null});
  assert.equal(diff.changes[0].type,'delete');
  assert.deepEqual(diff.resolve()[key],old[key]);
  assert.equal(diff.resolve({rows:{[operation(key)]:'incoming'}})[key],null);
  assert.equal(diff.impact({rows:{[operation(key)]:'incoming'}}).removed,1);
});

test('a question edit tombstone and the actual question apply together, and restoring a deleted question also requires selection',()=>{
  const q={id:'q61',type:'true-false',question:'Synthetic tombstone check',answer:true,explanation:''};
  const packKey='resource:custom:pack-61', markerKey='question:edit:custom:pack-61/q61';
  const pack={schemaVersion:1,origin:'custom',bank:{id:'pack-61',name:'Synthetic pack',version:'1.0.0',subject:'custom',section:'custom'},questions:[q]};
  const local={[packKey]:pack};
  const source={[packKey]:{...pack,questions:[]},[markerKey]:{schemaVersion:1,origin:'custom',bankId:'pack-61',questionId:'q61',kind:'deleted',base:q,baseVersion:'1.0.0',updatedAt:at}};
  const diff=diffRecords60(local,source);
  assert.equal(diff.changes.length,1);
  assert.equal(diff.changes[0].type,'delete');
  assert.equal(diff.resolve()[markerKey],undefined);
  assert.deepEqual(diff.resolve()[packKey].questions,[q]);
  const selected={rows:{[operation(markerKey)]:'incoming'}};
  assert.equal(diff.impact(selected).removed,1);
  assert.equal(diff.resolve(selected)[markerKey].kind,'deleted');
  assert.deepEqual(diff.resolve(selected)[packKey].questions,[]);
  const restored=diffRecords60(source,local);
  assert.equal(restored.changes.length,1);
  assert.equal(restored.changes[0].type,'conflict');
  assert.deepEqual(restored.resolve()[packKey].questions,[]);
  const revive={rows:{[operation(packKey,'questions',q.id)]:'incoming'}};
  assert.equal(restored.impact(revive).added,1);
  assert.equal(restored.impact(revive).requiresConfirmation,true);
  assert.deepEqual(restored.resolve(revive)[packKey].questions,[q]);
  assert.equal(restored.resolve(revive)[markerKey],undefined);
});

test('full selective application requires explicit destructive confirmation and commits a protected snapshot',async()=>{
  const current=fresh();
  current.profile.name='Before';
  await install({current,'v60:taskGroups:a':row('a',{title:'Remove explicitly'}),'v60:taskGroups:b':row('b',{title:'Keep'})});
  const next=structuredClone(current);
  next.profile.name='After';
  const plan=await makePlan({current:next,'v60:taskGroups:a':row('a',{deleted:true,rev:2}),'v60:taskGroups:c':row('c',{title:'New'})});
  const selection={rows:{[operation('current','profile','name')]:'incoming',[operation('v60:taskGroups:a')]:'incoming'}};
  await assert.rejects(commitRecovery60(plan,selection),/确认/);
  assert.equal((await storage.getCurrent()).profile.name,'Before');
  const protection=await commitRecovery60(plan,selection,{confirmedDestructive:true});
  const backup=await readSnapshot60(protection.id);
  assert.equal(backup.records.current.profile.name,'Before');
  assert.equal(backup.records['v60:taskGroups:a'].deleted,undefined);
  const actual=await storage.getAll();
  assert.equal(actual.current.profile.name,'After');
  assert.equal(actual['v60:taskGroups:a'].deleted,true);
  assert.equal(actual['v60:taskGroups:b'].title,'Keep');
  assert.equal(actual['v60:taskGroups:c'].title,'New');
});

test('changing local data during protection or breaking a reference cannot partially restore',async()=>{
  const state = fresh();
  const a = row('stage-a',{title:'Phase one',start:date,end:date,status:'active'});
  const g = row('goal-a',{title:'Existing goal',stageId:a.id,target:1,source:'manual'});
  await install({current:state,'v60:stages:stage-a':a,'v60:goals:goal-a':g});
  const clean = await makePlan({current:state,'v60:stages:stage-a':row('stage-a',{deleted:true,rev:2})});
  const remove={rows:{[operation('v60:stages:stage-a')]:'incoming'}};
  await assert.rejects(commitRecovery60(clean,remove,{confirmedDestructive:true}),/同时保留/);
  assert.equal((await storage.get('v60:stages:stage-a')).title,'Phase one');
  const plan=await makePlan({current:state,'v60:taskGroups:next':row('next',{title:'New'})});
  const replaceAll=storage.replaceAll;
  const before=await snapshotList60();
  storage.replaceAll=async (records,options)=>{
    await storage.set('late:record',{name:'Only local'});
    return replaceAll(records,options);
  };
  try {await assert.rejects(commitRecovery60(plan,{}),{name:'StorageConflictError'});}
  finally {storage.replaceAll=replaceAll;}
  assert.equal(await storage.get('v60:taskGroups:next'),undefined);
  assert.equal((await storage.get('late:record')).name,'Only local');
  assert.ok((await snapshotList60()).length>before.length);
});

test('write failure rolls back confirmed full restore and corrupted inputs never produce a plan',async()=>{
  const state=fresh();
  state.profile.name='Local';
  await install({current:state});
  const source=structuredClone(state);
  source.profile.name='Incoming';
  const damaged=await makeBackupEnvelope60({current:source},1,'fixture');
  damaged.records.current.profile.name='Corrupted after checksum';
  await assert.rejects(planRecovery60(damaged),/SHA-256/);
  const plan=await makePlan({current:source});
  const replaceAll=storage.replaceAll;
  storage.replaceAll=async (records,options)=>{
    factory.failAfter=3;
    return replaceAll(records,options);
  };
  try {await assert.rejects(commitRecovery60(plan,{defaultMode:'incoming'},{confirmedDestructive:true}));}
  finally {storage.replaceAll=replaceAll;}
  assert.equal((await storage.getCurrent()).profile.name,'Local');
});

test('preview-based modular imports stay selective and never treat omissions as deletion',async()=>{
  const state=fresh();
  state.profile.name='Keep biography';
  state.learning.notes='Local notes';
  state.introductions=[script('local-61','Local version','Local body')];
  await install({current:state,'v60:taskGroups:l':row('l',{title:'Local group'})});
  const imported=structuredClone(state);
  imported.learning.notes='Incoming draft';
  imported.introductions=[script('incoming-61','Incoming version','New body')];
  const part=await createPart54('learning',imported,{'v60:taskGroups:n':row('n',{title:'New group'})});
  let compare=await planPartsPreview61([part],[]);
  await commitParts54([part],[],{clock:compare.clock,selection:{}});
  let actual=await storage.getCurrent();
  assert.equal(actual.profile.name,'Keep biography');
  assert.equal(actual.learning.notes,'Local notes');
  assert.equal(actual.introductions.length,2);
  assert.ok(await storage.get('v60:taskGroups:l'));
  compare=await planPartsPreview61([part],[]);
  await storage.set('synthetic:late',{value:'Concurrent change'});
  await assert.rejects(commitParts54([part],[],{clock:compare.clock,selection:{defaultMode:'incoming'},confirmedDestructive:true}),/重新比较/);
  assert.equal((await storage.getCurrent()).learning.notes,'Local notes');
  compare=await planPartsPreview61([part],[]);
  await commitParts54([part],[],{clock:compare.clock,selection:{defaultMode:'incoming'},confirmedDestructive:true});
  actual=await storage.getCurrent();
  assert.equal(actual.learning.notes,'Incoming draft');
  assert.equal(actual.introductions.length,2);
});

test('a module that supplies a valid question tombstone removes its linked question only after selection and confirmation',async()=>{
  const q={id:'q61',type:'true-false',question:'Synthetic modular tombstone',answer:true,explanation:''};
  const packKey='resource:custom:module-61', markerKey='question:edit:custom:module-61/q61';
  const pack={schemaVersion:1,origin:'custom',bank:{id:'module-61',name:'Synthetic module',version:'1.0.0',subject:'custom',section:'custom'},questions:[q]};
  const current=fresh();
  await install({current,[packKey]:pack});
  const marker={schemaVersion:1,origin:'custom',bankId:'module-61',questionId:'q61',kind:'deleted',base:q,baseVersion:'1.0.0',updatedAt:at};
  const part=await createPart54('learning',current,{[markerKey]:marker});
  const compare=await planPartsPreview61([part],[]);
  const options={clock:compare.clock,selection:{rows:{[operation(markerKey)]:'incoming'}}};
  await assert.rejects(commitParts54([part],[],options),/确认/);
  assert.equal((await storage.getAll())[packKey].questions.length,1);
  await commitParts54([part],[],{...options,confirmedDestructive:true});
  const saved=await storage.getAll();
  assert.deepEqual(saved[packKey].questions,[]);
  assert.equal(saved[markerKey].kind,'deleted');
});
