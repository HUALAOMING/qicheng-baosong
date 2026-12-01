import {recoveryPath61,recoveryDescribe61,recoveryEqual61} from './safety61-semantics.js';
import {validatePlanningRows60} from './planning-model60.js';
import {validateTrainingRows60} from './learning-metrics60.js';
import {validateTaskRows60} from './task-model60.js';
import {validateFocusRows60} from './focus-model60.js';
import {storage} from './storage.js';
import {captureBackup60,createSnapshot60,verifyEnvelope60} from './safety60.js';
import {assertJSON,validateDraft} from './utils/validation.js';
import {validateResourceRecords} from './resources.js';
import {validateQuizRecords,hasPendingQuizWrites} from './modules/quiz.js';
import {hasPendingFeatures53} from './features53.js';
import {validateJournalRecords} from './modules/journal.js';
import {validateHomeRecords} from './modules/home.js';
import {validateExamCalendarRecords} from './modules/exam-calendar.js';
import {ctx} from './state.js';

function validateRecords60(records,{trustedLocal=false}={}){
 assertJSON(records);validatePlanningRows60(records);validateTrainingRows60(records);validateTaskRows60(records);validateFocusRows60(records);
 if(records.current)validateDraft(records.current,{trustedLocal});
 validateResourceRecords(records,{allowOfficial:true});validateQuizRecords(records);
 validateJournalRecords(records);validateHomeRecords(records);validateExamCalendarRecords(records);
 for(const [key,row] of Object.entries(records)){
  if(!key.startsWith('v60:'))continue;
  const [,collection,...id]=key.split(':');
  if(!/^[A-Za-z][A-Za-z0-9]*$/.test(collection)||!row||typeof row.id!=='string'||row.id!==id.join(':')||!row.id||
    !Number.isSafeInteger(row.rev)||row.rev<1||typeof row.sourceDevice!=='string'||!Number.isFinite(Date.parse(row.updatedAt))||
    row.deleted!==undefined&&typeof row.deleted!=='boolean')
   throw new Error('6.0 记录编号或修订信息无效：'+key);
 }
}
function recoveryChoice61(row, selection = {}, {allowMissingRemoval = true} = {}) {
  if (row.category === 'device' || row.category === 'cache' || row.category === 'revision') return 'local';
  if (row.type === 'local' && (!allowMissingRemoval || row.category === 'unknown')) return 'local';
  const mode = selection.modules?.[row.module] || selection.defaultMode || 'merge';
  return selection.rows?.[row.id] || (mode === 'merge' ? (row.type === 'new' ? 'incoming' : 'local') : mode);
}
function recoveryTombstone61(path,value){
  return path.length===1 && (path[0].startsWith('v60:')&&value?.deleted===true ||
    path[0]==='quiz:draft:active'&&value===null ||
    path[0].startsWith('question:edit:')&&value?.kind==='deleted');
}
function recoveryImpact61(changes, selection, options, replacement = false) {
  const result = {new:0,conflict:0,local:0,delete:0,added:0,overwritten:0,removed:0,selected:0,requiresConfirmation:replacement};
  for (const row of changes) {
    if (row.category !== 'business' && row.category !== 'unknown') continue;
    result[row.type]++;
    if (recoveryChoice61(row,selection,options) !== 'incoming') continue;
    result.selected++;
    if (row.type === 'local' || row.type === 'delete') {
      if (row.questionMarker ? row.hadQuestion : row.local !== undefined && !recoveryTombstone61(row.path,row.local)) result.removed++;
      result.requiresConfirmation = true;
    } else if (row.type === 'new') result.added++;
    else {
      if(row.revivesDeleted)result.added++;
      else result.overwritten++;
      result.requiresConfirmation = true;
    }
  }
  return result;
}
function diffRecords60(local,incoming,options={}) {
  const changes=[];
  function questionDeletes(records,other){
    const byKey=new Map(),byPath=new Map(),indexedPacks=new Map();
    for(const [key,record] of Object.entries(records)){
      if(!key.startsWith('question:edit:')||record?.kind!=='deleted')continue;
      const packKey='resource:'+record.origin+':'+record.bankId;
      const path=[packKey,'questions',record.questionId];
      if(!indexedPacks.has(packKey))indexedPacks.set(packKey,new Set(other[packKey]?.questions?.map(question=>question.id)));
      const marker={key,packKey,questionId:record.questionId,
        question:indexedPacks.get(packKey).has(record.questionId)};
      byKey.set(key,marker);
      byPath.set(JSON.stringify(path),marker);
    }
    return {byKey,byPath};
  }
  const importedDeletes=questionDeletes(incoming,local);
  const localDeletes=questionDeletes(local,incoming);
  const revivals=new Map();
  function entry(path,a,b,extra={}) {
    const classified=recoveryPath61(path);
    const type=recoveryTombstone61(path,b)?'delete':b===undefined?'local':
      a===undefined?'new':'conflict';
    const marker=path.length===1?importedDeletes.byKey.get(path[0]):undefined;
    return {id:JSON.stringify(path),...classified,type,path,local:a,incoming:b,
      revivesDeleted:recoveryTombstone61(path,a)&&type==='conflict',
      ...(marker?{questionMarker:true,hadQuestion:!!marker.question}:{}),...extra};
  }
  function visit(a,b,path,decide) {
    const root=path[0];
    if(path.length===3 && root?.startsWith('resource:') && path[1]==='questions'){
      const identity=JSON.stringify(path);
      if(b===undefined&&importedDeletes.byPath.has(identity))return a;
      const oldMarker=localDeletes.byPath.get(identity);
      if(a===undefined&&b!==undefined&&oldMarker&&!importedDeletes.byPath.has(identity)){
        const row=entry(path,a,b,{type:'conflict',revivesDeleted:true});
        if(!decide){changes.push(row);revivals.set(row.id,oldMarker.key);return a;}
        return recoveryChoice61(row,decide,options)==='incoming'?b:a;
      }
    }
    if(path.length===1 && b===undefined && localDeletes.byKey.get(root)?.question)return a;
    const object=value=>value===undefined||value!==null&&typeof value==='object'&&!Array.isArray(value);
    const split=!path.length || root==='current'&&(path.length===1||path.length===2&&['profile','learning','statement','academics'].includes(path[1])) ||
      path.length===1&&(root==='settings:quiz-library'||root?.startsWith('resource:')&&(a?.bank||b?.bank)) ||
      root==='settings:quiz-library' && path.length===2 && path[1]==='assignments' && a!==undefined && b!==undefined;
    if(split&&object(a)&&object(b)){
      const result=Object.create(null);
      for(const key of new Set([...Object.keys(a||{}),...Object.keys(b||{})])){
        const val=visit(a?.[key],b?.[key],[...path,key],decide);
        if(val!==undefined)result[key]=val;
      }
      return Object.keys(result).length||!path.length||a!==undefined&&b!==undefined?result:undefined;
    }
    const listA=a??[],listB=b??[];
    if ((a===undefined||Array.isArray(a))&&(b===undefined||Array.isArray(b))&&
      (listA.length||listB.length)&&listA.every(v=>typeof v?.id==='string')&&listB.every(v=>typeof v?.id==='string')) {
      const am=new Map(listA.map(v=>[v.id,v])), bm=new Map(listB.map(v=>[v.id,v]));
      if(am.size!==listA.length||bm.size!==listB.length)throw new Error('备份含重复编号：'+path.join('/'));
      const localOrder=[...am.keys()].filter(id=>bm.has(id)), incomingOrder=[...bm.keys()].filter(id=>am.has(id));
      let useIncomingOrder=false;
      if(!recoveryEqual61(localOrder,incomingOrder)){
        const order=entry([...path,'$order'],localOrder,incomingOrder,{order:true});
        if(decide) useIncomingOrder=recoveryChoice61(order,decide,options)==='incoming';
        else changes.push(order);
      } else if(decide) useIncomingOrder=(decide.modules?.[recoveryPath61(path).module]||decide.defaultMode)==='incoming';
      const source=useIncomingOrder?[...bm.keys(),...am.keys()]:[...am.keys(),...bm.keys()];
      const values=[];
      for(const id of new Set(source)){
        const value=visit(am.get(id),bm.get(id),[...path,id],decide);
        if(value!==undefined)values.push(value);
      }
      if(values.length)return values;
      if(a!==undefined&&b!==undefined)return [];
      return (a||b)?.length?undefined:[];
    }
    // Revision metadata belongs to a v60 row, not to the user's changes.
    if(path.length===1 && root?.startsWith('v60:') && a && b){
      const {rev:ar,updatedAt:at,sourceDevice:ad,...ac}=a;
      const {rev:br,updatedAt:bt,sourceDevice:bd,...bc}=b;
      if(recoveryEqual61(ac,bc))return a;
    }
    if(recoveryEqual61(a,b))return a;
    const row=entry(path,a,b);
    if(!decide){changes.push(row);return a;}
    if(row.category==='revision' && root==='current')return a===undefined?b:a;
    if(root==='__seedCleared')return a===undefined?b:a;
    if(recoveryChoice61(row,decide,options)!=='incoming')return a;
    if(path.length===1 && root?.startsWith('v60:') && a){
      if(!b)return {...a,deleted:true,rev:a.rev+1};
      return {...b,rev:Math.max(a.rev,b.rev)+1};
    }
    return b;
  }
  visit(local,incoming,[],null);
  function resolve(selection={}){
    const records=visit(local,incoming,[],selection);
    const removals=new Map();
    for(const row of changes){
      if(recoveryChoice61(row,selection,options)!=='incoming')continue;
      if(revivals.has(row.id))delete records[revivals.get(row.id)];
      if(!row.questionMarker)continue;
      const marker=importedDeletes.byKey.get(row.path[0]);
      if(!removals.has(marker.packKey))removals.set(marker.packKey,new Set());
      removals.get(marker.packKey).add(marker.questionId);
    }
    for(const [key,removed] of removals){
      const pack=records[key];
      if(pack?.questions)records[key]={...pack,questions:pack.questions.filter(question=>!removed.has(question.id))};
    }
    return records;
  }
  return {
    changes,resolve,
    describe:language=>recoveryDescribe61(changes,local,incoming,language),
    impact:(selection={})=>recoveryImpact61(changes,selection,options,selection.defaultMode==='incoming'&&options.allowMissingRemoval!==false),
    choice:(row,selection)=>recoveryChoice61(row,selection,options)
  };
}
async function planRecovery60(incoming,{legacyVersion}={}){
  await verifyEnvelope60(incoming);
  validateRecords60(incoming.records);
  const local=await captureBackup60('恢复前保护');
  return {local,incoming,legacyVersion,diff:diffRecords60(local.records,incoming.records)};
}
async function validateRecoverySelection61(plan,selection,{confirmedDestructive=false}={}){
  if(plan.local.clock!==(await storage.get('@521:clock')||0))throw new Error('预览后本机已有新修改，请重新比较。');
  const impact=plan.diff.impact(selection);
  if(impact.requiresConfirmation&&!confirmedDestructive)throw new Error('请先确认所选覆盖或删除项。');
  const records=plan.diff.resolve(selection);
  if(records.current)records.current=validateDraft(records.current);
  validateRecords60(records);
  return {records,impact};
}
function ensureRecoveryIdle61(){
  if(ctx.busy||ctx.persistencePaused||ctx.uploadBusy||ctx.dirty301||ctx.saving||ctx.saveError||hasPendingQuizWrites()||hasPendingFeatures53())
    throw new Error('请先完成编辑区的保存，再确认恢复。');
}
async function commitRecovery60(plan,selection={},options={}){
  ensureRecoveryIdle61();
  ctx.busy=true;
  ctx.persistencePaused=true;
  try{
    const {records,impact}=await validateRecoverySelection61(plan,selection,options);
    if(!impact.selected)return null;
    const snapshot=await createSnapshot60('恢复或合并前',plan.local);
    const audit={source:plan.incoming.id,at:new Date().toISOString(),before:snapshot.id,selection};
    const meta=await storage.getPrefix('meta:');
    delete meta['meta:journal-overview'];
    delete records['settings:learning-overview53'];
    // A failed clock check inside replaceAll rolls back both the logical rows
    // and their binary projections. Keep the independently stored snapshot.
    await storage.replaceAll({...meta,...records,['merge-history:'+plan.incoming.id]:audit},{expectedClock:plan.local.clock});
    return snapshot;
  }finally{ctx.busy=false;ctx.persistencePaused=false;}
}
export {validateRecords60,diffRecords60,planRecovery60,commitRecovery60,validateRecoverySelection61,ensureRecoveryIdle61};
