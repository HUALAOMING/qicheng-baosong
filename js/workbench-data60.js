import {storage} from './storage.js';
import {validatePlanningRows60} from './planning-model60.js';
import {ctx} from './state.js';

function key60(collection, id) {
  if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(collection) || typeof id !== 'string' || !id || id.length > 600) throw Error('数据编号无效。');
  return 'v60:' + collection + ':' + id;
}
async function list60(collection, options = {}) {
  const prefix = key60(collection, '_').slice(0,-1);
  return Object.values(await storage.getPrefix(prefix)).filter(record => options.includeDeleted || !record.deleted);
}
async function get60(collection, id, options = {}) {
  const record = await storage.get(key60(collection,id));
  return record && (options.includeDeleted || !record.deleted) ? record : null;
}
let deviceId60;
function sourceId60() {
  if (!deviceId60) {
    try {
      deviceId60 = localStorage.getItem('qicheng-device60') || crypto.randomUUID();
      localStorage.setItem('qicheng-device60',deviceId60);
    } catch { deviceId60 = crypto.randomUUID(); }
  }
  return deviceId60;
}
let pending60 = new Set();
function batch60(changes) {
  const write = commitRows60(changes);
  pending60.add(write);
  write.then(()=>pending60.delete(write),()=>pending60.delete(write));
  return write;
}
async function commitRows60(changes) {
  if(ctx.persistencePaused) throw Error('正在更新或恢复数据，请稍后重试。');
  const records = {}, expectedRowRev = {}, updatedAt = new Date().toISOString();
  for (const {collection,record,expectedRev = record.rev || 0} of changes) {
    const key = key60(collection,record.id);
    if (Object.hasOwn(records,key) || !Number.isSafeInteger(expectedRev) || expectedRev < 0) throw Error('提交的记录或修订号无效。');
    records[key] = {...record,rev:expectedRev+1,updatedAt,sourceDevice:sourceId60()};
    expectedRowRev[key] = expectedRev;
  }
  const options={expectedRowRev};
  const planKinds=['plans','stages','goals','events'];
  if(changes.some(c=>planKinds.includes(c.collection))){
    options.expectedClock=(await storage.get('@521:clock'))||0;
    const sections=await Promise.all(planKinds.map(kind=>storage.getPrefix('v60:'+kind+':')));
    validatePlanningRows60(Object.assign({},...sections,records));
  }
  await storage.setMany(records,[],options);
  if (globalThis.window?.dispatchEvent && globalThis.Event) window.dispatchEvent(new Event('qicheng-local-write'));
  return Object.values(records);
}
async function put60(collection, record, expectedRev = record.rev || 0) {
  return (await batch60([{collection,record,expectedRev}]))[0];
}
function remove60(collection, id, expectedRev) {
  if(!Number.isSafeInteger(expectedRev) || expectedRev < 1) throw Error('删除需要当前记录的修订号。');
  return put60(collection,{id,deleted:true},expectedRev);
}
async function flushRows60() {while(pending60.size) await Promise.all([...pending60]);}
function hasPendingRows60(){return pending60.size>0;}
export {sourceId60,list60,get60,put60,remove60,batch60,flushRows60,hasPendingRows60};
