import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setup} from './support.mjs';
const env=await setup();
const {storage}=await import('../js/storage.js');
const safety=await import('../js/safety60.js');
const merge=await import('../js/safety60-merge.js');
const {ctx}=await import('../js/state.js');
const {fresh}=await import('../js/model.js');
const row=(id,fields)=>({id,rev:1,updatedAt:new Date().toISOString(),sourceDevice:'test',...fields});

// Actual disk survives a new FakeFactory. Faults occur at the same open / close
// boundaries used by FileSystemDirectoryHandle and FileSystemWritableFileStream.
class DiskDirectory {
 constructor(dir,fault={}){this.dir=dir;this.fault=fault;this.name=path.basename(dir);}
 check(){if(this.fault.revoked)throw new DOMException('权限撤销','NotAllowedError');}
 async getDirectoryHandle(name,options={}){
  this.check();const dir=path.join(this.dir,name);
  if(options.create)await mkdir(dir,{recursive:true});
  try{await access(dir);}catch{throw new DOMException('missing','NotFoundError');}
  return new DiskDirectory(dir,this.fault);
 }
 async *entries(){this.check();for(const item of await readdir(this.dir,{withFileTypes:true}))yield [item.name,{kind:item.isFile()?'file':'directory'}];}
 async getFileHandle(name,{create=false}={}){
  this.check();assert.match(name,/^[a-zA-Z0-9_.-]+$/);const file=path.join(this.dir,name),fault=this.fault;
  if(create)await writeFile(file,'',{flag:'ax'}).catch(e=>{if(e.code!=='EEXIST')throw e;});
  else try{await access(file);}catch{throw new DOMException('missing','NotFoundError');}
  return {getFile:async()=>new Blob([await readFile(file)]),createWritable:async()=>{
   let data;return {write:async v=>{data=v;},close:async()=>{
    if(fault.writeError&&name.startsWith(fault.onPrefix)){await writeFile(file,'incomplete');throw new DOMException('interrupted',fault.writeError);}
    await writeFile(file,data);
   },abort:async()=>{}};
  }};
 }
}
test('committed external files survive loss of the browser database and directory permissions',async()=>{
 const root=new DiskDirectory(await mkdtemp(path.join(tmpdir(),'qicheng-v6-')));
 const state=fresh();state.profile.name='Synthetic external recovery';
 const group=row('g',{title:'Group'});
 const before={'current':state,'v60:taskGroups:g':group,'question:note:synthetic/q':{schemaVersion:1,bankId:'synthetic',questionId:'q',text:'Essay note',updatedAt:new Date().toISOString()}};
 await storage.replaceAll(before);
 const first=await safety.captureBackup60();const v1=await safety.publishFolder60(root,first,[]);
 await storage.set('v60:taskGroups:b',row('b',{title:'Second group'}));
 const second=await safety.captureBackup60();
 for(const [prefix,error] of [['data-','QuotaExceededError'],['manifest-','AbortError']]){
  Object.assign(root.fault,{onPrefix:prefix,writeError:error});
  await assert.rejects(safety.publishFolder60(root,second,v1.versions),{name:error});
  assert.deepEqual((await safety.folderState60(root)).versions,v1.versions);
  assert.equal((await safety.readFolderBackup60(root,v1.name)).sha256,first.sha256);
  root.fault.writeError=null;
 }
 root.fault.revoked=true;
 await assert.rejects(safety.publishFolder60(root,second,v1.versions),{name:'NotAllowedError'});
 root.fault.revoked=false;
 const v2=await safety.publishFolder60(root,second,v1.versions);
 await assert.rejects(safety.publishFolder60(root,second,v1.versions),/重新选择/);
 const sub=await root.getDirectoryHandle('Qicheng-Backups-v6');
 const digest=v2.name.slice(-69,-5);await writeFile(path.join(sub.dir,'manifest-'+digest+'.json'),'damaged');
 await assert.rejects(safety.readFolderBackup60(root,v2.name));
 const source=await safety.readFolderBackup60(root,v1.name);
 await storage.clear();ctx.dirty301=false;ctx.busy=false;ctx.persistencePaused=false;ctx.saveError=false;
 const plan=await merge.planRecovery60(source);
 await merge.commitRecovery60(plan,{});
 const restored=await storage.getAll();
 assert.deepEqual(restored.current,first.records.current);
 assert.deepEqual(restored['v60:taskGroups:g'],group);
 assert.equal(restored['question:note:synthetic/q'].text,'Essay note');
 assert.equal(restored['v60:taskGroups:b'],undefined);
});
test('selective merge preserves independent additions, flags tombstones and rejects stale previews',async()=>{
 const local={'v60:taskGroups:l':row('l',{title:'Local'}),'v60:taskGroups:s':row('s',{title:'Explicitly blank note',note:''}),'v60:taskGroups:d':row('d',{title:'Keep me'})};
 await storage.replaceAll(local);
 const incoming=await safety.captureBackup60();
 delete incoming.records['v60:taskGroups:l'];
 incoming.records['v60:taskGroups:r']=row('r',{title:'Remote'});
 incoming.records['v60:taskGroups:s'].note='Other text';
 incoming.records['v60:taskGroups:d']=row('d',{rev:2,deleted:true});
 const {sha256,...body}=incoming;incoming.sha256=await safety.safetyHash60(JSON.stringify(body));
 const plan=await merge.planRecovery60(incoming),diff=plan.diff;
 assert.equal(diff.changes.filter(c=>c.type==='new').length,1);
 assert.equal(diff.changes.filter(c=>c.type==='delete').length,1);
 const selection={rows:{[JSON.stringify(['v60:taskGroups:d'])]:'incoming'}};
 const out=diff.resolve(selection);
 assert.equal(out['v60:taskGroups:s'].note,'');assert.ok(out['v60:taskGroups:l']);assert.ok(out['v60:taskGroups:r']);assert.ok(out['v60:taskGroups:d'].deleted);
 await storage.set('v60:taskGroups:l',{...local['v60:taskGroups:l'],title:'Late edit'});
 await assert.rejects(merge.commitRecovery60(plan,selection),/重新比较/);
 assert.equal((await storage.get('v60:taskGroups:l')).title,'Late edit');
});
test('row revisions and failed protective snapshots block stale and destructive writes',async()=>{
 const key='v60:taskGroups:x',original=row('x',{title:'X'});await storage.replaceAll({[key]:original});
 await storage.setMany({[key]:{...original,rev:2}},[],{expectedRowRev:{[key]:1}});
 await assert.rejects(storage.setMany({[key]:original},[],{expectedRowRev:{[key]:1}}),{name:'StorageConflictError'});
 env.factory.failWrite=true;
 await assert.rejects(storage.replaceAll({},{snapshotReason:'清除前'}));assert.equal((await storage.get(key)).rev,2);
});

test('full replacement fences old windows across equal logical revisions and delete/recreate cycles',async()=>{
 const key='v60:taskGroups:fence',original=row('fence',{title:'Before restore'});
 await storage.replaceAll({[key]:original});
 const peer=(await import('../js/storage.js?window-before-restore')).storage;
 const before=await peer.get(key);
 const absent='v60:taskGroups:appears-later';
 assert.equal(await peer.get(absent),undefined);

 // A failed restore leaves both the committed rows and the page generation usable.
 env.factory.failWrite=true;
 await assert.rejects(storage.replaceAll({[key]:{...original,title:'Uncommitted'}}));
 await peer.set('synthetic-note',{text:'Still writable'});
 assert.equal((await storage.get(key)).title,'Before restore');

 await storage.replaceAll({[key]:{...original,title:'Restored'},[absent]:row('appears-later',{title:'Imported'})});
 // Even observing the restored data on this tab cannot authorize an old editor.
 assert.equal((await peer.get(key)).title,'Restored');
 await assert.rejects(peer.setMany({[key]:{...before,title:'Stale edit',rev:2}},[],{expectedRowRev:{[key]:1}}),{name:'StorageConflictError'});
 await storage.replaceAll({});
 await storage.set(key,original);
 await assert.rejects(peer.setMany({[absent]:row('appears-later',{title:'Stale create'})},[],{expectedRowRev:{[absent]:0}}),{name:'StorageConflictError'});

 const freshWindow=(await import('../js/storage.js?window-after-restore')).storage;
 assert.deepEqual(await freshWindow.get(key),original);
 await freshWindow.setMany({[key]:{...original,rev:2,title:'New edit'}},[],{expectedRowRev:{[key]:1}});
 assert.equal((await storage.get(key)).title,'New edit');
 assert.equal((await storage.getAll())[absent],undefined);
 assert.equal(Object.keys((await safety.captureBackup60()).records).some(k=>k.startsWith('@521:')),false);
});
