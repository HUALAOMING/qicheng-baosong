import {storage,DATABASE_NAME} from './storage.js';

// Recovery metadata is deliberately outside the working database. Replacing a
// workspace must never erase the snapshot or the previously authorised handle.
let safetyOpening60, safetyTimer60, safetyStarted60=false, safetyRunning60=null;
let safetyError60='', safetyDue60=0, safetyAgain60=false;
const safetyDirName60='Qicheng-Backups-v6';
const safeName60=/^[a-zA-Z0-9_-]{1,100}$/;
const safetyDigestRE60=/^[a-f0-9]{64}$/;
function safetyId60(){return crypto.randomUUID();}
async function safetyHash60(value){
 const bytes=new TextEncoder().encode(value);
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
function safetyDb60(){
 if(!safetyOpening60)safetyOpening60=new Promise((resolve,reject)=>{
  const req=indexedDB.open(DATABASE_NAME+'-recovery60',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('recovery');
  req.onblocked=()=>reject(new Error('请关闭其他启程窗口，再打开恢复库。'));
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();safetyOpening60=null;};resolve(db);};
 }).catch(e=>{safetyOpening60=null;throw e;});
 return safetyOpening60;
}
async function safetyTx60(mode,fn){
 const db=await safetyDb60();
 return new Promise((resolve,reject)=>{
  let tx;try{tx=db.transaction('recovery',mode,{durability:'strict'});}catch{tx=db.transaction('recovery',mode);}
  let result;tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||new Error('恢复库写入失败。'));
  try{fn(tx.objectStore('recovery'),v=>result=v);}catch(e){tx.abort();reject(e);}
 });
}
function safetyRead60(key){return safetyTx60('readonly',(s,done)=>{const r=s.get(key);r.onsuccess=()=>done(r.result);});}
function safetyPut60(key,v){return safetyTx60('readwrite',s=>s.put(v,key));}
async function snapshotList60(){
 return safetyTx60('readonly',(s,done)=>{const rows=[],req=s.openCursor(globalThis.IDBKeyRange?.bound('index:','index:\uffff'));
 req.onsuccess=()=>{const c=req.result;if(!c){done(rows.sort((a,b)=>b.id.localeCompare(a.id)));return;}if(String(c.key).startsWith('index:'))rows.push(c.value);c.continue();};});
}
function safetyAllowed60(key){return !key.startsWith('@')&&!key.startsWith('session:')&&(!key.startsWith('meta:')||key==='meta:device-preferences53')&&!['__proto__','prototype','constructor'].includes(key);}
async function captureBackup60(reason='完整备份'){
 const {records,clock}=await storage.getAll({withClock:true});
 return makeBackupEnvelope60(records,clock,reason);
}
async function makeBackupEnvelope60(records,clock,reason){
 records=Object.fromEntries(Object.entries(records).filter(([key])=>safetyAllowed60(key)));
 const at=new Date().toISOString(),id=at.replace(/[^0-9]/g,'')+'-'+safetyId60();
 const payload={app:'Qicheng',backupVersion:4,createdAt:at,id,reason,clock,records};
 return {...payload,sha256:await safetyHash60(JSON.stringify(payload))};
}
async function verifyEnvelope60(file){
 if(file?.app!=='Qicheng'||file.backupVersion!==4||typeof file.id!=='string'||!safeName60.test(file.id)||typeof file.createdAt!=='string'||!Number.isFinite(Date.parse(file.createdAt))||
 !Number.isSafeInteger(file.clock)||file.clock<0||typeof file.reason!=='string'||!file.records||Array.isArray(file.records)||typeof file.records!=='object'||
 Object.keys(file.records).some(k=>!safetyAllowed60(k)))throw new Error('备份格式、版本或记录键无效。');
 const {sha256,...payload}=file;
 if(typeof sha256!=='string'||!safetyDigestRE60.test(sha256)||await safetyHash60(JSON.stringify(payload))!==sha256)throw new Error('备份 SHA-256 校验失败。');
 return file;
}
async function readSnapshot60(id){
 const file=await safetyRead60('snapshot:'+id);
 if(!file)throw new Error('快照不存在。');
 return verifyEnvelope60(file);
}
async function createSnapshot60(reason,file){
 const backup=file||await captureBackup60(reason);
 const validate=typeof validateRecords60==='function'?validateRecords60:(await import('./safety60-merge.js')).validateRecords60;
 validate(backup.records);
 const {id,createdAt,clock}=backup;
 // First commit and read back the payload, then publish its index.
 await safetyPut60('snapshot:'+id,backup);
 await readSnapshot60(id);
 const index={id,createdAt,reason,clock,count:Object.keys(backup.records).length};
 await safetyPut60('index:'+id,index);
 const expired=(await snapshotList60()).slice(12);
 if(expired.length)await safetyTx60('readwrite',s=>{for(const old of expired){s.delete('snapshot:'+old.id);s.delete('index:'+old.id);}});
 return index;
}
async function prepareUpgrade60(stored){
 if(!stored||await safetyRead60('upgrade:6'))return;
 await createSnapshot60('首次打开 6.0');
 await safetyPut60('upgrade:6',true);
}
async function readFile60(dir,name){return (await (await dir.getFileHandle(name)).getFile()).text();}
async function writeFile60(dir,name,text){
 const stream=await (await dir.getFileHandle(name,{create:true})).createWritable();
 try{await stream.write(text);await stream.close();}catch(e){try{await stream.abort();}catch{}throw e;}
}
async function safetyChild60(root,create=false){
 try{return await root.getDirectoryHandle(safetyDirName60,{create});}
 catch(error){if(!create&&error.name==='NotFoundError')return null;throw error;}
}
async function safetyFiles60(dir){
 if(!dir)return [];
 const list=[];for await(const [name,h] of dir.entries())if(h.kind==='file'&&/^version-[a-zA-Z0-9_-]+\.json$/.test(name))list.push(name);
 return list.sort().reverse();
}
async function folderState60(root){
 const dir=await safetyChild60(root),versions=await safetyFiles60(dir);
 let occupied=false,partial=false;
 if(dir)for await(const [name,entry] of dir.entries()){
  occupied=true;
  if(entry.kind!=='file'||!/^(data|manifest)-[a-f0-9]{64}\.json$/.test(name)){partial=false;break;}
  partial=true;
 }
 return {versions,occupied,partial:!versions.length&&partial};
}
async function readManifest60(dir,name){
 if(!/^version-[a-zA-Z0-9_-]+\.json$/.test(name))throw new Error('版本文件名无效。');
 const match=/^version-([a-zA-Z0-9_-]+)-([0-9a-f]{64})\.json$/.exec(name);
 if(!match)throw new Error('未知版本清单名。');
 // Creating this zero-byte marker is the only commit operation. Data and
 // manifest are validated beforehand, so an interrupted stream is never a head.
 await dir.getFileHandle(name);
 const text=await readFile60(dir,'manifest-'+match[2]+'.json');
 const body=JSON.parse(text);
 if(![1,2].includes(body.format)||!Array.isArray(body.parts)||'records' in body.header||!safeName60.test(body.header.id)||body.header.id!==match[1]||
 await safetyHash60(text)!==match[2])throw new Error('外部版本清单损坏。');
 return body;
}
async function readFolderBackup60(root,name){
 const dir=await safetyChild60(root),manifest=await readManifest60(dir,name);
 const records=Object.create(null);
 for(const [key,hash] of manifest.parts){
  if(typeof key!=='string'||!safetyAllowed60(key)||Object.hasOwn(records,key)||!safetyDigestRE60.test(hash))throw new Error('数据清单含重复或无效记录。');
  const text=await readFile60(dir,'data-'+hash+'.json');
  if(await safetyHash60(text)!==hash)throw new Error('外部记录损坏：'+key);
  records[key]=JSON.parse(text);
 }
 if(manifest.format===2)for(const asset of records.current?.assets||[]){
  if(!safetyDigestRE60.test(asset.data))throw new Error('附件索引损坏。');
  const text=await readFile60(dir,'data-'+asset.data+'.json');
  if(await safetyHash60(text)!==asset.data)throw new Error('附件 SHA-256 校验失败。');
  asset.data=JSON.parse(text);
 }
 const {sha256,...header}=manifest.header;
 return verifyEnvelope60({...header,records,sha256});
}
async function requireHeads60(dir,expected){
 if(JSON.stringify(await safetyFiles60(dir))!==JSON.stringify(expected))throw new Error('外部目录出现新版本，请重新选择目录比较差异。');
}
async function publishFolder60(root,backup,expected){
 await verifyEnvelope60(backup);
 const dir=await safetyChild60(root,true);await requireHeads60(dir,expected);
 async function storeContent(value){
  const text=JSON.stringify(value),hash=await safetyHash60(text),name='data-'+hash+'.json';
  let exists=false;
  try{exists=await safetyHash60(await readFile60(dir,name))===hash;}catch(e){if(e.name!=='NotFoundError')throw e;}
  if(!exists){
   await writeFile60(dir,name,text);
   if(await safetyHash60(await readFile60(dir,name))!==hash)throw new Error('外部记录写后校验失败。');
  }
  return hash;
 }
 const parts=[];
 for(const [key,row] of Object.entries(backup.records)){
  let value=row;
  if(key==='current'&&row.assets?.length){
   const assets=[];for(const asset of row.assets)assets.push({...asset,data:await storeContent(asset.data)});
   value={...row,assets};
  }
  parts.push([key,await storeContent(value)]);
 }
 const {records,...header}=backup;
 const body={format:2,header,parts,parent:expected[0]||null};
 const text=JSON.stringify(body),digest=await safetyHash60(text),manifestName='manifest-'+digest+'.json';
 const name='version-'+backup.id+'-'+digest+'.json';
 await writeFile60(dir,manifestName,text);
 if(await safetyHash60(await readFile60(dir,manifestName))!==digest)throw new Error('清单写后校验失败。');
 await requireHeads60(dir,expected);
 await dir.getFileHandle(name,{create:true});
 await readFolderBackup60(root,name);
 return {name,versions:[name,...expected].sort().reverse()};
}
function safetyLock60(fn){
 if(!globalThis.navigator?.locks?.request)throw new Error('此浏览器未提供跨窗口目录锁，请使用完整 JSON 文件备份。');
 return navigator.locks.request(DATABASE_NAME+'-directory-sync',fn);
}
async function guardFolderClear60(action){
 const suspend=async()=>{
  const previous=await safetyRead60('link');
  if(!previous)return action();
  await safetyPut60('link',{...previous,suspended:true});
  try{return await action();}catch(e){await safetyPut60('link',previous);throw e;}
 };
 return globalThis.navigator?.locks?.request?safetyLock60(suspend):suspend();
}
async function syncFolder60(target=null,expected=null){
 return safetyLock60(async()=>{
  const link=await safetyRead60('link'),root=target||link?.handle;
  if(!root)throw new Error('外部文件夹未连接。');
  if(!target&&link.suspended)throw new Error('本机已清除或修复，请重新选择目录并比较已有数据后再同步。');
  if(await root.queryPermission({mode:'readwrite'})!=='granted')throw new Error('外部文件夹需要重新授权。');
  let heads=expected??link.versions,previous=link;
  const clock=await storage.get('@521:clock')||0;
  if(!target){
   const actual=(await folderState60(root)).versions;
   if(JSON.stringify(actual)!==JSON.stringify(heads)){
    // Recover the narrow crash window between external commit and recording
    // its receipt. Only acknowledge the exact payload this client staged.
    const intent=await safetyRead60('sync-intent');
    const extra=actual.filter(name=>!heads.includes(name));
    if(!intent||extra.length!==1||actual.length!==heads.length+1||!heads.every(name=>actual.includes(name)))throw new Error('外部目录出现新版本，请重新选择目录比较差异。');
    const restored=await readFolderBackup60(root,extra[0]);
    if(restored.id!==intent.id||restored.sha256!==intent.sha256)throw new Error('外部版本与本机待确认提交不符，请重新比较。');
    previous={...link,versions:actual,clock:restored.clock,at:restored.createdAt};
    await safetyPut60('link',previous);heads=actual;
   }
   if(previous.clock===clock){safetyError60='';return previous;}
  }
  const backup=await captureBackup60('外部同步');
  const validate=typeof validateRecords60==='function'?validateRecords60:(await import('./safety60-merge.js')).validateRecords60;
  validate(backup.records);
  if(!target)await safetyPut60('sync-intent',{id:backup.id,sha256:backup.sha256});
  const result=await publishFolder60(root,backup,heads);
  const next={handle:root,name:root.name,versions:result.versions,clock:backup.clock,at:new Date().toISOString()};
  await safetyPut60('link',next);safetyError60='';return next;
 });
}
function safetyEvent60(){if(globalThis.dispatchEvent&&globalThis.Event)globalThis.dispatchEvent(new Event('qicheng-safety60'));}
async function safetyWork60(){
 if(safetyRunning60){safetyAgain60=true;return safetyRunning60;}
 safetyRunning60=(async()=>{
  const now=new Date(),day=now.toLocaleDateString('sv-SE');
  const last=await safetyRead60('day'),clock=await storage.get('@521:clock')||0;
  if(last?.day!==day&&clock>0){
   await createSnapshot60('每日快照');
   await safetyPut60('day',{day});
  }
  const link=await safetyRead60('link');if(link&&!link.suspended)await syncFolder60();
 })().catch(e=>{safetyError60=e.message;}).finally(()=>{safetyRunning60=null;safetyEvent60();if(safetyAgain60){safetyAgain60=false;scheduleSafety60();}});
 return safetyRunning60;
}
function scheduleSafety60(){
 if(!safetyDue60)safetyDue60=Date.now()+15000;
 clearTimeout(safetyTimer60);
 safetyTimer60=setTimeout(()=>{safetyDue60=0;safetyWork60();},Math.max(0,Math.min(2500,safetyDue60-Date.now())));
}
function startSafety60(){
 if(safetyStarted60)return;safetyStarted60=true;
 globalThis.addEventListener?.('qicheng-local-write',scheduleSafety60);
 globalThis.addEventListener?.('focus',scheduleSafety60);
 setInterval(scheduleSafety60,60*60*1000)?.unref?.();
 scheduleSafety60();
}
async function safetyStatus60(){
 const [link,clock,snapshots]=await Promise.all([safetyRead60('link'),storage.get('@521:clock'),snapshotList60()]);
 let permission='未授权';if(link)try{permission=await link.handle.queryPermission({mode:'readwrite'});}catch{permission='失效';}
 return {link,permission,clock:clock||0,pending:Math.max(0,(clock||0)-(link?.clock||0)),snapshots,error:safetyError60,checking:!!safetyRunning60};
}
export {guardFolderClear60,captureBackup60,makeBackupEnvelope60,verifyEnvelope60,createSnapshot60,readSnapshot60,snapshotList60,prepareUpgrade60,startSafety60,safetyStatus60,folderState60,readFolderBackup60,syncFolder60,publishFolder60,safetyPut60,safetyRead60,safetyHash60};
